import { createHash } from 'node:crypto';
import { matchingRow, highlights } from './scores.mjs';

// Only the current slice is sent through the one-MiB plugin channel.
// Compact cursor checkpoints allow scrolling back without keeping all chart metadata.
const windowSize = 60, behind = 16, cacheRows = 300, maxItems = 100000;
export const batchSize = (filters, api) => filters.view === 'bp' && api?.connected ? 20 : 50;

// A short-lived first batch lets the host paint cached covers before the network
// is available. Never persist account flags, searches, friends or credentials.
export function publicScores(cache, { view, userTarget, userMode }, { login, api }) {
    const target = userTarget?.trim();
    if (!cache || view !== 'bp' || !target || login?.connected || api?.connected) return;
    const bucket = 'osu-public-bp-v2';
    const key = createHash('sha256').update(JSON.stringify([target, userMode])).digest('hex');
    return {
        async read() {
            try {
                const data = await cache.get(bucket, key);
                if (!data || !/^[1-9]\d{0,14}$/u.test(data.userId) || !data.profile || !Array.isArray(data.rows)
                    || !data.rows.length || data.rows.length > 50 || (userMode && data.mode !== userMode)
                    || !['osu', 'taiko', 'fruits', 'mania'].includes(data.mode)) return;
                return { ...data, offset: 0, pageSize: 50, view, canBrowse: true, connected: false, isOwnProfile: false };
            } catch { return; }
        },
        write({ userId, mode, profile, rows, total, hasMore, connected }) {
            if (connected || !profile || !rows?.length || rows.length > 50) return;
            const value = { userId, mode, profile, rows, total, hasMore };
            if (Buffer.byteLength(JSON.stringify(value)) > 256 * 1024) return;
            void cache.set(bucket, key, value, { maxEntries: 12, maxBytes: 2 * 1024 * 1024,
                expiresAt: Date.now() + 5 * 60_000 }).catch(() => {});
        },
    };
}

export function createFeed(first, request, storage, read) {
    const { view, mode, match, pageSize } = request;
    let total = 0, cursor = null, offset = 0, hasMore = false;
    let serial = 0, cancelled = false, cached = 0, pending;
    const cache = new Map(), checkpoints = [];
    const filter = rows => rows.map(row => matchingRow(row, match,
        ['bp', 'recent', 'mostPlayed', 'search'].includes(view) ? mode : 'all')).filter(Boolean);

    function remember(start, rows) {
        cached -= cache.get(start)?.length ?? 0;
        cache.delete(start);
        cache.set(start, rows);
        cached += rows.length;
        while (cached > cacheRows) {
            const key = cache.keys().next().value;
            cached -= cache.get(key).length;
            cache.delete(key);
        }
    }
    function append(page) {
        const rows = filter(page.rows).slice(0, maxItems - total);
        if (rows.length) {
            const entry = { start: total, offset, cursor, length: rows.length };
            checkpoints.push(entry);
            remember(total, rows.map(row => ({ ...row, sourceOffset: offset })));
            total += rows.length;
        }
        offset += pageSize;
        cursor = page.cursorNext ?? null;
        hasMore = Boolean(page.hasMore && total < maxItems && offset <= 1_000_000);
    }
    function readPage(start, token) {
        return read('load', { ...request, offset: start, cursor: token, refresh: false });
    }
    async function next() {
        const position = offset;
        const token = cursor;
        const page = await readPage(position, token);
        if (cancelled || offset !== position) return;
        if (!Array.isArray(page.rows) || page.userId !== first.userId || page.mode !== first.mode)
            throw new Error('玩家或模式已变化，请刷新列表');
        if (page.hasMore && ((!page.rows.length && !page.cursorNext && view !== 'recent') || (token && token === page.cursorNext)))
            throw new Error('暂时无法加载更多谱面');
        await highlights(storage, { ...page, view }, mode, false);
        if (cancelled || offset !== position) return;
        append(page);
    }
    function locate(index) {
        let low = 0, high = checkpoints.length;
        while (low < high) {
            const mid = (low + high) >>> 1;
            if (checkpoints[mid].start <= index) low = mid + 1;
            else high = mid;
        }
        return Math.max(0, low - 1);
    }
    async function itemsBetween(start, end, version) {
        const items = [];
        for (let i = locate(start); i < checkpoints.length && checkpoints[i].start < end; i++) {
            const meta = checkpoints[i];
            let rows = cache.get(meta.start);
            if (!rows) {
                const page = await readPage(meta.offset, meta.cursor);
                if (cancelled || (version != null && version !== serial)) return;
                if (!Array.isArray(page.rows) || page.userId !== first.userId || page.mode !== first.mode)
                    throw new Error('玩家或模式已变化，请刷新列表');
                rows = filter(page.rows).map(row => ({ ...row, sourceOffset: meta.offset }));
                if (rows.length !== meta.length) throw new Error('列表已更新，请刷新');
            }
            remember(meta.start, rows);
            items.push(...rows.slice(Math.max(0, start - meta.start), end - meta.start));
        }
        return items;
    }
    async function slice(index) {
        const version = ++serial;
        const start = Math.max(0, Math.min(Math.trunc(index) - behind, total - windowSize));
        const end = Math.min(start + windowSize, total);
        const items = await itemsBetween(start, end, version);
        if (!cancelled && version === serial) return { start, rows: items, total, hasMore, offset };
    }

    append(first);
    return {
        get hasMore() { return hasMore; },
        get offset() { return offset; },
        get total() { return total; },
        async more() {
            if (!hasMore || cancelled) return;
            pending ??= next().finally(() => { pending = null; });
            await pending;
        },
        async loaded(limit, start = 0) {
            const rows = await itemsBetween(start, Math.min(total, start + limit));
            if (cancelled) throw new Error('列表已切换');
            return rows;
        },
        // An independent read cursor lets playback continue as browsing moves
        // elsewhere. It captures just one network-page boundary, never all rows.
        continuation(start) {
            const checkpoint = start < total ? checkpoints[locate(start)] : null;
            let nextOffset = checkpoint?.offset ?? offset, token = checkpoint ? checkpoint.cursor : cursor;
            let skip = checkpoint ? start - checkpoint.start : 0;
            let available = Boolean(checkpoint || hasMore);
            return {
                get hasMore() { return available; },
                async next(signal) {
                    if (!available) return [];
                    signal.throwIfAborted();
                    const page = await readPage(nextOffset, token);
                    signal.throwIfAborted();
                    if (!Array.isArray(page.rows) || page.userId !== first.userId || page.mode !== first.mode
                        || (page.hasMore && ((token && token === page.cursorNext)
                            || (!page.rows.length && !page.cursorNext && view !== 'recent'))))
                        throw new Error('列表已更新，请重新选择起点');
                    const rows = filter(page.rows).slice(skip);
                    skip = 0;
                    token = page.cursorNext ?? null;
                    nextOffset += pageSize;
                    available = Boolean(page.hasMore && nextOffset <= 1_000_000);
                    return rows;
                },
            };
        },
        slice,
        cancel() { cancelled = true; ++serial; cache.clear(); checkpoints.length = 0; },
    };
}
