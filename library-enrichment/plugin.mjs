import { createProviders } from './providers.mjs';
import { makeView } from './view.mjs';
import { batchDisposition, quickPlan, sourceOrderPlan } from './batch.mjs';
import { LibraryScan } from './scan.mjs';
import { ResultStore, prepareResultRoot } from './store.mjs';
import {
    AUTO_SCORE, KINDS, LABELS, PAGE_SIZE, TITLE, candidatesFor, defaultQuery, emptyResults,
    fieldsFor, fillKinds, lookupKinds, maskTrack, reportScopes, wantedFields,
} from './inventory.mjs';

const PAGE = 'library-enrichment';
// Tracks searched at once. Each runs its sources in parallel and shares the host's request slots.
const LOOKUP_CONCURRENCY = 6;
// Finished tracks wait here until earlier ones finish, so results keep the scan order.
const LOOKUP_WINDOW = 18;
// Cover downloads and lyric reads overlap while the host writes one file at a time.
const QUICK_CONCURRENCY = 6;
const REFRESH_MS = 160;
const THUMBNAILS = 6;
const THUMBNAIL_LOADS = 3;
// Faster sources at or above this score settle a field, so the rate-limited source can be skipped.
const SETTLED_SCORE = 60;
// Needs one album-level release answers for every track of that album.
const ALBUM_NEEDS = new Set(['cover', 'AlbumArtist', 'Year']);
const PREFERENCES = 'preferences';
const scopes = Object.keys(LABELS);
const yieldToHost = () => new Promise(resolve => setTimeout(resolve, 0));
const never = { cancelled: false };
let stop;

export async function activate({ library, lyrics, artwork, network, pages, dataRoot, hostInvoke, storage }) {
    const host = await hostInvoke?.('host.describe');
    const features = host?.features ?? [];
    const embeddedLyrics = features.includes('library.enrichment.embeddedLyrics');
    const ui = { motion: features.includes('pages.keyedTransition'), canvas: features.includes('pages.canvas'),
        progress: features.includes('pages.progress') };
    const { providers, readLyrics } = createProviders(network, Math.max(1, Math.min(16, host?.maxNetworkRequests ?? 4)));
    const saved = await storage?.get(PREFERENCES).catch(() => null);
    const pickCounts = Object.fromEntries(scopes.map(scope => [scope, 0]));
    const state = {
        scan: null, filter: 'all', showFields: false, rows: [], next: null, anchors: [0],
        picks: new Map(), pickCounts, screen: 'inventory', batch: null, detail: null, job: null, notice: '', ui,
        kinds: new Set(KINDS.filter(kind => saved?.kinds?.includes(kind) ?? true)),
        autoApply: saved?.autoApply ?? true,
    };
    if (!state.kinds.size) KINDS.forEach(kind => state.kinds.add(kind));
    const actions = {};
    let stopped = false;
    let resultRoot;
    const refresh = () => { if (!stopped) pages.invalidate(PAGE); };
    // Coalesces frequent progress into at most one page update per interval, keeping the last one.
    let lastRefresh = 0;
    let trailing = null;
    const refreshSoon = () => {
        const wait = lastRefresh + REFRESH_MS - Date.now();
        if (wait > 0) {
            trailing ??= setTimeout(() => {
                trailing = null;
                lastRefresh = Date.now();
                refresh();
            }, wait);
            return;
        }
        lastRefresh = Date.now();
        refresh();
    };
    const render = () => makeView(state, actions);
    const savePreferences = () => storage?.set(PREFERENCES, {
        kinds: [...state.kinds], autoApply: state.autoApply,
    }).catch(() => {});

    function register(name, handler, screen = 'inventory') {
        actions[name] = pages.registerAction(name, async request => {
            if (name === 'cancel' || (!state.job && state.screen === screen)) await handler(request);
            return render();
        });
    }

    function launch(type, label, work, cancellable = true) {
        state.notice = '';
        const job = { label, type, cancelled: false, cancellable };
        state.job = job;
        job.finished = yieldToHost().then(async () => {
            if (job.cancelled) return;
            try { await work(job); }
            catch (error) { if (!job.cancelled) state.notice = String(error?.message ?? error); }
            // Lookups still in flight after a failure check this and stop taking request slots.
            finally { job.cancelled = true; }
        }).finally(() => {
            if (state.job === job) {
                state.job = null;
                refresh();
            }
        });
    }

    async function takeBatch() {
        const previous = state.batch;
        state.batch = null;
        await previous?.store?.close();
    }

    function clearPicks() {
        state.picks.clear();
        for (const scope of scopes) pickCounts[scope] = 0;
    }

    function setPick(row, picked) {
        const previous = state.picks.get(row.track.id);
        if (previous) {
            for (const scope of reportScopes(previous.track)) {
                if (lookupKinds(previous.track, scope).length) pickCounts[scope]--;
            }
        }
        if (picked && fillKinds(row.track).length) {
            state.picks.set(row.track.id, row);
            for (const scope of reportScopes(row.track)) {
                if (lookupKinds(row.track, scope).length) pickCounts[scope]++;
            }
        } else state.picks.delete(row.track.id);
    }

    async function readInventory(filter, anchors, job) {
        const page = await state.scan.page(filter, anchors.at(-1), PAGE_SIZE, { cancelled: () => job?.cancelled });
        if (!job?.cancelled) Object.assign(state, { filter, anchors, rows: page.rows, next: page.next });
    }

    function runScan(restart) {
        launch('scan', '正在扫描本地曲库', async job => {
            if (restart || !state.scan) {
                const previous = state.scan;
                resultRoot ??= await prepareResultRoot(dataRoot);
                state.scan = await LibraryScan.create(resultRoot);
                state.scan.kinds = new Set(state.kinds);
                clearPicks();
                Object.assign(state, { filter: 'all', rows: [], next: null, anchors: [0] });
                await previous?.close();
                await takeBatch();
            }
            const scan = state.scan;
            const kinds = [...scan.kinds];
            const request = after => {
                const page = library.enrichment.scan(after, { kinds });
                page.catch(() => {});
                return page;
            };
            let lastRefresh = 0;
            try {
                // The host checks the next page while this one is indexed.
                let pending = scan.complete ? null : request(scan.after);
                while (pending && !job.cancelled) {
                    const page = await pending;
                    if (job.cancelled) break;
                    pending = page.next === null ? null : request(page.next);
                    await scan.append({ ...page, tracks: page.tracks.map(track => maskTrack(track, scan.kinds)) });
                    if (Date.now() - lastRefresh >= 280) {
                        lastRefresh = Date.now();
                        // Show the first findings while the rest of the library is checked.
                        if (state.anchors.length === 1 && state.rows.length < PAGE_SIZE) {
                            await readInventory(state.filter, state.anchors, job);
                        }
                        refresh();
                    }
                }
            } finally {
                await readInventory(state.filter, state.anchors);
                if (job.cancelled) state.notice = '扫描已暂停，可以先处理已有结果。';
            }
        });
    }

    register('scan', () => runScan(true));
    register('scan-resume', () => { if (state.scan && !state.scan.complete) runScan(false); });
    register('cancel', () => {
        if (state.job?.cancellable) state.job.cancelled = true;
    });
    register('scan-kind', ({ data }) => {
        if (!KINDS.includes(data)) return;
        if (state.kinds.has(data)) {
            if (state.kinds.size > 1) state.kinds.delete(data);
        } else state.kinds.add(data);
        savePreferences();
    });
    const toggleAuto = () => {
        state.autoApply = !state.autoApply;
        savePreferences();
    };
    register('auto-apply', toggleAuto);
    register('batch-auto-apply', toggleAuto, 'batch');
    register('fields', () => { state.showFields = !state.showFields; });
    register('filter', ({ data }) => {
        if (!state.scan || !Object.hasOwn(LABELS, data) || data === state.filter) return;
        launch('page', '正在打开筛选结果', job => readInventory(data, [0], job));
    });
    register('turn', ({ data }) => {
        if (!state.scan) return;
        const anchors = data === 'next' && state.next !== null ? [...state.anchors, state.next]
            : data === 'previous' && state.anchors.length > 1 ? state.anchors.slice(0, -1) : null;
        if (anchors) launch('page', '正在加载曲目', job => readInventory(state.filter, anchors, job));
    });
    register('pick', ({ data }) => {
        const row = state.rows.find(row => row.track.id === data);
        if (row && lookupKinds(row.track, state.filter).length) setPick(row, !state.picks.has(data));
    });
    register('pick-page', () => {
        const eligible = state.rows.filter(row => lookupKinds(row.track, state.filter).length);
        const picked = eligible.some(row => !state.picks.has(row.track.id));
        for (const row of eligible) setPick(row, picked);
    });
    register('clear', clearPicks);

    const byScore = (a, b) => b.score - a.score || a.sourceOrder - b.sourceOrder || a.resultOrder - b.resultOrder;

    // What a deferred source could still add: kinds or fields no faster source settled.
    function unsettled(track, provider, kinds, results, scope, threshold) {
        return kinds.filter(kind => provider.kinds.includes(kind)).flatMap(kind => {
            const good = results[kind].matches.filter(candidate => candidate.score >= threshold);
            if (kind !== 'tags') return good.length ? [] : [kind];
            const covered = new Set(good.flatMap(candidate => fieldsFor(track, candidate, scope).map(([field]) => field)));
            return wantedFields(track, scope).filter(field => provider.fields.includes(field) && !covered.has(field));
        });
    }

    async function lookup(track, query, kinds, results, job, update, scope, threshold = null) {
        for (const kind of kinds) results[kind] = { matches: [], failures: [] };
        if (!query.title) return;
        const cancelled = () => job.cancelled;
        const ask = async (provider, options) => {
            const supported = kinds.filter(kind => provider.kinds.includes(kind));
            let groups, failure;
            try { groups = await provider.lookup(track, query, supported, scope, cancelled, options); }
            catch (error) { failure = `${provider.title} · ${String(error?.message ?? error).slice(0, 72)}`; }
            if (job.cancelled) return;
            for (const kind of supported) {
                if (failure) results[kind].failures.push(failure);
                else results[kind].matches = [...results[kind].matches, ...groups[kind]].sort(byScore);
            }
            update?.();
        };
        const relevant = providers.filter(provider => kinds.some(kind => provider.kinds.includes(kind)));
        await Promise.all(relevant.filter(provider => threshold === null || !provider.deferred).map(provider => ask(provider)));
        if (threshold === null || job.cancelled) return;
        await Promise.all(relevant.filter(provider => provider.deferred).map(provider => {
            const needs = unsettled(track, provider, kinds, results, scope, threshold);
            return needs.length && ask(provider, { albumOnly: needs.every(need => ALBUM_NEEDS.has(need)) });
        }));
    }

    async function lookupItem({ position, track }, batch, job, auto) {
        const { scope } = batch;
        const kinds = lookupKinds(track, scope);
        const item = { position, track, kinds, query: defaultQuery(track), searched: kinds, results: emptyResults() };
        try {
            await lookup(track, item.query, kinds, item.results, auto ? never : job, null, scope,
                auto ? AUTO_SCORE : SETTLED_SCORE);
            return auto ? await writeItem(batch, item, AUTO_SCORE) : item;
        } catch (error) {
            return { ...item, quickResult: { status: 'failed', applied: [], message: String(error?.message ?? error).slice(0, 200) } };
        }
    }

    // Returns the next scan rows to match, with `track: null` for selected rows that no longer qualify.
    async function batchSource(batch, cursor, limit, job) {
        if (batch.selection) {
            const selected = batch.selection.slice(cursor, cursor + limit);
            const tracks = await state.scan.store.positions(selected.map(row => row.position));
            return {
                entries: tracks.map((track, index) => ({ position: selected[index].position,
                    track: lookupKinds(track, batch.scope).length ? track : null, after: cursor + index + 1 })),
                done: cursor + selected.length >= batch.selection.length,
            };
        }
        const { rows, next } = await state.scan.page(batch.scope, cursor, limit, {
            eligible: true, cancelled: () => job.cancelled,
        });
        return { entries: rows.map(({ position, track, after }) => ({ position, track, after })), done: next === null };
    }

    async function commitBatch(batch, entries) {
        const items = entries.filter(entry => entry.item).map((entry, index) =>
            Object.assign(entry.item, { index: batch.count + index }));
        await batch.store.put(batch.count, items);
        for (const item of items) {
            count(batch, item, 1);
            if (Math.floor(item.index / PAGE_SIZE) === batch.page) batch.rows.push(item);
        }
        batch.count += items.length;
        if (batch.selection) batch.target -= entries.length - items.length;
        batch.offset = entries.at(-1).after;
    }

    // A sliding window: a finished track frees its slot at once, so one slow
    // source never holds up the rest. Results commit in order, and a pause lets
    // started tracks finish, so the resume cursor never skips a written file.
    async function findBatch(batch, job) {
        batch.store ??= await ResultStore.create(resultRoot);
        const auto = state.autoApply;
        const window = [];
        let cursor = batch.offset;
        let exhausted = false;
        const searching = () => window.filter(entry => !entry.settled);
        try {
            while (!job.cancelled || (auto && window.length)) {
                while (!job.cancelled && !exhausted && searching().length < LOOKUP_CONCURRENCY && window.length < LOOKUP_WINDOW) {
                    const limit = Math.min(LOOKUP_CONCURRENCY - searching().length, LOOKUP_WINDOW - window.length);
                    const { entries, done } = await batchSource(batch, cursor, limit, job);
                    if (job.cancelled) break;
                    exhausted = done || !entries.length;
                    for (const entry of entries) {
                        cursor = entry.after;
                        if (entry.track) {
                            entry.promise = lookupItem(entry, batch, job, auto).then(item => {
                                entry.item = item;
                                entry.settled = true;
                            });
                        } else entry.settled = true;
                        window.push(entry);
                    }
                }
                if (job.cancelled && !auto) break;
                const finished = [];
                while (window[0]?.settled) finished.push(window.shift());
                if (finished.length) await commitBatch(batch, finished);
                if (!window.length && (exhausted || job.cancelled)) {
                    if (!job.cancelled) {
                        batch.target = batch.count;
                        batch.done = true;
                    }
                    break;
                }
                const pending = searching();
                batch.current = pending.map(entry => entry.track.title || '未命名曲目');
                refreshSoon();
                if (!finished.length && pending.length) await Promise.race(pending.map(entry => entry.promise));
            }
        } finally {
            // Automatic writes already started must settle before another action can use the scan.
            if (auto) await Promise.all(window.map(entry => entry.promise));
        }
        if (job.cancelled) state.notice = auto ? '查找已暂停。已写入的内容会保留。'
            : '查找已暂停。可以复核已有候选，或继续查找。';
    }

    function runBatch(previous) {
        const batch = state.batch;
        launch('batch', state.autoApply ? '正在补全' : '正在匹配', async job => {
            await previous;
            try { await findBatch(batch, job); }
            finally {
                batch.current = [];
                refresh();
            }
        });
    }

    register('batch-start', ({ data }) => {
        const scope = state.filter;
        const selection = data === 'all' ? null : [...state.picks.values()]
            .filter(row => lookupKinds(row.track, scope).length).sort((a, b) => a.position - b.position);
        const target = selection?.length ?? state.scan?.scopes[scope].eligible;
        if (!target) return;
        const previous = takeBatch();
        state.batch = { scope, selection, offset: 0, store: null, done: false, target,
            count: 0, matched: 0, unmatched: 0, queued: 0, resolved: 0, failed: 0, ready: 0, sourceReady: 0,
            applyRun: null, quickRun: null, current: [], page: 0, rows: [] };
        state.screen = 'batch';
        runBatch(previous);
    });
    register('batch-resume', () => { if (!state.batch.done) runBatch(); }, 'batch');
    register('batch-page', ({ data }) => {
        const batch = state.batch;
        const start = data * PAGE_SIZE;
        if (!batch.store || !Number.isInteger(data) || data < 0 || start >= batch.count) return;
        launch('page', '正在加载结果', async job => {
            const rows = await batch.store.range(start, Math.min(PAGE_SIZE, batch.count - start));
            if (!job.cancelled) Object.assign(batch, { rows, page: data });
        });
    }, 'batch');
    register('batch-open', () => {
        if (state.batch) {
            state.screen = 'batch';
            state.notice = '';
        }
    });
    register('inventory-open', () => {
        state.screen = 'inventory';
        state.notice = '';
    }, 'batch');
    register('review', ({ data }) => openDetail(data, 'inventory'));
    register('batch-review', ({ data }) => openDetail(data, 'batch'), 'batch');
    register('review-next', ({ data }) => openDetail(data, state.detail.returnTo), 'detail');

    // Small artwork for the cover candidates, loaded beside the page without blocking actions.
    function loadThumbs(detail) {
        if (detail.kind !== 'cover') return;
        const covers = [...new Set(candidatesFor(detail.track, 'cover', detail.results.cover, detail.scope)
            .slice(0, THUMBNAILS).map(candidate => candidate.cover))].filter(url => url && !detail.thumbs.has(url));
        for (const url of covers) detail.thumbs.set(url, undefined);
        let next = 0;
        const worker = async () => {
            while (next < covers.length && !stopped && state.detail === detail) {
                const url = covers[next++];
                let image = null;
                try { image = (await artwork.previewUrl(url))?.dataUrl ?? null; }
                catch { /* The row keeps its placeholder; the full preview reports the error. */ }
                if (state.detail !== detail) return;
                detail.thumbs.set(url, image);
                refreshSoon();
            }
        };
        for (let index = 0; index < Math.min(THUMBNAIL_LOADS, covers.length); index++) worker();
    }

    function openDetail(id, from) {
        const item = from === 'batch' ? state.batch.rows.find(item => item.track.id === id) : null;
        const row = item ?? (from === 'inventory' ? state.rows.find(row => row.track.id === id) : null);
        if (!row || Object.keys(state.detail?.draft ?? {}).length) return;
        const { track, position } = row;
        const kinds = fillKinds(track);
        if (!kinds.length) return;
        const scope = from === 'batch' ? state.batch.scope : state.filter;
        const results = item ? structuredClone(item.results) : emptyResults();
        const preferred = lookupKinds(track, scope)[0] ?? kinds[0];
        const kind = candidatesFor(track, preferred, results[preferred], scope).length ? preferred
            : kinds.find(kind => candidatesFor(track, kind, results[kind], scope).length) ?? preferred;
        const sourceRows = from === 'batch' ? state.batch.rows : state.rows;
        const following = sourceRows.slice(sourceRows.indexOf(row) + 1)
            .find(next => lookupKinds(next.track, scope).length);
        state.detail = { track, position, kind, scope, query: item?.query ?? defaultQuery(track), results,
            preview: null, draft: {}, embeddedLyrics, editQuery: false, returnTo: from, nextId: following?.track.id,
            searched: new Set(item?.searched), item, thumbs: new Map() };
        state.screen = 'detail';
        state.notice = '';
        loadThumbs(state.detail);
        // Straight to candidates: a track opened from the list starts its lookup at once.
        if (!item && searchable(state.detail, kind)) search(state.detail, state.detail.query);
    }

    register('detail-back', () => {
        const { returnTo, draft } = state.detail;
        if (Object.keys(draft).length) return;
        if (returnTo === 'inventory') {
            launch('page', '正在更新扫描结果', async job => {
                let anchors = state.anchors;
                await readInventory(state.filter, anchors, job);
                while (!job.cancelled && !state.rows.length && anchors.length > 1) {
                    anchors = anchors.slice(0, -1);
                    await readInventory(state.filter, anchors, job);
                }
                if (!job.cancelled) {
                    state.screen = returnTo;
                    state.detail = null;
                }
            });
        } else {
            state.screen = returnTo;
            state.detail = null;
            state.notice = '';
        }
    }, 'detail');
    register('kind', ({ data }) => {
        const detail = state.detail;
        if (!fillKinds(detail.track).includes(data)) return;
        Object.assign(detail, { kind: data, preview: null });
        state.notice = '';
        loadThumbs(detail);
        if (!detail.searched.has(data) && searchable(detail, data)) search(detail, detail.query);
    }, 'detail');
    register('edit-query', () => { state.detail.editQuery = !state.detail.editQuery; }, 'detail');

    // A field filter limits tag lookups to that field; covers and lyrics stay open.
    function searchable(detail, kind) {
        return fillKinds(detail.track).includes(kind) && (kind !== 'tags' || lookupKinds(detail.track, detail.scope).length > 0);
    }

    function search(detail, query) {
        const { kind, scope } = detail;
        launch('search', `正在查找${LABELS[kind]}`, async job => {
            const changed = query.title !== detail.query.title || query.artist !== detail.query.artist;
            const previous = { query: detail.query, results: detail.results, searched: detail.searched };
            const results = changed ? emptyResults() : { ...detail.results };
            const searched = changed ? new Set() : new Set(detail.searched);
            searched.add(kind);
            Object.assign(detail, { query, results, searched, preview: null, editQuery: false });
            await lookup(detail.track, query, [kind], results, job, refreshSoon, scope);
            if (job.cancelled) Object.assign(detail, previous);
            else {
                await saveBatchItem(detail);
                loadThumbs(detail);
            }
        });
    }

    register('search', ({ fields }) => {
        const detail = state.detail;
        const query = detail.editQuery
            ? { title: (fields?.title ?? detail.query.title).trim().slice(0, 256),
                artist: (fields?.artist ?? detail.query.artist).trim().slice(0, 256) } : detail.query;
        if (!query.title) {
            state.notice = '请输入用来匹配的曲名。';
            detail.editQuery = true;
            return;
        }
        search(detail, query);
    }, 'detail');

    async function candidateValue(track, kind, candidate, scope) {
        if (kind === 'cover') return candidate.cover;
        if (kind === 'tags') return fieldsFor(track, candidate, scope);
        const value = await readLyrics(candidate);
        if (!value.instrumental && !value.syncedLyrics && !value.plainLyrics && !value.karaokeLyrics) {
            throw new Error('这个来源未返回可用歌词。');
        }
        return value;
    }

    register('candidate', ({ data }) => {
        const detail = state.detail;
        const { track, kind, results, scope } = detail;
        const candidate = candidatesFor(track, kind, results[kind], scope)[data];
        if (!candidate) return;
        detail.preview = null;
        launch('preview', '正在读取候选', async job => {
            let value;
            if (kind === 'cover') {
                const thumb = detail.thumbs.get(candidate.cover);
                value = thumb ? { dataUrl: thumb } : await artwork.previewUrl(candidate.cover);
                if (!value?.dataUrl) throw new Error('这张封面无法预览，可以换一个候选。');
            } else value = await candidateValue(track, kind, candidate, scope);
            if (!job.cancelled) detail.preview = { candidate, value, selected: kind === 'tags' ? new Set(value.map(([field]) => field)) : null };
        });
    }, 'detail');
    register('candidate-apply', ({ data }) => {
        const detail = state.detail;
        const { track, kind, results, scope } = detail;
        const candidate = candidatesFor(track, kind, results[kind], scope)[data];
        if (!candidate) return;
        launch('apply', '正在写入', async () => {
            const value = await candidateValue(track, kind, candidate, scope);
            await applyDraft(detail, { [kind]: draftEntry(track, kind, value, candidate.source) });
        }, false);
    }, 'detail');
    register('preview-field', ({ data }) => {
        const preview = state.detail.preview;
        if (!preview?.selected || !preview.value.some(([field]) => field === data)) return;
        if (!preview.selected.delete(data)) preview.selected.add(data);
    }, 'detail');
    register('close-preview', () => { state.detail.preview = null; }, 'detail');

    function count(batch, item, sign) {
        batch[batchDisposition(item, batch.scope)] += sign;
        batch.ready += sign * Number(applicable(batch, item));
        batch.sourceReady += sign * Number(sourceReady(batch, item));
    }

    function applicable(batch, item) {
        return (!item.quickResult || item.quickResult.status === 'failed')
            && Object.keys(quickPlan(item, item.track, batch.scope, AUTO_SCORE)).length > 0;
    }

    function sourceReady(batch, item) {
        return (!item.quickResult?.sourceOrder || item.quickResult.status === 'failed')
            && Object.keys(sourceOrderPlan(item, item.track, batch.scope, embeddedLyrics)).length > 0;
    }

    async function updateBatchItem(batch, previous, item) {
        await batch.store.put(item.index, [item]);
        count(batch, previous, -1);
        count(batch, item, 1);
        if (Math.floor(item.index / PAGE_SIZE) === batch.page) batch.rows[item.index % PAGE_SIZE] = item;
    }

    async function saveBatchItem(detail) {
        if (!detail.item) return;
        const item = { ...detail.item, track: detail.track, query: detail.query, results: detail.results,
            searched: [...detail.searched], quickResult: null };
        await updateBatchItem(state.batch, detail.item, item);
        detail.item = item;
    }

    async function updateScanTrack(position, previous, track) {
        await state.scan.update(position, previous, track);
        const row = state.rows.find(row => row.position === position);
        if (row) row.track = track;
        if (state.picks.has(track.id)) setPick({ position, track }, true);
    }

    async function recordWrite(detail, changes) {
        const previous = detail.track;
        const track = { ...previous, ...changes };
        await updateScanTrack(detail.position, previous, track);
        detail.track = track;
        await saveBatchItem(detail);
    }

    function fileChanges(track, wrote) {
        const tags = wrote.fields.filter(field => field !== 'Lyrics');
        const lyrics = wrote.fields.includes('Lyrics');
        return wrote.queued ? {
            pendingCover: track.pendingCover || wrote.cover,
            pendingLyrics: track.pendingLyrics || lyrics,
            pendingTags: [...(track.pendingTags ?? []), ...tags],
        } : {
            missingCover: track.missingCover && !wrote.cover,
            missingLyrics: track.missingLyrics && !lyrics,
            missingTags: track.missingTags.filter(tag => !tags.includes(tag)),
        };
    }

    async function firstLyrics(candidates, job) {
        let message = '';
        for (const candidate of candidates.slice(0, 3)) {
            if (job?.cancelled) break;
            try {
                const value = await readLyrics(candidate, () => job?.cancelled);
                if (!value.instrumental && (value.syncedLyrics || value.plainLyrics || value.karaokeLyrics)) return { value };
                message = '歌词候选没有可写入的文本';
            } catch (error) {
                message = '歌词读取失败 · ' + String(error?.message ?? error);
            }
        }
        return { message };
    }

    // A manual source-order write can pause until the host starts saving the file.
    async function writeItem(batch, item, threshold, job) {
        const [track] = await state.scan.store.range(item.position, 1);
        if (job?.cancelled) return null;
        const plan = threshold === null ? sourceOrderPlan(item, track, batch.scope, embeddedLyrics)
            : quickPlan(item, track, batch.scope, threshold);
        if (!Object.keys(plan).length) return { ...item, track };
        const messages = [];
        const applied = [];
        let changes = {};
        let queued = false;
        try {
            let lyricsValue = null;
            if (plan.lyrics) {
                const found = await firstLyrics(plan.lyrics, job);
                lyricsValue = found.value ?? null;
                if (found.message) messages.push(found.message);
            }
            if (job?.cancelled) return null;
            const embed = lyricsValue && embeddedLyrics && track.fileTagsWritable;
            const change = {};
            if (plan.tags) change.tags = plan.tags;
            if (plan.coverUrl) change.coverUrl = plan.coverUrl;
            if (embed) change.lyrics = lyricsValue;
            if (Object.keys(change).length) {
                const wrote = await library.enrichment.fillTags(track.id, change);
                if (wrote.cover || wrote.fields.length) {
                    changes = fileChanges(track, wrote);
                    queued = wrote.queued;
                    if (wrote.fields.some(field => field !== 'Lyrics')) applied.push(LABELS.tags);
                    if (wrote.cover) applied.push(LABELS.cover);
                    if (wrote.fields.includes('Lyrics')) applied.push(LABELS.lyrics);
                }
                if (wrote.originalSyncError) messages.push(wrote.originalSyncError);
            }
            if (lyricsValue && !embed) {
                await lyrics.fillMissing(track.id, lyricsValue);
                changes.missingLyrics = false;
                applied.push(LABELS.lyrics);
            }
        } catch (error) {
            messages.push(String(error?.message ?? error));
        }
        const current = applied.length ? { ...track, ...changes } : track;
        if (applied.length) await updateScanTrack(item.position, track, current);
        const status = applied.length ? (queued ? 'queued' : 'written') : messages.length ? 'failed' : 'skipped';
        return { ...item, track: current,
            quickResult: { status, applied, sourceOrder: threshold === null, message: messages.join(' · ').slice(0, 200) } };
    }

    register('batch-apply', ({ data }) => {
        const batch = state.batch;
        const item = batch.rows.find(item => item.track.id === data);
        if (!item) return;
        launch('apply', '正在写入', async () => {
            const written = await writeItem(batch, item, 0);
            await updateBatchItem(batch, item, written);
        }, false);
    }, 'batch');

    register('apply-ready', () => {
        const batch = state.batch;
        if (!batch.ready) return;
        if (!batch.applyRun || batch.applyRun.finished) batch.applyRun = { offset: 0, finished: false };
        const run = batch.applyRun;
        launch('apply-ready', '正在写入', async job => {
            let lastRefresh = 0;
            while (!job.cancelled && run.offset < batch.count) {
                const items = await batch.store.range(run.offset, Math.min(PAGE_SIZE, batch.count - run.offset));
                for (const item of items) {
                    if (job.cancelled) break;
                    if (applicable(batch, item)) {
                        batch.current = [item.track.title || '未命名曲目'];
                        await updateBatchItem(batch, item, await writeItem(batch, item, AUTO_SCORE));
                        if (Date.now() - lastRefresh >= 250) {
                            refresh();
                            lastRefresh = Date.now();
                        }
                    }
                    run.offset++;
                }
                await yieldToHost();
            }
            batch.current = [];
            run.finished = run.offset >= batch.count;
            if (!run.finished) state.notice = '已暂停。已写入的内容会保留。';
        });
    }, 'batch');

    register('quick-write', () => {
        const batch = state.batch;
        if (!batch.done || !batch.sourceReady) return;
        if (!batch.quickRun || batch.quickRun.finished) {
            batch.quickRun = { offset: 0, total: batch.sourceReady, written: 0, queued: 0, failed: 0, skipped: 0, finished: false };
        }
        const run = batch.quickRun;
        run.handled ??= new Set();
        launch('quick-write', '正在一键写入', async job => {
            const working = new Map();
            const tasks = new Set();
            let cursor = run.offset;
            let buffered = [];
            let resumeAt = Infinity;
            let failure;
            // Lyrics downloads and cover fetches overlap; the host still serializes the file writes.
            try {
                while (!job.cancelled && !failure) {
                    while (tasks.size < QUICK_CONCURRENCY && cursor < batch.count && !job.cancelled && !failure) {
                        if (!buffered.length) buffered = await batch.store.range(cursor, Math.min(PAGE_SIZE, batch.count - cursor));
                        if (job.cancelled || failure) break;
                        const item = buffered.shift();
                        cursor++;
                        if (run.handled.has(item.index) || !sourceReady(batch, item)) continue;
                        working.set(item.index, item.track.title || '未命名曲目');
                        const task = writeItem(batch, item, null, job).then(async written => {
                            if (written === null) {
                                resumeAt = Math.min(resumeAt, item.index);
                                return;
                            }
                            await updateBatchItem(batch, item, written);
                            run[written.quickResult?.status ?? 'skipped']++;
                            run.handled.add(item.index);
                        }).catch(error => {
                            resumeAt = Math.min(resumeAt, item.index);
                            failure ??= error;
                        }).finally(() => {
                            working.delete(item.index);
                            tasks.delete(task);
                        });
                        tasks.add(task);
                    }
                    batch.current = [...working.values()];
                    refreshSoon();
                    if (!tasks.size) break;
                    await Promise.race(tasks);
                }
            } finally {
                // Never leave a file write running unseen. Its result still lands in the batch.
                await Promise.allSettled(tasks);
                batch.current = [];
                run.offset = Math.min(cursor, resumeAt);
                run.finished = run.offset >= batch.count;
                for (const index of run.handled) {
                    if (index < run.offset) run.handled.delete(index);
                }
            }
            if (failure) throw failure;
            state.notice = run.finished ? '一键写入处理完成。可逐首复核剩余缺项。' : '已暂停。当前文件的写入结果已保留。';
        });
    }, 'batch');

    register('stage', () => {
        const detail = state.detail;
        const { track, kind, preview } = detail;
        if (!preview || (kind === 'tags' && !preview.selected.size)) return;
        const value = kind === 'tags' ? preview.value.filter(([field]) => preview.selected.has(field))
            : kind === 'cover' ? preview.candidate.cover : preview.value;
        detail.preview = null;
        launch('apply', '正在写入', () =>
            applyDraft(detail, { [kind]: draftEntry(track, kind, value, preview.candidate.source) }), false);
    }, 'detail');

    function draftEntry(track, kind, value, source) {
        return { value, source,
            file: kind !== 'lyrics' || (embeddedLyrics && track.fileTagsWritable && !value.instrumental) };
    }

    async function applyDraft(detail, draft) {
        const { track, kind } = detail;
        const change = {};
        if (draft.tags) change.tags = draft.tags.value;
        if (draft.cover) change.coverUrl = draft.cover.value;
        if (draft.lyrics?.file) change.lyrics = draft.lyrics.value;
        const notices = [];
        if (Object.keys(change).length) {
            const wrote = await library.enrichment.fillTags(track.id, change);
            if (wrote.cover || wrote.fields.length) {
                await recordWrite(detail, fileChanges(track, wrote));
                notices.push(wrote.queued ? '文件正被占用，已排队写入。' : '已写入。');
            } else notices.push('文件没有新增写入。');
            if (wrote.originalSyncError) notices.push(wrote.originalSyncError);
        }
        if (draft.lyrics && !draft.lyrics.file) {
            const { value } = draft.lyrics;
            try { await lyrics.fillMissing(track.id, value); }
            catch (error) {
                throw new Error([...notices, String(error?.message ?? error)].join(' '));
            }
            await recordWrite(detail, { missingLyrics: false });
            notices.push(value.instrumental ? '已标记为纯音乐。' : '歌词已保存到曲库。');
        }
        state.notice = notices.join(' ');
        const kinds = fillKinds(detail.track);
        if (kinds.length && !kinds.includes(kind)) {
            detail.kind = kinds.find(type => candidatesFor(detail.track, type, detail.results[type], detail.scope).length)
                ?? kinds[0];
            detail.preview = null;
        }
    }

    pages.register(PAGE, { title: TITLE }, render);
    stop = async () => {
        stopped = true;
        clearTimeout(trailing);
        if (state.job) {
            if (state.job.cancellable) state.job.cancelled = true;
            await state.job.finished;
        }
        await Promise.all([takeBatch(), state.scan?.close()]);
    };
}

export function dispose() {
    return stop?.();
}
