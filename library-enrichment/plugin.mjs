import { createProviders } from './providers.mjs';
import { makeView } from './view.mjs';
import { batchDisposition, quickPlan } from './batch.mjs';
import { LibraryScan } from './scan.mjs';
import { ResultStore, prepareResultRoot } from './store.mjs';
import {
    KINDS, LABELS, PAGE_SIZE, TAGS, TITLE, candidatesFor, defaultQuery, emptyResults,
    fieldsFor, fillKinds, lookupKinds, reportScopes,
} from './inventory.mjs';

const PAGE = 'library-enrichment';
const LOOKUP_CONCURRENCY = 3;
const scopes = Object.keys(LABELS);
const yieldToHost = () => new Promise(resolve => setTimeout(resolve, 0));
let stop;

export async function activate({ library, lyrics, artwork, network, pages, dataRoot, hostInvoke }) {
    const host = await hostInvoke?.('host.describe');
    const embeddedLyrics = host?.features?.includes('library.enrichment.embeddedLyrics') ?? false;
    const { providers, readLyrics } = createProviders(network);
    const pickCounts = Object.fromEntries(scopes.map(scope => [scope, 0]));
    const state = {
        scan: null, filter: 'all', showFields: false, rows: [], next: null, anchors: [0],
        picks: new Map(), pickCounts, screen: 'inventory', batch: null, detail: null, job: null, notice: '',
    };
    const actions = {};
    let stopped = false;
    let resultRoot;
    const refresh = () => { if (!stopped) pages.invalidate(PAGE); };
    const render = () => makeView(state, actions);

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
        launch('scan', '正在扫描整个本地曲库', async job => {
            if (restart || !state.scan) {
                const previous = state.scan;
                resultRoot ??= await prepareResultRoot(dataRoot);
                state.scan = await LibraryScan.create(resultRoot);
                clearPicks();
                Object.assign(state, { filter: 'all', rows: [], next: null, anchors: [0] });
                await previous?.close();
                await takeBatch();
            }
            const scan = state.scan;
            let lastRefresh = 0;
            try {
                while (!scan.complete && !job.cancelled) {
                    const page = await library.enrichment.scan(scan.after);
                    if (job.cancelled) break;
                    await scan.append(page);
                    if (Date.now() - lastRefresh >= 280) {
                        lastRefresh = Date.now();
                        refresh();
                    }
                    await yieldToHost();
                }
            } finally {
                await readInventory(state.filter, state.anchors);
                if (job.cancelled) state.notice = '扫描已暂停。可以查看已有结果，或从断点继续。';
            }
        });
    }

    register('scan', () => runScan(true));
    register('scan-resume', () => { if (state.scan && !state.scan.complete) runScan(false); });
    register('cancel', () => {
        if (state.job?.cancellable) state.job.cancelled = true;
    });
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

    async function lookup(track, query, kinds, results, job, update, scope) {
        for (const kind of kinds) results[kind] = { matches: [], failures: [] };
        if (!query.title) return;
        for (const provider of providers) {
            if (job.cancelled) return;
            const supported = kinds.filter(kind => provider.kinds.includes(kind));
            if (!supported.length) continue;
            let groups, failure;
            try { groups = await provider.lookup(track, query, supported, scope); }
            catch (error) { failure = `${provider.title} · ${String(error?.message ?? error).slice(0, 72)}`; }
            if (job.cancelled) return;
            for (const kind of supported) {
                if (failure) results[kind].failures.push(failure);
                else results[kind].matches = [...results[kind].matches, ...groups[kind]].sort((a, b) => b.score - a.score);
            }
            update?.();
            await yieldToHost();
        }
    }

    async function findBatch(batch, job) {
        batch.store ??= await ResultStore.create(resultRoot);
        while (!job.cancelled && !batch.done) {
            const { selection, offset, scope } = batch;
            const selected = selection?.slice(offset, offset + LOOKUP_CONCURRENCY);
            const rows = selected
                ? (await state.scan.store.positions(selected.map(row => row.position)))
                    .map((track, index) => ({ position: selected[index].position, track }))
                    .filter(row => lookupKinds(row.track, scope).length)
                : (await state.scan.page(scope, offset, LOOKUP_CONCURRENCY, {
                    eligible: true, cancelled: () => job.cancelled,
                })).rows;
            if (job.cancelled) break;
            if (!rows.length && selected?.length) {
                batch.target -= selected.length;
                batch.offset += selected.length;
                continue;
            }
            if (!rows.length) {
                batch.target = batch.count;
                batch.done = true;
                break;
            }
            batch.current = rows.map(row => row.track.title || '未命名曲目');
            refresh();
            const items = await Promise.all(rows.map(async ({ position, track }, index) => {
                const kinds = lookupKinds(track, scope);
                const item = { index: batch.count + index, position, track, kinds, query: defaultQuery(track),
                    searched: kinds, results: emptyResults() };
                await lookup(track, item.query, kinds, item.results, job, null, scope);
                return item;
            }));
            if (job.cancelled) break;
            await batch.store.put(batch.count, items);
            for (const item of items) {
                batch[batchDisposition(item, scope)]++;
                batch.ready += Number(quickReady(batch, item));
                if (Math.floor(item.index / PAGE_SIZE) === batch.page) batch.rows.push(item);
            }
            batch.count += items.length;
            if (selected) batch.target -= selected.length - rows.length;
            batch.offset = selected ? offset + selected.length : rows.at(-1).after;
            batch.done = batch.count >= batch.target;
            refresh();
            await yieldToHost();
        }
        if (job.cancelled) state.notice = '查找已暂停。可以复核已有候选，或继续查找。';
    }

    function runBatch(previous) {
        const batch = state.batch;
        launch('batch', '正在查找在线候选', async job => {
            await previous;
            try { await findBatch(batch, job); }
            finally { batch.current = []; }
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
            count: 0, matched: 0, unmatched: 0, queued: 0, resolved: 0, ready: 0, quickRun: null, current: [], page: 0, rows: [] };
        state.screen = 'batch';
        runBatch(previous);
    });
    register('batch-resume', () => { if (!state.batch.done) runBatch(); }, 'batch');
    register('batch-page', ({ data }) => {
        const batch = state.batch;
        const start = data * PAGE_SIZE;
        if (!batch.store || !Number.isInteger(data) || data < 0 || start >= batch.count) return;
        launch('page', '正在加载匹配结果', async job => {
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
            searched: new Set(item?.searched), item };
        state.screen = 'detail';
        state.notice = '';
    }

    register('detail-back', () => {
        const { returnTo, draft } = state.detail;
        if (Object.keys(draft).length) return;
        if (returnTo === 'inventory') {
            launch('page', '正在更新曲库扫描结果', async job => {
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
        if (fillKinds(detail.track).includes(data)) Object.assign(detail, { kind: data, preview: null });
        state.notice = '';
    }, 'detail');
    register('edit-query', () => { state.detail.editQuery = !state.detail.editQuery; }, 'detail');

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
        const { kind, scope } = detail;
        launch('search', `正在查找${LABELS[kind]}`, async job => {
            const changed = query.title !== detail.query.title || query.artist !== detail.query.artist;
            const previous = { query: detail.query, results: detail.results, searched: detail.searched };
            const results = changed ? emptyResults() : { ...detail.results };
            const searched = changed ? new Set() : new Set(detail.searched);
            searched.add(kind);
            Object.assign(detail, { query, results, searched, preview: null, editQuery: false });
            await lookup(detail.track, query, [kind], results, job, refresh, scope);
            if (job.cancelled) Object.assign(detail, previous);
            else await saveBatchItem(detail);
        });
    }, 'detail');

    register('candidate', ({ data }) => {
        const detail = state.detail;
        const { track, kind, results, scope } = detail;
        const candidate = candidatesFor(track, kind, results[kind], scope)[data];
        if (!candidate) return;
        detail.preview = null;
        launch('preview', '正在读取候选', async job => {
            let value;
            if (kind === 'cover') {
                value = await artwork.previewUrl(candidate.cover);
                if (!value?.dataUrl) throw new Error('这张封面无法预览，可以换一个候选。');
            } else if (kind === 'lyrics') {
                value = await readLyrics(candidate);
                if (!value.instrumental && !value.syncedLyrics && !value.plainLyrics && !value.karaokeLyrics) {
                    throw new Error('这个来源未返回可用歌词。');
                }
            } else value = fieldsFor(track, candidate, scope);
            if (!job.cancelled) detail.preview = { candidate, value, selected: kind === 'tags' ? new Set(value.map(([field]) => field)) : null };
        });
    }, 'detail');
    register('preview-field', ({ data }) => {
        const preview = state.detail.preview;
        if (!preview?.selected || !preview.value.some(([field]) => field === data)) return;
        if (!preview.selected.delete(data)) preview.selected.add(data);
    }, 'detail');
    register('close-preview', () => { state.detail.preview = null; }, 'detail');

    function quickReady(batch, item) {
        return (!item.quickResult || item.quickResult.status === 'failed')
            && Object.keys(quickPlan(item, item.track, batch.scope, embeddedLyrics)).length > 0;
    }

    async function updateBatchItem(batch, previous, item) {
        await batch.store.put(item.index, [item]);
        batch[batchDisposition(previous, batch.scope)]--;
        batch[batchDisposition(item, batch.scope)]++;
        batch.ready += Number(quickReady(batch, item)) - Number(quickReady(batch, previous));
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

    async function writeQuickItem(batch, item, job) {
        const [track] = await state.scan.store.range(item.position, 1);
        const plan = quickPlan(item, track, batch.scope, embeddedLyrics);
        let message = '';
        let wrote;
        try {
            if (plan.lyrics) {
                const candidates = plan.lyrics;
                delete plan.lyrics;
                for (const candidate of candidates.slice(0, 3)) {
                    if (job.cancelled) return null;
                    try {
                        const value = await readLyrics(candidate);
                        if (value.instrumental || !(value.syncedLyrics || value.plainLyrics || value.karaokeLyrics)) {
                            message = '歌词候选没有可写入的文本';
                            continue;
                        }
                        plan.lyrics = value;
                        message = '';
                        break;
                    } catch (error) {
                        message = '歌词读取失败 · ' + String(error?.message ?? error);
                    }
                }
            }
            if (job.cancelled) return null;
            if (Object.keys(plan).length) wrote = await library.enrichment.fillTags(track.id, plan);
        } catch (error) {
            message = String(error?.message ?? error);
        }
        const changed = wrote && (wrote.cover || wrote.fields.length);
        const current = changed ? { ...track, ...fileChanges(track, wrote) } : track;
        if (changed) await updateScanTrack(item.position, track, current);
        if (wrote?.originalSyncError) message = [message, wrote.originalSyncError].filter(Boolean).join(' · ');
        const status = changed ? (wrote.queued ? 'queued' : 'written') : message ? 'failed' : 'skipped';
        await updateBatchItem(batch, item, { ...item, track: current, quickResult: { status, message: message.slice(0, 200) } });
        return status;
    }

    register('quick-write', () => {
        const batch = state.batch;
        if (!batch.done || !batch.ready) return;
        if (!batch.quickRun || batch.quickRun.finished) {
            batch.quickRun = { offset: 0, total: batch.ready, written: 0, queued: 0, failed: 0, skipped: 0, finished: false };
        }
        const run = batch.quickRun;
        launch('quick-write', '正在一键写入', async job => {
            let lastRefresh = 0;
            while (!job.cancelled && run.offset < batch.count) {
                const items = await batch.store.range(run.offset, Math.min(PAGE_SIZE, batch.count - run.offset));
                for (const item of items) {
                    if (job.cancelled) break;
                    if (quickReady(batch, item)) {
                        state.batch.current = [item.track.title || '未命名曲目'];
                        const status = await writeQuickItem(batch, item, job);
                        if (status === null) break;
                        run[status]++;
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
            state.notice = run.finished ? '一键写入处理完成。可逐首复核剩余缺项。' : '已暂停。当前文件的写入结果已保留。';
        });
    }, 'batch');

    register('stage', () => {
        const detail = state.detail;
        const { track, kind, preview } = detail;
        if (!preview || (kind === 'tags' && !preview.selected.size)) return;
        const value = kind === 'tags' ? preview.value.filter(([field]) => preview.selected.has(field))
            : kind === 'cover' ? preview.candidate.cover : preview.value;
        detail.draft[kind] = { value, source: preview.candidate.source,
            file: kind !== 'lyrics' || (embeddedLyrics && track.fileTagsWritable && !value.instrumental) };
        detail.preview = null;
        state.notice = '';
    }, 'detail');
    register('discard-stage', ({ data }) => {
        delete state.detail.draft[data];
        state.notice = '';
    }, 'detail');

    register('apply', () => {
        const detail = state.detail;
        const { track, kind, draft } = detail;
        if (!Object.keys(draft).length) return;
        launch('apply', '正在保存所选内容', async () => {
            const change = {};
            if (draft.tags) change.tags = draft.tags.value;
            if (draft.cover) change.coverUrl = draft.cover.value;
            if (draft.lyrics?.file) change.lyrics = draft.lyrics.value;
            const notices = [];
            if (Object.keys(change).length) {
                const wrote = await library.enrichment.fillTags(track.id, change);
                delete draft.tags;
                delete draft.cover;
                if (draft.lyrics?.file) delete draft.lyrics;
                if (wrote.cover || wrote.fields.length) {
                    await recordWrite(detail, fileChanges(track, wrote));
                    notices.push(wrote.queued ? '已加入文件写入队列。文件空闲后会写入，可重新扫描确认。'
                        : '已写入并核验音频文件。');
                } else notices.push('文件没有新增写入。重新扫描可核对最新缺项。');
                if (wrote.originalSyncError) notices.push(wrote.originalSyncError);
                state.notice = notices.join(' ');
            }
            if (draft.lyrics) {
                const { value } = draft.lyrics;
                try { await lyrics.fillMissing(track.id, value); }
                catch (error) {
                    throw new Error([...notices, String(error?.message ?? error)].join(' '));
                }
                delete draft.lyrics;
                await recordWrite(detail, { missingLyrics: false });
                notices.push(value.instrumental ? '已在曲库标记为纯音乐。' : '歌词已保存到曲库。');
            }
            state.notice = notices.join(' ');
            const kinds = fillKinds(detail.track);
            if (kinds.length && !kinds.includes(kind)) detail.kind = kinds.find(type =>
                candidatesFor(detail.track, type, detail.results[type], detail.scope).length) ?? kinds[0];
        }, false);
    }, 'detail');

    pages.register(PAGE, { title: TITLE }, render);
    stop = async () => {
        stopped = true;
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
