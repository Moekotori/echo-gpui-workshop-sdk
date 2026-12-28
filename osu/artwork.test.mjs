import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createArtwork } from './artwork.mjs';

const tick = () => new Promise(resolve => setImmediate(resolve));
const row = id => ({ beatmapsetId: String(id) });
const image = (char = 'a') => ({
    ok: true, headers: { 'content-type': 'image/jpeg' },
    bodyBase64: '/9j/' + char.repeat(124),
});
const profile = { avatarUrl: 'https://a.ppy.sh/99' };

test('page return, switching layouts, overlapping scroll and process restart reuse artwork', async () => {
    const data = new Map(), networkCalls = [], reads = [];
    const network = { request: async ({ url }) => { networkCalls.push(url); return image(); } };
    const cache = {
        get: async (bucket, key) => { reads.push(key); return data.get(bucket + '/' + key); },
        set: async (bucket, key, value, limits) => {
            assert.match(key, /^[a-f0-9]{64}$/u);
            assert.equal(limits.maxBytes, 64 * 1024 * 1024);
            assert.equal(limits.maxEntries, 4096);
            assert.ok(limits.expiresAt > Date.now());
            data.set(bucket + '/' + key, structuredClone(value));
        },
    };
    const build = () => createArtwork(network, () => {}, cache);
    const first = build();
    first.update(profile, [row(1), row(2), row(2)], false);
    await tick();
    assert.equal(networkCalls.length, 3);
    assert.equal(first.images('list').known.size, 3);
    first.pause(true);
    first.resume('list');
    first.update(profile, [row(1), row(2)], false);
    assert.deepEqual(first.images('list').images, {});
    assert.equal(first.images('list').known.size, 3);
    first.update(profile, [row(2), row(3)], true);
    await tick();
    assert.equal(first.images('wall').known.size, 3);
    first.update(profile, [row(1), row(2)], true);
    assert.deepEqual(Object.keys(first.images('wall').images), ['map-1']);
    first.pause();
    first.resume();
    first.update(profile, [row(1), row(2)], false);
    assert.equal(Object.keys(first.images('list').images).length, 3);
    first.pause();
    first.update(profile, [row(1), row(2)], false);
    assert.equal(Object.keys(first.images('list').images).length, 3);
    assert.equal(reads.length, 4);
    assert.equal(networkCalls.length, 4);
    assert.equal(data.size, 4);
    first.dispose();
    const second = build();
    second.update(profile, [row(1), row(2), row(3)], false);
    await tick();
    assert.equal(second.images('list').known.size, 4);
    assert.equal(networkCalls.length, 4);
    assert.equal(reads.length, 8);
    second.dispose();
    for (const value of data.values()) value.expiresAt = 1;
    const expired = build();
    expired.update(null, [row(1)], true);
    await tick();
    assert.equal(networkCalls.length, 5);
    expired.dispose();
});

test('deduplicates in-flight requests, finishes on pause and cancels active downloads on dispose', async () => {
    const jobs = [], cancelled = [];
    const service = createArtwork({
        request: ({ requestId }) => new Promise(resolve => jobs.push({ resolve, requestId })),
        cancel: async id => cancelled.push(id),
    }, () => {});
    service.update(null, [1, 2, 3, 4, 5].map(row), true);
    service.update(null, [1, 2, 3, 4, 6].map(row), true);
    assert.equal(jobs.length, 3);
    service.pause();
    jobs.forEach(job => job.resolve(image()));
    await tick();
    assert.equal(jobs.length, 3);
    service.update(null, [1, 2, 3, 4].map(row), false);
    assert.equal(service.images('reopened').known.size, 3);
    assert.equal(jobs.length, 4);
    service.dispose();
    assert.deepEqual(cancelled, [jobs[3].requestId]);
    jobs[3].resolve(image());
    await tick();
    assert.equal(service.images('reopened').known.size, 0);
});

test('unavailable storage and truncated responses fall back, request failures do not poison disk', async () => {
    let count = 0, writes = 0;
    const art = createArtwork({
        request: async () => {
            if (count++ === 0) return { ...image(), headers: { ...image().headers, 'content-range': 'bytes 0-95/300' } };
            return image();
        },
    }, () => {}, { get: async () => { throw Error('db'); }, set: async () => { writes++; throw Error('full'); } });
    art.update(null, [row(7)], true);
    await tick();
    assert.equal(art.images('list').known.size, 0);
    art.update(null, [row(7)], false);
    await tick();
    assert.equal(count, 1);
    assert.equal(writes, 0);
    art.update(null, [row(7)], false, true);
    await tick();
    assert.equal(writes, 1);
    assert.equal(art.images('list').known.size, 1);
    art.dispose();
});
