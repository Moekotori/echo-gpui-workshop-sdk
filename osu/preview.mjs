import { opendir } from 'node:fs/promises';
import { dirname, basename } from 'node:path';
import { localCharts, readInside, readReceipt } from './library.mjs';
import { previewPage } from './view.mjs';

function encodeMania(text, trackId) {
    const keys = Number(/^CircleSize:\s*(\d+)\s*$/mu.exec(text)?.[1]);
    if (keys < 1 || keys > 18 || !Number.isInteger(keys)) throw new Error('无效的 mania 键数');
    const bytes = [];
    const write = value => {
        while (value >= 128) {
            bytes.push(128 | (value & 127));
            value = Math.floor(value / 128);
        }
        bytes.push(value);
    };
    let start = 0, count = 0, objects = false;
    for (const raw of text.split(/\r?\n/u)) {
        const line = raw.trim();
        if (line.startsWith('[')) {
            objects = line === '[HitObjects]';
            continue;
        }
        if (!objects || !line || line.startsWith('//')) continue;
        const [xs, , time, type, , parameter] = line.split(',');
        const x = Number(xs), at = Number(time), flags = Number(type);
        const end = flags & 128 ? Number(parameter?.split(':')[0]) : at;
        if (![x, at, end, flags].every(Number.isInteger) || x < 0 || x > 512 || !(flags & 129)
            || at < start || end < at || end >= 86_400_000) throw new Error('无效的 mania 音符');
        if (++count > 120000) throw new Error('谱面音符过多');
        write(at - start);
        bytes.push(Math.min(keys - 1, Math.floor(x * keys / 512)));
        write(end - at);
        start = at;
    }
    return { count, keys, trackId, notes: Buffer.from(bytes).toString('base64') };
}

const receiptName = /^([1-9]\d{0,14})\.osz\.echo-import\.json$/u;
const selectionKey = 'osu.mania-selection';
const skinKey = 'osu.mania-skin';

export function createPreview(echo, invoke, invalidate) {
    const state = { name: '', maps: [], difficulty: 0, speed: 1, picker: false, entries: [], offset: 0, hasMore: false, status: null };
    let directory, listing, restored = false, requested, revision = 0;
    state.indexed = Boolean(echo.library?.searchCharts);
    state.source = state.indexed ? 'library' : 'receipts';
    state.query = '';
    function pause() {
        ++revision;
        const prior = listing;
        listing = undefined;
        if (prior?.handle) void prior.handle.close().catch(() => {});
        Object.assign(state, { entries: [], offset: 0, total: 0, hasMore: false });
    }
    const unsubscribe = echo.events.on('playback:status', status => {
        const previous = state.status;
        state.status = status;
        if (previous?.state !== status.state || previous?.currentTrackId !== status.currentTrackId) invalidate('mania-preview');
    });

    async function choose(index, maps = state.maps, set = state.set) {
        const map = maps[index];
        if (!map) throw new Error('无效的难度');
        // Only paths returned by the local index or contained receipt are accepted.
        const text = await readInside(dirname(map.path), map.path, 8 * 1024 * 1024);
        if (!/^Mode:\s*3\s*$/mu.test(text)) throw new Error('该谱面没有 mania 难度');
        const notes = encodeMania(text, map.trackId);
        const status = await echo.playback.getStatus();
        const title = /^Title:[ \t]*(.+)$/mu.exec(text)?.[1].trim();
        pause();
        Object.assign(state, { notes, difficulty: index, status, name: title || map.title || '谱面集 #' + set,
            set, maps, picker: false, notice: '' });
        await remember();
    }

    async function remember() {
        const map = state.maps[state.difficulty];
        if (map) await echo.storage.set(selectionKey, {
            set: state.set, chart: map.chartId, name: map.name, speed: state.speed,
        });
    }

    async function select({ set, chart, name }) {
        const maps = (await localCharts(echo, directory, set)).filter(item => item.mode === 3 && item.path && item.trackId)
            .slice(0, 128).map(item => ({ ...item, name: item.difficulty || basename(item.path) }));
        if (!maps.length) throw new Error('这个谱面集没有可用的本地 mania 难度');
        const index = chart ? maps.findIndex(item => item.chartId === chart) : name ? maps.findIndex(item => item.name === name) : 0;
        if (index < 0) throw new Error('未找到该难度，请重新选择');
        await choose(index, maps, set);
    }

    async function libraryPage(index, extend) {
        const cursor = listing ??= { pages: [], total: 0, cache: new Map(), index: 0, next: null };
        const read = async token => {
            const result = await echo.library.searchCharts({ format: 'osu', mode: 3, query: state.query, cursor: token });
            if (!Array.isArray(result?.items) || result.items.length > 100 || (result.cursor && result.cursor === token))
                throw new Error('本地谱面列表已变化，请重新搜索');
            return result;
        };
        if (!cursor.pages.length || (extend && cursor.next)) {
            const page = await read(cursor.next);
            if (cursor !== listing) return;
            const meta = { start: cursor.total, token: cursor.next, count: page.items.length };
            cursor.pages.push(meta);
            cursor.cache.set(meta, page.items);
            cursor.total += page.items.length;
            cursor.next = page.items.length && cursor.total < 100000 ? page.cursor : null;
        }
        const start = Math.max(0, Math.min(index - 16, cursor.total - 60));
        const entries = [];
        const maps = new Map();
        let low = 0, high = cursor.pages.length;
        while (low < high) {
            const mid = (low + high) >>> 1;
            const meta = cursor.pages[mid];
            if (meta.start + meta.count <= start) low = mid + 1;
            else high = mid;
        }
        for (let i = low; i < cursor.pages.length; i++) {
            const meta = cursor.pages[i];
            if (meta.start >= start + 60) break;
            if (meta.start + meta.count <= start) continue;
            const items = cursor.cache.get(meta) ?? (await read(meta.token)).items;
            if (cursor !== listing) return;
            if (items.length !== meta.count) throw new Error('本地谱面列表已变化，请重新搜索');
            cursor.cache.delete(meta); cursor.cache.set(meta, items);
            for (const [i, item] of items.entries()) {
                const position = meta.start + i;
                if (position < start || position >= start + 60) continue;
                const id = revision + '-' + position;
                maps.set(id, item);
                entries.push({ id, title: item.title || item.difficulty || '本地谱面',
                    detail: [item.artist, item.keys && item.keys + 'K', item.difficulty, item.setId && '#' + item.setId]
                        .filter(Boolean).join('  ·  '), unavailable: !item.path || !item.trackId });
            }
        }
        while (cursor.cache.size > 6) cursor.cache.delete(cursor.cache.keys().next().value);
        cursor.index = index;
        cursor.maps = maps;
        Object.assign(state, { entries, total: cursor.total, offset: start, hasMore: Boolean(cursor.next), revision });
    }

    // Keep a cursor and compact IDs, never rescan the directory for a scroll.
    async function list(index = 0, extend = false) {
        if (state.source === 'library') return libraryPage(index, extend);
        if (!directory || (listing && !extend && state.entries.length && index === listing.index)) return;
        const cursor = listing ??= { ids: [], cache: new Map(), index: 0, end: false };
        if (!cursor.end && (extend || !cursor.ids.length)) {
            if (!cursor.handle) {
                const handle = await opendir(directory);
                if (cursor !== listing) { await handle.close(); return; }
                cursor.handle = handle;
            }
            const goal = Math.min(cursor.ids.length + 40, 100000);
            while (cursor.ids.length < goal) {
                const entry = await cursor.handle.read();
                if (cursor !== listing) return;
                if (!entry) break;
                const match = entry.isFile() && entry.name.match(receiptName);
                if (match) cursor.ids.push(match[1]);
            }
            if (cursor.ids.length < goal || goal === 100000) {
                cursor.end = true;
                await cursor.handle.close();
                cursor.handle = null;
            }
        }
        const total = cursor.ids.length;
        const start = Math.max(0, Math.min(index - 16, total - 60));
        const entries = [];
        for (const id of cursor.ids.slice(start, start + 60)) {
            let item = cursor.cache.get(id);
            if (!item) {
                const saved = await readReceipt(directory, id).catch(() => null);
                if (cursor !== listing) return;
                const path = saved?.outputPaths?.[0];
                item = { id, title: typeof path === 'string' ? basename(path).replace(/\.[^.]+$/u, '') : '回执不可用',
                    detail: '谱面集 #' + id, unavailable: typeof path !== 'string' };
            }
            cursor.cache.delete(id);
            cursor.cache.set(id, item);
            if (cursor.cache.size > 160) cursor.cache.delete(cursor.cache.keys().next().value);
            entries.push(item);
        }
        if (listing !== cursor) return;
        cursor.index = index;
        Object.assign(state, { entries, total, offset: start, hasMore: !cursor.end, revision });
    }

    async function show() {
        const queue = await invoke('queueState', {});
        if (directory !== queue.directory) {
            directory = queue.directory;
            pause();
            Object.assign(state, { offset: 0, entries: [], maps: [], notes: undefined, name: '', set: undefined });
        }
        if (!restored) {
            restored = true;
            state.skin = await echo.storage.get(skinKey);
            const saved = await echo.storage.get(selectionKey);
            if (saved?.speed >= 0.5 && saved.speed <= 3) state.speed = saved.speed;
            if (!requested && saved?.set) requested = saved;
        }
        if (requested) {
            const target = requested;
            requested = null;
            await select(target).catch(error => { state.notice = error.message; state.picker = true; });
        }
        if (state.picker || !state.name) await list(listing?.index ?? 0).catch(error => {
            pause();
            state.notice = state.source === 'library' ? '本地谱面索引不可用，可切换到下载目录' : '无法读取目录，请重新选择';
            if (error.message === 'chart-index-unavailable') state.source = 'receipts';
        });
        return previewPage({ ...state, directory });
    }

    async function action(input, fields) {
        state.notice = '';
        switch (input.operation) {
            case 'previewPicker':
                state.picker = !state.picker;
                if (!state.picker) pause();
                break;
            case 'previewDirectory': await invoke('chooseDirectory'); state.source = 'receipts'; pause(); break;
            case 'previewSource':
                state.source = input.source === 'library' && state.indexed ? 'library' : 'receipts';
                pause();
                break;
            case 'previewSearch':
                state.query = (fields['mania-search'] ?? '').trim().slice(0, 120);
                pause();
                break;
            case 'previewMore':
                if (listing && input.revision === revision && input.total === state.total) await list(listing.index, true);
                break;
            case 'previewScroll':
                if (listing && input.revision === revision && Number.isSafeInteger(input.index)) await list(input.index);
                break;
            case 'previewSet': {
                if (state.source !== 'library') { await select({ set: input.id }); break; }
                const item = listing?.maps?.get(input.id);
                if (!item) throw new Error('列表已变更，请重新选择');
                if (item.setId && item.chartId) await select({ set: item.setId, chart: item.chartId });
                else await choose(0, [{ ...item, name: item.difficulty }], item.setId ?? null);
                break;
            }
            case 'previewDifficulty': await choose(input.index); break;
            case 'previewLookup': {
                const set = fields['set-id']?.trim();
                if (!/^[1-9]\d{0,14}$/u.test(set)) throw new Error('请输入谱面集编号');
                await select({ set }); break;
            }
            case 'previewSkin': {
                if (!echo.ui.chooseRhythmSkin) throw new Error('请更新 ECHO 以使用本地皮肤');
                const skin = await echo.ui.chooseRhythmSkin();
                if (!skin) break;
                state.skin = { name: skin.name, revision: (Date.now() >>> 0) };
                await echo.storage.set(skinKey, state.skin);
                break;
            }
            case 'previewResetSkin':
                state.skin = undefined;
                await echo.storage.remove(skinKey);
                break;
            case 'previewLoad': {
                const speed = Number(fields.speed);
                if (speed >= 0.5 && speed <= 3) state.speed = speed;
                await remember();
                break;
            }
            case 'previewPlay': {
                if (!state.notes) break;
                const status = await echo.playback.getStatus();
                if (status.currentTrackId !== state.notes.trackId) await echo.queue.playTrack(state.notes.trackId);
                else if (status.state === 'playing') await echo.playback.pause();
                else await echo.playback.play();
                state.status = await echo.playback.getStatus();
                break;
            }
            case 'previewSeek': {
                const status = await echo.playback.getStatus();
                const seconds = Number(fields.seek);
                if (!state.notes || status.currentTrackId !== state.notes.trackId) throw new Error('请先播放当前谱面');
                if (!fields.seek?.trim() || !Number.isFinite(seconds) || seconds < 0 || seconds > status.durationSeconds) throw new Error('无效的跳转时间');
                await echo.playback.seek(seconds);
                break;
            }
            default: throw new Error('未知的预览操作');
        }
        return show();
    }
    return {
        show, action,
        request(row) { state.inline = true; requested = { set: row.beatmapsetId, chart: row.beatmapId }; },
        standalone() { state.inline = false; },
        pause, refresh: pause,
        dispose() { pause(); unsubscribe?.(); },
    };
}
