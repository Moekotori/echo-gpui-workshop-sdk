// The authenticated web page embeds the current user's friends, not the viewed profile's.
export async function readFriends(host) {
    let html;
    try {
        html = await host('web.fetchText', { url: 'https://osu.ppy.sh/home/friends', requestGroup: 'friends' });
    } catch (error) {
        if (error.message === 'web-http-401') throw new Error('osu-session-expired');
        if (error.message === 'web-http-403') throw new Error('当前登录会话没有读取好友的权限');
        throw error;
    }
    const json = html.match(/<script\b(?=[^>]*\bid=["']json-users["'])[^>]*>([\s\S]*?)<\/script>/iu)?.[1];
    if (!json) throw new Error('未能读取好友列表，请检查网页登录状态');
    let users;
    try { users = JSON.parse(json); } catch { throw new Error('好友列表格式已变化'); }
    if (!Array.isArray(users) || users.length > 2000) throw new Error('好友列表格式已变化');
    const unique = new Map();
    for (const user of users) {
        const id = String(user?.id);
        const name = typeof user?.username === 'string' && user.username.trim();
        if (/^[1-9]\d{0,14}$/u.test(id) && name && !user.is_deleted) unique.set(id, { id, name: name.slice(0, 64) });
    }
    const order = new Intl.Collator('zh-CN', { numeric: true });
    return [...unique.values()].sort((a, b) => order.compare(a.name, b.name));
}

const action = (operation, data = {}) => ({ method: 'original.panel', input: { operation, ...data } });
const button = (label, operation, data, icon) => ({
    type: 'button', appearance: 'quiet', icon, action: { label, ...action(operation, data) },
});
const text = (text, role = 'body') => ({ type: 'text', text, role, truncate: true });

export function friendPage({ users, query, index }, notice) {
    const needle = query.trim().toLowerCase();
    const results = users.filter(user => user.name.toLowerCase().includes(needle) || user.id.includes(needle));
    const offset = Math.max(0, Math.min(index - 24, results.length - 80));
    const visible = results.slice(offset, offset + 80);
    const header = { type: 'row', style: { gap: 8, paddingY: 6 }, children: [
        text('好友 · ' + results.length, 'heading'),
        { type: 'column', style: { grow: true }, children: [
            { type: 'field', id: 'friend-query', compact: true, hideLabel: true },
        ] },
        button('刷新', 'friends', {}, 'refresh'), button('关闭', 'friendsClose', {}, 'close'),
    ] };
    const items = visible.map(({ id, name }) => ({
        type: 'row', style: { gap: 8, paddingY: 6, borderBottom: true }, children: [
            { type: 'column', style: { grow: true }, children: [text(name, 'heading'), text('#' + id, 'muted')] },
            button('近期成绩', 'friendOpen', { id, view: 'recent' }, 'clock'),
            button('BP', 'friendOpen', { id, view: 'bp' }),
            button('最多游玩', 'friendOpen', { id, view: 'mostPlayed' }),
        ],
    }));
    return {
        title: '好友', hideHeader: true, escape: { label: '关闭好友', ...action('friendsClose') },
        fields: [{ id: 'friend-query', label: '查找好友', placeholder: '好友名或用户 ID', value: query,
            live: true, submit: action('friendSearch') }],
        layout: {
            key: 'friends/' + query, header, maxWidth: 920, accent: '#bb2863',
            body: notice ? text(notice, 'accent') : !items.length
                ? text(users.length ? '没有匹配的好友' : '暂无好友', 'muted') : undefined,
            grid: { minItemWidth: 320, maxColumns: 1, gap: 0, items,
                window: results.length > 80 ? { offset, total: results.length, itemHeight: 60,
                    request: { label: '加载好友', ...action('friendsMore', { query }) } } : undefined },
        },
    };
}
