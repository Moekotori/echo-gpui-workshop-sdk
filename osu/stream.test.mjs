import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayback, selectAudio } from './stream.mjs';

const chart = { sid: 123, bid_data: [{ bid: 41, audio: 'A song.mp3' }, { bid: 42, audio: 'mix/two.ogg' }] };
const input = { providerId: 'osu-audio', providerTrackId: '123-42' };
const details = async () => ({ downloadable: true, title: 'Track', artist: 'Artist' });
const metadata = () => Response.json({ status: 0, data: chart });

test('audio uses an exact set and difficulty, or a single unambiguous audio file', () => {
    assert.equal(selectAudio('123', '41', chart).url, 'https://dl.sayobot.cn/beatmaps/files/123/A%20song.mp3');
    assert.equal(selectAudio('123', '42', chart).extension, 'ogg');
    assert.throws(() => selectAudio('123', undefined, chart), /多首歌曲/);
    assert.throws(() => selectAudio('123', '47', chart), /该难度/);
    assert.throws(() => selectAudio('111', '42', chart), /对应的谱面集/);
    assert.equal(selectAudio('123', undefined, { ...chart, bid_data: chart.bid_data.slice(0,1) }).extension, 'mp3');
    for (const audio of ['../other.mp3', '..\\other.mp3', 'file:///other.mp3', 'https://example.org/a.mp3', 'a.osz'])
        assert.throws(() => selectAudio('123', '42', { ...chart, bid_data: [{ bid: 42, audio }] }));
});

test('relay serves the full file, forwards seeks, strips credentials and shuts down', async t => {
    const file = Buffer.from('OggS0123456789abcdef');
    let calls = 0;
    const relay = createPlayback({ details, transport: async (url, options) => {
        if (String(url).startsWith('https://api.sayobot.cn/')) { calls++; return metadata(); }
        assert.equal(options.credentials, 'omit');
        assert.equal(options.redirect, 'manual');
        assert.equal(options.headers.Cookie, undefined);
        if (url.hostname === 'dl.sayobot.cn') {
            assert.equal(url.pathname, '/beatmaps/files/123/mix/two.ogg');
            return Response.redirect('https://cmcc.sayobot.cn:25225/asset', 302);
        }
        if (!options.headers.Range) return new Response(file, { headers: { 'content-length': String(file.length) } });
        const [a, b] = options.headers.Range.slice(6).split('-').map(Number);
        return new Response(file.subarray(a, b + 1), { status: 206, headers: {
            'content-length': String(b - a + 1), 'content-range': 'bytes ' + a + '-' + b + '/' + file.length,
        } });
    } });
    t.after(() => relay.close());
    const { url, localChart } = await relay.resolve(input);
    assert.deepEqual(localChart, { format: 'osu', setId: '123', chartId: '42' });
    assert.equal(new URL(url).hostname, '127.0.0.1');
    const head = await fetch(url, { method: 'HEAD' });
    assert.equal(head.status, 200);
    assert.equal(head.headers.get('content-length'), String(file.length));
    assert.equal(head.headers.get('content-type'), 'audio/ogg');
    const full = await fetch(url);
    assert.deepEqual(Buffer.from(await full.arrayBuffer()), file);
    const seek = await fetch(url, { headers: { range: 'bytes=9-16', cookie: 'test-only' } });
    assert.equal(seek.status, 206);
    assert.equal(seek.headers.get('content-range'), 'bytes 9-16/' + file.length);
    assert.deepEqual(Buffer.from(await seek.arrayBuffer()), file.subarray(9, 17));
    assert.equal((await fetch(url, { headers: { range: 'bytes=1-3,7-10' } })).status, 416);
    assert.equal((await fetch(url + 'other')).status, 404);
    assert.notEqual((await relay.resolve(input)).url, url);
    assert.equal(calls, 1);
    relay.close();
    await assert.rejects(relay.resolve(input), { name: 'AbortError' });
    await assert.rejects(fetch(url));
});

test('missing mirror audio never substitutes another difficulty or prompts for login', () => {
    const missing = { sid: 123, bid_data: [{ bid: 41, audio: 'other.mp3' }, { bid: 42, audio: '' }] };
    assert.throws(() => selectAudio('123', '42', missing), /镜像暂无.*换源下载/);
});

test('cancelled and unavailable maps never request mirror audio', async () => {
    let requests = 0;
    const relay = createPlayback({ details: async () => ({ downloadable: false }), transport: async () => { requests++; } });
    await assert.rejects(relay.resolve(input), /关闭下载/);
    await assert.rejects(relay.resolve({ ...input, providerTrackId: '123-other' }), /无效/);
    await assert.rejects(relay.resolve(input, AbortSignal.abort()), { name: 'AbortError' });
    assert.equal(requests, 0);
    relay.close();
});

test('rejects unknown redirect targets and error documents, without handing them to a decoder', async t => {
    let audioRequests = 0;
    const relay = createPlayback({ details, transport: async url => {
        if (typeof url === 'string') return metadata();
        assert.equal(url.hostname, 'dl.sayobot.cn');
        if (url.pathname.startsWith('/beatmaps/download/')) return new Response('', { status: 503 });
        return audioRequests++ === 0 ? Response.redirect('https://unrelated.invalid/file')
            : new Response('not audio', { headers: { 'content-type': 'text/html' } });
    } });
    t.after(() => relay.close());
    const { url } = await relay.resolve(input);
    assert.equal((await fetch(url)).status, 502);
    assert.equal((await fetch(url)).status, 502);
    assert.equal(audioRequests, 2);
});
