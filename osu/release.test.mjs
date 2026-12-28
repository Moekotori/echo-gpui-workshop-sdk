import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crc32, deflateRawSync } from 'node:zlib';
import { createFeed } from './feed.mjs';
import { createListening } from './listening.mjs';
import { createShelf } from './shelf.mjs';
import { play, identity, lookup } from './library.mjs';
import { matchingRow, highlights, exportPoster } from './scores.mjs';
import { createArtwork } from './artwork.mjs';
import { fromArchive } from './archive.mjs';
import { createPlayback } from './stream.mjs';
import { createPreview } from './preview.mjs';
const tick = () => new Promise(resolve => setImmediate(resolve));
const song = i => ({ beatmapsetId: String(1000 + i), beatmapId: String(2000 + i), title: 'Song ' + i,
    artist: 'Tester', rank: i + 1, pp: 66, downloadable: true });
const store = () => {
    const map = new Map();
    return { get: async key => structuredClone(map.get(key)), set: async (key, v) => map.set(key, structuredClone(v)) };
};
const status = (i, seconds = 0) => ({ state: 'playing', positionSeconds: seconds, durationSeconds: 200,
    sourceTrack: { provider: 'osu-audio', providerTrackId: (1000 + i) + '-' + (2000 + i) } });

test('4K selection carries the chart ID to local and remote playback, not a local 7K sibling', async () => {
    const set = { ...song(0), beatmapId: null, charts: [{ mode: 'mania', keys: 7, beatmapId: '77', stars: 2 },
        { mode: 'mania', keys: 4, beatmapId: '44', stars: 5 }] };
    const selected = matchingRow(set, { keys: '4' }, 'mania');
    assert.equal(selected.beatmapId, '44');
    assert.equal(selected.charts.length, 2);
    assert.equal(matchingRow(set, { keys: '4', stars: '2' }), undefined);
    assert.equal(matchingRow(set, { keys: '4' }, 'osu'), undefined);
    const echo = { library: { lookupCharts: async ({ queries }) => {
        assert.equal(queries[0].chartId, '44');
        return [[{ trackId: '7k', chartId: '77' }]];
    } }, queue: { submitTracks: async items => assert.equal(items[0].track.providerTrackId, '1000-44') } };
    const { result } = await lookup(echo, [selected]);
    await play(echo, [selected], result);
});

test('250 unchanged BP rows and a legacy 200-item snapshot do not produce false new labels', async () => {
    const storage = store();
    for (let pass = 0; pass < 3; pass++) {
        for (let offset = 0; offset < 250; offset += 50) {
            const rows = Array.from({ length: 50 }, (_, i) => song(i + offset));
            await highlights(storage, { userId: '21', view: 'bp', rows, offset }, 'osu', true);
            assert.equal(rows.filter(row => row.change).length, 0);
        }
        if (!pass) {
            const h = await storage.get('osu.bp-history');
            for (let i = 200; i < 250; i++) delete h['21.osu'].byId[2000 + i];
            await storage.set('osu.bp-history', h);
        }
    }
});

test('poster export fills 100 covers even if only 60 were ever on screen', async t => {
    let requests = 0, exported;
    const art = createArtwork({ request: async () => {
        requests++;
        return { ok: true, headers: { 'content-type': 'image/jpeg' }, bodyBase64: '/9j/AAAB' };
    } }, () => {});
    t.after(() => art.dispose());
    const rows = Array.from({ length: 100 }, (_, i) => song(i));
    art.update(null, rows.slice(0, 60), true);
    await tick();
    const echo = { files: { exportPoster: async value => { exported = value; return { saved: true }; } } };
    await exportPoster(echo, { view: 'bp', userId: '1', offset: 0 }, rows, 'osu', art);
    assert.equal(exported.items.filter(row => row.image).length, 100);
    assert.equal(requests, 100);
    await assert.rejects(art.preparePoster(rows, AbortSignal.abort()), { name: 'AbortError' });
});

async function playing(t) {
    const queue = [], rates = [], warmed = [], seeks = [];
    const model = { q: { position: 1, queueId: 1, total: 0 }, status: status(0), speed: { rate: 1.2, mode: 'Nightcore' } };
    const echo = { storage: store(), library: { lookupCharts: async ({ queries }) => queries.map(() => []) },
        queue: { getState: async () => ({ ...model.q }), submitTracks: async (items, mode, index) => {
            queue.push({ mode, items, index });
            model.q.total = mode === 'play' ? items.length : model.q.total + items.length;
            model.q.queueId++;
        } },
        trusted: { invoke: async (name, data) => { if (name === 'osu:prefetch') warmed.push(data.providerTrackId); } },
        playback: { getStatus: async () => model.status, getSpeed: async () => model.speed,
            getTransport: async () => ({ state: { trackSequence: 81 } }),
            seekTrack: async (...args) => seeks.push(args),
            setSpeed: async (rate, mode) => { rates.push(rate); return model.speed = { rate, mode }; } } };
    const state = {};
    const monitor = await createListening(echo, state, () => {});
    t.after(() => monitor.dispose());
    const update = async (s, i = 0) => {
        model.q.position = i + 1; model.status = s; await monitor.status(s); await tick();
    };
    return { echo, model, state, monitor, update, queue, rates, warmed, seeks };
}

test('playback continues beyond the 300-row cache and recovers the exact next cursor after switching views', async t => {
    const { echo, update, queue, warmed } = await playing(t);
    const page = offset => ({ rows: Array.from({ length: 50 }, (_, i) => song(offset + i)), offset, userId: '17', mode: 'osu',
        cursorNext: String(offset + 50), hasMore: offset < 450 });
    const list = createFeed(page(0), { view: 'search', mode: 'osu', pageSize: 50 }, null, async (_, { offset, cursor }) => {
        assert.equal(String(offset), cursor);
        return page(offset);
    });
    while (list.total < 400) await list.more();
    const rows = await list.loaded(30, 370);
    await play(echo, rows, new Map(), 'play', rows[0], { cursor: list.continuation(400) });
    list.cancel();
    await update(status(370));
    assert.equal(queue[0].items[0].track.providerTrackId, '1370-2370');
    assert.equal(warmed[0], '1371-2371');
    await update(status(395), 25);
    assert.equal(queue[1].mode, 'append');
    assert.equal(queue[1].items[0].track.providerTrackId, '1400-2400');
    await update(status(445), 75);
    assert.equal(queue[2].items[0].track.providerTrackId, '1450-2450');
});
test('changing the player queue cancels a pending continuation', async t => {
    const { echo, update, queue, model } = await playing(t);
    const task = Promise.withResolvers();
    await play(echo, [song(0)], new Map(), 'play', undefined, { cursor: { hasMore: true, next: () => task.promise } });
    await update(status(0));
    model.q.queueId++;
    task.resolve([song(1)]);
    await tick();
    assert.equal(queue.length, 1);
});
test('tournament speed follows the selected pick, restores the original mode and respects manual changes', async t => {
    const { echo, update, model, rates } = await playing(t);
    const picks = [{ ...song(0), rate: 1.5 }, { ...song(1), rate: 1.05 }, song(2)];
    await play(echo, picks, new Map());
    await update(status(0)); await update(status(1), 1); await update(status(2), 2);
    assert.deepEqual(rates, [1.5, 1.05, 1.2]);
    assert.equal(model.speed.mode, 'Nightcore');
    await update(status(0));
    model.speed = { rate: 0.9, mode: 'Speed' };
    await update({ state: 'playing', currentTrackId: 'another' });
    assert.equal(model.speed.rate, 0.9);
});
test('a paused online song resumes via a checked instance only after it actually starts', async t => {
    const { echo, state, update, seeks } = await playing(t);
    await play(echo, [song(0)], new Map());
    await update(status(0));
    await update({ ...status(0, 53.6), state: 'paused' });
    assert.equal(state.history[0].seconds, 53);
    await play(echo, [song(0)], new Map(), 'play', undefined, { resume: 53 });
    await update({ ...status(0), state: 'loading' });
    assert.equal(seeks.length, 0);
    await update(status(0));
    assert.deepEqual(seeks, [[81, 53]]);
    await update({ ...status(0, 199), state: 'ended' });
    assert.equal(state.history[0].seconds, 0);
});
test('clearing online history suppresses the active song until the user starts another song', async t => {
    const { echo, update, monitor, state } = await playing(t);
    await play(echo, [song(0), song(1)], new Map());
    await update(status(0));
    await monitor.clear();
    await update({ ...status(0, 52), state: 'paused' });
    assert.deepEqual(state.history, []);
    await update(status(1), 1);
    assert.deepEqual(state.history.map(row => row.title), ['Song 1']);
});
test('multi-selection keeps online rows after adding local songs to a playlist, then saves them to the shelf', async t => {
    const { echo, state, monitor } = await playing(t);
    const rows = [song(0), song(1)];
    const appended = [];
    state.highlighted = new Map(rows.map(row => [identity(row),row]));
    echo.library.lookupCharts = async ({queries}) => queries.map(q => q.chartId === '2000' ? [{trackId:'local'}] : []);
    echo.library.playlists = { list: async () => ({ items:[{id:'target',kind:'manual'}] }),
        appendNew: async (id, ids) => { appended.push([id,...ids]); return {added:ids.length}; } };
    const shelf = await createShelf(echo, state, monitor);
    await shelf.action({task:'lists'}, {});
    await shelf.action({task:'playlist',id:'target'}, {});
    assert.deepEqual(appended,[['target','local']]);
    assert.equal(state.highlighted.size, 1);
    await shelf.action({task:'save'}, {});
    assert.equal(state.saved[0].beatmapId,'2001');
    assert.equal(state.highlighted.size,0);
});

test('mania picker searches the scanned library without receipts or online IDs', async t => {
    const root = await mkdtemp(join(tmpdir(), 'osu-local-'));
    t.after(() => rm(root, { recursive:true, force:true }));
    const path = join(root, 'test.osu');
    await writeFile(path,'Mode:3\nTitle:Hello\nCircleSize:4\n[HitObjects]\n64,192,100,1,0,0:0:0:0:\n');
    const queries = [];
    const echo = { storage:store(), events:{on:()=>()=>{}}, playback:{getStatus:async()=>({state:'idle'})},
        library:{searchCharts:async input=>{
            queries.push(input.query);
            return {items:[{path,title:'Hello',mode:3,keys:4,trackId:'A',difficulty:'Normal'}],cursor:null};
        }} };
    const preview = createPreview(echo, async()=>({}), ()=>{});
    t.after(()=>preview.dispose());
    await preview.show();
    const list = await preview.action({operation:'previewSearch'},{'mania-search':'hello'});
    const view = await preview.action(list.layout.grid.items[0].children[1].action.input);
    assert.equal(view.rhythmPreview.trackId,'A');
    assert.deepEqual(queries,['','hello']);
});

function zip(files) {
    const bodies=[], headers=[];
    let offset=0;
    for (const [name,value] of Object.entries(files)) {
        const plain=Buffer.from(value), packed=deflateRawSync(plain), filename=Buffer.from(name);
        const local=Buffer.alloc(30), central=Buffer.alloc(46);
        local.writeUInt32LE(0x04034b50); central.writeUInt32LE(0x02014b50);
        local.writeUInt16LE(8,8); central.writeUInt16LE(8,10);
        central.writeUInt32LE(crc32(plain),16); central.writeUInt32LE(packed.length,20);
        central.writeUInt32LE(plain.length,24); central.writeUInt16LE(filename.length,28);
        central.writeUInt32LE(offset,42); local.writeUInt16LE(filename.length,26);
        bodies.push(local,filename,packed); headers.push(central,filename);
        offset+=30+filename.length+packed.length;
    }
    const end=Buffer.alloc(22), directory=Buffer.concat(headers);
    end.writeUInt32LE(0x06054b50); end.writeUInt16LE(headers.length/2,8); end.writeUInt16LE(headers.length/2,10);
    end.writeUInt32LE(directory.length,12); end.writeUInt32LE(offset,16);
    return Buffer.concat([...bodies,directory,end]);
}
const pack=zip({'a.osu':'BeatmapSetID:1000\nBeatmapID:2000\nAudioFilename:first.mp3\n','first.mp3':'ID3audio-test',
    'b.osu':'BeatmapSetID:1000\nBeatmapID:2001\nAudioFilename:second.mp3\n','second.mp3':'ID3another'});
test('fallback reads the precise .osu audio, validates set and does not guess multi-audio charts',async()=>{
    assert.equal((await fromArchive(pack,'1000','2001')).bytes.toString(),'ID3another');
    await assert.rejects(fromArchive(pack,'1000'),/多首歌曲/);
    await assert.rejects(fromArchive(pack,'1000','2002'),/对应难度/);
    await assert.rejects(fromArchive(pack,'999','2001'));
    await assert.rejects(fromArchive(pack.subarray(0,55),'1000','2000'));
    await assert.rejects(fromArchive(zip({'../unsafe.osu':'x'}),'1000','2000'));
});
test('primary metadata or media failure falls back to a single in-memory archive and supports seeking',async t=>{
    for(const metadataFailure of [true,false]) {
        let reads=0, details=0;
        const audio=createPlayback({details:async()=>{details++;return {title:'Song',downloadable:true}},
            transport:async (url,opts)=>{
                assert.equal(opts.credentials,'omit');
                const {hostname}=new URL(url);
                if(hostname==='api.sayobot.cn') return metadataFailure?new Response('',{status:503})
                    :Response.json({status:0,data:{sid:1000,bid_data:[{bid:2000,audio:'first.mp3'}]}});
                if(hostname==='dl.sayobot.cn')return new Response('',{status:502});
                if(hostname==='api.nerinyan.moe')return Response.redirect('https://dl.nerinyan.moe/v2/d/1000');
                assert.equal(hostname,'dl.nerinyan.moe');reads++;return new Response(pack);
            }});
        t.after(()=>audio.close());
        const input={providerId:'osu-audio',providerTrackId:'1000-2000'};
        audio.prefetch(input);
        const {url}=await audio.resolve(input);
        const part=await fetch(url,{headers:{range:'bytes=3-7'}});
        assert.equal(part.status,206);
        assert.equal(await part.text(),'audio');
        assert.equal(await (await fetch(url)).text(),'ID3audio-test');
        assert.equal(reads,1);assert.equal(details,1);
    }
});
