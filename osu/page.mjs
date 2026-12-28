import { browsePage, modes, shelfPage } from './view.mjs';
import { createArtwork } from './artwork.mjs';
import { createListening, compact } from './listening.mjs';
import { createShelf } from './shelf.mjs';
import { createManiaDan } from './mania-dan.mjs';
import { createPreview } from './preview.mjs';
import { friendPage } from './friends.mjs';
import { createSessions } from './session.mjs';
import { createTournaments } from './tournaments.mjs';
import { batchSize, createFeed, publicScores } from './feed.mjs';
import { identity, rowKey, localCharts, lookup, play, playbackState, registerAudio } from './library.mjs';
import { exportPoster, highlights, practice, readFilters } from './scores.mjs';
import { finishJob, refreshPresenceMatches, savePresence, setPresence, startCollection } from './collection.mjs';

const userId = /^[1-9]\d{0,14}$/u;
const userPath = /^\/users\/([1-9]\d{0,14})(?:\/(?:osu|taiko|fruits|mania))?\/?$/u;
const gameModes = new Set(modes.map(([mode]) => mode));

function publicProfileUrl(value) {
    if (userId.test(value)) return `https://osu.ppy.sh/users/${value}`;
    if (/^(?!\d+$)[a-z\d _\[\]-]{1,32}$/iu.test(value)) {
        return `https://osu.ppy.sh/users/${encodeURIComponent(value)}?key=username`;
    }
    const url = URL.parse(value);
    const id = url?.pathname.match(userPath)?.[1];
    if (url?.origin !== 'https://osu.ppy.sh' || url.username || url.password || !id) {
        throw new Error('无效的用户名、用户 ID 或主页链接');
    }
    return `https://osu.ppy.sh/users/${id}`;
}

function publicProfileMode(html) {
    const tag = html?.match(/<div\b(?=[^>]*\bdata-react="profile-page")[^>]*>/iu)?.[0];
    const data = tag?.match(/\bdata-initial-data="([^"]*)"/iu)?.[1];
    const mode = data?.match(/&quot;playmode&quot;\s*:\s*&quot;(osu|taiko|fruits|mania)&quot;/u)?.[1];
    if (!mode) throw new Error('osu! 官方主页未返回默认模式');
    return mode;
}

// Older Windows runners can block if a cached image and a large page cross in
// the two pipes. Drain pending cache calls, then let the page leave first.
function pageCache(echo) {
    const disk = echo.storage.cache;
    if (!disk || echo.ui.retainOnReturn) return disk;
    let tail = Promise.resolve();
    const run = task => {
        const result = tail.then(task);
        tail = result.catch(() => {});
        return result;
    };
    return {
        get: (...args) => run(() => disk.get(...args)),
        set: (...args) => run(() => disk.set(...args)),
        async beforeReply() {
            const pending = tail;
            tail = pending.then(() => new Promise(resolve => setTimeout(resolve, 0)));
            await pending;
        },
    };
}

export async function activate(echo) {
    const invoke = (method, input) => echo.trusted.invoke('osu:' + method, input);
    const key = 'osu.gpui-browsing';
    const saved = await echo.storage.get(key);
    const filters = { view: 'bp', userTarget: '', query: '', category: 'all', ...saved };
    delete filters.pageSize;
    const { userMode = null, searchMode = saved?.view === 'search' ? saved.mode : 'all' } = filters;
    Object.assign(filters, { userMode, searchMode, mode: 'osu' });
    const viewState = {
        ui: echo.ui,
        filters, draft: { user: filters.userTarget, query: filters.query },
        source: await echo.storage.get('osu.download-source') ?? 'sayobot',
        wall: await echo.storage.get('osu.bp-layout') === 'wall',
        offset: 0, imported: new Map(), highlighted: new Map(), ambiguous: new Set(), notice: '', queueOffset: 0,
        followed: await echo.storage.get('osu.followed') ?? [],
        presence: await echo.storage.get('osu.presence-options') ?? { kind: 'timer', interval: 30, follow: false,
            fields: { id: true, mode: true, pp: false, rank: false } },
    };
    let feed, resolved, lastImported, queueTimer, browseTimer, nextTimer, scrolling = 0;
    let lastQueueRows, queueDirty = true;
    let generation = 0, disposed = false, inlinePreview = false, opened = false;
    registerAudio(echo);
    if (typeof createBundledRotation === 'function') {
        viewState.rotation = createBundledRotation(echo);
        await viewState.rotation.init().catch(error => { viewState.notice = error.message; });
    }
    let visiblePage;
    const pageSize = (state = filters) => batchSize(state, viewState.api);
    const invalidate = id => {
        if (disposed) return;
        if (inlinePreview && id === 'mania-preview' && visiblePage === 'osu') echo.ui.invalidatePage('osu');
        else if (!inlinePreview && visiblePage === id) echo.ui.invalidatePage(id);
    };
    const refreshBrowse = () => {
        browseTimer ??= setTimeout(() => {
            browseTimer = undefined;
            invalidate('osu');
        }, 85);
    };
    const cache = pageCache(echo);
    const artwork = createArtwork(echo.network, refreshBrowse, cache);
    const sessions = createSessions(echo.storage, invoke, viewState, () => {
        if (visiblePage !== 'osu' || disposed) return;
        if (opened && !viewState.loading && !viewState.data && !filters.userTarget && filters.view !== 'search'
            && (viewState.login.connected || viewState.api.connected) && !inlinePreview && !tournaments.active) {
            loadInitial();
        }
        refreshBrowse();
    });
    const listening = await createListening(echo, viewState, refreshBrowse);
    const shelf = await createShelf(echo, viewState, listening, startOver);
    const tournaments = createTournaments(echo, invoke, refreshBrowse, artwork, viewState, listening);
    const dan = createManiaDan(invoke, refreshBrowse);

    const preview = createPreview(echo, invoke, invalidate);
    let statusSerial = 0;
    const onPlayback = status => {
        if (!status || disposed) return;
        statusSerial++;
        void listening.status(status);
        const old = viewState.playback;
        if (old?.state === status.state && old?.currentTrackId === status.currentTrackId
            && old?.sourceTrack?.provider === status.sourceTrack?.provider
            && old?.sourceTrack?.providerTrackId === status.sourceTrack?.providerTrackId) return;
        viewState.playback = status;
        if (visiblePage === 'osu' && !tournaments.active && !viewState.friends && !inlinePreview && !viewState.showQueue
            && (viewingShelf() || viewState.data?.rows.some(row => {
                const localId = viewState.imported.get(identity(row));
                return playbackState(old, row, localId) || playbackState(status, row, localId);
            }))) refreshBrowse();
    };
    const stopPlayback = echo.events.on('playback:status', onPlayback);
    let libraryTimer, refreshing = false, libraryRevision = 0, matchedRevision = -1, matchedDirectory;
    const libraryChanged = () => {
        if (disposed) return;
        libraryRevision++;
        clearTimeout(libraryTimer);
        libraryTimer = setTimeout(async () => {
            if (disposed) return;
            if (refreshing) return libraryChanged();
            refreshing = true;
            try {
                if (visiblePage === 'osu' && tournaments.active) {
                    await tournaments.refreshLocal();
                    refreshBrowse();
                } else if (visiblePage === 'osu' && !inlinePreview && viewState.data) {
                    await importedTracks();
                    refreshBrowse();
                }
                if (!disposed) await refreshPresenceMatches(echo, viewState);
            } catch (error) {
                if (!disposed) viewState.notice = error.message;
            } finally { refreshing = false; }
        }, 700);
    };
    const stopWatching = echo.library?.onChanged?.(libraryChanged);
    const viewingShelf = () => ['history', 'saved', 'shortcuts'].includes(viewState.shelf);
    const visibleRows = () => viewState.data?.rows ?? [];
    const current = id => {
        const item = viewState.data?.rows.find(row => rowKey(row) === id);
        if (!item) throw new Error('页面已切换，请重新选择');
        return item;
    };
    async function resolveTarget(value, refresh) {
        const url = publicProfileUrl(value);
        if (!refresh && resolved?.url === url) return resolved;
        const response = await echo.network.request({ url, headers: { range: 'bytes=0-2097151' } });
        if (response.status === 404) throw new Error('找不到该用户或其公开资料不可用');
        const id = URL.parse(response.url)?.pathname.match(userPath)?.[1];
        if (!response.ok || !id) throw new Error('无法读取 osu! 官方主页（HTTP ' + response.status + '）');
        const html = response.body ?? Buffer.from(response.bodyBase64 ?? '', 'base64').toString('utf8');
        const profile = { url, id, mode: publicProfileMode(html) };
        resolved = profile;
        return profile;
    }

    function updateArtwork(retry = false) {
        if (tournaments.active || viewState.friends || inlinePreview || viewState.showQueue || viewingShelf() || visiblePage !== 'osu') return;
        artwork.update(viewState.data?.profile, visibleRows(), viewState.wall, retry, viewState.detail?.row.beatmapsetId,
            Math.max(0, (viewState.focus ?? 0) - viewState.offset));
    }

    async function importedTracks() {
        const revision = libraryRevision;
        const data = viewState.data;
        const directory = viewState.queue?.directory;
        const rows = data?.rows ?? [];
        const { result, ambiguous } = await lookup(echo, rows, directory);
        if (revision !== libraryRevision || data !== viewState.data || rows !== data?.rows || directory !== viewState.queue?.directory) return;
        matchedRevision = revision;
        matchedDirectory = directory;
        viewState.imported = result;
        viewState.ambiguous = ambiguous;
        if (viewState.detail) await resolveDetail(viewState.detail);
    }

    async function resolveDetail(detail) {
        const { row } = detail;
        const { result } = await lookup(echo, [row], viewState.queue?.directory);
        const practice = (await echo.storage.get('osu.practice'))?.[row.beatmapId ?? row.beatmapsetId];
        if (detail.row !== row) return;
        detail.trackId = result.get(identity(row));
        detail.practice = practice;
    }

    // A score already contains everything needed to show it and play its
    // exact chart. Load the remaining difficulties without blocking the UI.
    const chartSets = new Map();
    async function hydrateDetail(detail) {
        const item = detail.original;
        const set = item.beatmapsetId;
        const saved = chartSets.get(set);
        let info = item, charts = item.charts ?? [];
        const local = await localCharts(echo, viewState.queue?.directory, set);
        if (viewState.detail !== detail || disposed) return;
        if (!charts.length) {
            try {
                const loaded = saved?.expires > Date.now() ? saved.value : await invoke('details', { id: set });
                if (viewState.detail !== detail || disposed) return;
                if (!Array.isArray(loaded?.charts)) throw new Error('未返回难度');
                chartSets.delete(set);
                if (chartSets.size >= 32) chartSets.delete(chartSets.keys().next().value);
                chartSets.set(set, { value: loaded, expires: saved?.value === loaded ? saved.expires : Date.now() + 300_000 });
                info = { ...loaded, ...item, downloadable: loaded.downloadable ?? item.downloadable };
                charts = loaded.charts;
            } catch {
                if (viewState.detail !== detail || disposed) return;
                detail.unavailable = true;
            }
        }
        if (!charts.length) charts = local.map(map => ({
            beatmapId: map.chartId, difficulty: map.difficulty, mode: modes[map.mode]?.[0], keys: map.keys,
        })).filter(chart => userId.test(chart.beatmapId));
        const selected = charts.find(chart => chart.beatmapId === item.beatmapId)
            ?? (!item.beatmapId ? charts.find(chart => local.some(hit => hit.chartId === chart.beatmapId)) ?? charts[0] : null);
        const row = selected ? { ...info, ...selected } : info;
        Object.assign(detail, { info, charts, row });
        await resolveDetail(detail);
    }

    function openDetail(item) {
        const detail = { original: item, info: item, row: item, charts: [], loading: true,
            trackId: viewState.imported.get(identity(item)) };
        viewState.detail = detail;
        updateArtwork();
        void hydrateDetail(detail).catch(() => {
            detail.unavailable = true;
        }).finally(() => {
            if (viewState.detail !== detail || disposed) return;
            detail.loading = false;
            refreshBrowse();
        });
    }

    async function switchDifficulty(value) {
        const detail = viewState.detail;
        const chart = detail.charts.find(chart => chart.beatmapId === value);
        if (!chart) throw new Error('请选择有效的难度');
        // Scores and mods describe exactly one difficulty.
        const { rank, combo, hits, pp, accuracy, grade, scoreId, date, mods, analysisMods, ...set } = detail.info;
        detail.row = { ...(detail.original.beatmapId === value ? detail.info : set), ...chart };
        await resolveDetail(detail);
    }

    async function showSlice(list, slice, refresh = false) {
        if (!slice || feed !== list || disposed) return;
        const data = viewState.data;
        if (!data) return;
        const changed = !data.rows.length || slice.start !== viewState.offset || data.rows.length !== slice.rows.length;
        viewState.window = slice;
        viewState.offset = slice.start;
        viewState.moreError = '';
        viewState.failedWindow = false;
        if (changed) {
            data.rows = slice.rows;
            dan.update(filters, slice.rows, refresh);
            updateArtwork(refresh);
            await importedTracks();
        }
        if (feed === list && !slice.rows.length && slice.hasMore) continueEmpty();
    }

    function continueEmpty() {
        if (nextTimer || !feed?.hasMore || viewState.moreError) return;
        nextTimer = setTimeout(() => {
            nextTimer = undefined;
            requestMore();
        }, 180);
    }

    function requestMore() {
        if (tournaments.active || viewState.friends || viewingShelf() || viewState.showQueue || inlinePreview || visiblePage !== 'osu'
            || !feed?.hasMore || viewState.moreBusy || disposed) return;
        const list = feed;
        viewState.moreError = '';
        viewState.moreBusy = true;
        void list.more().then(async () => {
            if (feed !== list || disposed) return;
            await showSlice(list, await list.slice(viewState.focus ?? 0));
        }).catch(error => {
            if (feed === list) viewState.moreError = error.message;
        }).finally(() => {
            if (feed !== list || disposed) return;
            viewState.moreBusy = false;
            refreshBrowse();
        });
    }

    async function load(proposal = filters, { refresh = false } = {}) {
        const request = ++generation;
        clearTimeout(nextTimer);
        nextTimer = undefined;
        viewState.loading = false;
        const target = proposal.userTarget.trim();
        const { view } = proposal;
        const snapshot = publicScores(cache, proposal, viewState);
        const cached = !refresh && snapshot ? await snapshot.read() : null;
        if (disposed || request !== generation) return;
        let preferredMode = cached?.mode, targetId = cached?.userId ?? target;
        if (!cached && view !== 'search') {
            const accountId = viewState.api?.connected ? viewState.api.userId : '';
            if (userId.test(target) && gameModes.has(proposal.userMode)) {
                // The user has already chosen both, so the provider needs no lookup.
                targetId = target;
            } else if (target || accountId) {
                const value = target || accountId;
                try {
                    const profile = await resolveTarget(value, refresh);
                    targetId = profile.id;
                    preferredMode = profile.mode;
                } catch (error) {
                    if (!viewState.api?.connected || view !== 'bp') throw error;
                    // API v1 can still find accounts when the public web profile cannot be read.
                    viewState.notice = '暂时无法读取官方默认模式，可手动切换';
                }
            } else {
                preferredMode = viewState.login.mode;
                targetId = viewState.login.userId ?? '';
            }
        }
        const mode = view === 'search' ? proposal.searchMode ?? 'all'
            : proposal.userMode === 'all' && view === 'mostPlayed' ? 'all'
            : gameModes.has(proposal.userMode) ? proposal.userMode : preferredMode ?? 'osu';
        if (disposed || request !== generation) return;
        const size = pageSize(proposal);
        const query = {
            ...proposal, mode, userTarget: view === 'search' ? '' : targetId,
            userTargetInput: target, offset: 0, pageSize: size, cursor: null, refresh,
        };
        const hasTarget = view === 'search' ? proposal.query.trim() : targetId || viewState.login.connected || viewState.api.connected;
        const data = hasTarget ? cached ?? await invoke('load', query) : undefined;
        if (request !== generation || disposed) return;
        if (data) {
            data.view = view;
            if (!cached) {
                await highlights(echo.storage, data, mode, refresh);
                if (!disposed && generation === request) snapshot?.write(data);
            }
        }
        if (request !== generation || disposed) return;
        Object.assign(filters, proposal, { mode });
        feed?.cancel();
        feed = data ? createFeed(data, query, echo.storage, invoke) : null;
        Object.assign(viewState, { data: data && { ...data, rows: [] }, offset: 0, detail: null,
            window: null, focus: 0, showUser: false, showActions: false, feedKey: request, moreError: '', moreBusy: false, imported: new Map(), ambiguous: new Set() });
        if (feed) await showSlice(feed, await feed.slice(0), refresh);
        else {
            dan.update(filters, [], refresh);
            updateArtwork(refresh);
        }
    }

    async function readQueue() {
        const rows = viewState.data?.rows;
        if (!queueDirty && viewState.queue && lastQueueRows === rows) return;
        const ids = [...new Set((rows ?? []).map(r => r.beatmapsetId))];
        const queue = await invoke('queueState', { offset: viewState.queueOffset, ids, window: viewState.showQueue === true });
        lastQueueRows = rows;
        queueDirty = false;
        viewState.queue = queue;
        viewState.queueOffset = queue.queue?.offset ?? 0;
        const completion = queue.queue?.completion ?? queue.queue?.importedCount;
        if (completion !== lastImported) {
            if (lastImported !== undefined) {
                preview.refresh();
                await importedTracks();
            }
            lastImported = completion;
        }
        clearTimeout(queueTimer);
        if (queue.queue?.busy && visiblePage === 'osu') queueTimer = setTimeout(() => { queueDirty = true; invalidate('osu'); }, 650);
    }

    function loadInitial() {
        const loading = load({ ...filters });
        const serial = generation;
        viewState.loading = true;
        void loading.catch(error => {
            if (generation === serial) viewState.notice = error.message;
        }).finally(() => {
            if (serial !== generation || disposed) return;
            viewState.loading = false;
            refreshBrowse();
        });
    }

    async function startOver(patch = {}, refresh = false) {
        if (patch.view && patch.view !== filters.view) {
            patch.match = {};
            viewState.showFilters = false;
        }
        const proposal = { ...filters, ...patch };
        const request = generation + 1;
        await load(proposal, { refresh });
        if (request !== generation || disposed) return;
        viewState.highlighted.clear();
        await echo.storage.set(key, filters);
        if (patch.userTarget || (patch.view === 'search' && patch.query)) await shelf.saveVisit();
    }

    async function browse() {
        if (visiblePage === 'osu') sessions.resume();
        if (viewingShelf()) return shelfPage(viewState, artwork);
        if (!viewState.queue) await readQueue();
        if (tournaments.active && !viewState.showQueue) return tournaments.render(viewState.notice);
        if (viewState.friends) return friendPage(viewState.friends, viewState.notice);
        if (!opened) {
            opened = true;
            const serial = statusSerial;
            void echo.playback?.getStatus?.().then(status => {
                if (serial === statusSerial) onPlayback(status);
            }).catch(() => {});
            if (!viewState.data && (filters.view === 'search' ? filters.query.trim()
                : filters.userTarget || viewState.api.connected || viewState.login.connected)) {
                loadInitial();
            } else {
                updateArtwork();
                if (viewState.data && (!stopWatching || matchedRevision !== libraryRevision || matchedDirectory !== viewState.queue?.directory))
                    await importedTracks();
            }
        }
        if (viewState.showQueue && !viewState.queueVisible) {
            queueDirty = true;
            viewState.detail = null;
            artwork.pause();
            dan.pause();
        }
        viewState.queueVisible = viewState.showQueue;
        try { await readQueue(); }
        catch (error) {
            if (!tournaments.active || !viewState.showQueue) throw error;
            viewState.showQueue = viewState.queueVisible = false;
            clearTimeout(queueTimer);
            tournaments.resume();
            return tournaments.render('无法打开下载队列 · ' + error.message);
        }
        if (!viewState.showQueue) {
            dan.advance();
            if (feed && !feed.total && !viewState.moreBusy) continueEmpty();
        }
        const rows = visibleRows();
        // Keep the shell, animations and cached images mounted while replacing
        // only the result window. A changed search gets a fresh scroll anchor.
        const key = 'scores-' + (viewState.feedKey ?? 0);
        const modern = echo.ui.minLayoutWidth && echo.ui['gridWindow.columns'];
        const layoutKey = viewState.showQueue ? 'downloads' : modern ? 'scores' : key + (viewState.wall ? '-wall' : '-list');
        const scrollKey = modern ? key : layoutKey;
        let featured;
        if (modern && !viewState.data && !viewState.loading && !viewState.showQueue && filters.view !== 'search'
            && visiblePage === 'osu' && !tournaments.active && !inlinePreview) {
            featured = await tournaments.highlights();
            if (!disposed && !viewState.data && visiblePage === 'osu' && !tournaments.active && !inlinePreview)
                artwork.update(null, featured, true);
        }
        const batch = artwork.images(featured ? 'discover' : layoutKey);
        return browsePage({ ...viewState, featured, rows, layoutKey, scrollKey, dan, retain: echo.ui.retainOnReturn === true,
            ...(tournaments.active && { highlighted: new Map(), data: undefined }),
            multiColumn: echo.ui['gridWindow.columns'] === true }, batch);
    }

    const requireSource = () => {
        if (viewState.source === 'official' && !viewState.login.connected)
            throw new Error('请先登录 osu! 官网或切换镜像');
    };
    async function enqueue(input) {
        requireSource();
        if (!viewState.queue?.directory) viewState.queue = await invoke('chooseDirectory');
        if (!viewState.queue.directory) return;
        const { data, source, highlighted } = viewState;
        if (input.operation === 'allBP') {
            const job = startCollection(echo, invoke, viewState, 'download', refreshBrowse);
            finishJob(viewState, job, refreshBrowse);
            return;
        }
        if (input.operation === 'retry') {
            await invoke('retry', { id: input.id, source });
        } else {
            const selected = input.id ? data.rows.filter(row => row.downloadable && row.beatmapsetId === input.id).slice(0, 1)
                : [...new Map([...highlighted.values()].filter(row => row.downloadable).map(row => [row.beatmapsetId, row])).values()];
            if (!selected.length) throw new Error('选择中没有可下载的谱面');
            const items = selected.map(({ beatmapsetId, title }) => ({ beatmapsetId, title }));
            const failed = viewState.queue.queue?.statuses?.some(job => job.phase === 'error' && job.beatmapsetId === input.id);
            await invoke('enqueue', { items, source, redownload: input.operation === 'redownload' || failed === true });
            const added = new Set(items.map(item => item.beatmapsetId));
            for (const [key, row] of highlighted) if (added.has(row.beatmapsetId)) highlighted.delete(key);
        }
        viewState.showQueue = true;
    }

    function highlight(row) {
        if (!row.downloadable && !viewState.imported.has(identity(row))) return;
        if (viewState.highlighted.size >= 1000 && !viewState.highlighted.has(identity(row))) throw new Error('每批最多选择 1000 首');
        viewState.highlighted.set(identity(row), compact(row));
    }

    // Bulk actions target loaded results, never the incidental virtual slice.
    async function loadedRows(limit = 300) {
        const list = feed;
        const rows = await list.loaded(limit);
        const result = new Map();
        for (let i = 0; i < rows.length; i += 100) {
            const local = await lookup(echo, rows.slice(i, i + 100), viewState.queue?.directory);
            if (list !== feed || disposed) throw new Error('列表已切换');
            for (const [id, track] of local.result) result.set(id, track);
        }
        return { rows, result };
    }

    async function clearPresence() {
        if (viewState.job?.kind === 'presence') viewState.job.cancel();
        await setPresence(echo.storage, { mode: 'off', clear: true, profile: null, followPlaying: null });
        await echo.presence.steam.clearTemporaryStatus();
        await viewState.rotation?.onStatus(await echo.playback.getStatus());
    }
    async function presence(input, fields) {
        const data = viewState.data;
        if (!data?.isOwnProfile || data.view !== 'bp') throw new Error('请先查看自己的 BP');
        const settings = structuredClone(viewState.presence);
        if (input.operation === 'presence') {
            settings.kind = 'single';
            settings.follow = false;
        } else {
            settings.kind = fields['presence-kind'] ?? settings.kind;
            settings.interval = Number(fields['presence-interval'] ?? settings.interval);
            await echo.storage.set('osu.presence-options', settings);
            viewState.presence = settings;
        }
        const profile = { ...data.profile, userId: data.userId, mode: filters.mode };
        const save = rows => savePresence(echo, viewState, rows, settings, profile);
        if (settings.kind === 'single') {
            const row = current(input.key);
            const text = await invoke('bpPresenceText', { userId: data.userId, mode: filters.mode, beatmapId: row.beatmapId,
                pageSize: pageSize(), offset: row.sourceOffset ?? 0 });
            viewState.notice = await save([{ ...row, text }]);
        } else if (settings.kind === 'profile' && !settings.follow) {
            viewState.notice = await save([]);
        } else {
            const job = startCollection(echo, invoke, viewState, 'presence', refreshBrowse);
            finishJob(viewState, job, refreshBrowse, save);
        }
    }

    async function navigatePreview(item) {
        preview.request(item);
        inlinePreview = true;
        dan.pause();
        artwork.pause();
        clearTimeout(queueTimer);
        return preview.show();
    }

    async function act(input, fields) {
        if (input.operation === 'previewReturn') {
            inlinePreview = false;
            preview.pause();
            if (tournaments.active) tournaments.resume();
            updateArtwork();
            return browse();
        }
        if (input.operation.startsWith('preview')) return preview.action(input, fields);
        const { draft, highlighted, detail, data } = viewState;
        draft.user = fields.user ?? draft.user;
        draft.query = fields.query ?? draft.query;
        if (!['scroll', 'more', 'queueScroll'].includes(input.operation) && !['window', 'scroll'].includes(input.task)) viewState.notice = '';
        if (input.operation !== 'moreActions') viewState.showActions = false;
        if (['directory', 'queue', 'retry', 'redownload', 'download', 'downloadSelected', 'allBP', 'cancelQueue', 'queueScroll', 'tournamentClose'].includes(input.operation))
            queueDirty = true;
        if (viewState.showPresence && fields['presence-kind']) {
            viewState.presence.kind = fields['presence-kind'];
            viewState.presence.interval = Number(fields['presence-interval']);
        }
        switch (input.operation) {
            case 'shelf': {
                const before = viewingShelf();
                await shelf.action(input, fields);
                if (viewingShelf() && !before) dan.pause();
                if (!viewingShelf() && before) updateArtwork();
                break;
            }
            case 'closeShelf': viewState.shelf = null; updateArtwork(); break;
            case 'cupSpeed': await listening.toggleSpeed(); break;
            case 'tournamentOpen':
                await tournaments.open(filters.mode, input.event);
                if (!tournaments.active) break;
                dan.pause();
                artwork.pause();
                clearTimeout(queueTimer);
                clearTimeout(nextTimer);
                nextTimer = undefined;
                break;
            case 'tournamentClose':
                tournaments.close();
                updateArtwork();
                await importedTracks();
                break;
            case 'tournament': {
                const result = await tournaments.action(input, fields, viewState.source, requireSource);
                if (result?.preview) {
                    tournaments.pause();
                    try { return await navigatePreview(result.preview); }
                    catch (error) {
                        inlinePreview = false;
                        preview.pause();
                        tournaments.resume();
                        throw error;
                    }
                }
                break;
            }
            case 'friends': {
                if (!viewState.login.connected) throw new Error('请先网页登录 osu!');
                const serial = generation, session = sessions.webVersion;
                const users = await invoke('friends');
                if (serial !== generation || session !== sessions.webVersion || disposed || visiblePage !== 'osu') break;
                viewState.friends = { users, query: viewState.friends?.query ?? '', index: 0 };
                dan.pause();
                artwork.pause();
                break;
            }
            case 'friendSearch':
                if (viewState.friends) Object.assign(viewState.friends, { query: (fields['friend-query'] ?? '').slice(0, 64), index: 0 });
                break;
            case 'friendsMore': {
                const list = viewState.friends;
                if (list && input.query === list.query && Number.isSafeInteger(input.index)) list.index = input.index;
                break;
            }
            case 'friendsClose':
                viewState.friends = null;
                updateArtwork();
                break;
            case 'friendOpen': {
                const user = viewState.friends?.users.find(friend => friend.id === input.id);
                if (!user || !['recent', 'bp', 'mostPlayed'].includes(input.view)) throw new Error('请重新选择好友');
                await startOver({ userTarget: user.id, userMode: null, view: input.view, match: {} }, true);
                draft.user = user.name;
                viewState.friends = null;
                updateArtwork();
                viewState.showFollowing = false;
                break;
            }
            case 'showUser': viewState.showUser = !viewState.showUser; break;
            case 'browse':
                await startOver({
                    userTarget: draft.user.trim(), userMode: null,
                    view: filters.view === 'search' ? 'bp' : filters.view,
                }, true);
                break;
            case 'search': await startOver({ view: 'search', query: draft.query.trim() }); break;
            case 'refresh': await startOver({}, true); break;
            case 'view': await startOver({ view: input.view, query: draft.query.trim() }); break;
            case 'mode':
                await startOver(filters.view === 'search'
                    ? { searchMode: input.mode, query: draft.query.trim() } : { userMode: input.mode });
                break;
            case 'category': await startOver({ category: input.category }); break;
            case 'scroll': {
                if (input.feed !== viewState.feedKey || !feed || !Number.isSafeInteger(input.index)) break;
                const list = feed;
                viewState.focus = Math.max(0, Math.min(list.total - 1, input.index));
                const token = ++scrolling;
                try {
                    const slice = await list.slice(viewState.focus);
                    if (token === scrolling && list === feed) await showSlice(list, slice);
                } catch (error) {
                    if (feed === list) { viewState.moreError = error.message; viewState.failedWindow = true; }
                }
                break;
            }
            case 'more': {
                if (input.feed === viewState.feedKey && input.offset === feed?.offset) requestMore();
                break;
            }
            case 'retryMore':
                if (viewState.failedWindow) {
                    const list = feed;
                    await showSlice(list, await list.slice(viewState.focus));
                    viewState.failedWindow = false;
                } else requestMore();
                break;
            case 'layout':
                viewState.wall = input.wall;
                updateArtwork();
                await echo.storage.set('osu.bp-layout', input.wall ? 'wall' : 'list');
                break;
            case 'settings': viewState.showSettings = !viewState.showSettings; break;
            case 'source':
                if (input.source === 'official' && !viewState.login.connected) throw new Error('官网下载需登录');
                sessions.setSource(input.source); await echo.storage.set('osu.download-source', input.source); break;
            case 'login': await sessions.openLogin(); break;
            case 'self':
            case 'identify':
                if (await sessions.identify()) {
                    await startOver({ userTarget: '', userMode: null, view: 'bp' });
                    draft.user = '';
                }
                break;
            case 'logout':
                ++generation;
                viewState.job?.cancel();
                await sessions.signOut();
                if (!viewState.api.connected) await clearPresence();
                await startOver();
                break;
            case 'apiLogin': {
                if (!await sessions.connectApi(fields['api-user'] ?? '', fields['api-key'] ?? '')) break;
                await startOver({ userTarget: '', userMode: null, view: 'bp' });
                draft.user = '';
                break;
            }
            case 'apiLogout':
                ++generation;
                viewState.job?.cancel();
                await sessions.disconnectApi();
                await clearPresence();
                await startOver();
                break;
            case 'directory':
                viewState.queue = await invoke('chooseDirectory');
                await importedTracks();
                preview.refresh();
                break;
            case 'queue':
                viewState.showQueue = !viewState.showQueue;
                if (tournaments.active) {
                    if (viewState.showQueue) tournaments.pause();
                    else {
                        clearTimeout(queueTimer);
                        viewState.queueVisible = false;
                        tournaments.resume();
                    }
                }
                if (!viewState.showQueue) updateArtwork();
                break;
            case 'queueScroll':
                if (viewState.showQueue && Number.isSafeInteger(input.index))
                    viewState.queueOffset = Math.max(0, Math.min(input.index - 16, viewState.queue.queue.total - 60));
                break;
            case 'cancelQueue': await invoke('cancelQueue', {}); break;
            case 'select': {
                const row = current(input.key);
                if (highlighted.has(identity(row))) highlighted.delete(identity(row));
                else highlight(row);
                break;
            }
            case 'selecting': viewState.selecting = !viewState.selecting; break;
            case 'selectPage': {
                const { rows, result } = await loadedRows();
                for (const row of rows) if (!result.has(identity(row))) highlight(row);
                break;
            }
            case 'clearSelection': highlighted.clear(); viewState.selecting = false; break;
            case 'retry':
            case 'redownload':
            case 'download':
            case 'downloadSelected':
            case 'allBP': await enqueue(input); break;
            case 'sync': {
                const job = startCollection(echo, invoke, viewState, 'playlist', refreshBrowse);
                finishJob(viewState, job, refreshBrowse);
                break;
            }
            case 'cancelJob': viewState.job?.cancel(); break;
            case 'togglePlay': {
                const row = input.detail ? detail.row : current(input.key);
                const localId = input.detail ? detail.trackId : viewState.imported.get(identity(row));
                const status = await echo.playback.getStatus();
                const mode = playbackState(status, row, localId);
                if (input.intent === mode && mode === 'playing') await echo.playback.pause();
                else if (input.intent === mode && mode === 'paused') await echo.playback.play();
                onPlayback(await echo.playback.getStatus());
                break;
            }
            case 'playPage':
            case 'play':
            case 'append':
            case 'playNext': {
                const many = input.operation === 'playPage';
                const continuous = input.operation === 'play' && !input.detail && !input.only;
                const selected = many ? null : input.detail ? detail.row : current(input.key);
                const from = continuous ? data.rows.indexOf(selected) : 0;
                const { rows, result: tracks } = many ? await loadedRows(100) : {
                    rows: continuous ? data.rows.slice(from) : [selected], result: new Map(viewState.imported),
                };
                if (input.detail && detail.trackId) tracks.set(identity(detail.row), detail.trackId);
                const mode = ['append', 'playNext'].includes(input.operation) ? input.operation : 'play';
                const cursor = many || continuous ? feed.continuation(many ? rows.length : viewState.offset + from + rows.length) : null;
                const n = await play(echo, rows, tracks, mode, selected, { cursor, directory: viewState.queue?.directory });
                if (mode !== 'play') viewState.notice = mode === 'append' ? '已加入队列' : '已安排为下一首';
                else if (many) viewState.notice = cursor?.hasMore ? '已开始连续播放' : '连续播放 ' + n + ' 首';
                break;
            }
            case 'detail': openDetail(current(input.key)); break;
            case 'retryDetail': if (detail) openDetail(detail.original); break;
            case 'closeDetail': viewState.detail = null; updateArtwork(); break;
            case 'difficulty': await switchDifficulty(input.chart); break;
            case 'mania': return navigatePreview(detail.row);
            case 'practice':
            case 'clearLoop':
                detail.practice = await practice(echo, detail.row, detail.trackId, fields, input.operation);
                viewState.notice = input.operation === 'practice' ? '已应用并记住练习设置' : '已清除练习区间';
                break;
            case 'official':
            case 'mapper': {
                const row = input.detail ? detail.row : current(input.key);
                const mode = row.mode || filters.mode;
                const url = input.operation === 'mapper'
                    ? '/users/' + (userId.test(row.mapperId) ? row.mapperId : encodeURIComponent(row.mapper) + '?key=username')
                    : '/beatmapsets/' + row.beatmapsetId + (row.beatmapId && gameModes.has(mode) ? '#' + mode + '/' + row.beatmapId : '');
                await echo.ui.openSourceLink('https://osu.ppy.sh' + url);
                break;
            }
            case 'moreActions': viewState.showActions = !viewState.showActions; break;
            case 'filters': viewState.showFilters = !viewState.showFilters; break;
            case 'filterApply':
            case 'filterClear':
                await startOver({ match: input.operation === 'filterClear' ? {} : readFilters(fields) });
                viewState.showFilters = false;
                break;
            case 'follow': {
                if (!data?.profile?.username) throw new Error('请先打开玩家资料');
                const followed = viewState.followed.filter(user => user.id !== data.userId);
                if (followed.length === viewState.followed.length) {
                    if (followed.length >= 100) throw new Error('最多关注 100 位玩家');
                    followed.unshift({ id: data.userId, name: data.profile.username, mode: filters.mode });
                }
                await echo.storage.set('osu.followed', followed);
                viewState.followed = followed;
                break;
            }
            case 'following': viewState.showFollowing = !viewState.showFollowing; break;
            case 'player': {
                const player = viewState.followed.find(user => user.id === input.player);
                if (!player) throw new Error('请选择玩家');
                await startOver({ userTarget: player.id, userMode: player.mode, view: 'bp', match: {} }, true);
                draft.user = player.name;
                viewState.showFollowing = false;
                break;
            }
            case 'export': {
                if (viewState.job) throw new Error('上一项任务尚未结束');
                const abort = new AbortController(), mode = filters.mode, list = feed;
                const job = { kind: 'poster', label: '正在准备海报封面', signal: abort.signal, cancel: () => abort.abort() };
                viewState.job = job;
                job.done = list.loaded(100).then(rows => exportPoster(echo, data, rows, mode, artwork, abort.signal));
                finishJob(viewState, job, refreshBrowse);
                break;
            }
            case 'presenceSettings': viewState.showPresence = !viewState.showPresence; break;
            case 'preference': {
                const settings = viewState.presence;
                if (input.name === 'follow') settings.follow = !settings.follow;
                else if (Object.hasOwn(settings.fields, input.name)) settings.fields[input.name] = !settings.fields[input.name];
                break;
            }
            case 'presence':
            case 'presenceSave': await presence(input, fields); break;
            case 'clearPresence': await clearPresence(); viewState.notice = '已清除 Steam 状态'; break;
            case 'danDifficulty': dan.nextDifficulty(input.id); break;
            default: throw new Error('未知的 osu! 页面操作');
        }
        return browse();
    }

    const page = {
        async open(id, _signal, { mounting, retainedLayoutKey } = {}) {
            if ((!opened || mounting) && id === 'osu') artwork.resume(retainedLayoutKey);
            visiblePage = id;
            if (id === 'mania-preview') preview.standalone();
            if (id === 'mania-preview' || inlinePreview) {
                dan.pause();
                return preview.show();
            }
            return browse();
        },
        close(id) {
            if (visiblePage !== id) return;
            sessions.pause();
            if (tournaments.active) viewState.showQueue = viewState.queueVisible = false;
            tournaments.close();
            viewState.friends = null;
            generation++;
            viewState.loading = false;
            Object.assign(viewState, { showSettings: false, showFilters: false, showFollowing: false,
                showActions: false, showPresence: false, showUser: false, detail: null, shelf: null });
            if (viewState.job?.kind === 'poster') viewState.job.cancel();
            visiblePage = undefined;
            inlinePreview = false;
            opened = false;
            queueDirty = true;
            clearTimeout(nextTimer);
            nextTimer = undefined;
            preview.pause();
            clearTimeout(queueTimer);
            artwork.pause(true);
            dan.pause();
        },
        async action({ data: input, fields = {} }, signal) {
            signal?.throwIfAborted();
            const session = sessions.webVersion;
            try { return await act(input, fields); }
            catch (error) {
                signal?.throwIfAborted();
                if (input.operation.startsWith('preview') || inlinePreview) throw error;
                if (error.message === 'osu-session-expired') {
                    if (session === sessions.webVersion && !disposed) await sessions.signOut(true);
                } else viewState.notice = error.message;
                return browse();
            }
        },
        dispose() {
            sessions.dispose();
            viewState.friends = null;
            disposed = true;
            ++generation;
            clearTimeout(nextTimer);
            feed?.cancel();
            viewState.job?.cancel();
            stopWatching?.();
            stopPlayback?.();
            clearTimeout(libraryTimer);
            clearTimeout(queueTimer);
            clearTimeout(browseTimer);
            preview.dispose();
            tournaments.dispose();
            viewState.rotation?.dispose();
            chartSets.clear();
            artwork.dispose();
            dan.dispose();
            return listening.dispose();
        },
    };
    if (cache?.beforeReply) {
        for (const method of ['open', 'action']) {
            const handle = page[method];
            page[method] = async (...args) => {
                try { return await handle(...args); }
                finally { await cache.beforeReply(); }
            };
        }
    }
    return page;
}
