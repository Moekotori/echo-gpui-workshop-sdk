import { inflateRaw, crc32 } from 'node:zlib';
import { promisify } from 'node:util';

const inflate = promisify(inflateRaw);
const maxZip = 96 * 1024 * 1024;
const maxSong = 48 * 1024 * 1024;
const mirrors = ['api.nerinyan.moe', 'dl.nerinyan.moe', 'catboy.best', 'dl.sayobot.cn', 'tc1.sayobot.cn', 'cmcc.sayobot.cn'];
const invalid = () => { throw new Error('备用谱面包格式无效'); };
const filename = value => {
    const name = value.trim().replaceAll('\\', '/').normalize('NFC');
    if (!name || name.length > 512 || name.split('/').some(p => !p || p === '..' || p === '.' || /[\p{Cc}:]/u.test(p))) invalid();
    return name;
};

// Read only the .osu metadata and the exact referenced song, entirely in
// memory. Never extract a directory, execute storyboard code or copy cookies.
export async function fromArchive(bytes, setId, chartId, signal) {
    if (bytes.length > maxZip || bytes.length < 22) invalid();
    let end = bytes.length - 22;
    const min = Math.max(0, end - 65535);
    while (end >= min && (bytes.readUInt32LE(end) !== 0x06054b50 ||
        end + 22 + bytes.readUInt16LE(end + 20) !== bytes.length)) end--;
    if (end < min || bytes.readUInt32LE(end + 4)) invalid();
    const count = bytes.readUInt16LE(end + 10), start = bytes.readUInt32LE(end + 16);
    if (!count || count > 8192 || start + bytes.readUInt32LE(end + 12) !== end) invalid();
    const files = new Map();
    let cursor = start;
    for (let i = 0; i < count; i++) {
        if (cursor + 46 > end || bytes.readUInt32LE(cursor) !== 0x02014b50) invalid();
        const nameLength = bytes.readUInt16LE(cursor + 28);
        const name = bytes.toString('utf8', cursor + 46, cursor + 46 + nameLength);
        const next = cursor + 46 + nameLength + bytes.readUInt16LE(cursor + 30) + bytes.readUInt16LE(cursor + 32);
        if (next > end) invalid();
        if (/\.(?:osu|mp3|ogg|wav|flac|aac|m4a|opus)$/iu.test(name)) {
            const path = filename(name);
            if (files.has(path)) invalid();
            files.set(path, { offset: bytes.readUInt32LE(cursor + 42), size: bytes.readUInt32LE(cursor + 24),
                packed: bytes.readUInt32LE(cursor + 20), method: bytes.readUInt16LE(cursor + 10),
                flags: bytes.readUInt16LE(cursor + 8), checksum: bytes.readUInt32LE(cursor + 16) });
        }
        cursor = next;
    }
    async function read(name, limit) {
        signal?.throwIfAborted();
        const record = files.get(name);
        if (!record || !record.size || record.size > limit || record.flags & 1) invalid();
        const { offset, method, size, packed } = record;
        if (offset + 30 > start || bytes.readUInt32LE(offset) !== 0x04034b50 ||
            bytes.readUInt16LE(offset + 8) !== method || ![0, 8].includes(method)) invalid();
        const n = bytes.readUInt16LE(offset + 26);
        const a = offset + 30 + n + bytes.readUInt16LE(offset + 28);
        if (a + packed > start || filename(bytes.toString('utf8', offset + 30, offset + 30 + n)) !== name) invalid();
        const body = bytes.subarray(a, a + packed);
        const value = method === 0 ? Buffer.from(body) : await inflate(body, { maxOutputLength: size });
        signal?.throwIfAborted();
        if (value.length !== size || crc32(value) !== record.checksum) invalid();
        return value;
    }
    let left = 16 * 1024 * 1024, charts = 0;
    const candidates = new Set();
    for (const [path, file] of files) {
        if (!/\.osu$/iu.test(path)) continue;
        if (++charts > 512 || (left -= file.size) < 0) invalid();
        const text = (await read(path, 4 * 1024 * 1024)).toString('utf8');
        if (/^BeatmapSetID:[ \t]*(\d+)[ \t]*\r?$/mu.exec(text)?.[1] !== setId) continue;
        if (chartId && /^BeatmapID:[ \t]*(\d+)[ \t]*\r?$/mu.exec(text)?.[1] !== chartId) continue;
        const audio = /^AudioFilename:[ \t]*([^\r\n]+)/mu.exec(text)?.[1];
        if (!audio) invalid();
        candidates.add(filename(path.slice(0, path.lastIndexOf('/') + 1) + audio));
        if (candidates.size > 1) throw new Error('这个谱面集有多首歌曲，请在详情里选择难度');
    }
    if (candidates.size !== 1) throw new Error('备用谱面包没有对应难度');
    const [name] = candidates;
    const extension = name.split('.').at(-1).toLowerCase();
    if (!/^(?:mp3|ogg|wav|flac|aac|m4a|opus)$/u.test(extension)) invalid();
    return { extension, bytes: await read(name, maxSong) };
}

export async function backupSong(transport, setId, chartId, signal) {
    for (const endpoint of [
        'https://dl.sayobot.cn/beatmaps/download/novideo/' + setId,
        'https://api.nerinyan.moe/d/' + setId + '?noVideo=true',
        'https://catboy.best/d/' + setId,
    ]) {
        signal.throwIfAborted();
        const deadline = AbortSignal.any([signal, AbortSignal.timeout(20000)]);
        let url = new URL(endpoint);
        try {
            for (let i = 0; i < 4; i++) {
                if (url.protocol !== 'https:' || !mirrors.includes(url.hostname) || url.username || url.password
                    || (url.port && !(url.port === '25225' && url.hostname.endsWith('.sayobot.cn')))) invalid();
                const connect = new AbortController();
                const timeout = setTimeout(() => connect.abort(), url.hostname.endsWith('.sayobot.cn') ? 3200 : 7500);
                let response;
                try {
                    response = await transport(url, { credentials: 'omit', signal: AbortSignal.any([deadline, connect.signal]),
                        redirect: 'manual', headers: { 'Accept-Encoding': 'identity' } });
                } finally { clearTimeout(timeout); }
                const location = response.headers.get('location');
                if (location && [301,302,303,307,308].includes(response.status)) {
                    await response.body?.cancel();
                    url = new URL(location, url);
                    continue;
                }
                if (!response.ok || !response.body || Number(response.headers.get('content-length')) > maxZip ||
                    /text\/|application\/json/iu.test(response.headers.get('content-type') ?? '')) {
                    await response.body?.cancel();
                    throw new Error('备用音源不可用');
                }
                let size = 0;
                const parts = [];
                for await (const chunk of response.body) {
                    deadline.throwIfAborted();
                    if ((size += chunk.length) > maxZip) invalid();
                    parts.push(chunk);
                }
                return await fromArchive(Buffer.concat(parts), setId, chartId, deadline);
            }
        } catch (error) {
            if (error.message?.includes('多首歌曲')) throw error;
        }
    }
    signal.throwIfAborted();
    throw new Error('备用音源不可用，请下载导入后重试');
}

export function serveSong(song, range, head, mime, response) {
    const total = song.bytes.length;
    let start = 0, end = total - 1;
    if (range) {
        const [a, b] = range.slice(6).split('-');
        if (!a) start = Math.max(0, total - Number(b));
        else { start = Number(a); if (b) end = Math.min(end, Number(b)); }
        if (start > end || start >= total) return response.writeHead(416, { 'Content-Range': 'bytes */' + total }).end();
        response.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + total);
    }
    response.writeHead(range ? 206 : 200, { 'Accept-Ranges': 'bytes', 'Content-Type': mime,
        'Cache-Control': 'no-store', 'Content-Length': end - start + 1 });
    response.end(head ? undefined : song.bytes.subarray(start, end + 1));
}
