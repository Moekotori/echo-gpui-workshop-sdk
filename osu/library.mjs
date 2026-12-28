import { open, realpath, stat } from 'node:fs/promises';
import { isAbsolute, join, relative } from 'node:path';

const id = /^[1-9]\d{0,14}$/u;
export const identity = row => row.beatmapsetId + ':' + (row.beatmapId ?? '');
export const remoteId = row => row.beatmapsetId + (row.beatmapId ? '-' + row.beatmapId : '');
const listeners = new WeakMap();
export function observeQueue(echo, listener) {
    listeners.set(echo, listener);
    return () => listeners.delete(echo);
}

export function playbackState(status, row, localId) {
    if (!status || !['loading', 'playing', 'paused'].includes(status.state)) return;
    if (status.sourceTrack) {
        if (status.sourceTrack.provider === 'osu-audio' && status.sourceTrack.providerTrackId === remoteId(row)) return status.state;
    } else if (localId && status.currentTrackId === localId) return status.state;
}
export const rowKey = row => identity(row) + ':' + (row.rank ?? row.scoreId ?? row.date ?? '');
export async function readInside(root, path, limit, header = false) {
    const file = await realpath(path);
    const name = relative(await realpath(root), file);
    if (!name || name === '..' || /^\.\.[\\/]/u.test(name) || isAbsolute(name)) throw new Error('无效的谱面导入回执');
    const handle = await open(file, 'r');
    try {
        const info = await handle.stat();
        if (!info.isFile() || (!header && info.size > limit)) throw new Error('谱面文件超过读取上限');
        const bytes = Buffer.alloc(Math.min(info.size, limit));
        let size = 0;
        while (size < bytes.length) {
            const { bytesRead } = await handle.read(bytes, size, bytes.length - size, size);
            if (!bytesRead) break;
            size += bytesRead;
        }
        return bytes.subarray(0, size).toString('utf8');
    } finally { await handle.close(); }
}

export async function readReceipt(directory, set) {
    if (!id.test(set)) throw new Error('谱面集编号无效');
    return JSON.parse(await readInside(directory, join(directory, set + '.osz.echo-import.json'), 1024 * 1024));
}

export async function receiptCharts(directory, set, receipt) {
    const charts = [];
    for (const chart of (receipt?.charts ?? []).slice(0, 1024)) {
        if (!chart?.path || !chart.trackId || !receipt.trackIds?.includes(chart.trackId)) continue;
        const text = await readInside(directory, chart.path, 65536, true).catch(() => '');
        if (!text) continue;
        const field = name => new RegExp('^' + name + ':[ \\t]*([^\\r\\n]*)', 'mu').exec(text)?.[1].trim();
        if (id.test(field('BeatmapSetID')) && field('BeatmapSetID') !== set) continue;
        charts.push({ path: chart.path, trackId: chart.trackId, chartId: field('BeatmapID'), setId: set,
            difficulty: field('Version'), keys: Number(field('CircleSize')), mode: Number(field('Mode')),
            title: field('Title'), artist: field('Artist') });
    }
    return charts;
}

async function receiptMatches(directory, set) {
    const receipt = await readReceipt(directory, set).catch(() => null);
    if (!Array.isArray(receipt?.outputPaths) || receipt.outputPaths.length !== receipt.trackIds?.length
        || receipt.trackIds.length > 1000) return [];
    const tracks = new Set();
    for (let i = 0; i < receipt.outputPaths.length; i++) {
        const file = receipt.outputPaths[i];
        if (typeof file !== 'string' || typeof receipt.trackIds[i] !== 'string') continue;
        const name = relative(directory, file);
        if (!name || name.startsWith('..') || isAbsolute(name)) continue;
        if ((await stat(file).catch(() => null))?.isFile()) tracks.add(receipt.trackIds[i]);
    }
    if (tracks.size === 0) return [];
    const charts = await receiptCharts(directory, set, receipt);
    if (!charts.length && receipt.trackIds.length === 1) return [{ trackId: receipt.trackIds[0] }];
    if (receipt.trackIds.length > 1 && !charts.some(c => id.test(c.chartId))) {
        return charts.map(chart => ({ ...chart, unresolved: true }));
    }
    return charts.filter(chart => tracks.has(chart.trackId));
}

export function uniqueTrack(hits, row) {
    if (row.beatmapId && hits.some(hit => hit.unresolved)) return null;
    const candidates = row.beatmapId && hits.some(item => id.test(item.chartId))
        ? hits.filter(item => item.chartId === row.beatmapId) : hits;
    const tracks = [...new Set(candidates.map(m => m.trackId).filter(Boolean))];
    return tracks.length === 1 ? tracks[0] : null;
}

export async function lookup(echo, rows, directory) {
    const result = new Map(), ambiguous = new Set();
    const queries = rows.map(row => ({ setId: row.beatmapsetId, chartId: row.beatmapId || null }));
    if (!queries.length) return { result, ambiguous };
    let hits = [];
    if (echo.library?.lookupCharts) {
        try { hits = await echo.library.lookupCharts({ format: 'osu', queries }); }
        catch (error) { if (!String(error.message).includes('chart-index-unavailable')) throw error; }
    }
    const fallback = new Map();
    for (const [i, row] of rows.entries()) {
        let matches = hits[i] ?? [];
        const set = row.beatmapsetId;
        if (!matches.length && directory) {
            if (!fallback.has(set)) fallback.set(set, await receiptMatches(directory, set));
            matches = fallback.get(set);
        }
        const track = uniqueTrack(matches, row);
        if (track) result.set(identity(row), track);
        else if (matches.length > 1 && !row.beatmapId) ambiguous.add(set);
    }
    return { result, ambiguous };
}

export async function localCharts(echo, directory, set) {
    const charts = echo.library?.lookupCharts ? await echo.library.lookupCharts({
        format: 'osu', detailed: true, queries: [{ setId: set }],
    }).then(groups => groups[0]).catch(() => []) : [];
    if (charts?.length) return charts;
    return directory ? receiptMatches(directory, set) : [];
}

// Earlier API 2 hosts play sources via a paged collection. The host requests its
// rows after the page action has returned, possibly after the user changed views.
const collectionPlayers = new WeakMap();
function collectionPlayback(echo) {
    if (echo.queue?.submitTracks || !echo.sources.playCollection) return {};
    const selections = new Map();
    let serial = 0;
    collectionPlayers.set(echo, async (items, mode, index) => {
        if (mode !== 'play' && (items.length !== 1 || !echo.sources.queueCollectionTrack))
            throw new Error('请更新 ECHO 以批量添加在线歌曲');
        const collectionId = 'selection-' + ++serial;
        const tracks = items.map(item => item.track);
        const start = tracks[index].providerTrackId;
        selections.set(collectionId, tracks);
        // Keep the active paged selection when single songs are added to the queue.
        if (selections.size > 4) {
            const oldestSingle = [...selections].find(([, rows]) => rows.length === 1 && rows !== tracks);
            selections.delete(oldestSingle?.[0] ?? selections.keys().next().value);
        }
        try {
            const result = mode === 'play'
                ? await echo.sources.playCollection('osu-audio', collectionId, { startTrackId: start })
                : await echo.sources.queueCollectionTrack('osu-audio', collectionId, start, mode);
            if (result?.state === 'error') throw new Error(result.error || '播放请求失败');
        } catch (error) {
            selections.delete(collectionId);
            throw error;
        }
    });
    return {
        async browse() { return { tracks: [], hasMore: false }; },
        async listCollection({ collectionId, page, pageSize, signal }) {
            signal?.throwIfAborted();
            const tracks = selections.get(collectionId);
            if (!tracks) throw new Error('播放列表已过期，请重新选择');
            const end = page * pageSize;
            return { tracks: tracks.slice(end - pageSize, end), hasMore: end < tracks.length };
        },
    };
}

export function registerAudio(echo) {
    if (!echo.sources?.registerProvider) return;
    echo.sources.registerProvider('osu-audio', { title: 'osu!' }, {
        ...collectionPlayback(echo),
        async search({ query, page, pageSize, signal }) {
            if (!query?.trim()) return { tracks: [], hasMore: false };
            const skip = (page - 1) * pageSize;
            const tracks = [];
            let cursor, count = 0, more = false;
            for (let batch = 0; batch < 10 && tracks.length < pageSize; batch++) {
                signal?.throwIfAborted();
                const data = await echo.trusted.invoke('osu:load', { view: 'search', query, mode: 'all',
                    pageSize: 50, offset: batch * 50, cursor });
                signal?.throwIfAborted();
                for (const row of data.rows) {
                    if (row.downloadable && count++ >= skip && tracks.length < pageSize) tracks.push(audioReference(row).track);
                }
                more = data.hasMore || count > skip + pageSize;
                cursor = data.cursorNext;
                if (!cursor) break;
            }
            return { tracks, hasMore: more && skip + pageSize < 500 };
        },
    });
}

export function audioReference(row) {
    if (!id.test(row.beatmapsetId) || (row.beatmapId && !id.test(row.beatmapId))) throw new Error('无效的谱面编号');
    return { provider: 'osu-audio', track: {
        providerTrackId: remoteId(row), title: row.title, artist: row.artist ?? '',
        album: 'osu!', coverUrl: 'https://assets.ppy.sh/beatmaps/' + row.beatmapsetId + '/covers/cover.jpg',
    } };
}

export async function play(echo, rows, imported, mode = 'play', startRow, options = {}) {
    const items = [], entries = [], seen = new Map();
    let index = startRow ? -1 : 0;
    for (const row of rows) {
        const track = imported.get(identity(row));
        if (!track && row.downloadable === false) continue;
        const key = (track ? 'local:' + track : 'audio:' + identity(row)) + ':' + (row.rate || 1);
        if (row === startRow) index = seen.get(key) ?? items.length;
        if (seen.has(key)) continue;
        seen.set(key, items.length);
        items.push(track || audioReference(row));
        entries.push({ row, local: track, key });
    }
    if (!items.length || index < 0) throw new Error('没有可播放的完整音频，请先匹配本地歌曲');
    const accepted = () => {
        listeners.get(echo)?.(entries, mode, index, options);
        return items.length;
    };
    if (!echo.queue?.submitTracks) {
        const local = items.filter(item => typeof item === 'string').length;
        if (local && local !== items.length) {
            if (startRow) return play(echo, [startRow], imported, mode, undefined, options);
            throw new Error('请更新 ECHO 以混合播放本地和在线歌曲');
        }
        if (!local) {
            const submit = collectionPlayers.get(echo);
            if (!submit) throw new Error('请更新 ECHO 以使用在线播放');
            await submit(items, mode, index);
            return accepted();
        }
        if (mode === 'playNext') throw new Error('请更新 ECHO 以将本地歌曲设为下一首');
        if (mode === 'play') {
            await echo.queue.playTrack(items[index], items);
            return accepted();
        }
        for (const track of items) await echo.queue.enqueueTrack(track);
        return accepted();
    }
    await echo.queue.submitTracks(items, mode, index);
    return accepted();
}

export async function syncTracks(echo, key, title, ids, signal) {
    if (!ids.length) return 0;
    if (!echo.library?.playlists?.appendNew) throw new Error('请更新 ECHO 以使用增量歌单同步');
    const links = await echo.storage.get('osu.playlists') ?? {};
    const api = echo.library.playlists;
    let playlist = links[key];
    if (playlist) {
        // A transient library failure cannot silently create a duplicate playlist.
        const current = await api.get(playlist);
        if (!current || current.kind !== 'manual') throw new Error('关联歌单已不可用，请重新关联');
    } else {
        signal?.throwIfAborted();
        const created = await api.create({ name: title, description: 'osu! · 仅追加已匹配的本地音乐' });
        playlist = created.id;
        if (!playlist) throw new Error('新歌单没有返回编号');
        links[key] = playlist;
        await echo.storage.set('osu.playlists', links);
    }
    const tracks = [...new Set(ids)];
    let added = 0;
    for (let i = 0; i < tracks.length; i += 100) {
        signal?.throwIfAborted();
        const result = await api.appendNew(playlist, tracks.slice(i, i + 100));
        added += result.added;
    }
    return added;
}
