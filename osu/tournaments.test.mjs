import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { activate } from './page.mjs';
import { play, identity } from './library.mjs';
import { tournamentArchive } from './tournament-build.mjs';
import { pickLink, readEdition } from './tournaments.mjs';

const archive = await tournamentArchive();
const edition = event => readEdition(archive, archive.editions.find(e => e.event === event));
const nodes = node => node ? [node, ...(node.children ?? []).flatMap(nodes)] : [];
const findAction = (node, label) => nodes(node).find(child => child.action?.label === label)?.action;
const menuAction = (row, task) => row.contextMenu.find(item => item.input?.task === task);
const serialized = page => JSON.stringify(page.layout);

test('the rhythm archive keeps pick identities, editions, rates and exact chart links', () => {
    const groups = archive.editions.map(e => readEdition(archive, e));
    const picks = groups.flat();
    assert.equal(archive.cups.length, 16);
    assert.equal(groups.length, 117);
    assert.equal(groups.reduce((n, rows) => n + new Set(rows.map(p => p.round)).size, 0), 753);
    assert.equal(new Set(picks.map(p => p.pickId)).size, 10994);
    assert.equal(picks.length, archive.count);
    assert.equal(picks.filter(p => !p.downloadable).length, 84);
    assert.match(archive.notice, /osu-wiki/);
    const first = edition('OWC 2026')[0];
    assert.deepEqual([first.title, first.slot, first.round], ['Grief & Malice', 'NM1', 'Grand Finals']);
    assert.equal(pickLink(first), 'https://osu.ppy.sh/beatmapsets/2665930#osu/6042713');
    assert.equal(edition('MCNC 4K 2025').find(p => p.beatmapId === '5266925').rate, 1.05);
    assert.equal(edition('GBC 2024 秋季赛').find(p => p.beatmapId === '4881466').title, 'Teo');
});

async function fixture(t, preference) {
    const saved = new Map([['osu.tournament', preference]]);
    const played = [], links = [], downloads = [], batches = [];
    const listeners = new Set();
    const model = { info: { downloadable: true }, queue: { completion: 0 }, directory: undefined,
        status: { state: 'idle' }, reads: 0, pauses: 0, resumes: 0 };
    const status = value => { model.status = value; for (const cb of listeners) cb(value); };
    const app = await activate({
        events: { on: (event, cb) => {
            if (event === 'playback:status') listeners.add(cb);
            return () => listeners.delete(cb);
        } },
        playback: { getStatus: async () => model.status,
            pause: async () => { model.pauses++; status({ ...model.status, state: 'paused' }); },
            play: async () => { model.resumes++; status({ ...model.status, state: 'playing' }); } },
        storage: { get: async key => saved.get(key), set: async (key, data) => saved.set(key, structuredClone(data)) },
        network: { request: async () => ({ ok: false }), cancel: async () => {} },
        queue: { submitTracks: async (items, mode, index) => played.push({ items, mode, index }) },
        ui: { invalidatePage() {}, openSourceLink: async url => links.push(url) },
        library: { lookupCharts: async ({ queries, detailed }) => {
            batches.push(queries);
            if (model.indexError) throw Error('index offline');
            if (model.mania) return queries.map(({ chartId, setId }) => {
                if (setId !== model.mania.setId) return [];
                if (detailed) return [{ ...model.mania, chartId: '1', trackId: 'other' }, model.mania];
                return chartId === model.mania.chartId ? [model.mania] : [];
            });
            return queries.map(({ chartId }) => chartId === '6042713' ? [{ chartId, trackId: 'local-1' }] : []);
        } },
        trusted: { invoke: async (name, input) => {
            if (name === 'osu:sessionState' || name === 'osu:apiState') return { connected: false };
            if (name === 'osu:queueState') {
                model.reads++;
                if (model.queueError) throw Error('queue offline');
                return { queue: model.queue, directory: model.directory };
            }
            if (name === 'osu:chooseDirectory') return { directory: model.choose };
            if (name === 'osu:details') return model.info;
            if (name === 'osu:enqueue') { downloads.push(input); return {}; }
            throw Error(name);
        } },
    });
    t.after(() => app.dispose());
    const first = await app.open('osu');
    const open = findAction(first.layout.body, '比赛') ?? (first.layout.header && findAction(first.layout.header, '比赛'));
    assert.equal(open.input.operation, 'tournamentOpen');
    const act = (action, fields = {}) => app.action({ data: action.input, fields });
    let page = await act(open);
    assert.equal(page.title, '比赛');
    const step = async (action, fields) => page = await act(action, fields);
    const task = (task, data = {}) => step({ input: { ...page.fields[0].submit.input, task, ...data } });
    const choose = async (key, value) => {
        if (key === 'mode') return task('choose', { key, value });
        await task('menu', { key });
        const choice = nodes(page.layout.popover.node).find(n => n.action?.input.value === value);
        assert.ok(choice, key + ' = ' + value);
        return step(choice.action);
    };
    const search = query => step(page.fields[0].submit, { [page.fields[0].id]: query });
    return { app, get page() { return page; }, step, task, choose, search, open, model, played, downloads, links, batches,
        status, listeners, refresh: async () => page = await app.open('osu') };
}

test('signed-out browsing windows the full edition, filters, rejects stale events and restores selection', async t => {
    const f = await fixture(t);
    const { grid, key } = f.page.layout;
    assert.equal(grid.items.length, 48);
    assert.equal(grid.window.total, 127);
    assert.deepEqual(f.batches.map(q => q.length), [100, 27]);
    const stale = menuAction(grid.items[0], 'play');
    await f.task('window', { index: 125 });
    assert.equal(f.page.layout.key, key);
    assert.equal(f.page.layout.grid.window.offset, 79);
    await f.choose('round', 'Grand Finals');
    await f.choose('kind', 'NM');
    assert.equal(f.page.layout.grid.window.total, 5);
    const editor = f.page.fields[0].id;
    await f.search('ＭＡＴＴＡＹ 6042713');
    assert.equal(f.page.fields[0].id, editor);
    assert.equal(f.page.layout.grid.items.length, 1);
    await f.search('nothing-matches-123');
    assert.equal(f.page.layout.grid.window, undefined);
    await f.step(stale);
    assert.equal(f.played.length, 0);
    await f.task('reset');
    assert.notEqual(f.page.fields[0].id, editor);
    assert.equal(f.batches.length, 2);
    await f.step(f.page.escape);
    assert.equal(f.page.title, 'osu!');
    await f.step(f.open);
    assert.equal(f.page.layout.grid.window.total, 5);
    await f.choose('mode', 'mania');
    await f.choose('cup', 'GBC');
    await f.choose('event', 'GBC 2024 秋季赛');
    await f.search('4881466');
    const autumn = f.page.fields[0].id;
    assert.match(serialized(f.page), /Teo/);
    await f.step(menuAction(f.page.layout.grid.items[0], 'official'));
    assert.deepEqual(f.links, ['https://osu.ppy.sh/beatmapsets/2287843#mania/4881466']);
    await f.choose('event', 'GBC 2024 春季赛');
    assert.equal(f.page.fields[0].value, '');
    assert.notEqual(f.page.fields[0].id, autumn);
    assert.match(serialized(f.page), /2024 春季赛/);
    f.app.close('osu');
    assert.equal((await f.app.open('osu')).title, 'osu!');
});

test('playback uses local matches, exact remote difficulties and every filtered row beyond the visible slice', async t => {
    const f = await fixture(t);
    const [local, remote] = f.page.layout.grid.items;
    await f.step(menuAction(local, 'play'));
    await f.step(menuAction(remote, 'playNext'));
    await f.step(menuAction(remote, 'append'));
    assert.deepEqual(f.played.map(p => p.mode), ['play', 'playNext', 'append']);
    assert.deepEqual(f.played[0].items, ['local-1']);
    assert.equal(f.played[1].items[0].track.providerTrackId, '2665933-6042719');
    await f.step(findAction(f.page.layout.header, '连续播放'));
    assert.equal(f.played.at(-1).items.length, 127);
    await f.choose('round', 'Grand Finals');
    await f.choose('kind', 'NM');
    await f.task('playAll');
    assert.equal(f.played.at(-1).items.length, 5);
});

test('unlinked picks are searchable on the official site and excluded from playback and download', async t => {
    const f = await fixture(t, { event: 'MWC 4K 2018' });
    await f.task('playAll');
    assert.equal(f.played[0].items.length, 69);
    await f.search('Tom Encore Jig');
    const [jig] = f.page.layout.grid.items;
    assert.equal(menuAction(jig, 'play'), undefined);
    assert.equal(menuAction(jig, 'download'), undefined);
    await f.step(menuAction(jig, 'official'));
    assert.equal(new URL(f.links[0]).searchParams.get('q'), 'Tom Encore Jig');
    await f.task('download', { id: 4081 });
    assert.equal(f.downloads.length, 0);
    assert.match(serialized(f.page), /没有谱面链接/);
});

test('a missing tournament link requires an explicit matching difficulty and can be undone', async t => {
    const f = await fixture(t, { event: 'MWC 4K 2018' });
    await f.search('Tom Encore Jig');
    const open = () => f.step(menuAction(f.page.layout.grid.items[0], 'detail'));
    await open();
    const find = () => f.step(findAction(f.page.layout.popover.node, '查找谱面'), { 'cup-link': '1122' });
    f.model.info = { beatmapsetId: '1122', title: 'Jig', artist: 'Tom Encore', downloadable: true,
        charts: [{ beatmapId: '2222', mode: 'mania', keys: 7, difficulty: 'Wrong' },
            { beatmapId: '3333', mode: 'mania', keys: 4, difficulty: 'Right' }] };
    await find();
    assert.doesNotMatch(serialized(f.page), /Wrong/);
    assert.match(serialized(f.page), /Right/);
    assert.equal(f.played.length, 0);
    await f.step(findAction(f.page.layout.popover.node, '关联'));
    await f.step(f.page.escape);
    await f.step(menuAction(f.page.layout.grid.items[0], 'play'));
    assert.equal(f.played[0].items[0].track.providerTrackId, '1122-3333');
    await f.step(f.page.escape);
    await f.step(f.page.escape);
    await f.step(f.open);
    await f.search('Tom Encore Jig');
    await open();
    await f.step(findAction(f.page.layout.popover.node, '取消关联'));
    assert.equal(menuAction(f.page.layout.grid.items[0], 'play'), undefined);
});

test('download respects disabled or changed charts, picker cancellation, retry and close during lookup', async t => {
    const f = await fixture(t);
    const download = menuAction(f.page.layout.grid.items[1], 'download');
    f.model.info = { downloadable: false };
    await f.step(download);
    assert.match(serialized(f.page), /关闭下载/);
    f.model.info = { downloadable: true, charts: [{ beatmapId: '1234' }] };
    await f.step(download);
    assert.match(serialized(f.page), /该难度已不在/);
    f.model.info = { downloadable: true, charts: [{ beatmapId: '6042719' }] };
    await f.step(download);
    assert.equal(f.downloads.length, 0);
    f.model.choose = 'maps';
    f.model.queue.statuses = [{ beatmapsetId: '2665933', phase: 'error' }];
    await f.step(download);
    assert.deepEqual(f.downloads, [{ source: 'sayobot', redownload: true,
        items: [{ beatmapsetId: '2665933', title: 'I Am The One' }] }]);
    const pending = Promise.withResolvers();
    f.model.info = pending.promise;
    const action = f.step(download);
    f.app.close('osu');
    pending.resolve({ downloadable: true });
    await action;
    assert.equal(f.downloads.length, 1);
});

test('opening details from the menu, inspecting a round and navigating the queue preserve the visible selection', async t => {
    const f = await fixture(t);
    await f.task('window', { index: 92 });
    const { key, grid } = f.page.layout;
    assert.equal(grid.window.scrollKey, key);
    const reads = f.model.reads;
    const details = menuAction(grid.items[2], 'detail');
    await f.step(details);
    assert.ok(f.page.layout.popover.dialog);
    assert.equal(f.page.escape.input.task, 'dismiss');
    await f.step(f.page.escape);
    assert.equal(f.page.layout.grid.window.offset, grid.window.offset);
    assert.equal(f.model.reads, reads);
    await f.step(findAction(f.page.layout.header, '下载队列'));
    assert.equal(f.page.title, '下载队列');
    await f.step(f.page.escape);
    assert.equal(f.page.layout.grid.window.offset, grid.window.offset);
    assert.equal(f.page.layout.grid.window.scrollKey, key);
    await f.step(details);
    await f.step(findAction(f.page.layout.popover.node, '查看本轮图池'));
    assert.equal(f.page.layout.popover, undefined);
    assert.notEqual(f.page.layout.key, key);
    const all = edition('OWC 2026');
    const pick = all.find(p => p.pickId === details.input.id);
    assert.equal(f.page.layout.grid.window.total, all.filter(row => row.round === pick.round).length);
    await f.step(findAction(f.page.layout.header, '重置筛选'));
    assert.equal(f.page.layout.grid.window.total, 127);
});

test('live search uses the latest text, resets stale editors and restores filters per mode', async t => {
    const f = await fixture(t);
    const editor = f.page.fields[0];
    await f.search('gr');
    await f.step(editor.submit, { [editor.id]: '总决赛 #6042713' });
    assert.equal(f.page.layout.grid.items.length, 1);
    assert.match(serialized(f.page), /Grief & Malice/);
    await f.step(f.page.escape);
    assert.equal(f.page.fields[0].value, '');
    await f.step(editor.submit, { [editor.id]: 'stale' });
    assert.equal(f.page.layout.grid.window.total, 127);
    await f.step(findAction(f.page.layout.grid.items[0], '只看 NM'));
    await f.choose('round', 'Grand Finals');
    assert.equal(f.page.layout.grid.window.total, 5);
    await f.choose('mode', 'mania');
    await f.choose('cup', 'GBC');
    await f.choose('event', 'GBC 2024 秋季赛');
    await f.choose('mode', 'osu');
    assert.equal(f.page.layout.grid.window.total, 5);
    await f.choose('mode', 'mania');
    assert.match(serialized(f.page), /2024 秋季赛/);
});

test('from here submits the correct index and toggle checks the actual player before pausing', async t => {
    const f = await fixture(t);
    const remote = { state: 'playing', sourceTrack: { provider: 'osu-audio', providerTrackId: '2665933-6042719' } };
    await f.step(menuAction(f.page.layout.grid.items[1], 'playFrom'));
    assert.equal(f.played[0].index, 1);
    assert.equal(f.played[0].items.length, 127);
    f.status(remote);
    await f.refresh();
    const pause = findAction(f.page.layout.grid.items[1], '暂停');
    assert.ok(pause);
    await f.step(pause);
    await f.step(pause);
    assert.equal(f.model.resumes, 0);
    await f.step(findAction(f.page.layout.grid.items[1], '继续播放'));
    assert.deepEqual([f.model.pauses, f.model.resumes], [1, 1]);
    f.status({ state: 'playing', currentTrackId: 'local-1' });
    await f.step(pause);
    assert.equal(f.model.pauses, 1);
    assert.ok(findAction(f.page.layout.grid.items[0], '暂停'));
    await f.step(findAction(f.page.layout.header, '全部加入队列'));
    assert.equal(f.played.at(-1).mode, 'append');
    assert.equal(f.played.at(-1).items.length, 127);
    const before = f.listeners.size;
    await f.step(f.page.escape);
    assert.equal(f.listeners.size, before - 1);
});

test('skipped and duplicate tracks before a selected difficulty do not shift playback', async () => {
    const [first, second, third] = edition('OWC 2026');
    const rows = [{ downloadable: false }, first, second, third];
    const imported = new Map([[identity(first), 'same'], [identity(second), 'same']]);
    const selected = [];
    const echo = { queue: { submitTracks: async (items, mode, index) => selected.push(items[index]) } };
    await play(echo, rows, imported, 'play', second);
    await play(echo, rows, imported, 'play', third);
    assert.equal(selected[0], 'same');
    assert.equal(selected[1].track.providerTrackId, '2665936-6042724');
});

test('temporary queue and index failures keep the catalogue usable and can be retried', async t => {
    const f = await fixture(t);
    f.model.queueError = true;
    await f.step(findAction(f.page.layout.header, '下载队列'));
    assert.equal(f.page.title, '比赛');
    assert.match(serialized(f.page), /queue offline/);
    await f.task('window', { index: 97 });
    assert.equal(f.page.layout.grid.items.length, 48);
    f.model.queueError = false;
    f.model.indexError = true;
    await f.step(findAction(f.page.layout.footer, '重试'));
    assert.match(serialized(f.page), /index offline/);
    f.model.indexError = false;
    await f.step(findAction(f.page.layout.footer, '重试'));
    assert.equal(f.page.layout.footer, undefined);
    await f.task('window', { index: 0 });
    await f.step(menuAction(f.page.layout.grid.items[0], 'play'));
    assert.deepEqual(f.played.at(-1).items, ['local-1']);
});

test('a local mania selection opens its specific difficulty, then returns to the same detail', async t => {
    const f = await fixture(t);
    const dir = await mkdtemp(join(tmpdir(), 'osu-cup-preview-'));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const path = join(dir, 'four.osu');
    await writeFile(path, '[General]\nMode:3\n[Metadata]\nTitle:Hikari yo\n[Difficulty]\nCircleSize:4\n[HitObjects]\n64,192,200,1,0\n');
    const pick = edition('MWC 4K 2026')[0];
    f.model.mania = { path, mode: 3, setId: pick.beatmapsetId, chartId: pick.beatmapId, trackId: 'local-4k' };
    await f.choose('mode', 'mania');
    await f.search('#' + pick.beatmapId);
    const key = f.page.layout.key;
    await f.step(menuAction(f.page.layout.grid.items[0], 'detail'));
    await f.step(findAction(f.page.layout.popover.node, 'mania 预览'));
    assert.equal(f.page.rhythmPreview.trackId, 'local-4k');
    assert.equal(f.page.rhythmPreview.lanes, 4);
    assert.equal(f.played.length, 0);
    await f.step(f.page.escape);
    assert.equal(f.page.layout.key, key);
    assert.equal(f.page.fields[0].value, '#' + pick.beatmapId);
    assert.ok(f.page.layout.popover.dialog);
});

test('tournament artwork, title and primary click play the selected pick directly', async t => {
    const f = await fixture(t);
    const row = f.page.layout.grid.items[1];
    assert.equal(row.primaryOnClick, true);
    assert.equal(row.contextMenu[0].input.task, 'playFrom');
    for (const area of row.children.slice(1, 4)) {
        assert.equal(area.action.input.task, 'playFrom');
        assert.equal(area.activation, 'click');
    }
    await f.step(row.children[1].action);
    assert.equal(f.played.length, 1);
    assert.equal(f.played[0].index, 1);
    assert.equal(f.page.layout.popover, undefined);
    await f.step(menuAction(row, 'detail'));
    assert.ok(f.page.layout.popover.dialog);
    assert.equal(f.played.length, 1);
});
