import { inflateRawSync } from 'node:zlib';
import { identity, lookup, play, playbackState } from './library.mjs';
import { tournamentPage, roundName } from './tournament-view.mjs';

const preferenceKey = 'osu.tournament';
const pageSize = 48;
const normalized = value => String(value ?? '').normalize('NFKC').toLowerCase().trim();

// The adapter embeds one compressed block per event, not a second hand-maintained list.
async function catalog() {
    if (typeof rhythmArchive !== 'undefined') return rhythmArchive;
    const { tournamentArchive } = await import('./tournament-build.mjs');
    return tournamentArchive();
}

export function readEdition(archive, edition) {
    const pools = JSON.parse(inflateRawSync(Buffer.from(edition.data, 'base64'), {
        maxOutputLength: 1024 * 1024,
    }).toString('utf8'));
    const mode = archive.cupModes[edition.cup];
    return pools.flatMap(([round, picks]) => picks.map(
        ([pickId, slot, kind, set, chart, artist, title, mapper, rate]) => ({
            pickId, slot, kind, round, artist, title, mapper, rate, mode,
            beatmapsetId: set ? String(set) : undefined,
            beatmapId: chart ? String(chart) : undefined,
            downloadable: Boolean(set && chart),
        })));
}

export function pickLink(pick) {
    if (pick.beatmapId && pick.beatmapsetId) {
        return 'https://osu.ppy.sh/beatmapsets/' + pick.beatmapsetId + '#' + pick.mode + '/' + pick.beatmapId;
    }
    const query = new URLSearchParams({ q: [pick.artist, pick.title].filter(Boolean).join(' ') });
    return 'https://osu.ppy.sh/beatmapsets?' + query;
}

const linksKey = 'osu.tournament-links';
const idPattern = /^[1-9]\d{0,14}$/u;
const bindingKey = (event, pick) => [event, pick.round, pick.slot, pick.title].join('/');

export function createTournaments(echo, invoke, invalidate, art, preferences = {}, listening) {
    const state = { active: false, query: '', round: '', kind: '', index: 0, imported: new Map(), notice: '' };
    let archive, generation = 0, revision = 0, queueTimer, disposed = false, session = 0, editor = 0;
    let unsubscribe, queueKey, renderToken = 0;
    const recent = new Map();
    const visible = () => state.active && !state.paused && !disposed;
    const local = item => state.imported.get(identity(item));
    const phase = item => state.queue?.statuses?.find(s => s.beatmapsetId === item.beatmapsetId)?.phase;
    const busy = item => ['starting', 'pending', 'downloading', 'importing'].includes(phase(item));
    const playing = (item, status = state.status) => playbackState(status, item, local(item));
    function onStatus(status) {
        const old = state.status;
        state.status = status;
        if (visible() && (old?.state !== status.state || old?.currentTrackId !== status.currentTrackId
            || old?.sourceTrack?.providerTrackId !== status.sourceTrack?.providerTrackId)) invalidate();
    }
    const selected = () => ({ event: state.edition.event, round: state.round, kind: state.kind });
    const options = () => ({
        mode: [...new Set(archive.cups.map(cup => archive.cupModes[cup]))],
        cup: archive.cups.filter(cup => archive.cupModes[cup] === state.mode),
        event: archive.editions.filter(e => e.cup === state.edition.cup).map(e => e.event),
        round: ['', ...new Set(state.picks.map(pick => pick.round))],
        kind: ['', ...new Set(state.picks.filter(pick => !state.round || state.round === pick.round).map(pick => pick.kind))],
    });

    function loadEdition(edition, saved) {
        ++generation;
        state.edition = edition;
        state.mode = archive.cupModes[edition.cup];
        state.picks = readEdition(archive, edition);
        for (const pick of state.picks) {
            if (pick.downloadable) continue;
            const savedLink = state.links?.[bindingKey(edition.event, pick)];
            if (savedLink && idPattern.test(savedLink.beatmapsetId) && idPattern.test(savedLink.beatmapId))
                Object.assign(pick, savedLink, { linked: true, downloadable: true });
        }
        state.round = state.kind = state.query = '';
        if (saved?.event === edition.event) {
            if (options().round.includes(saved.round)) state.round = saved.round;
            if (options().kind.includes(saved.kind)) state.kind = saved.kind;
        }
        // GPUI keeps the live editor and its caret for a given field ID.
        state.queryId = 'cup-query-' + ++editor;
        state.imported.clear();
        state.needsLookup = true;
    }

    function filter() {
        const terms = normalized(state.query).split(/\s+/u).filter(Boolean);
        state.results = state.picks.filter(pick => {
            if (state.round && pick.round !== state.round || state.kind && pick.kind !== state.kind) return false;
            if (!terms.length) return true;
            const text = normalized([pick.artist, pick.title, pick.mapper, pick.slot, pick.round, roundName(pick.round),
                pick.beatmapId && '#' + pick.beatmapId, pick.beatmapsetId && '#' + pick.beatmapsetId].join(' '));
            return terms.every(term => text.includes(term));
        });
        state.index = 0;
        state.revision = ++revision;
        state.menu = null;
        state.detail = null;
        state.candidates = null;
    }

    async function refreshLocal() {
        if (!visible()) { state.needsLookup = true; return; }
        const expected = ++generation;
        const hits = new Map();
        // One edition is bounded. Filtering and scrolling reuse its local matches.
        const candidates = state.picks.filter(row => row.downloadable);
        for (let start = 0; start < candidates.length; start += 100) {
            const batch = candidates.slice(start, start + 100);
            const { result } = await lookup(echo, batch, state.directory);
            if (expected !== generation || !state.active) return;
            for (const [key, trackId] of result) hits.set(key, trackId);
        }
        if (expected === generation) {
            state.imported = hits;
            state.needsLookup = false;
            state.lookupError = '';
        }
    }

    async function queue(rows, start, token) {
        const key = state.revision + '/' + start;
        if (key === queueKey && !state.needsLookup) return;
        clearTimeout(queueTimer);
        const expected = session;
        const current = state.revision;
        const ids = [...new Set(rows.filter(row => row.downloadable).map(row => row.beatmapsetId))];
        const valid = () => visible() && token === renderToken && expected === session && current === state.revision;
        try {
            const status = await invoke('queueState', { ids });
            if (!valid()) return;
            if (state.directory !== status.directory || state.queue?.completion !== status.queue?.completion) {
                state.needsLookup = true;
            }
            state.queue = status.queue;
            state.directory = status.directory;
            state.queueError = '';
        } catch (error) {
            if (!valid()) return;
            state.queueError = '暂时无法读取下载队列 · ' + error.message;
        }
        queueKey = key;
        if (state.needsLookup) {
            try { await refreshLocal(); }
            catch (error) {
                if (!valid()) return;
                state.needsLookup = false;
                state.imported.clear();
                state.lookupError = '暂时无法匹配本地歌曲 · ' + error.message;
            }
        }
        if (state.queue?.busy && valid() && !state.queueError) {
            queueTimer = setTimeout(() => { queueKey = undefined; if (visible()) invalidate(); }, 650);
        }
    }

    let spotlights;
    async function highlights() {
        if (spotlights) return spotlights;
        archive ??= await catalog();
        const seen = new Set();
        spotlights = [];
        for (const edition of archive.editions) {
            const mode = archive.cupModes[edition.cup];
            if (seen.has(mode)) continue;
            const picks = readEdition(archive, edition);
            const lead = picks.find(item => item.downloadable);
            if (!lead) continue;
            seen.add(mode);
            spotlights.push({ event: edition.event, mode, count: picks.length, beatmapsetId: lead.beatmapsetId });
            if (seen.size === 4) break;
        }
        return spotlights;
    }

    async function open(mode, event) {
        const expected = ++session;
        archive ??= await catalog();
        const [preference, status, links] = await Promise.all([
            echo.storage.get(preferenceKey), echo.playback?.getStatus?.().catch(() => null),
            echo.storage.get(linksKey),
        ]);
        if (disposed || expected !== session) return;
        state.links = links ?? {};
        const edition = archive.editions.find(e => e.event === (event ?? preference?.event))
            ?? archive.editions.find(e => archive.cupModes[e.cup] === mode) ?? archive.editions[0];
        loadEdition(edition, event ? undefined : preference);
        state.status = status;
        unsubscribe ??= echo.events.on('playback:status', onStatus);
        state.active = true;
        state.paused = false;
        state.notice = '';
        state.lookupError = state.queueError = '';
        filter();
    }

    async function choose(key, value) {
        const choices = options();
        if (!Object.hasOwn(choices, key) || !choices[key].includes(value)) throw Error('请重新选择赛事');
        if (value === (key === 'cup' || key === 'event' ? state.edition[key] : state[key])) return;
        recent.set('mode/' + state.mode, selected());
        recent.set('cup/' + state.edition.cup, selected());
        if (key === 'mode' || key === 'cup') {
            const saved = recent.get(key + '/' + value);
            const edition = archive.editions.find(e => e.event === saved?.event)
                ?? archive.editions.find(e => key === 'mode' ? archive.cupModes[e.cup] === value : e.cup === value);
            loadEdition(edition, saved);
        }
        if (key === 'event') loadEdition(archive.editions.find(e => e.event === value));
        if (key === 'round') {
            state.round = value;
            if (!options().kind.includes(state.kind)) state.kind = '';
        }
        if (key === 'kind') state.kind = value;
        filter();
        await echo.storage.set(preferenceKey, selected());
    }

    async function download(item, source) {
        const expected = state.revision;
        if (local(item) || busy(item)) return;
        const info = await invoke('details', { id: item.beatmapsetId });
        if (!visible() || expected !== state.revision) return;
        if (!info.downloadable) throw Error('该谱面已关闭下载');
        if (info.charts && !info.charts.some(chart => chart.beatmapId === item.beatmapId)) {
            throw Error('该难度已不在当前谱面集中，请在官网核对');
        }
        if (!state.directory) {
            const target = await invoke('chooseDirectory');
            if (!visible() || expected !== state.revision || !target?.directory) return;
            state.directory = target.directory;
        }
        const items = [{ beatmapsetId: item.beatmapsetId, title: item.title }];
        await invoke('enqueue', { items, source, redownload: phase(item) === 'error' });
        queueKey = undefined;
        if (state.active && expected === state.revision) state.notice = '已加入下载队列 · ' + item.title;
    }

    async function findLink(item, fields) {
        const query = (fields['cup-link'] ?? item.title).trim().slice(0, 190);
        const path = /^https:\/\/osu\.ppy\.sh\/beatmapsets\/([1-9]\d{0,14})(?:#(?:mania|taiko|osu|fruits)\/([1-9]\d{0,14}))?$/u.exec(query);
        const id = path?.[1] ?? (idPattern.test(query) ? query : undefined);
        const request = ++generation;
        const sets = id ? [await invoke('details', { id })]
            : (await invoke('load', { view: 'search', mode: item.mode, query, offset: 0, pageSize: 50 })).rows;
        if (!visible() || state.detail !== item || request !== generation) return;
        state.candidates = [];
        for (const set of sets) {
            if (!set.downloadable || !idPattern.test(set.beatmapsetId)) continue;
            for (const chart of set.charts ?? []) {
                if (chart.mode !== item.mode || !idPattern.test(chart.beatmapId) || (path?.[2] && chart.beatmapId !== path[2])) continue;
                if (item.mode === 'mania' && chart.keys && /\b[47]K\b/u.test(state.edition.event)
                    && !state.edition.event.includes(chart.keys + 'K')) continue;
                state.candidates.push({ beatmapsetId: set.beatmapsetId, beatmapId: chart.beatmapId,
                    title: set.title, artist: set.artist, difficulty: chart.difficulty, mapper: set.mapper });
                if (state.candidates.length >= 24) break;
            }
            if (state.candidates.length >= 24) break;
        }
        state.linkQuery = query;
        state.notice = state.candidates.length ? '请核对曲师、谱师和难度，再保存关联' : '没有匹配的难度，请尝试谱面集编号或官网链接';
    }

    async function saveLink(item, chartId) {
        const key = bindingKey(state.edition.event, item);
        const links = { ...state.links };
        if (chartId) {
            const hit = state.candidates?.find(row => row.beatmapId === chartId);
            if (!hit) throw Error('请先查找并核对谱面');
            links[key] = { beatmapsetId: hit.beatmapsetId, beatmapId: hit.beatmapId };
        } else delete links[key];
        await echo.storage.set(linksKey, links);
        state.links = links;
        if (state.detail !== item) return;
        Object.assign(item, { beatmapsetId: links[key]?.beatmapsetId, beatmapId: chartId,
            downloadable: Boolean(chartId), linked: Boolean(chartId) });
        state.candidates = null;
        state.needsLookup = true;
        state.revision = ++revision;
        state.notice = chartId ? '已保存关联' : '已取消关联';
    }

    async function action(input, fields, source, requireSource) {
        if (!visible()) return;
        // A live submit can be queued while the previous search is finishing.
        if (input.task === 'search') {
            if (input.editor !== state.queryId || !Object.hasOwn(fields, state.queryId)) return;
        } else if (input.revision !== state.revision) return;
        if (input.task === 'window') {
            if (Number.isSafeInteger(input.index)) state.index = Math.max(0, Math.min(input.index, state.results.length - 1));
            return;
        }
        state.notice = '';
        if (input.task === 'menu') {
            if (!['cup', 'event', 'round', 'kind'].includes(input.key)) throw Error('请重新选择筛选项');
            state.menu = state.menu === input.key ? null : input.key;
            return;
        }
        state.menu = null;
        if (input.task === 'dismiss') { state.detail = null; return; }
        if (input.task === 'refresh') {
            state.needsLookup = true;
            state.retryArt = true;
            return;
        }
        if (input.task === 'choose') return choose(input.key, input.value);
        if (['search', 'reset', 'clearFilters'].includes(input.task)) {
            if (input.task !== 'search') {
                state.queryId = 'cup-query-' + ++editor;
                state.query = '';
                if (input.task === 'clearFilters') state.round = state.kind = '';
            } else {
                const query = (fields[state.queryId] ?? '').slice(0, 2048);
                if (query === state.query) return;
                state.query = query;
            }
            filter();
            if (input.task === 'clearFilters') await echo.storage.set(preferenceKey, selected());
            return;
        }
        if (input.task === 'playAll' || input.task === 'appendAll') {
            const append = input.task === 'appendAll';
            const n = await play(echo, state.results, state.imported, append ? 'append' : 'play');
            state.notice = (append ? '已加入队列 ' : '连续播放 ') + n + ' 首';
            return;
        }
        const item = state.results.find(pick => pick.pickId === input.id);
        if (!item) throw Error('图池已切换，请重新选择');
        if (input.task === 'detail') {
            state.detail = item; state.candidates = null; state.linkQuery = item.title; return;
        }
        if (input.task === 'cupSpeed') return listening?.toggleSpeed();
        if (state.detail === item && !item.downloadable && input.task === 'findLink') return findLink(item, fields);
        if (state.detail === item && !item.downloadable && input.task === 'bind' && input.chart) return saveLink(item, input.chart);
        if (state.detail === item && item.linked && input.task === 'unlink') return saveLink(item);
        if (input.task === 'roundOnly') {
            state.round = item.round;
            state.kind = state.query = '';
            state.queryId = 'cup-query-' + ++editor;
            filter();
            return echo.storage.set(preferenceKey, selected());
        }
        if (input.task === 'official') return echo.ui.openSourceLink(pickLink(item));
        if (!item.downloadable) throw Error('该选曲没有谱面链接，请在官网搜索');
        if (input.task === 'download') { requireSource(); return download(item, source); }
        if (input.task === 'preview') {
            if (!local(item) || item.mode !== 'mania') throw Error('请先导入对应的 mania 谱面');
            return { preview: item };
        }
        if (input.task === 'toggle') {
            const status = await echo.playback.getStatus();
            if (!visible() || input.revision !== state.revision) return;
            const mode = playing(item, status);
            if (mode !== input.intent) { state.status = status; return; }
            if (mode === 'playing') await echo.playback.pause();
            else if (mode === 'paused') await echo.playback.play();
            else { state.status = status; return; }
            state.status = await echo.playback.getStatus();
            return;
        }
        if (input.task === 'playFrom') {
            await play(echo, state.results, state.imported, 'play', item);
            return;
        }
        if (!['play', 'append', 'playNext'].includes(input.task)) throw Error('未知的图池操作');
        await play(echo, [item], state.imported, input.task);
        if (input.task !== 'play') state.notice = input.task === 'append' ? '已加入队列' : '已安排为下一首';
    }

    function pause() {
        state.paused = true;
        ++renderToken;
        ++generation;
        state.menu = null;
        clearTimeout(queueTimer);
        queueKey = undefined;
        art.pause();
    }

    function resume() {
        state.paused = false;
        state.needsLookup = true;
        art.resume();
    }

    function close() {
        ++session;
        if (!state.active) return;
        pause();
        state.active = false;
        unsubscribe?.();
        unsubscribe = undefined;
        state.detail = state.status = null;
        state.queue = null;
        state.picks = state.results = [];
        state.imported.clear();
    }

    return {
        get active() { return state.active; },
        open, close, action, refreshLocal, pause, resume, highlights,
        async render(notice) {
            const start = Math.max(0, Math.min(state.index - 12, state.results.length - pageSize));
            const rows = state.results.slice(start, start + pageSize);
            const token = ++renderToken;
            await queue(rows, start, token);
            if (!visible() || token !== renderToken) return;
            const key = 'tournament-' + state.revision;
            art.update(null, rows, false, state.retryArt, state.detail?.beatmapsetId, Math.max(0, state.index - start));
            state.retryArt = false;
            return tournamentPage({ ...state, key, rows, start, cupSpeed: preferences.cupSpeed, lift: echo.ui.hoverLift, choices: options(), colors: archive.slotColors,
                local, phase, busy, playing, notice: notice || state.notice }, art.images(key));
        },
        dispose() { disposed = true; close(); },
    };
}
