import { identity, localCharts, lookup, syncTracks } from './library.mjs';
import { matchingRow, summary } from './scores.mjs';

const names = { bp: 'BP', favourites: '收藏', mostPlayed: '最多游玩' };
export function playlistKey(data, filters) {
    return [data.userId, filters.view, filters.view === 'favourites' ? 'all' : filters.mode].join('.');
}

// Streaming pagination. Store at most 1000 identities per batch and checkpoint long syncs.
export function startCollection(echo, invoke, state, kind, refresh) {
    if (state.job) throw new Error('上一项任务尚未结束');
    const { data, source, queue } = state;
    const filters = { ...state.filters };
    if (!data?.userId || !names[filters.view]) throw new Error('请先查看玩家的 BP、收藏或最多游玩');
    const follows = kind === 'presence';
    const sync = kind === 'playlist';
    if (follows && (!data.isOwnProfile || data.view !== 'bp')) throw new Error('请先打开自己的 BP');
    const abort = new AbortController();
    const job = { cancel: () => abort.abort(), signal: abort.signal, label: '正在读取曲目', kind };
    state.job = job;
    const signal = abort.signal;
    const key = playlistKey(data, filters);
    const title = ['osu!', data.profile?.username ?? data.userId, names[filters.view],
        filters.view !== 'favourites' && filters.mode !== 'all' ? filters.mode : ''].filter(Boolean).join(' · ');
    const directory = queue?.directory;
    async function run() {
        let cursor = null, checked = 0, added = 0, missing = 0, skipped = 0;
        const download = new Map(), scores = [];
        const size = filters.view === 'bp' && state.api?.connected ? 20 : 100;
        for (let offset = 0; ; offset += size) {
            signal.throwIfAborted();
            const page = await invoke('load', { ...filters, userTarget: data.userId, userTargetInput: data.userId,
                pageSize: size, offset, cursor, refresh: offset === 0 });
            if (page.userId !== data.userId || page.mode !== filters.mode) throw new Error('账号或模式已切换，请重新操作');
            signal.throwIfAborted();
            const rows = follows ? page.rows : page.rows.map(row => matchingRow(row, filters.match,
                filters.view === 'favourites' ? 'all' : filters.mode)).filter(Boolean);
            const { result, ambiguous } = await lookup(echo, rows, directory);
            signal.throwIfAborted();
            const tracks = [];
            for (const row of rows) {
                const trackId = result.get(identity(row));
                if (trackId) tracks.push(trackId);
                else if (sync && ambiguous.has(row.beatmapsetId)) {
                    const charts = await localCharts(echo, directory, row.beatmapsetId);
                    tracks.push(...charts.map(r => r.trackId));
                } else if (!sync && !follows && row.downloadable) {
                    download.set(row.beatmapsetId, { beatmapsetId: row.beatmapsetId, title: row.title });
                } else missing++;
                if (trackId && !sync && !follows) skipped++;
                if (follows && scores.length < 1000) scores.push({ beatmapId: row.beatmapId, beatmapsetId: row.beatmapsetId,
                    trackId, text: summary(row), rank: row.rank });
            }
            if (sync) added += await syncTracks(echo, key, title, tracks, signal);
            checked += page.rows.length;
            job.label = '已读取 ' + checked + (page.total == null ? '' : ' / ' + page.total)
                + (sync ? ' · 新增 ' + added : '');
            refresh();
            if (!page.hasMore) break;
            if (!sync && checked >= 1000) throw new Error('超过 1000 条，请分批选择');
            if (offset >= 1_000_000 || (!page.rows.length && !page.cursorNext) ||
                (page.cursorNext && page.cursorNext === cursor)) throw new Error('分页没有推进，请刷新后重试');
            cursor = page.cursorNext;
        }
        signal.throwIfAborted();
        if (sync) return '歌单新增 ' + added + ' 首' + (missing ? ' · ' + missing + ' 条尚未匹配本地歌曲' : '');
        if (follows) return scores;
        if (download.size) {
            await invoke('enqueue', { items: [...download.values()], source });
            state.showQueue = true;
            state.queueOffset = 0;
        }
        return '已提交 ' + download.size + ' 个谱面集 · 跳过 ' + skipped + ' 条本地成绩' + (missing ? ' · 不可下载 ' + missing : '');
    }
    job.done = run();
    return job;
}

export function finishJob(state, job, refresh, save = async result => result) {
    job.done.then(result => {
        job.signal.throwIfAborted();
        if (state.job === job) return save(result);
    }).then(message => {
        if (state.job === job) state.notice = message;
    }).catch(error => {
        if (state.job === job) state.notice = error.name === 'AbortError' ? '已取消，已完成的操作保留' : error.message;
    }).finally(() => {
        if (state.job === job) {
            state.job = null;
            refresh();
        }
    });
}

export async function savePresence(echo, state, scores, settings, profile) {
    const steam = echo.presence.steam;
    const status = await steam.getStatus();
    if (!status.allowed) throw new Error('请先在 ECHO 设置中开启详细 Steam 状态');
    const { mode, userId } = profile;
    const storage = echo.storage;
    const fields = { ...settings.fields };
    const showProfile = Object.values(fields).some(Boolean);
    const follow = settings.follow ? { mode, userId } : null;
    const items = scores.map(({ text, beatmapId }) => ({ text, key: userId + ':' + mode + ':' + beatmapId }));
    if (!items.length && settings.kind !== 'profile') throw new Error('暂无可用的 BP');
    if (!showProfile && settings.kind === 'profile' && !follow) throw new Error('请选择要显示的账号字段');
    if (follow) {
        // Only the active mode participates in playback matching. Avoid accumulating large snapshots.
        for (const other of ['osu', 'taiko', 'fruits', 'mania']) {
            if (other !== mode) await storage.remove('osu.bp-snapshot.' + other);
        }
        await storage.set('osu.bp-snapshot.' + mode, { userId, mode, rows: scores });
        const key = 'osu.bp-snapshot-revision';
        await storage.set(key, (await storage.get(key) ?? 0) + 1);
    }
    const config = { mode: settings.kind === 'profile' ? 'off' : settings.kind === 'single' ? 'single' : 'rotation',
        intervalSeconds: settings.interval, rotationTrigger: settings.kind === 'timer' ? 'timer' : 'track',
        followPlaying: follow, profile: showProfile ? { fields, mode, values: profile } : null,
        items: settings.kind === 'timer' || settings.kind === 'track' ? items : [],
        text: items[0]?.text, clear: true, trackId: (await echo.playback.getStatus()).currentTrackId ?? null };
    await setPresence(storage, config);
    // The original background script reads this revision on status changes and owns the timer.
    await state.rotation.onStatus(await echo.playback.getStatus());
    return 'Steam 状态已更新';
}

export async function refreshPresenceMatches(echo, state) {
    const storage = echo.storage;
    const config = await storage.get('osu.bp-presence-config');
    const follow = config?.followPlaying;
    if (!follow || !state.rotation) return;
    const name = 'osu.bp-snapshot.' + follow.mode;
    const snapshot = await storage.get(name);
    if (snapshot?.userId !== follow.userId || !Array.isArray(snapshot.rows)) return;
    let changed = false;
    for (let start = 0; start < snapshot.rows.length; start += 100) {
        const rows = snapshot.rows.slice(start, start + 100);
        const { result } = await lookup(echo, rows, state.queue?.directory);
        for (const row of rows) {
            const next = result.get(identity(row));
            if (row.trackId !== next) { row.trackId = next; changed = true; }
        }
    }
    if (!changed || config.revision !== await storage.get('osu.bp-presence-revision')) return;
    await storage.set(name, snapshot);
    const revision = 'osu.bp-snapshot-revision';
    await storage.set(revision, (await storage.get(revision) ?? 0) + 1);
    await state.rotation.onStatus(await echo.playback.getStatus());
}

export async function setPresence(storage, config) {
    const key = 'osu.bp-presence-revision';
    const revision = (await storage.get(key) ?? 0) + 1;
    await storage.set('osu.bp-presence-config', { ...config, revision });
    await storage.set(key, revision);
}
