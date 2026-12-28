import test from 'node:test';
import assert from 'node:assert/strict';
import { createFeed, publicScores } from './feed.mjs';

const row = i => ({ title: 'Song ' + i, beatmapsetId: String(i + 100), beatmapId: String(i + 1000), stars: i % 10 });
const page = offset => ({ userId: '27', offset, mode: 'osu', rows: Array.from({ length: 50 }, (_, i) => row(offset + i)),
    hasMore: offset < 500, cursorNext: String(offset + 50) });
const request = { view: 'search', pageSize: 50, mode: 'osu' };

test('one in-flight append, bounded virtual slices, backtracking via cursors, exact end', async () => {
    const calls = [];
    const list = createFeed(page(0), request, null, async (_, { offset, cursor }) => {
        calls.push(offset);
        assert.equal(cursor, offset ? String(offset) : null);
        return page(offset);
    });
    await Promise.all([list.more(), list.more(), list.more()]);
    assert.deepEqual(calls, [50]);
    while (list.hasMore) await list.more();
    assert.equal(list.total, 550);
    const end = await list.slice(549);
    assert.equal(end.start, 490);
    assert.equal(end.rows.length, 60);
    assert.equal(end.rows.at(-1).title, 'Song 549');
    const middle = await list.slice(200);
    assert.equal(middle.rows[16].title, 'Song 200');
    const beginning = await list.slice(0);
    assert.equal(beginning.rows[0].title, 'Song 0');
    assert.deepEqual(calls.slice(-2), [0, 50]);
    list.cancel();
    assert.equal(await list.slice(0), undefined);
});

test('empty filtered batches advance, failed appends are retryable and cancelled replies do not mutate state', async () => {
    let retries = 0;
    const deferred = Promise.withResolvers();
    const list = createFeed(page(0), { ...request, match: { stars: '10' } }, null, async (_, { offset }) => {
        if (offset === 50 && !retries++) throw Error('offline');
        if (offset === 100) return deferred.promise;
        return { ...page(offset), rows: [{ ...row(50), stars: 10 }] };
    });
    assert.equal(list.total, 0);
    assert.equal(list.hasMore, true);
    await assert.rejects(list.more(), /offline/);
    assert.equal(list.offset, 50);
    await list.more();
    assert.equal(list.total, 1);
    assert.equal((await list.slice(0)).rows[0].sourceOffset, 50);
    const late = list.more();
    list.cancel();
    deferred.resolve(page(100));
    await late;
    assert.equal(list.offset, 100);
});

test('cache stores only public BP rows, with short expiry and distinct player/mode keys', async () => {
    const saved = new Map();
    const cache = { get: async (_, key) => structuredClone(saved.get(key)),
        set: async (_, key, value, limits) => saved.set(key, { ...value, limits }) };
    const filters = { userTarget: '27', view: 'bp', userMode: 'osu' };
    const publicList = publicScores(cache, filters, {});
    const now = Date.now();
    publicList.write({ ...page(0), profile: { username: 'Public' }, isOwnProfile: true, token: 'never-store' });
    const copy = await publicList.read();
    assert.equal(copy.rows.length, 50);
    assert.equal(copy.isOwnProfile, false);
    assert.equal(copy.token, undefined);
    assert.ok(copy.limits.expiresAt >= now + 300000 && copy.limits.expiresAt <= Date.now() + 300000);
    assert.equal(await publicScores(cache, { ...filters, userMode: 'mania' }, {}).read(), undefined);
    assert.equal(await publicScores(cache, { ...filters, userTarget: '28' }, {}).read(), undefined);
    assert.equal(publicScores(cache, filters, { login: { connected: true } }), undefined);
    assert.equal(publicScores(cache, { ...filters, view: 'search' }, {}), undefined);
});
