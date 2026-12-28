import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { activate } from './page.mjs';
import { createArtwork } from './artwork.mjs';
import { highlights, matches, practice, readFilters, speedFor, exportPoster } from './scores.mjs';
import { identity, lookup, play, rowKey, syncTracks, uniqueTrack, registerAudio } from './library.mjs';
import { startCollection, savePresence } from './collection.mjs';
import { createPreview } from './preview.mjs';

const tick = () => new Promise(resolve => setImmediate(resolve));
const store = () => {
    const data = new Map();
    return { get: async key => structuredClone(data.get(key)), set: async (key, value) => data.set(key, structuredClone(value)),
        remove: async key => data.delete(key) };
};
const map = (n, extra = {}) => ({ beatmapsetId: String(1000 + n), beatmapId: String(2000 + n),
    title: 'Music ' + n, artist: 'Player', downloadable: true, mode: 'osu', rank: n + 1,
    stars: 5.1, grade: 'X', accuracy: 100, mods: 'HD DT', pp: 110, ...extra });
const profile = { id: '42', username: 'Player', avatarUrl: 'https://a.ppy.sh/42' };
const html = '<div data-react="profile-page" data-initial-data="' + JSON.stringify({ user: {
    id: 42, username: 'Player', country: { name: 'Test' }, playmode: 'osu',
} }).replaceAll('"', '&quot;') + '">';
const buttons = obj => {
    if (!obj || typeof obj !== 'object') return [];
    return [...(obj.action ? [obj.action] : []), ...Object.values(obj).flatMap(buttons)];
};
const output = obj => JSON.stringify(obj);
function fixture() {
    const enqueued = [], queue = { entries: [], total: 0, busy: false, importedCount: 0 };
    const model = { failed: false, rows: [map(0), map(1)] };
    const echo = { storage: store(), events: { on: () => () => {} }, ui: { invalidatePage() {}, 'gridWindow.columns': true, retainOnReturn: true },
        library: { lookupCharts: async ({ queries }) => queries.map(() => []) },
        network: { request: async ({ url }) => url.includes('/users/') ? { ok: true, body: html, url }
            : { ok: false }, cancel: async () => {} },
        playback: { getStatus: async () => ({ state: 'idle' }) },
        trusted: { invoke: async (name, input) => {
            switch (name) {
                case 'osu:sessionState': case 'osu:apiState': case 'osu:loginState': return { connected: false };
                case 'osu:queueState': return { directory: undefined, queue };
                case 'osu:chooseDirectory': return { directory: 'test', queue };
                case 'osu:load': return { profile, userId: '42', isOwnProfile: true, canBrowse: true, hasMore: !input.offset,
                    rows: input.offset ? [map(input.offset)] : model.rows, offset: input.offset, mode: input.mode, view: input.view };
                case 'osu:retry': enqueued.push(input); return { queue };
                case 'osu:enqueue': if (model.failed) throw Error('queue full');
                    enqueued.push(input); return { queue };
                case 'osu:details': return { charts: [map(0), map(1, { beatmapsetId: '1000' })] };
                default: throw Error(name);
            }
        } } };
    return { echo, model, enqueued, queue };
}
async function withPage(t) {
    const f = fixture();
    const page = await activate(f.echo);
    t.after(() => page.dispose());
    const act = (operation, data = {}, fields = {}) => page.action({ data: { operation, ...data }, fields });
    const first = await page.open('osu');
    assert.equal(first.hideHeader, true);
    const loaded = await act('browse', {}, { user: '42' });
    assert.equal(loaded.layout.grid.items.length, 2);
    const more = async () => {
        await page.action({ data: loaded.layout.grid.more.input });
        await tick();
        return page.open('osu');
    };
    return { ...f, page, loaded, act, more, select: n => act('select', { key: rowKey(map(n)) }) };
}
test('scrolling selection submits only selected sets and survives a failed submission', async t => {
    const { act, select, enqueued, model, more } = await withPage(t);
    await select(0);
    await more();
    await select(50);
    model.failed = true;
    assert.match(output(await act('downloadSelected')), /已选 2 个谱面集/);
    model.failed = false;
    const done = await act('downloadSelected');
    assert.deepEqual(enqueued[0].items.map(x => x.beatmapsetId), ['1000', '1050']);
    assert.doesNotMatch(output(done), /已选 2 个谱面集/);
});
test('downloading a single row preserves selections from earlier results', async t => {
    const { act, select, enqueued, more } = await withPage(t);
    await select(0); await more();
    assert.match(output(await act('download', { id: '1050' })), /已选 1 个谱面集/);
    await act('downloadSelected');
    assert.deepEqual(enqueued.map(x => x.items[0].beatmapsetId), ['1050', '1000']);
});
test('queue exposes both failures, skip duplicate set IDs and retry via newly selected source', async t => {
    const { act, enqueued, queue, model } = await withPage(t);
    model.rows = [map(0), map(1, { beatmapsetId: '1000' })];
    await act('refresh'); await act('selectPage'); await act('downloadSelected');
    assert.equal(enqueued[0].items.length, 1);
    Object.assign(queue, { total: 2, failed: 2, entries: [0, 1].map(i => ({
        ...map(i), phase: 'error', error: 'Error ' + i, source: 'sayobot',
    })) });
    const config = await act('source', { source: 'nerinyan' });
    assert.match(output(config), /Error 0/); assert.match(output(config), /Error 1/);
    assert.equal(buttons(config).filter(b => b.label === '重试').length, 2);
    await act('retry', { id: '1001' });
    assert.deepEqual(enqueued.at(-1), { id: '1001', source: 'nerinyan' });
    assert.doesNotMatch(output(config), /"source":"official"/);
});
test('chart identity wins, ambiguous sets are never resolved to their first audio', async () => {
    const hits = [{ chartId: '2000', trackId: 'A' }, { chartId: '2001', trackId: 'B' }];
    const rows = [map(0), map(1, { beatmapsetId: '1000' }), map(0, { beatmapId: undefined })];
    const echo = { library: { lookupCharts: async () => rows.map(() => hits) } };
    const { result, ambiguous } = await lookup(echo, rows);
    assert.deepEqual([...result.values()], ['A', 'B']);
    assert.equal(ambiguous.has('1000'), true);
    assert.equal(uniqueTrack(hits, map(2)), null);
    assert.equal(uniqueTrack([hits[0], hits[0]], rows[2]), 'A');
});
test('mixed queue preserves difficulty and plays full audio without invoking an import', async () => {
    let submitted, provider;
    const echo = { queue: { submitTracks: async (tracks, mode) => { submitted = { tracks, mode }; } },
        sources: { registerProvider: (id, _, handlers) => { assert.equal(id, 'osu-audio'); provider = handlers; } } };
    registerAudio(echo);
    const local = new Map([[identity(map(0)), 'T']]);
    await play(echo, [map(0), map(1), map(0)], local, 'append');
    assert.equal(submitted.mode, 'append');
    assert.equal(submitted.tracks.length, 2);
    assert.equal(submitted.tracks[0], 'T');
    assert.equal(submitted.tracks[1].track.providerTrackId, '1001-2001');
    assert.equal(submitted.tracks[1].track.title, 'Music 1');
    assert.ok(provider.search);
    await assert.rejects(play(echo, [map(2, { downloadable: false })], local));
    await play(echo, [map(0)], local, 'playNext');
    assert.equal(submitted.mode, 'playNext');
});
test('older GPUI plays clicked songs through the registered source without opening details', async t => {
    const { echo } = fixture();
    echo.ui = { invalidatePage() {} };
    const calls = [];
    let pending = 0, peak = 0;
    const access = async () => {
        peak = Math.max(peak, ++pending);
        await tick();
        pending--;
    };
    echo.storage.cache = { get: access, set: access };
    let provider;
    echo.queue = { playTrack: async track => calls.push(track) };
    echo.sources = {
        registerProvider: (_, options, handlers) => { provider = handlers; },
        playCollection: async (...args) => calls.push(args),
        queueCollectionTrack: async (...args) => calls.push(args),
    };
    const page = await activate(echo);
    t.after(() => page.dispose());
    await page.open('osu');
    const listing = await page.action({ data: { operation: 'browse' }, fields: { user: '42' } });
    assert.equal(pending, 0);
    assert.equal(peak, 1);
    const first = listing.layout.grid.items[0];
    const result = await page.action({ data: first.contextMenu[0].input, fields: {} });
    assert.equal(result.layout.popover, undefined);
    assert.equal(calls[0][0], 'osu-audio');
    assert.equal(calls[0][2].startTrackId, '1000-2000');
    assert.deepEqual((await provider.browse()).tracks, []);
    const rows = [map(2), map(3), map(4)];
    await play(echo, rows, new Map(), 'play', rows[1]);
    const [, collectionId, { startTrackId }] = calls[1];
    assert.equal(startTrackId, '1003-2003');
    const read = page => provider.listCollection({ collectionId, page, pageSize: 2 });
    assert.equal((await read(1)).hasMore, true);
    for (const row of rows) await play(echo, [row], new Map(), 'playNext');
    assert.deepEqual(calls.at(-1).slice(2), ['1004-2004', 'playNext']);
    const last = await read(2);
    assert.equal(last.hasMore, false);
    assert.equal(last.tracks[0].providerTrackId, '1004-2004');
    const local = new Map([[identity(rows[1]), 'local-id']]);
    await play(echo, rows, local, 'play', rows[1]);
    assert.equal(calls.at(-1), 'local-id');
    await assert.rejects(play(echo, rows, local), /混合播放/);
    await assert.rejects(play(echo, rows, new Map(), 'append'), /批量添加/);
    echo.sources.playCollection = async () => ({ state: 'error', error: 'failed' });
    await assert.rejects(play(echo, rows, new Map()), /failed/);
});
test('all 100 covers are delivered by size-bounded incremental updates in each layout', async () => {
    for (const wall of [false, true]) {
        let count = 0;
        const artwork = createArtwork({ request: async () => {
            count++;
            return { ok: true, headers: { 'content-type': 'image/jpeg' }, bodyBase64: '/9j/' + 'Z'.repeat(31996) };
        }, cancel: async () => {} }, () => {});
        artwork.update(profile, Array.from({ length: 100 }, (_, i) => map(i)), wall);
        await tick();
        const images = new Set();
        for (let i = 0; i < 12; i++) {
            const page = artwork.images('test');
            assert.ok(JSON.stringify(page.images).length < 340000);
            Object.keys(page.images).forEach(id => images.add(id));
        }
        assert.equal(count, 101);
        assert.equal(images.size, 101);
        assert.equal(artwork.images('test').known.size, 101);
        artwork.dispose();
    }
});
test('wall keeps grades, mod details and navigation metadata', async t => {
    const { act } = await withPage(t);
    const grid = (await act('layout', { wall: true })).layout.grid;
    assert.match(output(grid), /100% · X · HD DT/);
    assert.match(output(grid), /下一首播放/);
    assert.doesNotMatch(output(grid), /试听/);
});
test('filters bind BPM, length, keys, status, mapper and stars to one difficulty', () => {
    const filter = readFilters({ 'match-bpm': '120-170', 'match-stars': '5-7', 'match-length': '90-180',
        'match-keys': '4', 'match-status': 'ranked', 'match-mapper': 'Map' });
    const charts = [{ stars: 6, keys: 7, length: 120, bpm: 155 }, { stars: 4, keys: 4, length: 120, bpm: 155 }];
    const row = { charts, status: 'ranked', mapper: 'Mapper' };
    assert.equal(matches(row, filter), false);
    charts[0].keys = 4;
    assert.equal(matches(row, filter), true);
    assert.equal(matches(map(1), readFilters({ 'match-mods': 'DT HD', 'match-status': 'any' })), true);
    assert.throws(() => readFilters({ 'match-bpm': '200-30' }));
});
test('BP history compares only observed ranks and stays isolated per player and mode', async () => {
    const storage = store();
    const update = async (rows, mode = 'osu', userId = '42', offset = 0) => {
        await highlights(storage, { userId, rows, view: 'bp', offset }, mode, true);
        return rows.map(r => r.change);
    };
    assert.deepEqual(await update([map(0), map(1)]), ['', '']);
    assert.deepEqual(await update([map(1, { rank: 1, pp: 130 }), map(5, { rank: 2 })]), ['↑1 名 · +20.00pp', '新 BP']);
    assert.deepEqual(await update([map(11)], 'mania'), ['']);
    assert.deepEqual(await update([map(12)], 'osu', '8'), ['']);
    assert.deepEqual(await update([map(20)], 'osu', '42', 20), ['']);
});
test('rate follows the played score and loops use an explicit track instance', async () => {
    const changes = [];
    const echo = { storage: store(), playback: {
        getStatus: async () => ({ currentTrackId: 'T', durationSeconds: 180 }),
        getSegmentLoop: async () => ({ trackInstance: '13', available: true }),
        editSegmentLoop: async (instance, edit) => { assert.equal(instance, '13'); changes.push(edit); },
        setRate: async rate => changes.push(rate),
    } };
    assert.equal(speedFor({ mods: 'HT' }), 0.75);
    assert.equal(speedFor({ analysisMods: [{ acronym: 'DT', settings: { speed_change: 1.25 } }] }), 1.25);
    await assert.rejects(practice(echo, map(0), 'B', {}, 'practice'));
    await assert.rejects(practice(echo, map(0), 'T', { 'loop-start': '10', 'loop-end': '9' }, 'practice'));
    const saved = await practice(echo, map(0), 'T', { 'loop-start': '10', 'loop-end': '15' }, 'practice');
    assert.equal(saved.rate, 1.5);
    assert.deepEqual(changes.map(x => x.action ?? x), ['clear', 'move', 'move', 'toggle', 1.5]);
    assert.equal((await echo.storage.get('osu.practice'))['2000'].a, '10');
});
test('playlist sync pages by source and appends only newly matched identities', async () => {
    let created = 0;
    const set = new Set(['manual']);
    const echo = { storage: store(), library: {
        lookupCharts: async ({ queries }) => queries.map(item => [{ trackId: 'L' + item.chartId }]),
        playlists: { create: async () => ({ id: 'p' + ++created }), get: async () => ({ kind: 'manual' }),
            appendNew: async (_, tracks) => { const before = set.size; tracks.forEach(id => set.add(id)); return { added: set.size - before }; } },
    } };
    assert.equal(await syncTracks(echo,'a','Playlist',['x','x','y']), 2);
    assert.equal(await syncTracks(echo,'a','Playlist',['x','z']), 1);
    assert.equal(created, 1); assert(set.has('manual'));
    for (const view of ['bp', 'mostPlayed', 'favourites']) {
        const state = { filters: { view, mode: 'osu' }, data: { profile, userId: '42', view } };
        const job = startCollection(echo, async (_, input) => ({ ...input, userId: '42', rows: [map(input.offset)], hasMore: !input.offset }),
            state, 'playlist', () => {});
        await job.done;
    }
    assert.equal(created, 4);
    const job = startCollection(echo, async () => ({ userId: '42', rows: [], mode: 'osu' }),
        { filters: { view: 'bp', mode: 'osu' }, data: { profile, userId: '42' } }, 'playlist', () => {});
    job.cancel();
    await assert.rejects(job.done, { name: 'AbortError' });
});
test('profile, rotation, track follow and poster are built from score metadata', async () => {
    let poster;
    const echo = { storage: store(), playback: { getStatus: async () => ({}) },
        presence: { steam: { getStatus: async () => ({ allowed: true }) } },
        files: { exportPoster: async input => { poster = input; return { saved: true }; } } };
    await savePresence(echo, { rotation: { onStatus: async () => {} } },
        [{ ...map(0), trackId: 'T', text: 'BP #1' }], { kind: 'timer', interval: 60, fields: { id: true }, follow: true },
        { ...profile, userId: '42', mode: 'osu' });
    const saved = await echo.storage.get('osu.bp-presence-config');
    assert.equal(saved.mode, 'rotation');
    assert.equal(saved.rotationTrigger, 'timer');
    assert.equal(saved.followPlaying.userId, '42');
    assert.equal((await echo.storage.get('osu.bp-snapshot.osu')).rows[0].trackId, 'T');
    await exportPoster(echo, { view: 'bp', profile, userId: '42', offset: 0 }, [map(0)], 'osu', { cover: () => null });
    assert.equal(poster.items[0].label, '#1');
    assert.match(poster.suggestedName, /\.png$/u);
});
test('multi-audio receipt, 17+ mania difficulties, skin, saved selection and speed survive reopening', async t => {
    const root = await mkdtemp(join(tmpdir(), 'echo-osu-preview-'));
    t.after(() => rm(root, { recursive: true, force: true }));
    const outputPaths = ['a.ogg','b.ogg'].map(file => join(root, file));
    for (const path of outputPaths) await writeFile(path, 'audio');
    const charts = [];
    for (let i = 0; i < 19; i++) {
        const path = join(root, i + '.osu');
        await writeFile(path, 'Mode:3\nTitle:Test\nBeatmapSetID:1000\nBeatmapID:' + (2000+i) +
            '\nVersion:Map ' + i + '\nCircleSize:4\n[HitObjects]\n64,192,100,1,0,0:0:0:0:\n');
        charts.push({ path, trackId: i ? 'B' : 'A' });
    }
    await writeFile(join(root, '1000.osz.echo-import.json'), JSON.stringify({ charts, trackIds: ['A','B'], outputPaths }));
    const { result } = await lookup({}, [map(0), map(1, { beatmapsetId: '1000' })], root);
    assert.deepEqual([...result.values()], ['A', 'B']);
    const { echo } = fixture();
    echo.ui.chooseRhythmSkin = async () => ({ name: 'Test skin' });
    const launch = () => createPreview(echo, async () => ({ directory: root }), () => {});
    const preview = launch();
    await preview.show();
    await preview.action({ operation: 'previewSet', id: '1000' });
    await preview.action({ operation: 'previewDifficulty', index: 18 });
    await preview.action({ operation: 'previewSkin' });
    await preview.action({ operation: 'previewLoad' }, { speed: '2' });
    preview.dispose();
    const next = launch();
    const view = await next.show();
    assert.equal(view.hideHeader, true);
    assert.equal(view.rhythmPreview.trackId, 'B');
    assert.equal(view.rhythmPreview.leadMs, 900);
    assert.ok(view.rhythmPreview.skinRevision);
    assert.match(output(view), /Map 18/);
    assert.ok(view.fields.every(f => (f.control?.options.length ?? 0) <= 16));
    next.dispose();
});

test('virtual browsing keeps a stable view on return, including images, menus and loaded rows beyond the slice', async t => {
    const { echo } = fixture();
    const invoke = echo.trusted.invoke;
    let loads = 0, images = 0, played;
    const data = new Map();
    echo.storage.cache = {
        get: async (bucket, key) => structuredClone(data.get(bucket + key)),
        set: async (bucket, key, value) => data.set(bucket + key, structuredClone(value)),
    };
    echo.queue = { submitTracks: async tracks => { played = tracks; } };
    const original = echo.network.request;
    echo.network.request = async request => {
        if (request.url.includes('/users/')) return original(request);
        images++;
        return { ok: true, headers: { 'content-type': 'image/jpeg' }, bodyBase64: '/9j/AAAA' };
    };
    echo.trusted.invoke = async (name, input) => {
        if (name !== 'osu:load') return invoke(name, input);
        loads++;
        const rows = Array.from({ length: input.pageSize }, (_, i) => map(input.offset + i));
        return { profile, userId: '42', canBrowse: true, hasMore: input.offset < 100, rows,
            offset: input.offset, mode: input.mode, view: input.view, total: 150 };
    };
    await echo.storage.set('osu.gpui-browsing', { userTarget: '42', userMode: 'osu', view: 'bp' });
    const page = await activate(echo);
    t.after(() => page.dispose());
    const act = data => page.action({ data });
    await page.open('osu');
    await tick();
    let view = await page.open('osu');
    assert.equal(view.retainOnReturn, true);
    assert.equal(view.layout.grid.window.total, 50);
    assert.doesNotMatch(output(view), /上一页|下一页|本页|Best Performance|试听/);
    const key = view.layout.key;
    const more = view.layout.grid.more.input;
    await act(more);
    await act(more);
    await tick();
    assert.equal(loads, 2);
    view = await page.open('osu');
    assert.equal(view.layout.grid.window.total, 100);
    view = await act({ ...view.layout.grid.window.request.input, index: 87 });
    await tick();
    assert.equal(view.layout.grid.window.offset, 40);
    assert.equal(view.layout.grid.items.length, 60);
    assert.equal(view.layout.key, key);
    assert.match(output(view.layout.grid.items.at(-1)), /Music 99/);
    for (let i = 0; i < 3; i++) await page.open('osu');
    const before = images;
    page.close('osu');
    view = await page.open('osu', undefined, { mounting: true, retainedLayoutKey: key });
    assert.deepEqual(view.layout.images, {});
    assert.equal(view.layout.grid.window.offset, 40);
    assert.equal(images, before);
    assert.equal(loads, 2);
    await act({ operation: 'playPage' });
    assert.equal(played.length, 100);
    view = await act({ operation: 'layout', wall: true });
    assert.equal(view.layout.grid.maxColumns, 4);
    assert.equal(images, before);
    view = await act({ operation: 'detail', key: rowKey(map(87)) });
    assert.ok(view.layout.popover.dialog);
    assert.equal(view.retainOnReturn, undefined);
    await act(view.escape.input);
    page.close('osu');
    const next = await activate(echo);
    t.after(() => next.dispose());
    await next.open('osu');
    await tick();
    const restarted = await next.open('osu');
    assert.match(output(restarted.layout.grid.items[0]), /Music 0/);
    assert.ok(Object.keys(restarted.layout.images).length);
    assert.equal(loads, 2);
    assert.equal(images, before + 1); // Only the large detail image.
});

test('local selector continues across directory batches and closes its cursor', async t => {
    const root = await mkdtemp(join(tmpdir(), 'echo-osu-scroll-'));
    t.after(() => rm(root, { recursive: true, force: true }));
    for (let i = 1; i <= 82; i++) {
        await writeFile(join(root, i + '.osz.echo-import.json'), JSON.stringify({ outputPaths: [join(root, i + '.mp3')] }));
    }
    const { echo } = fixture();
    const preview = createPreview(echo, async () => ({ directory: root }), () => {});
    t.after(() => preview.dispose());
    let grid = (await preview.show()).layout.grid;
    assert.equal(grid.window.total, 40);
    grid = (await preview.action(grid.more.input)).layout.grid;
    assert.equal(grid.window.total, 80);
    grid = (await preview.action(grid.more.input)).layout.grid;
    assert.equal(grid.window.total, 82);
    assert.equal(grid.more, undefined);
    grid = (await preview.action({ ...grid.window.request.input, index: 79 })).layout.grid;
    assert.equal(grid.window.offset, 22);
    assert.equal(grid.items.length, 60);
    preview.pause();
    grid = (await preview.show()).layout.grid;
    assert.equal(grid.window.total, 40);
    preview.dispose();
});

test('single clicks on covers, titles and empty row space play music, only the menu opens details', async t => {
    const { echo } = fixture();
    Object.assign(echo.ui, { minLayoutWidth: true, hoverLift: true, backdrop: true,
        playingIndicator: true, keyedTransition: true, animatedTransform: true, enterTransition: true, canvas: true });
    const events = new Set(), queue = [];
    echo.events.on = (name, callback) => {
        if (name === 'playback:status') events.add(callback);
        return () => events.delete(callback);
    };
    const original = echo.trusted.invoke;
    let details = 0, resumes = 0;
    const pending = Promise.withResolvers();
    echo.trusted.invoke = (method, input) => {
        if (method === 'osu:details') { details++; return pending.promise; }
        return original(method, input);
    };
    let status = { state: 'idle' };
    const update = current => { status = current; for (const cb of events) cb(status); };
    echo.playback.getStatus = async () => status;
    echo.playback.pause = async () => update({ ...status, state: 'paused' });
    echo.playback.play = async () => { resumes++; update({ ...status, state: 'playing' }); };
    echo.queue = { submitTracks: async (tracks, mode) => { queue.push({ tracks, mode }); } };
    const page = await activate(echo);
    t.after(() => page.dispose());
    await page.open('osu');
    const act = (data, fields = {}) => page.action({ data, fields });
    const listing = await act({ operation: 'browse' }, { user: '42' });
    const first = listing.layout.grid.items[0];
    assert.equal(first.primaryOnClick, true);
    assert.equal(first.contextMenu[0].input.operation, 'play');
    assert.equal(first.children[1].action.input.operation, 'play');
    const fromTitle = await act(first.contextMenu[0].input);
    assert.equal(fromTitle.layout.popover, undefined);
    assert.equal(queue.length, 1);
    assert.equal(queue[0].tracks[0].track.providerTrackId, '1000-2000');
    const wall = await act({ operation: 'layout', wall: true });
    assert.equal(wall.layout.key, listing.layout.key);
    assert.equal(wall.layout.grid.window.scrollKey, listing.layout.grid.window.scrollKey);
    const [cover, metrics] = wall.layout.grid.items[1].children;
    assert.equal(cover.primaryOnClick, true);
    assert.equal(cover.contextMenu[0].input.operation, 'play');
    assert.equal(metrics.contextMenu[0].input.operation, 'play');
    const art = cover.children[0].children[0];
    assert.equal(art.hover, 'lift');
    assert.equal(art.action.input.operation, 'play');
    const fromCover = await act(art.action.input);
    assert.equal(queue[1].tracks[0].track.providerTrackId, '1001-2001');
    assert.equal(fromCover.layout.popover, undefined);
    assert.equal(details, 0);
    update({ state: 'playing', sourceTrack: { provider: 'osu-audio', providerTrackId: '1001-2001' } });
    const active = await page.open('osu');
    const tile = active.layout.grid.items[1];
    assert.match(output(tile), /playingIndicator/);
    assert.doesNotMatch(output(active.layout.grid.items[0]), /playingIndicator/);
    const paused = await act(buttons(tile).find(a => a.label === '暂停').input);
    const resume = paused.layout.grid.items[1].children[0].contextMenu[0];
    assert.equal(resume.label, '继续播放');
    await act(resume.input);
    assert.equal(resumes, 1);
    assert.equal(queue.length, 2);
    const more = metrics.contextMenu.find(entry => entry.input.operation === 'detail');
    const dialog = await act(more.input);
    assert.ok(dialog.layout.popover.dialog);
    await tick();
    assert.equal(details, 1);
    await act(dialog.escape.input);
    pending.resolve({ charts: [map(1)] });
    await tick();
    assert.equal((await page.open('osu')).layout.popover, undefined);
    assert.equal(queue.length, 2);
});

test('unavailable scores have no implicit dialog or playback on left click', async t => {
    const { act, model } = await withPage(t);
    model.rows = [map(17, { downloadable: false })];
    const list = await act('refresh');
    assert.equal(list.layout.grid.items[0].primaryOnClick, false);
    assert.ok(list.layout.grid.items[0].contextMenu.some(action => action.input.operation === 'detail'));
    const grid = await act('layout', { wall: true });
    assert.equal(grid.layout.grid.items[0].children[0].primaryOnClick, false);
    assert.ok(!buttons(grid.layout.grid.items[0]).some(a => a.input.operation === 'play'));
});
