import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setImmediate as tick } from 'node:timers/promises';
import { createSessions } from './session.mjs';
import { activate } from './page.mjs';

const guest = { connected: false };
const user = { connected: true, userId: '42', mode: 'mania' };
const hint = 'osu.signed-in', apiKey = 'osu-api-session';
const sample = JSON.stringify({ user: '42', key: 'f'.repeat(40) });
function fixture(t, overrides = {}, entries = []) {
    const saved = new Map(entries);
    const storage = { get: async key => saved.get(key), set: async (key, value) => saved.set(key, value),
        remove: async key => saved.delete(key), isSecure: async key => key === apiKey };
    const calls = [], state = { source: 'official' };
    const handlers = {
        sessionState: () => ({ loginOpen: false }), apiState: () => guest, loginState: () => user,
        apiRestore: () => user, webLogout: () => {}, apiLogout: () => {},
        ...overrides,
    };
    const invoke = async (name, input) => {
        calls.push(name);
        return handlers[name](input);
    };
    const session = createSessions(storage, invoke, state, () => {});
    t.after(() => session.dispose());
    return { storage, saved, session, state, invoke, calls };
}

test('saved cookies restore without the page hint and API remains independent on web logout', async t => {
    const f = fixture(t, { sessionState: ({ checkSaved }) => ({ hasSession: checkSaved }) }, [[apiKey, sample]]);
    f.session.resume();
    await tick();
    assert.equal(f.state.login.connected, true);
    assert.equal(f.state.source, 'official');
    assert.equal(f.saved.get(hint), true);
    f.state.friends = { users: ['private'] };
    await f.session.signOut();
    assert.equal(f.state.friends, null);
    assert.equal(f.saved.get(hint), false);
    assert.equal(f.state.source, 'sayobot');
    assert.equal(f.state.api.connected, true);
    assert.equal(f.saved.get(apiKey), sample);
    const restart = createSessions(f.storage, f.invoke, {}, () => {});
    t.after(() => restart.dispose());
    restart.resume();
    await tick();
    assert.equal(f.calls.filter(call => call === 'loginState').length, 1);
});

test('network failure, throttling and a locked keychain recover without clearing either login', async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const failures = ['timeout', 'web-http-429', 'web-http-503'];
    const f = fixture(t, { loginState: () => {
        if (failures.length) throw Error(failures.shift());
        return user;
    } }, [[hint, true], [apiKey, sample]]);
    const get = f.storage.get;
    let locked = true;
    f.storage.get = async key => {
        if (key === apiKey && locked) throw Error('locked');
        return get(key);
    };
    f.session.resume();
    await tick();
    locked = false;
    assert.equal(f.state.login.retry, true);
    assert.equal(f.state.api.retry, true);
    for (const delay of [2000, 10000, 45000]) {
        t.mock.timers.tick(delay);
        await tick();
        assert.equal(f.state.api.connected, true);
        assert.equal(f.saved.get(hint), true);
    }
    assert.equal(f.state.login.connected, true);
    assert.equal(f.calls.includes('webLogout'), false);
    assert.equal(f.saved.get(apiKey), sample);
});

test('late login and API restoration cannot undo manual logout', async t => {
    const web = Promise.withResolvers(), api = Promise.withResolvers();
    const f = fixture(t, { loginState: () => web.promise, apiRestore: () => api.promise }, [[hint, true], [apiKey, sample]]);
    f.session.resume();
    await tick();
    assert.ok(f.calls.includes('loginState') && f.calls.includes('apiRestore'));
    await Promise.all([f.session.signOut(), f.session.disconnectApi()]);
    web.resolve(user);
    api.resolve(user);
    await tick();
    assert.equal(f.state.login.connected, false);
    assert.equal(f.state.api.connected, false);
    assert.equal(f.saved.get(hint), false);
    assert.equal(f.saved.has(apiKey), false);
});

test('an unavailable keychain during API logout cannot silently reconnect on restart', async t => {
    const f = fixture(t, {}, [[apiKey, sample]]);
    f.session.resume();
    await tick();
    assert.equal(f.state.api.connected, true);
    f.storage.remove = async () => { throw Error('locked'); };
    await f.session.disconnectApi();
    assert.equal(f.state.api.connected, false);
    assert.equal(f.saved.get(apiKey), sample);
    f.session.dispose();
    const state = {};
    const restarted = createSessions(f.storage, f.invoke, state, () => {});
    t.after(() => restarted.dispose());
    restarted.resume();
    await tick();
    assert.equal(state.api.connected, false);
    assert.equal(f.calls.filter(name => name === 'apiRestore').length, 1);
});

test('web expiration clears private data and does not clear the API account', async t => {
    const f = fixture(t, { loginState: () => { throw Error('web-http-401'); } }, [[hint, true], [apiKey, sample]]);
    f.state.friends = { users: ['private'] };
    f.session.resume();
    await tick();
    assert.equal(f.state.friends, null);
    assert.match(f.state.notice, /过期/);
    assert.equal(f.saved.get(hint), false);
    assert.equal(f.state.api.connected, true);
    assert.equal(f.calls.filter(name => name === 'webLogout').length, 1);
});

test('guest page restores search and plays results while a prior login is still offline', async t => {
    const pending = Promise.withResolvers(), queued = [];
    const f = fixture(t, {
        loginState: () => pending.promise,
        queueState: () => ({ queue: { total: 0 } }),
        load: input => ({ view: input.view, mode: input.mode, canBrowse: true, connected: true,
            rows: [{ beatmapsetId: '123', title: input.query, downloadable: true }], offset: 0 }),
    }, [[hint, true], ['osu.gpui-browsing', { view: 'search', query: 'Hikari' }]]);
    const page = await activate({
        storage: f.storage, ui: { invalidatePage() {} }, events: { on: () => () => {} },
        trusted: { invoke: (method, input) => f.invoke(method.slice(4), input) },
        network: { request: async () => ({ ok: false }) },
        queue: { submitTracks: async items => queued.push(...items) },
    });
    t.after(() => page.dispose());
    await page.open('osu');
    await tick();
    const layout = (await page.open('osu')).layout;
    assert.equal(layout.grid.items.length, 1);
    assert.match(JSON.stringify(layout.grid.items), /Hikari/);
    assert.doesNotMatch(JSON.stringify(layout), /登录后搜索|"operation":"friends"/);
    await page.action({ data: { operation: 'playPage' } });
    assert.equal(queued[0].track.providerTrackId, '123');
    await page.action({ data: { operation: 'friends' } });
    assert.equal(f.calls.includes('friends'), false);
    const denied = await page.action({ data: { operation: 'source', source: 'official' } });
    assert.match(JSON.stringify(denied), /官网下载需登录/);
    pending.reject(Error('offline'));
    await tick();
    assert.equal(f.saved.get(hint), true);
});

test('packaged provider keeps all public feeds anonymous and confirms browser login before saving', {
    skip: !process.env.ECHO_OSU_PACKAGE,
}, async t => {
    const pkg = JSON.parse(await readFile(join(process.env.ECHO_OSU_PACKAGE, 'community.echo')));
    const code = pkg.files.find(file => file.path === pkg.manifest.trustedEntry).content;
    const trusted = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
    t.after(() => trusted.dispose());
    const profile = '<div data-react="profile-page" data-initial-data="' + JSON.stringify({
        user: { id: 42, username: 'Player', country: { name: 'Test' }, playmode: 'mania' },
    }).replaceAll('"', '&quot;') + '">';
    const map = { id: 15, mode: 'osu', mode_int: 0, difficulty_rating: 3, version: 'Hard' };
    const set = { id: 11, artist: 'Test', title: 'Song', beatmaps: [map] };
    const score = { beatmap: map, beatmapset: set, mods: [], accuracy: 1, count: 1 };
    let open = false, saves = 0, identifies = 0;
    await trusted.activate({ hostInvoke: async (method, input) => {
        if (method === 'web.configure') return;
        if (method === 'web.state') return { loginOpen: open };
        if (method === 'web.open') { assert.equal(input.deferSessionSave, true); open = true; return; }
        if (method === 'web.close') { assert.equal(input.saveSession, true); open = false; saves++; return; }
        const path = new URL(input.url).pathname;
        if (path === '/') {
            identifies++;
            assert.equal(input.credentials, undefined);
            return '<script id="json-current-user">{"id":42,"username":"Player"}</script>';
        }
        if (path === '/home/friends') {
            assert.equal(input.credentials, undefined);
            return '<script id="json-users">[{"id":43,"username":"Friend"}]</script>';
        }
        assert.equal(input.credentials, 'omit', path);
        if (path === '/users/42') throw Error('mode request failed');
        if (path === '/users/42/osu') return profile;
        if (path === '/beatmapsets/search') return { beatmapsets: [set], total: 1, cursor_string: null };
        if (path === '/beatmapsets/11') return '<script id="json-beatmapset">' + JSON.stringify(set) + '</script>';
        if (path.endsWith('/top_ranks')) return { best: { count: 1 } };
        if (path.endsWith('/historical')) return { beatmap_playcounts: { count: 1 } };
        if (path.endsWith('/extra-pages/beatmaps')) return { favourite: { count: 1 }, ranked: { count: 1 },
            loved: { count: 0 }, pending: { count: 0 }, graveyard: { count: 0 } };
        if (path.endsWith('/favourite') || path.endsWith('/ranked')) return [set];
        if (path.endsWith('/most_played') || path.includes('/scores/')) return [score];
        throw Error(path);
    } });
    const call = (method, input = {}) => trusted.handle({ method: 'osu:' + method, input });
    for (const view of ['search', 'bp', 'recent', 'favourites', 'mostPlayed', 'created']) {
        const result = await call('load', { view, query: 'Song', userTarget: view === 'search' ? '' : '42',
            mode: 'osu', offset: 0, pageSize: 50, refresh: true });
        assert.equal(result.canBrowse, true, view);
        assert.equal(result.rows[0].beatmapsetId, '11', view);
    }
    assert.equal((await call('details', { id: '11' })).title, 'Song');
    assert.equal(identifies, 0);
    await call('login');
    assert.equal((await call('loginState')).connected, true);
    assert.equal(saves, 1);
    assert.deepEqual(await call('friends'), [{ id: '43', name: 'Friend' }]);
});
