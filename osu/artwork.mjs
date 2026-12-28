import { createHash } from 'node:crypto';

// The host retains compressed images between updates of one layout key. Send bounded deltas.
const frameBudget = 330_000;
const validId = /^[1-9]\d{0,14}$/u;

function source(url) {
    let target;
    try { target = new URL(url); } catch { return null; }
    if (target.protocol !== 'https:' || target.username || target.password || target.port
        || !['a.ppy.sh', 'assets.ppy.sh'].includes(target.hostname)) return null;
    return target.href;
}

const bucket = 'osu-art-v2';
const memoryBudget = 20 * 1024 * 1024;
const day = 86_400_000;
const cacheKey = url => createHash('sha256').update(url).digest('hex');
const limitFor = url => url.endsWith('/cover.jpg') || url.startsWith('https://assets.ppy.sh/user-') ? 196608 : 65536;
const card = id => 'https://assets.ppy.sh/beatmaps/' + id + '/covers/card.jpg';

function validImage(image, url) {
    return typeof image === 'string' && image.length <= Math.ceil(limitFor(url) / 3) * 4 + 23
        && (image.startsWith('data:image/jpeg;base64,/9j/') || image.startsWith('data:image/png;base64,iVBORw0KGgo'));
}

// Keep the same artwork across lists, tournaments and the wall. The host cache
// survives runtime restarts. Its reads must not wait behind cold CDN requests.
export function createArtwork(network, changed, disk) {
    const memory = new Map(), sent = new Map(), active = new Map(), misses = new Set();
    const writes = new Map(), waiting = new Map();
    let desired = new Map(), urls = new Set(), page, bytes = 0, serial = 0;
    let reads = 0, downloads = 0, writing = false, disposed = false;

    function forget(url) {
        bytes -= memory.get(url)?.image?.length ?? 0;
        memory.delete(url);
    }

    function remember(url, image, expiresAt) {
        forget(url);
        memory.set(url, { image, expiresAt, version: ++serial });
        bytes += image?.length ?? 0;
        while (memory.size > 1024 || bytes > memoryBudget) forget(memory.keys().next().value);
        if (image && urls.has(url)) changed();
    }

    async function persist() {
        if (writing || !disk) return;
        writing = true;
        while (writes.size && !disposed) {
            const [url, value] = writes.entries().next().value;
            writes.delete(url);
            try {
                await disk.set(bucket, cacheKey(url), value, {
                    maxEntries: 4096, maxBytes: 64 * 1024 * 1024, expiresAt: value.expiresAt,
                });
            } catch { /* The in-memory copy still works if storage is unavailable. */ }
        }
        writing = false;
    }

    function track(url, operation) {
        const work = operation(url).finally(() => {
            if (waiting.get(url) === work) waiting.delete(url);
        });
        waiting.set(url, work);
        return work;
    }

    async function restore(url) {
        reads++;
        active.set(url, null);
        try {
            const stored = await disk.get(bucket, cacheKey(url));
            if (!disposed && stored?.expiresAt > Date.now() && validImage(stored.image, url)) {
                remember(url, stored.image, stored.expiresAt);
            }
        } catch { /* A cache miss falls through to the network. */ }
        finally {
            active.delete(url);
            reads--;
            if (!disposed && urls.has(url) && !memory.has(url)) misses.add(url);
            schedule();
        }
    }

    async function download(url) {
        const requestId = 'osu-art-' + ++serial;
        downloads++;
        active.set(url, requestId);
        let image = null;
        try {
            const limit = limitFor(url);
            const result = await network.request({
                url, requestId, headers: { accept: 'image/jpeg,image/png', range: 'bytes=0-' + (limit - 1) },
            });
            const mime = result.headers?.['content-type']?.split(';')[0];
            const range = result.headers?.['content-range'];
            const expected = range ? Number(range.match(/\/(\d+)$/u)?.[1]) : 0;
            const body = result.bodyBase64;
            if (result.ok && expected <= limit && body && (!expected || Buffer.byteLength(body, 'base64') === expected)
                && (mime === 'image/jpeg' || mime === 'image/png')) {
                const value = 'data:' + mime + ';base64,' + body;
                if (validImage(value, url)) image = value;
            }
        } catch { /* Retry a missing image on refresh or after a short backoff. */ }
        finally {
            downloads--;
            active.delete(url);
            misses.delete(url);
        }
        if (disposed) return;
        const expiresAt = Date.now() + (!image ? 45_000 : url.startsWith('https://a.ppy.sh/') ? day / 2 : 30 * day);
        remember(url, image, expiresAt);
        if (image && disk) {
            writes.set(url, { image, expiresAt });
            if (writes.size > 96) writes.delete(writes.keys().next().value);
            void persist();
        }
        schedule();
    }

    function schedule() {
        if (disposed) return;
        for (const url of urls) {
            if (memory.has(url) || active.has(url)) continue;
            if (disk && !misses.has(url)) {
                if (reads < 3) void track(url, restore);
            } else if (downloads < 3) void track(url, download);
            if (downloads >= 3 && (!disk || reads >= 3)) break;
        }
    }

    return {
        async preparePoster(rows, signal) {
            const covers = new Map();
            const ids = [...new Set(rows.slice(0, 100).map(row => row.beatmapsetId).filter(id => validId.test(id)))];
            let index = 0;
            async function worker() {
                while (!disposed && index < ids.length) {
                    signal?.throwIfAborted();
                    const id = ids[index++], url = card(id);
                    await waiting.get(url);
                    if (disk && !memory.has(url) && !misses.has(url) && !disposed) await track(url, restore);
                    signal?.throwIfAborted();
                    if (disposed) return;
                    if (!memory.get(url)?.image) await (waiting.get(url) ?? track(url, download));
                    if (memory.get(url)?.image) covers.set(id, memory.get(url).image);
                }
            }
            await Promise.all([worker(), worker(), worker()]);
            return covers;
        },
        update(profile, rows, _wall, retry = false, detail = null, focus = 0) {
            if (disposed) return;
            const next = new Map();
            const avatar = source(profile?.avatarUrl);
            if (avatar) next.set('avatar', avatar);
            const banner = source(profile?.coverUrl);
            if (banner?.startsWith('https://assets.ppy.sh/user-')) next.set('profile-cover', banner);
            if (validId.test(detail)) next.set('background-' + detail, 'https://assets.ppy.sh/beatmaps/' + detail + '/covers/cover.jpg');
            // Load the viewport before the part of the slice kept for scrolling back.
            const items = rows.slice(0, 100);
            for (const { beatmapsetId: id } of [...items.slice(focus), ...items.slice(0, focus).reverse()]) {
                if (validId.test(id)) next.set('map-' + id, card(id));
            }
            desired = next;
            urls = new Set(next.values());
            for (const url of misses) if (!urls.has(url)) misses.delete(url);
            for (const key of sent.keys()) if (!next.has(key)) sent.delete(key);
            const now = Date.now();
            for (const url of urls) {
                const cached = memory.get(url);
                if (!cached) continue;
                if (cached.expiresAt <= now || (retry && !cached.image)) forget(url);
                else { memory.delete(url); memory.set(url, cached); }
            }
            schedule();
        },
        cover(id) { return memory.get(card(id))?.image ?? null; },
        images(key) {
            if (key !== page) { page = key; sent.clear(); }
            const images = {}, known = new Set();
            let used = 0, count = 0, more = false;
            for (const [id, url] of desired) {
                const cached = memory.get(url);
                if (!cached?.image) continue;
                if (sent.get(id) !== cached.version) {
                    if (used + cached.image.length > frameBudget || count >= 28) { more = true; continue; }
                    images[id] = cached.image;
                    used += cached.image.length;
                    sent.set(id, cached.version);
                    count++;
                }
                known.add(id);
            }
            if (more) changed();
            return { images, known };
        },
        // Finish the few in-flight requests, but stop prefetching off-screen.
        pause(retain = false) {
            desired.clear(); urls.clear(); misses.clear();
            // An inline dialog that replaces the layout also drops the host's
            // image slots. Only a suspended sidebar list can acknowledge them.
            if (!retain) sent.clear();
        },
        resume(retainedKey) { if (!retainedKey || retainedKey !== page) sent.clear(); },
        dispose() {
            disposed = true;
            for (const request of active.values()) if (request) void network.cancel?.(request)?.catch(() => {});
            desired.clear(); urls.clear(); misses.clear(); sent.clear(); memory.clear(); writes.clear();
        },
    };
}
