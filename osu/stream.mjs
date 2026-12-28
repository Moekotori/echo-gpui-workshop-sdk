// Serve the map's original encoded audio. Never persist audio or forward account cookies.
import { backupSong, serveSong } from './archive.mjs';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';

const maxBytes = 256 * 1024 * 1024;
const hosts = new Set(['dl.sayobot.cn', 'cmcc.sayobot.cn', 'tc1.sayobot.cn']);
const formats = new Map([['mp3','audio/mpeg'], ['wav','audio/wav'], ['ogg','audio/ogg'], ['flac','audio/flac'],
    ['m4a','audio/mp4'], ['opus','audio/ogg'], ['aac','audio/aac']]);

function audioRows(setId, data) {
    if (String(data?.sid) !== setId || !Array.isArray(data.bid_data) || data.bid_data.length > 2048
        || data.bid_data.some(row => !row || (row.audio != null && typeof row.audio !== 'string'))) {
        throw new Error('音源没有返回对应的谱面集');
    }
    return data.bid_data;
}

export function selectAudio(setId, chartId, data) {
    const rows = audioRows(setId, data);
    let file;
    if (chartId) {
        const row = rows.find(row => String(row.bid) === chartId);
        if (!row) throw new Error('该难度暂无完整音频，请下载对应谱面后再播放');
        file = row.audio?.trim();
    } else {
        const files = new Set(rows.map(row => row.audio?.trim()).filter(Boolean));
        if (files.size > 1) throw new Error('这个谱面集有多首歌曲，请在详情里选择难度');
        file = files.values().next().value;
    }
    if (!file) throw new Error('镜像暂无该谱面的音频，可换源下载并导入后播放');
    const extension = file.split('.').at(-1).toLowerCase();
    const parts = file?.split(/[\\/]/u);
    if (file.length > 512 || !formats.has(extension) || parts.some(p => !p || p === '.' || p === '..' || /[\p{Cc}:]/u.test(p))) {
        throw new Error('没有可播放的谱面音频');
    }
    return { extension, url: 'https://dl.sayobot.cn/beatmaps/files/' + setId + '/' + parts.map(encodeURIComponent).join('/') };
}

async function metadata(fetch, id, signal) {
    const result = await fetch('https://api.sayobot.cn/v2/beatmapinfo?0=' + id, {
        signal, redirect: 'error', credentials: 'omit',
    });
    if (!result.ok || !result.body) {
        await result.body?.cancel();
        throw new Error('无法读取完整音频信息（HTTP ' + result.status + '）');
    }
    const chunks = [];
    let size = 0;
    for await (const chunk of result.body) {
        if ((size += chunk.length) > 2 * 1024 * 1024) throw new Error('谱面信息过大');
        chunks.push(chunk);
    }
    const info = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (info.status !== 0) throw new Error('此谱面暂时没有在线音频');
    return info.data;
}

async function request(fetch, source, range, signal) {
    let url = new URL(source);
    for (let attempt = 0; attempt < 5; attempt++) {
        if (url.protocol !== 'https:' || url.username || url.password || !hosts.has(url.hostname)
            || (url.port && url.port !== '25225')) throw new Error('下载节点未授权');
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        let response;
        try {
            response = await fetch(url, {
                signal: AbortSignal.any([signal, controller.signal]), redirect: 'manual', credentials: 'omit',
                headers: { 'Accept-Encoding': 'identity', ...(range ? { Range: range } : {}) },
            });
        } finally { clearTimeout(timeout); }
        if (![301,302,303,307,308].includes(response.status)) return response;
        await response.body?.cancel();
        const next = response.headers.get('location');
        if (!next) throw new Error('音频地址不可用');
        url = new URL(next, url);
    }
    throw new Error('音频重定向次数过多');
}

export function createPlayback({ details, transport = globalThis.fetch }) {
    const life = new AbortController(), catalogue = new Map(), routes = new Map();
    let server, opening, warmed, lastBackup, acquiring;
    async function recordFor(setId, signal) {
        const cached = catalogue.get(setId);
        if (cached && cached.expires > Date.now()) return cached;
        const set = await details({ id: setId });
        signal.throwIfAborted();
        if (!set.downloadable) throw new Error('该谱面已关闭下载，仅可播放本地音频');
        const record = { title: set.title, artist: set.artist, expires: Date.now() + 5 * 60_000 };
        try {
            const data = await metadata(transport, setId, AbortSignal.any([signal, AbortSignal.timeout(4500)]));
            record.data = { sid: setId, bid_data: audioRows(setId, data).map(({ bid, audio }) => ({ bid, audio })) };
        } catch {
            signal.throwIfAborted();
            record.expires = Date.now() + 30000;
        }
        signal.throwIfAborted();
        if (catalogue.size >= 32) catalogue.delete(catalogue.keys().next().value);
        catalogue.set(setId, record);
        return record;
    }
    async function backup(item, signal) {
        const id = item.setId + '-' + (item.chartId ?? '');
        if (lastBackup?.id === id) return lastBackup.song;
        if (acquiring?.id !== id || acquiring.signal.aborted) {
            while (acquiring && (acquiring.id !== id || acquiring.signal.aborted)) {
                await acquiring.promise.catch(() => {});
                signal.throwIfAborted();
            }
            signal.throwIfAborted();
            if (lastBackup?.id === id) return lastBackup.song;
            if (acquiring?.id === id) return acquiring.promise;
            const promise = backupSong(transport, item.setId, item.chartId, signal).then(song => {
                signal.throwIfAborted();
                lastBackup = { id, song };
                return song;
            }).finally(() => { if (acquiring?.promise === promise) acquiring = null; });
            acquiring = { id, promise, signal };
        }
        const song = await acquiring.promise;
        signal.throwIfAborted();
        return song;
    }
    async function serve(req, res) {
        const item = routes.get(req.url);
        if (!item || req.headers.host !== server.address()?.address + ':' + server.address()?.port
            || !['GET','HEAD'].includes(req.method)) return res.writeHead(404).end();
        const range = req.headers.range;
        if (range && !/^bytes=(?:\d{1,10}-\d{0,10}|-\d{1,10})$/u.test(range)) return res.writeHead(416).end();
        const closed = new AbortController();
        res.once('close', () => closed.abort());
        const signal = AbortSignal.any([life.signal, closed.signal]);
        try {
            const head = req.method === 'HEAD';
            if (item.useBackup) {
                const song = await backup(item, signal);
                return serveSong(song, range, head, formats.get(song.extension), res);
            }
            const upstream = await request(transport, item.url, head && !range ? 'bytes=0-0' : range, signal);
            const span = upstream.headers.get('content-range');
            const total = Number(span?.match(/\/(\d+)$/u)?.[1] ?? upstream.headers.get('content-length'));
            const length = Number(upstream.headers.get('content-length'));
            if (![200,206].includes(upstream.status) || !upstream.body || length > maxBytes || total > maxBytes
                || (upstream.status === 206 && !/^bytes \d+-\d+\/\d+$/u.test(span))
                || /text\/|application\/(?:json|zip)/iu.test(upstream.headers.get('content-type') ?? '')) {
                await upstream.body?.cancel();
                if (upstream.status === 416 && span) res.setHeader('Content-Range', span);
                if (upstream.status === 416) return res.writeHead(416).end();
                throw new Error('音源返回了无效响应');
            }
            res.setHeader('Accept-Ranges', 'bytes');
            res.setHeader('Content-Type', formats.get(item.extension));
            res.setHeader('Cache-Control', 'no-store');
            if (head && !range) {
                if (total) res.setHeader('Content-Length', total);
                await upstream.body.cancel();
                return res.writeHead(200).end();
            }
            if (length) res.setHeader('Content-Length', length);
            if (span) res.setHeader('Content-Range', span);
            res.writeHead(upstream.status);
            if (head) { await upstream.body.cancel(); return res.end(); }
            let received = 0;
            const bounded = new Transform({ transform(chunk, _, next) {
                received += chunk.length;
                next(received > maxBytes ? new Error('音频过大') : null, chunk);
            } });
            await pipeline(upstream.body, bounded, res, { signal });
        } catch {
            if (res.headersSent || signal.aborted) return res.destroy();
            if (!item.useBackup && !res.destroyed) {
                try {
                    const song = await backup(item, signal);
                    item.useBackup = true;
                    return serveSong(song, range, req.method === 'HEAD', formats.get(song.extension), res);
                } catch { /* Both independent mirrors are unavailable. */ }
            }
            if (!res.destroyed) res.writeHead(502).end();
        }
    }
    async function listen() {
        server = createServer((req, res) => void serve(req, res).catch(() => res.destroy()));
        server.maxConnections = 12;
        server.setTimeout(30000, socket => socket.destroy());
        server.listen(0, '127.0.0.1');
        await once(server, 'listening', { signal: life.signal });
        server.unref();
        return 'http://127.0.0.1:' + server.address().port;
    }
    return {
        prefetch(input) {
            const match = /^([1-9]\d{0,14})(?:-[1-9]\d{0,14})?$/u.exec(input.providerTrackId);
            if (input.providerId !== 'osu-audio' || !match || life.signal.aborted || warmed?.id === match[1]) return;
            warmed?.cancel.abort();
            const cancel = new AbortController(), id = match[1];
            const work = recordFor(id, AbortSignal.any([life.signal, cancel.signal, AbortSignal.timeout(9000)]))
                .catch(() => null).finally(() => { if (warmed?.work === work) warmed = null; });
            warmed = { id, work, cancel };
        },
        async resolve(input, cancellation) {
            const match = /^([1-9]\d{0,14})(?:-([1-9]\d{0,14}))?$/u.exec(input.providerTrackId);
            if (input.providerId !== 'osu-audio' || !match) throw new Error('无效的谱面编号');
            const [, setId, chartId] = match;
            const signal = AbortSignal.any([life.signal, AbortSignal.timeout(16000), ...(cancellation ? [cancellation] : [])]);
            signal.throwIfAborted();
            const cached = warmed?.id === setId ? await warmed.work : null;
            signal.throwIfAborted();
            const record = cached ?? await recordFor(setId, signal);
            let item;
            try {
                item = { ...selectAudio(setId, chartId, record.data), setId, chartId };
            } catch (error) {
                if (error.message.includes('多首歌曲')) throw error;
                // Let the relay handle the download, outside the host's short
                // URL resolution deadline. The response carries the actual type.
                item = { setId, chartId, useBackup: true, extension: 'audio' };
            }
            const base = await (opening ??= listen().catch(error => { opening = null; throw error; }));
            signal.throwIfAborted();
            const path = '/' + randomBytes(24).toString('hex') + '.' + item.extension;
            if (routes.size >= 12) routes.delete(routes.keys().next().value);
            routes.set(path, item);
            return { url: base + path, title: record.title, artist: record.artist, album: 'osu!',
                localChart: { format: 'osu', setId, ...(chartId && { chartId }) },
                coverUrl: 'https://assets.ppy.sh/beatmaps/' + setId + '/covers/cover.jpg' };
        },
        close() {
            life.abort();
            catalogue.clear(); routes.clear(); lastBackup = null; warmed = null;
            server?.close(); server?.closeAllConnections();
        },
    };
}
