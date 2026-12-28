import assert from 'node:assert/strict';
import test from 'node:test';
import { activate } from './page.mjs';
import { readFriends, friendPage } from './friends.mjs';

test('only signed-in website friend names and IDs reach the page', async () => {
    const users = await readFriends(async (method, input) => {
        assert.equal(method, 'web.fetchText');
        assert.equal(input.url, 'https://osu.ppy.sh/home/friends');
        return '<script id="json-users" type="application/json">[{"id":42,"username":"Test","other":1},{"id":42,"username":"Test"},{"id":2,"is_deleted":true,"username":"Old"}]</script>';
    });
    assert.deepEqual(users, [{ id: '42', name: 'Test' }]);
    await assert.rejects(readFriends(async () => { throw Error('web-http-401'); }), /osu-session-expired/);
    await assert.rejects(readFriends(async () => '<html></html>'), /登录/);
    const list = Array.from({ length: 500 }, (_, i) => ({ id: String(i+1), name: 'User ' + i }));
    const page = friendPage({ users: list, query: '', index: 499 });
    assert.equal(page.layout.grid.window.offset, 420);
    assert.equal(page.layout.grid.items.length, 80);
    assert.match(JSON.stringify(page), /User 499/);
});

test('web login, find a friend, open recent scores and play the exact difficulty', async t => {
    const calls = [], played = [], saved = new Map();
    let expired = false;
    const app = await activate({
        storage: { get: async k => saved.get(k), set: async (k, v) => saved.set(k, structuredClone(v)) },
        ui: { invalidatePage() {} }, events: { on: () => () => {} },
        network: { request: async ({ url }) => ({ ok: true, url, body: '<div data-react="profile-page" data-initial-data="{&quot;playmode&quot;:&quot;osu&quot;}">' }) },
        queue: { submitTracks: async items => played.push(...items) },
        trusted: { invoke: async (method, input) => {
            if (method === 'osu:queueState') return { queue: { total: 0 } };
            if (method === 'osu:sessionState' || method === 'osu:apiState') return { connected: false };
            if (method === 'osu:loginState') return { connected: true, mode: 'osu' };
            if (method === 'osu:webLogout') return null;
            if (method === 'osu:friends') {
                if (expired) throw Error('osu-session-expired');
                return [{ id: '42', name: 'Friend' }, { id: '57', name: 'Another' }];
            }
            if (method === 'osu:load') {
                calls.push(input);
                return { userId: input.userTarget || '1', view: input.view, mode: input.mode, offset: 0,
                    rows: [{ beatmapsetId: '11', beatmapId: '15', title: 'Track', downloadable: true }] };
            }
            throw Error(method);
        } },
    });
    t.after(() => app.dispose());
    const act = (operation, extra = {}, fields = {}) => app.action({ data: { operation, ...extra }, fields });
    assert.doesNotMatch(JSON.stringify(await app.open('osu')), /"operation":"friends"/);
    assert.match(JSON.stringify(await act('identify')), /"operation":"friends"/);
    await act('friends');
    const result = await act('friendSearch', {}, { 'friend-query': 'fri' });
    assert.equal(result.layout.grid.items.length, 1);
    const recent = await app.action({ data: result.layout.grid.items[0].children[1].action.input });
    assert.equal(calls.at(-1).userTarget, '42');
    assert.equal(calls.at(-1).view, 'recent');
    const findPlay = node => node.action?.input?.operation === 'play' ? node.action.input : node.children?.map(findPlay).find(Boolean);
    await app.action({ data: findPlay(recent.layout.grid.items[0]) });
    assert.equal(played[0].track.providerTrackId, '11-15');
    assert.doesNotMatch(JSON.stringify([...saved]), /Another/);
    await act('friends');
    expired = true;
    const afterExpiry = JSON.stringify(await act('friends'));
    assert.doesNotMatch(afterExpiry, /Another|"operation":"friends"/);
    assert.match(afterExpiry, /登录已过期/);
    assert.equal(saved.get('osu.signed-in'), false);
});
