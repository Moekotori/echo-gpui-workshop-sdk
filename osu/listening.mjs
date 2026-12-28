import { identity, lookup, play, observeQueue, remoteId } from './library.mjs';

const historyKey = 'osu.listen-history';
const same = (a, b) => a?.rate === b?.rate && a?.mode === b?.mode;
const owns = (entry, status) => Boolean(entry && (entry.local
    ? !status?.sourceTrack && entry.local === status?.currentTrackId
    : status?.sourceTrack?.provider === 'osu-audio' && remoteId(entry.row) === status.sourceTrack.providerTrackId));
export function compact(row) {
    return { beatmapsetId: row.beatmapsetId, beatmapId: row.beatmapId, title: String(row.title ?? '').slice(0, 180),
        artist: String(row.artist ?? '').slice(0, 120), mode: row.mode, difficulty: row.difficulty?.slice(0, 90),
        downloadable: row.downloadable !== false, rate: row.rate };
}

// Queue identity, speed ownership and history outlive the native page. An
// external queue edit must never trigger a stale append or a delayed seek.
export async function createListening(echo, state, changed) {
    const player = echo.playback;
    state.history = (await echo.storage.get(historyKey) ?? []).slice(0, 60);
    state.cupSpeed = await echo.storage.get('osu.cup-speed') !== false;
    let plan, current, previous, timer, owned, disposed = false, revision = 0, speedWork = Promise.resolve();
    let saves = Promise.resolve(), lastTime = 0, suppressed;
    function save() {
        const snapshot = state.history.map(entry => ({ ...entry }));
        saves = saves.then(() => echo.storage.set(historyKey, snapshot)).catch(() => {});
    }
    function remember(entry, status) {
        if (!entry || entry.local || entry === suppressed || !owns(entry, status)) return;
        const row = entry.row;
        const id = identity(row);
        const position = Math.max(0, Math.floor(status.positionSeconds || 0));
        const finished = status.state === 'ended' || (status.durationSeconds && position >= status.durationSeconds - 5);
        const old = state.history.find(item => identity(item) === id);
        const seconds = finished ? 0 : position || (entry.resume ? old?.seconds : 0) || 0;
        if (old === state.history[0] && old && seconds === old.seconds) return;
        state.history = [{ ...compact(row), seconds }, ...state.history.filter(item => identity(item) !== id)].slice(0, 60);
        save();
        if (state.shelf === 'history') changed();
    }
    function setRate(entry, token) {
        if (!player?.getSpeed || !player?.setSpeed) return;
        const rate = entry && state.cupSpeed && entry.row.rate;
        if (!owned && !rate && !previous?.row.rate) return;
        speedWork = speedWork.then(async () => {
            if (token !== revision || (!owned && !rate)) return;
            const now = await player.getSpeed();
            if (token !== revision) return;
            if (owned && !same(owned.applied, now)) {
                owned = undefined;
                return;
            }
            const base = owned?.base ?? now;
            const target = rate ? { rate: Math.round((rate + Number.EPSILON) * 100) / 100, mode: 'Speed' } : base;
            if (rate && (!owns(entry, await player.getStatus()) || token !== revision)) return;
            const applied = same(now, target) ? now : await player.setSpeed(target.rate, target.mode);
            owned = rate ? { base, applied: applied ?? target } : undefined;
            if (token !== revision && owned && !same(owned.applied, base)) {
                if (same(owned.applied, await player.getSpeed())) await player.setSpeed(base.rate, base.mode);
                owned = undefined;
            }
        }).catch(error => { if (!disposed) { state.notice = error.message; changed(); } });
    }
    function warm(entry) {
        if (!entry || entry.local || !echo.trusted?.invoke) return;
        void echo.trusted.invoke('osu:prefetch', { providerId: 'osu-audio', providerTrackId: remoteId(entry.row) }).catch(() => {});
    }
    async function extend(p, status, token) {
        if ((!p.cursor?.hasMore && !p.pending) || p.busy || p.entries.length - p.index > 8 || status.shuffleEnabled || status.repeatMode === 'one') return;
        if (!echo.queue.getState || !echo.queue.submitTracks) return;
        p.busy = true;
        try {
            const before = await echo.queue.getState();
            if (p !== plan || token !== revision || before.position !== p.index + p.base + 1) return;
            if (before.total !== p.total || (p.queueId != null && p.queueId !== before.queueId)) {
                p.cursor = null; p.pending = null;
                return;
            }
            const { signal } = p.stop;
            let rows = p.pending ?? [];
            for (let batch = 0; !rows.length && batch < 8 && p.cursor.hasMore; batch++) {
                rows = await p.cursor.next(signal);
            }
            if (!rows.length) return;
            p.pending = rows;
            const { result } = await lookup(echo, rows, p.directory);
            const fresh = rows.filter(row => {
                const local = result.get(identity(row));
                const key = (local ? 'local:' + local : 'audio:' + identity(row)) + ':' + (row.rate || 1);
                return (local || row.downloadable !== false) && !p.seen.has(key);
            });
            if (!fresh.length) { p.pending = null; return; }
            const now = await echo.queue.getState();
            if (signal.aborted || p !== plan || !p.cursor || token !== revision || now.queueId !== before.queueId ||
                now.position !== before.position || now.total !== p.total || !owns(current, await player.getStatus())) return;
            signal.throwIfAborted();
            if (token !== revision) return;
            await play(echo, fresh, result, 'append', undefined, { continuation: p });
            p.pending = null;
        } catch (error) {
            if (plan === p && !disposed && error.name !== 'AbortError') {
                state.notice = '续播加载失败 · ' + error.message;
                changed();
            }
        } finally { p.busy = false; }
    }
    async function watch(status) {
        if (!status || disposed) return;
        if (status.state === 'loading') {
            clearInterval(timer);
            timer = null;
            ++revision;
            return;
        }
        if (status.state === 'paused' && owns(current, status)) {
            remember(current, status);
            clearInterval(timer);
            timer = null;
            return;
        }
        const p = plan;
        const playing = status.state === 'playing';
        if (playing && current && owns(current, status) && timer && !p?.pendingStart
            && !owns(p?.entries[p.index + 1], status)) return;
        const token = ++revision;
        let entry;
        if (playing && p) {
            let index = p.index;
            if (!owns(p.entries[index], status)) index = p.entries.findIndex(e => owns(e, status));
            if (index >= 0 && echo.queue?.getState) {
                const q = await echo.queue.getState().catch(() => null);
                if (token !== revision || p !== plan || disposed) return;
                if (q && q.total === p.total && (p.queueId == null || p.queueId === q.queueId)) {
                    const exact = q.position - 1 - p.base;
                    if (owns(p.entries[exact], status)) index = exact;
                    p.queueId = q.queueId;
                } else if (q && p.queueId != null && p.queueId !== q.queueId) {
                    p.stop.abort();
                    p.cursor = null;
                    p.pending = null;
                    if (p.strict) index = -1;
                }
            }
            if (index >= 0) { p.index = index; entry = p.entries[index]; p.pendingStart = false; }
        }
        if (!entry && playing && status.sourceTrack?.provider === 'osu-audio') {
            const [set, chart] = status.sourceTrack.providerTrackId.split('-');
            if (/^[1-9]\d*$/u.test(set)) entry = { row: { beatmapsetId: set, beatmapId: chart,
                title: status.title || '谱面集 #' + set, artist: status.artist } };
        }
        if ((current !== entry || !playing) && current) remember(current, status);
        const switched = current !== entry;
        previous = current;
        current = entry;
        clearInterval(timer);
        timer = null;
        if (switched || !playing) setRate(entry, token);
        if (!entry || !playing) return;
        if (entry.resume && player.seekTrack && player.getTransport) {
            const target = entry.resume;
            const { state: transport } = await player.getTransport();
            if (token !== revision || !owns(entry, await player.getStatus()) || token !== revision) return;
            if (transport?.trackSequence != null && (!status.durationSeconds || target < status.durationSeconds - 3)) {
                await player.seekTrack(transport.trackSequence, target);
                status = { ...status, positionSeconds: target };
            }
            entry.resume = 0;
        }
        if (disposed || token !== revision) return;
        remember(entry, status);
        if (entry === p?.entries[p.index]) {
            if (!status.shuffleEnabled && status.repeatMode !== 'one') warm(p.entries[p.index + 1]);
            void extend(p, status, token);
        }
        lastTime = Date.now();
        timer = setInterval(async () => {
            if (disposed || token !== revision || !player?.getStatus) return;
            try {
                const tick = await player.getStatus();
                if (token !== revision || disposed || !owns(entry, tick)) return;
                if (Date.now() - lastTime >= 8000) { remember(entry, tick); lastTime = Date.now(); }
                if (p === plan && p && tick.state === 'playing') void extend(p, tick, token);
            } catch { /* The playback event remains authoritative during a reconnect. */ }
        }, 9000);
        timer.unref?.();
    }
    const detach = observeQueue(echo, (records, mode, index, options) => {
        const entries = records.map(e => ({ ...e, row: compact(e.row) }));
        if (mode === 'play') {
            plan?.stop.abort();
            entries[index].resume = options.resume;
            plan = { entries, index, base: 0, total: entries.length, stop: new AbortController(),
                cursor: options.cursor, directory: options.directory, pendingStart: true, strict: true,
                seen: new Set(entries.map(e => e.key)) };
        } else if (plan && (!options.continuation || options.continuation === plan)) {
            if (!options.continuation) { plan.cursor = null; plan.pending = null; plan.strict = false; plan.stop.abort(); }
            plan.entries.splice(mode === 'playNext' ? plan.index + 1 : plan.entries.length, 0, ...entries);
            plan.total += entries.length;
            plan.queueId = null;
            for (const { key } of entries) plan.seen.add(key);
            while (plan.seen.size > 1024) plan.seen.delete(plan.seen.keys().next().value);
            if (plan.entries.length > 1000 && plan.index > 100) {
                const drop = plan.index - 100;
                plan.entries.splice(0, drop);
                plan.base += drop;
                plan.index -= drop;
            }
            if (plan.entries.length > 2000) plan.entries.length = 2000;
        }
    });
    return {
        status: status => watch(status).catch(error => { if (!disposed) { state.notice = error.message; changed(); } }),
        async toggleSpeed() {
            state.cupSpeed = !state.cupSpeed;
            await echo.storage.set('osu.cup-speed', state.cupSpeed);
            setRate(current, revision);
            await speedWork;
        },
        clear() { suppressed = current; state.history = []; save(); return saves; },
        dispose() {
            disposed = true;
            plan?.stop.abort(); detach(); clearInterval(timer);
            setRate(null, ++revision);
            return Promise.all([saves, speedWork]);
        },
    };
}
