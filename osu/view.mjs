import { identity, rowKey, playbackState } from './library.mjs';
import { criteria, hitSummary, speedFor } from './scores.mjs';

const accent = '#d13671';
export const modes = [['osu', 'osu!'], ['taiko', '太鼓'], ['fruits', '接水果'], ['mania', 'mania']];
const views = [['bp', 'BP'], ['recent', '近期成绩'], ['favourites', '收藏'], ['mostPlayed', '最多游玩'], ['created', '发布谱面'], ['search', '搜索谱面']];
const sources = [['sayobot', '小夜 / Sayobot'], ['nerinyan', 'Nerinyan'], ['mino', 'Mino'], ['official', 'osu! 官网']];
const statuses = { ranked: 'Ranked', approved: 'Approved', qualified: 'Qualified', loved: 'Loved', pending: 'Pending', wip: 'WIP', graveyard: 'Graveyard' };
const categories = [['all', '全部发布'], ['ranked', '已上架'], ['loved', 'Loved'], ['pending', '待定 / WIP'], ['graveyard', '坟场']];

const row = (children, style = {}) => ({ type: 'row', children, style });
const column = (children, style = {}) => ({ type: 'column', children, style });
const text = (text, role = 'body', size, options = {}) => ({ type: 'text', text: String(text ?? ''), role, size, ...options });
const icon = (glyph, size) => ({ type: 'icon', glyph, size });
const divider = { type: 'divider' };
const action = (operation, data = {}) => ({ method: 'original.panel', input: { operation, ...data } });
const button = (label, operation, options = {}) => ({
    type: 'button', action: { label, ...action(operation, options.data) },
    appearance: options.appearance ?? 'quiet', icon: options.icon, iconOnly: options.iconOnly, selected: options.selected,
    size: options.size, pill: options.pill, disabled: options.disabled,
});
const link = (page, label, icon) => ({ type: 'pageLink', page, label, icon });
const control = (id, hideLabel = true) => ({ type: 'field', id, compact: true, hideLabel });
const form = (id, label, value = '', operation, options = {}) => ({
    id, label, value, placeholder: label, submit: operation && action(operation), ...options,
});
const choice = (id, label, value, options) => ({
    id, label, value: String(value),
    control: { kind: 'choice', options: options.map(([value, label]) => ({ value: String(value), label })) },
});
const stroke = { border: true, radius: 9 };
const number = (value, digits = 0) => value == null || !Number.isFinite(Number(value)) ? '—'
    : Number(value).toLocaleString('zh-CN', { maximumFractionDigits: digits });
const coverId = set => 'map-' + set;
const hasMode = view => ['bp', 'recent', 'mostPlayed', 'search'].includes(view);

function picture(images, image, height, width, radius, glyph) {
    if (images.has(image)) return { type: 'image', image, width, height, radius };
    return column([icon(glyph, height >= 80 ? 26 : 19)], {
        width, minHeight: height, surface: true, align: 'center', justify: 'center', radius,
    });
}

function segmented(options, current, operation, key) {
    return row(options.map(([value, label]) => button(label, operation, {
        appearance: 'tab', selected: value === current, data: { [key]: value },
    })), { gap: 3 });
}

const white = '#ffffff';
const pale = '#f0eaf7';
const rose = '#ff96bc';
const label = (value, size, color = white, weight = 'medium') =>
    text(value, 'body', size, { color, weight, truncate: true });
const incline = (ui, node, revision, delayMs = 0, offsetY = 7) => ui.enterTransition
    ? { type: 'enterTransition', node, revision: String(revision), enter: { durationMs: 255, delayMs, offsetY } } : node;
const reveal = (ui, id, value, node, delay = 0) => ui.keyedTransition
    ? { type: 'keyedTransition', id, revision: String(value), node, animateInitial: true,
        enter: { durationMs: 290, offsetY: 6, delayMs: delay }, exit: { durationMs: 130, offsetY: -4 } } : node;
const lift = ui => ui.hoverLift ? 'lift' : 'fade';
const minWidth = (ui, width) => ui.minLayoutWidth ? { minLayoutWidth: width } : {};
const duration = seconds => seconds > 0 ? Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0') : '';
const rateLabel = row => row.keys ? row.keys + 'K' : null;
const ink = (ui, from, to, image, fromOpacity, toOpacity, angle = 100) => ui.backdrop
    ? { backdrop: { image, from, to, angle, fromOpacity, toOpacity } } : { background: from };

// The active marker travels under the labels without shifting adjacent tabs.
function navigation(state) {
    const { filters, ui } = state;
    if (!ui.animatedTransform) return segmented(views, filters.view, 'view', 'view');
    const widths = [46, 81, 56, 81, 81, 81];
    let left = 0, mark = 0;
    const tabs = views.map(([name, caption], i) => {
        const selected = filters.view === name;
        const width = widths[i];
        if (selected) mark = left + width / 2 - 13;
        left += width;
        return { type: 'pressable', hover: 'fade', action: { label: caption, ...action('view', { view: name }) },
            style: { width, minHeight: 39, justify: 'center', align: 'center', paddingY: 6, radius: 8 },
            children: [text(caption, selected ? 'accent' : 'body', 14, { weight: selected ? 'bold' : 'medium', truncate: true })] };
    });
    const underline = { type: 'animatedTransform', id: 'view-underline', durationMs: 235, x: mark, opacity: 1,
        node: column([], { width: 26, minHeight: 3, radius: 2, background: accent }) };
    return column([{ type: 'overlay', align: 'bottomStart', inset: 0,
        base: row(tabs, { gap: 0, nowrap: true }), layer: underline }], { width: left, gap: 0 });
}

function modeBar(state) {
    const { filters } = state;
    const choices = [...(['mostPlayed', 'search'].includes(filters.view) ? [['all', '全部模式']] : []), ...modes];
    return row(choices.map(([mode, title]) => button(title, 'mode', {
        size: 'small', pill: true, selected: mode === filters.mode, data: { mode },
        appearance: mode === filters.mode ? 'primary' : 'quiet',
    })), { surface: true, radius: 20, padding: 3, gap: 2, nowrap: true });
}

function rankChart(profile, ui) {
    const history = profile.rankHistory;
    if (!ui.canvas || !history || history.length < 2) return;
    const ranked = history.filter(value => value > 0);
    if (ranked.length < 2) return;
    const best = Math.min(...ranked), worst = Math.max(...ranked);
    const commands = [];
    let segment = [];
    // Smaller ranks are better. Gaps in the official series remain gaps.
    for (let i = 0; i < history.length; i++) {
        if (history[i] > 0) {
            const t = best === worst ? 0.5 : (history[i] - best) / (worst - best);
            segment.push([0.012 + i / (history.length - 1) * 0.97, 0.12 + t * 0.76]);
        }
        if (!(history[i] > 0) || i === history.length - 1) {
            if (segment.length > 1) commands.push({ type: 'polyline', points: segment, color: rose, width: 2.2 });
            segment = [];
        }
    }
    if (!commands.length) return;
    const delta = history[0] && history.at(-1) ? history[0] - history.at(-1) : null;
    const trend = delta == null || !delta ? '' : (delta > 0 ? '↑ ' : '↓ ') + number(Math.abs(delta));
    return column([
        row([label('全球排名 · ' + history.length + ' 天', 11, pale),
            ...(trend ? [label(trend, 12, delta > 0 ? '#89f2d3' : rose, 'semibold')] : [])], { justify: 'spaceBetween', nowrap: true }),
        incline(ui, { type: 'canvas', height: 37, commands }, profile.id + '-' + profile.globalRank, 95, 5),
    ], { width: 166, gap: 5, ...minWidth(ui, 1000) });
}

function profileCard({ data, filters, followed, ui }, images) {
    const profile = data?.profile;
    if (!profile) return;
    const following = followed.some(user => user.id === data.userId);
    const chart = rankChart(profile, ui);
    const metrics = [
        ['全球排名', profile.globalRank ? '#' + number(profile.globalRank) : '—', 73],
        ['地区排名', profile.countryRank ? '#' + number(profile.countryRank) : '—', 66],
        ['PP', number(profile.pp, 1), 90],
        ['准确率', profile.accuracy == null ? '—' : number(profile.accuracy, 2) + '%', 82],
        ['游玩次数', number(profile.playCount), 78],
    ];
    const focus = [profile.country, modes.find(([mode]) => mode === (data.mode === 'all' ? 'osu' : filters.mode))?.[1],
        profile.level && 'Lv. ' + profile.level].filter(Boolean).join('  ·  ');
    const follow = { type: 'pressable', hover: 'fade',
        action: { label: following ? '取消关注' : '关注', ...action('follow') },
        children: [row([{ type: 'icon', glyph: 'heart', color: following ? rose : '#743358', size: 13 },
            label(following ? '已关注' : '关注', 11, following ? white : '#57213e', 'semibold')], { gap: 5, nowrap: true })],
        style: { background: following ? '#582b50' : '#ffe6f1', radius: 14, paddingX: 10, paddingY: 5 } };
    return row([
        row([
            column([picture(images, 'avatar', 66, 66, 33, 'user')], { padding: 3, radius: 36, background: '#f7ecf7' }),
            column([
                row([label(profile.username, 25, white, 'bold'), follow], { gap: 11, nowrap: true }),
                label(focus, 12, pale),
            ], { gap: 5 }),
        ], { gap: 15, nowrap: true }),
        ...(chart ? [chart] : []),
        row(metrics.map(([name, value, width], i) => column([label(name, 11, pale),
            reveal(ui, 'profile-' + i, value, label(value, 18, i === 2 ? rose : white, 'semibold'), 38 + 24 * i),
        ], { width, gap: 4, ...(i === 1 ? minWidth(ui, 730) : i === 4 ? minWidth(ui, 790) : {}) })), { gap: 10 }),
    ], { paddingX: 22, paddingY: 16, minHeight: 110, justify: 'spaceBetween', gap: 16, radius: 17,
        ...ink(ui, '#201e41', '#4e2249', images.has('profile-cover') ? 'profile-cover' : undefined, 66, 72) });
}

function preferences({ source, queue, api, login, cupSpeed }, fields) {
    if (!api?.connected) fields.push(
        form('api-user', 'API 用户', '', undefined),
        form('api-key', 'API Key', '', 'apiLogin', { secret: true }),
    );
    return column([
        row([text('下载设置', 'heading', 14), text(queue?.directory ? '存放于 ' + queue.directory.split(/[\\/]/u).filter(Boolean).at(-1) : '未选择存放目录', 'muted', 12),
            button('选择文件夹', 'directory', { icon: 'folder', appearance: 'outline' })], { gap: 8 }),
        segmented(sources.filter(([id]) => id !== 'official' || login?.connected), source, 'source', 'source'),
        row([button('跟随赛事倍速', 'cupSpeed', { selected: cupSpeed, icon: 'check' }),
            text('按图池标注播放，离开选曲时恢复原速', 'muted', 12)], { gap: 8 }),
        divider,
        row([
            text('账号与状态', 'heading', 14),
            ...(api?.connected ? [button('断开 API', 'apiLogout')] : [
                column([control('api-user')], { width: 156 }),
                column([control('api-key')], { width: 170 }),
                button('连接 API', 'apiLogin', { appearance: 'outline' }),
            ]),
            ...(login?.connected || login?.retry ? [button('退出网页登录', 'logout')] : []),
            button('清除 Steam 状态', 'clearPresence'),
        ], { gap: 8 }),
    ], { gap: 10, padding: 12, ...stroke });
}


function queuePanel(state) {
    const { queue, highlighted, data, filters, showQueue, job } = state;
    const q = queue?.queue;
    if (!highlighted.size && !q?.busy && !q?.total && !q?.error && !showQueue && !job) return undefined;
    const percent = queue.totalBytes > 0 ? Math.min(100, Math.floor(100 * queue.receivedBytes / queue.totalBytes)) : null;
    const task = q?.active ? [q.active.title, queue.phase === 'importing' ? '正在导入' : percent == null ? '下载中' : percent + '%'].join(' · ')
        : q?.collecting ? '正在读取 BP' : q?.total ? '完成 ' + q.completed + ' / ' + q.total + ' · 等待 ' + q.pending
            + ' · 失败 ' + q.failed + ' · 取消 ' + q.cancelled + ' · 入库 ' + q.importedCount + ' 首' : '';
    const children = [
        ...(job ? [row([text(job.label, 'accent', 13), button('取消任务', 'cancelJob')], { gap: 10 })] : []),
        row([
            ...(highlighted.size ? [
                text('已选 ' + new Set([...highlighted.values()].map(item => item.beatmapsetId)).size + ' 个谱面集', 'heading', 13),
                button('加入队列', 'shelf', { icon: 'plus', appearance: 'primary', data: { task: 'append' } }),
                button('收藏与歌单', 'shelf', { icon: 'heart', data: { task: 'batch' } }),
                button('加入下载队列', 'downloadSelected', { icon: 'download' }),
                button('清空', 'clearSelection'),
            ] : [text('下载队列', 'heading', 13)]),
            ...(task ? [text(task, 'muted', 12, { truncate: true })] : []),
            ...(q?.busy ? [button('取消队列', 'cancelQueue')] : []),
            ...(showQueue && filters.view === 'bp' && data?.userId && !job ? [button('下载全部 BP', 'allBP', { icon: 'download' })] : []),
            ...(showQueue ? [button('关闭队列', 'queue', { icon: 'close', iconOnly: true })] : []),
        ], { gap: 8 }),
        ...(q?.error ? [text(q.error, 'accent', 12)] : []),
    ];
    if (showQueue) {
        children.push(row([
            text('下载源', 'muted', 12),
            segmented(sources.filter(([id]) => id !== 'official' || state.login?.connected),
                state.source, 'source', 'source'),
        ], { gap: 8 }));
        if (!q?.entries?.length) children.push(text('队列为空', 'muted', 12));
    }
    return column(children, { paddingY: 5, gap: 5 });
}

function queueGrid(q) {
    const phases = { starting: '正在连接', downloading: '下载中', importing: '导入中', pending: '等待',
        error: '失败', done: '已完成', cancelled: '已取消' };
    const items = (q?.entries ?? []).map(entry => {
        const retry = entry.phase === 'error' || entry.phase === 'cancelled';
        return row([
            column([text(entry.title, 'heading', 13, { truncate: true }),
                ...(entry.error ? [text(entry.error, 'muted', 12, { truncate: true })] : [])], { grow: true, gap: 3 }),
            text(sources.find(([id]) => id === entry.source)?.[1] ?? entry.source, 'muted', 11),
            text(phases[entry.phase] ?? '', retry ? 'accent' : 'muted', 12),
            ...(retry ? [button('重试', 'retry', { icon: 'refresh', data: { id: entry.beatmapsetId } })] : []),
        ], { gap: 14, borderBottom: true, minHeight: 60, nowrap: true });
    });
    return { minItemWidth: 320, maxColumns: 1, gap: 0, items,
        window: items.length ? { offset: q.offset ?? 0, total: q.total, itemHeight: 61, scrollKey: 'downloads',
            request: { label: '查看下载任务', ...action('queueScroll') } } : undefined };
}

function playControl(state, item, localId, detail = false) {
    const current = playbackState(state.playback, item, localId);
    const label = current === 'playing' ? '暂停' : current === 'paused' ? '继续播放' : current === 'loading' ? '正在加载' : '播放';
    const operation = current ? 'togglePlay' : 'play';
    const data = { ...(detail ? { detail: true } : { key: rowKey(item) }), intent: current };
    return button(label, operation, { icon: current === 'playing' ? 'pause' : 'play', iconOnly: !detail, pill: true, data,
        appearance: detail || current ? 'primary' : 'quiet', disabled: current === 'loading' });
}

function scoreActions(item, state) {
    const local = state.imported.has(identity(item));
    const selected = state.highlighted.has(identity(item));
    const phase = state.queue?.queue?.statuses?.find(s => s.beatmapsetId === item.beatmapsetId)?.phase;
    const busy = ['starting', 'pending', 'downloading', 'importing'].includes(phase);
    const key = rowKey(item);
    return [
        ...(local || item.downloadable ? [playControl(state, item, state.imported.get(identity(item)))] : []),
        ...(local ? [text('本地', 'muted', 11)] : busy ? [button('排队中', 'queue', { size: 'small' })]
            : state.ambiguous.has(item.beatmapsetId) ? [button('选曲', 'detail', { data: { key } })]
            : item.downloadable ? [
                button(phase === 'error' || phase === 'cancelled' ? '重试' : '下载并导入',
                    phase === 'error' || phase === 'cancelled' ? 'retry' : 'download', {
                        icon: phase === 'error' || phase === 'cancelled' ? 'refresh' : 'download', iconOnly: true, data: { id: item.beatmapsetId } }),
            ] : [text('不可下载', 'muted', 11)]),
        ...((local || item.downloadable) && (selected || state.selecting || state.highlighted.size) ? [
            button(selected ? '取消选择' : '加入多选', 'select', { icon: 'check', iconOnly: true, selected, data: { key } }),
        ] : []),
    ];
}

// The host uses the first menu action for row activation. Covers and
// titles share it, including when the host is set to double-click tracks.
function primaryAction(item, state) {
    const localId = state.imported.get(identity(item));
    const intent = playbackState(state.playback, item, localId);
    const key = rowKey(item);
    if (!localId && !item.downloadable) return;
    if (state.selecting) return { label: state.highlighted.has(identity(item)) ? '取消选择' : '选择歌曲', ...action('select', { key }) };
    if (intent === 'playing' || intent === 'loading') return { label: intent === 'playing' ? '暂停' : '正在加载',
        ...action('togglePlay', { key, intent }) };
    if (intent === 'paused') return { label: '继续播放', ...action('togglePlay', { key, intent }) };
    return { label: '播放', ...action('play', { key }) };
}

function withMenu(node, item, state, menuButton = true) {
    const key = rowKey(item);
    const menu = (label, operation, icon, data = { key }) => ({ kind: 'action', label, icon, ...action(operation, data) });
    const primary = primaryAction(item, state);
    return { ...node, primaryOnClick: Boolean(primary), contextMenuButton: menuButton, contextMenu: [
        ...(primary ? [{ kind: 'action', icon: state.selecting ? 'check' : primary.input.intent === 'playing' ? 'pause' : 'play', ...primary }] : []),
        menu('查看详情', 'detail', 'list'),
        ...(primary ? [menu('只播放这首', 'play', 'music', { key, only: true })] : []),
        ...(primary ? [menu('下一首播放', 'playNext', 'right'), menu('加入队列', 'append', 'plus')] : []),
        ...(primary && !state.selecting ? [menu(state.highlighted.has(identity(item)) ? '取消选择' : '加入多选', 'select', 'check')] : []),
        menu('在 osu! 官网打开', 'official', 'search'),
        ...(item.rank && state.data.isOwnProfile ? [menu('设为 Steam 状态', 'presence', 'user')] : []),
        ...(item.downloadable ? [menu('重新下载并导入', 'redownload', 'download', { id: item.beatmapsetId })] : []),
    ] };
}

function scoreDan(item, state) {
    const entry = state.dan.get(item);
    if (!entry) return [];
    const { chart, result, multiple } = entry;
    const [rc, ln] = result?.label.split(' || ') ?? [];
    const summary = result ? [
        text(result.keys + 'K', 'accent', 11),
        text('RC ' + rc, 'accent', 11),
        ...(ln ? [text(ln, 'accent', 11)] : []),
    ] : [text(result === null ? '段位暂不可用' : '段位计算中…', 'muted', 11)];
    return [row([
        ...(multiple ? [button('段位 · ' + (chart.difficulty ?? '').slice(0, 12), 'danDifficulty', {
            icon: 'right', data: { id: item.beatmapsetId },
        })] : []),
        ...summary,
    ], { gap: 8 })];
}

function scoreDetails(item) {
    const difficulty = item.difficulty ?? [item.mapper, item.modes?.join(' / ')].filter(Boolean).join(' · ');
    const stars = item.stars == null ? '' : number(item.stars, 2) + '★';
    const sub = [item.artist, difficulty, stars].filter(Boolean).join('  ·  ');
    const metric = item.pp != null ? number(item.pp, 2) + ' pp' : item.playCount != null
        ? number(item.playCount) + ' 次' : statuses[item.status] ?? item.status ?? '';
    const facts = item.accuracy == null
        ? item.difficultyCount ? `${item.difficultyCount} 个难度` : ''
        : [number(item.accuracy, 2) + '%', item.grade, Array.isArray(item.mods) ? item.mods.join('') : item.mods].filter(Boolean).join(' · ');
    return { sub, metric, facts, difficulty };
}

function rating(stars, small = false) {
    const color = stars < 2 ? '#217bad' : stars < 3.5 ? '#198571' : stars < 5 ? '#a9690b'
        : stars < 6 ? '#c44a39' : stars < 7 ? '#c33375' : stars < 8 ? '#8643be' : '#5445ba';
    return row([label('★ ' + number(stars, 2), small ? 10 : 11, white, 'semibold')],
        { background: color, paddingX: small ? 6 : 8, paddingY: 3, radius: 7, justify: 'center', nowrap: true });
}

function gradeBadge(item, ui) {
    const rank = { X: 'SS', XH: 'SS', SH: 'S' }[item.grade] ?? item.grade;
    const colors = { XH: '#6a578e', SH: '#6a578e', X: '#ae6307', S: '#ae6307', A: '#21826c', B: '#3574b5',
        C: '#8a55b1', D: '#c24066', F: '#b04747' };
    const color = colors[item.grade] ?? accent;
    return row([label(rank, 13, white, 'bold')], { width: 31, minHeight: 27, background: color, ...minWidth(ui, 680),
        radius: 8, gap: 0, justify: 'center', align: 'center', nowrap: true });
}

function rankNumber(n, rank, onArt) {
    if (onArt) return row([label(n, 11, white, 'bold')], {
        paddingX: 9, paddingY: 4, background: rank && rank <= 3 ? '#c72c6a' : '#242237', radius: 8,
    });
    return column([text(n, rank && rank <= 3 ? 'accent' : 'muted', 13, { weight: 'semibold' })], { width: 34, align: 'center' });
}

const bar = playing => ({ type: 'playingIndicator', playing: playing === 'playing' });

function wallArt(item, rank, state, images, playing) {
    const image = coverId(item.beatmapsetId);
    const time = duration(item.length);
    const playable = state.imported.has(identity(item)) || item.downloadable;
    const ui = state.ui;
    const title = item.title;
    const author = item.artist || item.mapper || '';
    const primary = primaryAction(item, state);
    const surface = (children, style) => primary
        ? { type: 'pressable', action: primary, hover: lift(ui), children, style }
        : column(children, style);
    if (!ui.backdrop) return surface([
        { type: 'overlay', align: 'bottomStart', inset: 8, base: picture(images, image, 106, undefined, 10, 'music'),
            layer: rankNumber(rank, item.rank, true) },
        text(title, 'heading', 14, { truncate: true }), text(author, 'muted', 12, { truncate: true }),
    ], { gap: 4, grow: true });
    return surface([
        row([rankNumber(rank, item.rank, true),
            ...(state.queue?.queue?.active?.beatmapsetId === item.beatmapsetId ? [
                row([label(state.queue.queue.phase === 'importing' ? '正在导入' : state.queue.totalBytes > 0
                    ? '下载 ' + Math.min(100, Math.floor(100 * state.queue.receivedBytes / state.queue.totalBytes)) + '%' : '下载中', 11)],
                { paddingX: 7, paddingY: 3, radius: 8, background: '#8b2853' })] : []),
            ...(time ? [row([label(time, 11)], { paddingX: 7, paddingY: 3, radius: 8, background: '#262336' })] : [])],
        { justify: 'spaceBetween', nowrap: true }),
        row([
            column([label(title, 16, white, 'bold'), label(author, 12, pale)], { grow: true, gap: 2 }),
            ...(playing ? [row([bar(playing)], { padding: 7, radius: 18, background: '#fff0f5' })]
                : playable ? [{ type: 'hoverAction', size: 35, icon: 'play', action: primary }] : []),
        ], { gap: 6, nowrap: true }),
    ], { grow: true, minHeight: 147, padding: 12, gap: 8, radius: 13, justify: 'spaceBetween',
        ...ink(ui, '#3a3559', '#151223', images.has(image) ? image : undefined, 9, 95, 180) });
}

function scoreRow(item, index, state, images) {
    const { metric, facts, difficulty } = scoreDetails(item);
    const rank = item.rank ? '#' + item.rank : String(state.offset + index + 1);
    const current = playbackState(state.playback, item, state.imported.get(identity(item)));
    const selected = state.highlighted.has(identity(item));
    const stats = [facts, item.change].filter(Boolean).join(' · ');
    const dan = scoreDan(item, state);
    const stars = item.stars ?? item.maximumStars;
    const description = [rateLabel(item), difficulty].filter(Boolean).join(' · ');
    const primary = current ? 'accent' : 'heading';
    if (state.wall) {
        return column([
            withMenu(row([column([
                wallArt(item, rank, state, images, current),
                row([...(stars != null ? [rating(stars, true)] : []),
                    column([text(description, 'muted', 12, { truncate: true })], { grow: true }),
                ], { paddingX: 4, gap: 8, minHeight: 22, nowrap: true }),
            ], { gap: 6, grow: true })], { gap: 0, radius: 13, nowrap: true }), item, state, false),
            withMenu(row([
                column([text(metric, primary, 15, { weight: 'semibold', truncate: true }),
                    ...(stats ? [text(stats, item.change ? 'accent' : 'muted', 11, { truncate: true })] : [])],
                    { grow: true, gap: 2 }),
                ...scoreActions(item, state),
            ], { gap: 2, paddingX: 4, radius: 8, minHeight: 39, nowrap: true }), item, state),
            ...dan,
        ], { gap: 6, paddingY: 4, ...(selected ? { tint: accent, radius: 12 } : {}) });
    }
    const playing = current && state.ui.playingIndicator;
    const time = duration(item.length);
    const metadata = [time, item.bpm && number(item.bpm, 1) + ' BPM'].filter(Boolean).join('  ·  ');
    const details = [item.artist, description].filter(Boolean).join('  ·  ');
    const mods = Array.isArray(item.mods) ? item.mods.join(' ') : item.mods;
    const accuracy = item.accuracy == null ? '' : number(item.accuracy, 2) + '%';
    const primaryClick = primaryAction(item, state);
    const thumb = picture(images, coverId(item.beatmapsetId), 53, 99, 8, 'music');
    return withMenu(row([
        playing ? column([bar(current)], { width: 34, align: 'center' }) : rankNumber(rank, item.rank, false),
        primaryClick ? { type: 'pressable', hover: lift(state.ui), action: primaryClick,
            children: [thumb], style: { width: 99, radius: 8 } } : thumb,
        column([
            text(item.title, primary, 15, { truncate: true, weight: 'semibold' }),
            row([...(stars != null ? [rating(stars, true)] : []),
                column([text(details, 'muted', 12, { truncate: true })], { grow: true })], { gap: 8, nowrap: true }),
            ...dan,
        ], { grow: true, gap: 4 }),
        ...(metadata ? [column([text(metadata, 'muted', 12, { truncate: true })], { width: 114, align: 'end', ...minWidth(state.ui, 790) })] : []),
        ...(item.grade ? [gradeBadge(item, state.ui)] : []),
        column([text(metric, primary, 15, { weight: 'semibold', truncate: true }),
            text(item.grade ? [accuracy, mods, item.change].filter(Boolean).join(' · ') : stats,
                item.change ? 'accent' : 'muted', 11, { truncate: true })],
            { width: 122, align: 'end', gap: 3 }),
        row(scoreActions(item, state), { gap: 3, justify: 'end', nowrap: true }),
    ], { paddingX: 7, gap: 12, minHeight: dan.length ? 93 : 74, nowrap: true, radius: 10,
        ...(current || selected ? { tint: accent } : {}) }), item, state);
}

function filterPanel(state, fields) {
    const filter = state.filters.match ?? {};
    const cells = [];
    for (const [name, label, placeholder] of criteria) {
        const id = 'match-' + name;
        fields.push(form(id, label, filter[name] ?? '', 'filterApply', { placeholder }));
        cells.push(column([control(id, false)], { width: name === 'mapper' ? 145 : 110 }));
    }
    fields.push(choice('match-status', '谱面状态', filter.status || 'any', [['any', '不限'], ...Object.entries(statuses)]));
    return column([
        row(cells, { gap: 10, align: 'end' }),
        control('match-status', false),
        row([button('保存筛选', 'shelf', { data: { task: 'preset' } }),
            button('重置', 'filterClear'), button('应用', 'filterApply', { appearance: 'primary' })], { gap: 8 }),
        ...(state.notice ? [text(state.notice, 'accent', 12)] : []),
        ...state.shortcuts.filters.map((match, index) => row([
            button(filterName(match), 'shelf', { data: { task: 'apply', index } }),
            button('移除筛选', 'shelf', { icon: 'close', iconOnly: true, data: { task: 'forgetPreset', index } }),
        ], { gap: 6, justify: 'spaceBetween' })),
    ], { paddingY: 8, borderBottom: true, gap: 6 });
}

function presencePanel(state, fields) {
    const settings = state.presence;
    fields.push(choice('presence-kind', '显示方式', settings.kind,
        [['timer', '定时轮播 BP'], ['track', '切歌轮播 BP'], ['profile', '仅显示账号']]));
    fields.push(choice('presence-interval', '轮播间隔', settings.interval, [30, 60, 120].map(n => [n, n + ' 秒'])));
    const options = [['id', '用户名'], ['mode', '模式'], ['pp', '总 PP'], ['rank', '全球排名'], ['follow', '播放时匹配 BP']];
    return column([
        row([control('presence-kind', false), control('presence-interval', false)], { gap: 18 }),
        row(options.map(([name, label]) => button(label, 'preference', {
                icon: 'check', selected: name === 'follow' ? settings.follow : settings.fields[name], data: { name },
        })), { gap: 5 }),
        row([button('保存状态', 'presenceSave', { appearance: 'primary' }), button('清除 Steam 状态', 'clearPresence'),
            text('右键成绩可固定一条 BP', 'muted', 12)], { gap: 10 }),
    ], { paddingY: 8, gap: 8, borderBottom: true });
}

function detailPanel(state, fields, images) {
    const { row: item, charts, trackId, practice } = state.detail;
    const { metric, facts } = scoreDetails(item);
    const background = 'background-' + item.beatmapsetId;
    const cover = images.has(background) ? background : coverId(item.beatmapsetId);
    const properties = [item.difficulty, item.keys && item.keys + 'K', item.stars != null && number(item.stars, 2) + '★',
        item.bpm && number(item.bpm, 1) + ' BPM', item.length && Math.floor(item.length / 60) + ':' + String(item.length % 60).padStart(2, '0'),
        statuses[item.status]].filter(Boolean);
    const date = item.date && !Number.isNaN(Date.parse(item.date)) ? new Date(item.date).toLocaleString('zh-CN', { hour12: false }) : item.date;
    const score = [item.grade && metric, facts, item.combo != null && item.combo + '× Combo'].filter(Boolean).join('   ·   ');
    const hit = hitSummary(item);
    const credit = [item.artist, item.mapper && '谱师 ' + item.mapper].filter(Boolean).join('  ·  ');
    const rows = state.ui.backdrop ? [
        column([
            label(item.title, 23, white, 'bold'),
            label(credit, 13, pale),
            incline(state.ui, label(properties.join('  ·  '), 12, white), item.beatmapId ?? item.beatmapsetId, 50, 4),
        ], { ...ink(state.ui, '#292037', '#25213a', images.has(cover) ? cover : undefined, 93, 39, 95),
            padding: 18, radius: 13, minHeight: 124, gap: 6, justify: 'center' }),
        ...(score || hit ? [incline(state.ui, row([
            ...(item.grade ? [gradeBadge(item, {})] : []),
            column([text([item.pp != null && metric, item.accuracy != null && number(item.accuracy, 2) + '%',
                item.mods && String(item.mods), item.combo != null && item.combo + '× Combo'].filter(Boolean).join('  ·  '),
                'heading', 14, { truncate: true }),
                ...(hit ? [text(hit, 'muted', 12)] : [])], { gap: 4, grow: true }),
            ...(date ? [text(date, 'muted', 11)] : []),
        ], { gap: 12, nowrap: true, paddingX: 4 }), item.beatmapId ?? item.beatmapsetId, 70, 6)] : []),
    ] : [
        row([
            picture(images, cover, 106, 185, 10, 'music'),
            column([
                text(item.title, 'heading', 21, { truncate: true }),
                text([item.artist, item.mapper && '谱师 ' + item.mapper].filter(Boolean).join('  ·  '), 'muted', 13, { truncate: true }),
                text(properties.join('  ·  '), 'body', 13, { truncate: true }),
                ...(score ? [text(score, 'accent', 13)] : []),
                ...(hit ? [text(hit, 'muted', 12)] : []),
                ...(date ? [text(date, 'muted', 11)] : []),
            ], { gap: 5, grow: true }),
        ], { gap: 16 }),
    ];
    if (state.detail.loading) {
        rows.push(row([{ type: 'spinner', size: 14 }, text('正在读取难度', 'muted', 12)], { gap: 8, minHeight: 32 }));
    } else if (state.detail.unavailable) {
        rows.push(row([text('暂时无法读取全部难度', 'muted', 12),
            button('重试', 'retryDetail', { icon: 'refresh', size: 'small' })], { gap: 8 }));
    }
    if (charts.length > 1 && !state.detail.loading) {
        rows.push(incline(state.ui, row([text('难度', 'muted', 12),
            ...charts.map(chart => button([
                chart.keys && chart.keys + 'K', chart.difficulty?.slice(0, 22), chart.stars != null && number(chart.stars, 2) + '★',
            ].filter(Boolean).join(' · ') || '#' + chart.beatmapId, 'difficulty',
            { selected: item.beatmapId === chart.beatmapId, data: { chart: chart.beatmapId } })),
        ], { gap: 5 }), 'difficulties-' + item.beatmapsetId, 0, 4));
    }
    if (trackId) {
        const rate = speedFor(item);
        fields.push(form('practice-rate', '播放倍速', String(practice?.rate ?? rate), 'practice'),
            form('loop-start', 'A 点（秒）', practice?.a ?? '', 'practice'),
            form('loop-end', 'B 点（秒）', practice?.b ?? '', 'practice'));
        rows.push(row([
            text('练习', 'heading', 14), ...['practice-rate', 'loop-start', 'loop-end'].map(id => column([control(id, false)], { width: 102 })),
            button('应用并记住', 'practice', { appearance: 'outline' }), button('清除区间', 'clearLoop'),
            text('Mod ' + rate + '× · A/B 留空仅调速', 'muted', 11),
        ], { gap: 10, align: 'end' }));
    }
    return column(rows, { gap: 14, paddingX: 20, paddingY: 8 });
}

function featuredPage(state, batch, fields, top, popup, notice) {
    const { ui, featured } = state;
    const art = [
        ['#613c64', '#23162a'], ['#2d5278', '#122640'],
        ['#573575', '#2d163c'], ['#2c6676', '#0e303e'],
    ];
    fields.push(form('query', '曲名、曲师或谱师', state.draft.query, 'search'));
    const entry = (heading, id, operation, caption, glyph, sub) => column([
        row([{ type: 'icon', glyph, size: 18, accent: true }, text(heading, 'heading', 17)], { gap: 8 }),
        text(sub, 'muted', 12, { truncate: true }),
        row([column([control(id)], { grow: true }),
            button(caption, operation, { icon: 'right', appearance: 'primary', pill: true })], { gap: 8, nowrap: true }),
    ], { gap: 9, grow: true });
    const body = [
        row([
            entry('查找玩家', 'user', 'browse', '查看', 'user', '查看 BP、近期成绩、收藏和发布谱面'),
            entry('搜索谱面', 'query', 'search', '搜索', 'search', '按曲名或作者找歌，支持 key=4 等搜索条件'),
        ], { gap: 28, paddingY: 12, align: 'end', nowrap: true }),
        ...(state.followed.length ? [row([text('我的关注', 'heading', 14), ...state.followed.slice(0, 6).map(user =>
            button(user.name, 'player', { icon: 'heart', data: { player: user.id } }))], { gap: 8 })] : []),
        divider,
        row([text('比赛图池', 'heading', 18), button('全部比赛', 'tournamentOpen', { icon: 'right' })],
            { paddingY: 2, justify: 'spaceBetween' }),
    ];
    const items = featured.map((event, index) => {
        const [from, to] = art[index];
        const image = coverId(event.beatmapsetId);
        const mode = modes.find(([key]) => key === event.mode)?.[1] ?? event.mode;
        return { type: 'pressable', hover: lift(ui), action: command(event.event, 'tournamentOpen', { event: event.event }),
            children: [
                row([row([label(mode, 11, white, 'semibold')], { background: from, radius: 7, paddingX: 8, paddingY: 4 })]),
                row([column([label(event.event, 19, white, 'bold'), label(event.count + ' 首选曲', 12, pale)], { gap: 3, grow: true }),
                    { type: 'icon', glyph: 'right', size: 18, color: white }], { gap: 7, nowrap: true }),
            ], style: { minHeight: 175, radius: 14, padding: 15, justify: 'spaceBetween',
                ...ink(ui, from, to, batch.known.has(image) ? image : undefined, 16, 98, 180) } };
    });
    return {
        title: 'osu!', hideHeader: true, fields, escape: popup?.dismiss,
        layout: { key: 'discover', accent, maxWidth: 1160, header: top, body: column(body, { gap: 16 }),
            images: batch.images, retainImages: true, popover: popup, footer: notice,
            grid: { items, minItemWidth: 227, maxColumns: 4, gap: 16 } },
    };
}

function detailControls(state) {
    const { row: item, trackId } = state.detail;
    const act = (label, operation, icon) => button(label, operation, { icon, data: { detail: true } });
    return column([
        ...(state.notice ? [text(state.notice, 'accent', 12, { lines: 2 })] : []),
        row([
            ...(trackId || (item.downloadable && (!state.detail.loading || item.beatmapId)) ? [playControl(state, item, trackId, true),
                act('下一首播放', 'playNext', 'right'), act('加入队列', 'append', 'plus')] : []),
            ...(trackId && item.mode === 'mania' ? [button('mania 预览', 'mania', { icon: 'music' })] : []),
            ...(!trackId && item.downloadable ? [button('下载并导入', 'download', { icon: 'download', data: { id: item.beatmapsetId } })] : []),
            act('官网谱面', 'official'), ...(item.mapper ? [act('谱师主页', 'mapper')] : []),
        ], { gap: 4 }),
    ], { paddingX: 16, paddingY: 12, gap: 6 });
}

function emptyState(filters, data) {
    const label = filters.view === 'search' ? !filters.query
        ? '输入谱面关键词' : '没有找到谱面'
        : !data?.canBrowse ? '输入用户名、用户 ID 或主页链接' : '暂无谱面';
    return column([icon(filters.view === 'search' ? 'search' : 'music', 24), text(label, 'muted', 13)], {
        align: 'center', justify: 'center', minHeight: 132, gap: 10,
    });
}

const command = (label, operation, data) => ({ label, ...action(operation, data) });

function dialog(title, operation, content, height, key, footer) {
    const dismiss = command('关闭', operation);
    return { width: 630, top: 0, dismiss, node: content,
        dialog: { height, scrollKey: key,
            header: row([text(title, 'heading', 17), button('关闭', operation, { icon: 'close', iconOnly: true })],
                { paddingX: 20, minHeight: 54, justify: 'spaceBetween' }),
            footer: footer ?? column([], { minHeight: 14 }),
        } };
}

const filterName = match => [...criteria.map(([name, title]) => match[name] && title + ' ' + match[name]),
    statuses[match.status]].filter(Boolean).join(' · ').slice(0, 48);

export function shelfPage(state, art) {
    const tab = state.shelf;
    const cmd = (task, data) => action('shelf', { task, ...data });
    const act = (title, task, data = {}, options = {}) => button(title, 'shelf', { ...options, data: { task, ...data } });
    const tabs = [['history', '播放历史'], ['saved', '我的收藏'], ['shortcuts', '最近访问']];
    const shortcuts = tab === 'shortcuts';
    const { searches, players } = state.shortcuts;
    const rows = shortcuts ? [...searches.map((title, index) => ({ title, index, search: true })),
        ...players.map(item => ({ ...item, title: item.name }))] : tab === 'saved' ? state.saved : state.history;
    const start = Math.max(0, Math.min(state.shelfIndex - 12, rows.length - 48));
    const visible = rows.slice(start, start + 48);
    const key = 'osu-shelf-' + tab;
    art.update(null, shortcuts ? [] : visible, false);
    const { images, known } = art.images(key);
    const header = row([
        row(tabs.map(([id, name]) => act(name, id, {}, { selected: tab === id, appearance: 'tab' })), { gap: 6 }),
        row([...(rows.length && tab !== 'saved' ? [act(shortcuts ? '清空访问记录' : '清空播放记录', 'clear')] : []),
            button('关闭', 'closeShelf', { icon: 'close', iconOnly: true })], { gap: 4 }),
    ], { justify: 'spaceBetween', gap: 8, paddingY: 10, borderBottom: true });
    const empty = shortcuts ? '搜索过的关键词和最近查看的玩家会显示在这里'
        : tab === 'saved' ? '多选歌曲后可存入收藏' : '播放过的在线歌曲会显示在这里';
    const items = visible.map(item => {
        const id = shortcuts ? item.id : identity(item);
        const task = shortcuts ? item.search ? 'search' : 'player' : 'listen';
        const data = { id, index: item.index };
        const caption = shortcuts ? item.search ? '搜索谱面' : '查看 BP' : '播放';
        const now = !shortcuts && playbackState(state.playback, item);
        return { ...row([
            shortcuts ? icon(item.search ? 'search' : 'user', 21)
                : picture(known, coverId(item.beatmapsetId), 48, 86, 7, 'music'),
            column([text(item.title, now ? 'accent' : 'heading', 14, { truncate: true }),
                text(shortcuts ? item.search ? '最近搜索' : '玩家 #' + item.id
                    : [item.artist, item.difficulty].filter(Boolean).join('  ·  '), 'muted', 12, { truncate: true })], { grow: true, gap: 3 }),
            ...(now && state.ui.playingIndicator ? [bar(now)] : []),
            ...(item.seconds >= 5 ? [act('续听 ' + duration(item.seconds), 'resume', { id }, { appearance: 'primary', pill: true })] : []),
            act(caption, task, data, { iconOnly: !shortcuts, icon: shortcuts ? 'right' : 'play' }),
            ...(tab === 'saved' ? [act('移除', 'remove', { id }, { icon: 'close', iconOnly: true })] : []),
        ], { gap: 14, paddingX: 6, minHeight: 65, borderBottom: true, nowrap: true }), primaryOnClick: true,
            contextMenu: [{ kind: 'action', label: caption, icon: shortcuts ? 'right' : 'play', ...cmd(task, data) }] };
    });
    return { title: '最近与收藏', hideHeader: true, escape: command('关闭', 'closeShelf'),
        layout: { key, accent, maxWidth: 1000, header, images, retainImages: true,
            body: state.notice ? text(state.notice, 'accent', 13) : !items.length ? text(empty, 'muted', 13) : undefined,
            grid: { minItemWidth: 320, maxColumns: 1, gap: 0, items,
                window: rows.length ? { offset: start, total: rows.length, itemHeight: 66, scrollKey: key,
                    request: { label: '查看歌曲', ...cmd('scroll', { tab }) } } : undefined },
        } };
}

function shelfPanel(state, fields) {
    const tab = state.shelf;
    const act = (title, task, data = {}, options = {}) => button(title, 'shelf', { ...options, data: { task, ...data } });
    const body = [];
    const line = children => row(children, { paddingY: 7, gap: 8, borderBottom: true, nowrap: true });
    if (tab === 'batch') {
        body.push(text('共选中 ' + state.highlighted.size + ' 首', 'heading', 14),
            row([act('连续播放', 'play', {}, { icon: 'play' }), act('下一首播放', 'playNext', {}, { icon: 'right' }),
                act('加入队列', 'append', {}, { icon: 'plus' })], { gap: 8 }),
            divider, text('在线与本地歌曲', 'muted', 12), act('存入 osu! 收藏', 'save', {}, { icon: 'heart' }),
            text('已入库的歌曲', 'muted', 12),
            row([act('收藏到 ECHO', 'like', {}, { icon: 'heart' }), act('添加到歌单', 'lists', {}, { icon: 'playlist' })], { gap: 6 }));
    } else if (tab === 'lists') {
        fields.push(form('list-query', '搜索歌单', state.playlistSearch, undefined, { submit: action('shelf', { task: 'lists' }) }),
            form('new-list', '新歌单名称', '', undefined, { submit: action('shelf', { task: 'create' }) }));
        body.push(row([column([control('list-query')], { grow: true }), act('搜索', 'lists')], { gap: 6 }),
            row([column([control('new-list')], { grow: true }), act('新建并添加', 'create')], { gap: 6 }),
            ...state.playlists.map(item => line([column([text(item.name, 'heading', 14, { truncate: true })], { grow: true }),
                text(item.itemCount + ' 首', 'muted', 12), act('添加', 'playlist', { id: item.id }, { icon: 'plus' })])));
    }
    const name = tab === 'lists' ? '添加到歌单' : '批量操作';
    if (state.notice) body.unshift(text(state.notice, 'accent', 12, { lines: 2 }));
    return dialog(name, 'closeShelf', column(body, { paddingX: 20, gap: 8 }), tab === 'batch' ? 386 : 525, 'shelf-' + tab);
}

function menu(state, fields, known) {
    if (state.shelf === 'batch' || state.shelf === 'lists') return shelfPanel(state, fields);
    if (state.detail) {
        const item = state.detail.row;
        return dialog('谱面详情', 'closeDetail', detailPanel(state, fields, known),
            (state.detail.trackId ? 495 : 390) + (state.detail.charts.length > 5 ? 78 : 0),
            'detail-' + item.beatmapsetId, detailControls(state));
    }
    const inset = child => column([child], { paddingX: 20, paddingY: 4 });
    if (state.showPresence) return dialog('Steam 状态', 'presenceSettings', inset(presencePanel(state, fields)), 328, 'presence');
    if (state.showSettings) return dialog('插件设置', 'settings', inset(preferences(state, fields)), 450, 'settings');
    if (state.showFilters) return dialog('筛选谱面', 'filters', inset(filterPanel(state, fields)), 400, 'filters');
    if (state.showFollowing) return dialog('我的关注', 'following', inset(column(state.followed.map(user => row([
        text(user.name, 'heading', 14, { truncate: true }),
        button('查看成绩', 'player', { icon: 'right', selected: user.id === state.data?.userId, data: { player: user.id } }),
    ], { justify: 'spaceBetween', borderBottom: true, paddingY: 6 })))), 432, 'following');
    if (!state.showActions) return;
    const n = Math.min(300, state.window.total);
    const buttons = [
        button(state.selecting ? '退出多选' : '多选歌曲', 'selecting', { icon: 'check' }),
        button('选择可下载项 · 前 ' + n + ' 条', 'selectPage', { icon: 'download' }),
        ...(['bp', 'mostPlayed', 'favourites'].includes(state.filters.view) && !state.job
            ? [button('同步到歌单', 'sync', { icon: 'playlist' })] : []),
        ...(state.filters.view === 'bp' ? [button('导出 BP 海报 · 前 ' + Math.min(100, n) + ' 条', 'export', { icon: 'grid' })] : []),
        ...(state.filters.view === 'bp' && state.data?.isOwnProfile ? [button('Steam 状态', 'presenceSettings', { icon: 'user' })] : []),
    ];
    return { width: 232, top: 45, menuMaxHeight: 360, dismiss: command('关闭', 'moreActions'),
        node: column(buttons, { align: 'start', padding: 8, gap: 4 }) };
}

export function browsePage(state, batch) {
    const { filters, draft, data, login, wall, offset, followed, window, rows, layoutKey } = state;
    const { images, known } = batch;
    const fields = [];
    const message = state.notice || (login?.retry ? (login.connected ? '暂时无法保存登录状态，将自动重试' : '暂时无法确认网页登录，可继续浏览公开内容')
        : state.api?.retry ? '暂时无法恢复 API 登录，可继续浏览公开内容' : '');
    const notice = message && !state.detail ? text(message, 'accent', 12, { lines: 2 }) : undefined;
    if (state.showQueue) return {
        title: '下载队列', hideHeader: true, escape: command('关闭队列', 'queue'),
        layout: { key: layoutKey, maxWidth: 1120, accent, header: queuePanel(state), body: notice, grid: queueGrid(state.queue.queue) },
    };
    const search = filters.view === 'search';
    const filtered = Object.values(filters.match ?? {}).some(Boolean);
    const showUser = state.showUser || (!data?.profile && !search && !state.loading);
    const connected = login?.connected;
    const popup = menu(state, fields, known);
    if (showUser) fields.push(form('user', '用户名、用户 ID 或主页链接', draft.user, 'browse'));
    if (search) fields.push(form('query', '搜索曲名、曲师或谱师', draft.query, 'search'));
    const top = row([
        row([
            ...(state.featured ? [] : showUser ? [column([control('user')], { width: 244 }), button('查看玩家', 'browse', { icon: 'search', appearance: 'primary', pill: true }),
                ...(data?.profile || search ? [button('收起搜索', 'showUser', { icon: 'close', iconOnly: true })] : [])]
                : [button('查找玩家', 'showUser', { icon: 'search' })]),
            ...(followed.length ? [button('我的关注', 'following', { icon: 'heart' })] : []),
            ...(connected ? [button('好友', 'friends', { icon: 'user' })] : []),
            button('比赛', 'tournamentOpen', { icon: 'grid' }),
            link('mania-preview', 'mania 预览', 'music'),
        ], { gap: 5 }),
        row([
            button(login?.loginOpen ? '确认登录' : connected ? '我的账号' : login?.restoring ? '恢复登录中' : '登录 osu!',
                login?.loginOpen || login?.restoring ? 'identify' : connected ? 'self' : 'login', { icon: 'user' }),
            button('下载队列', 'queue', { icon: 'download', iconOnly: true }),
            button('最近与收藏', 'shelf', { icon: 'clock', iconOnly: true, data: { task: 'history' } }),
            button('插件设置', 'settings', { icon: 'settings', iconOnly: true }),
        ], { gap: 3 }),
    ], { justify: 'spaceBetween', gap: 6, paddingY: 3 });
    if (state.featured) return featuredPage(state, batch, fields, top, popup, notice);
    const count = !rows.length ? '' : filtered || data?.filtered || data?.total == null
        ? number(window.total) + (window.hasMore ? '+' : '') + ' 首'
        : window.hasMore ? '已加载 ' + number(window.total) + ' / ' + number(data.total) + ' 首' : number(window.total) + ' 首';
    const switcher = row([
        button('列表', 'layout', { icon: 'list', iconOnly: true, pill: true, size: 'small', selected: !wall, data: { wall: false } }),
        button('封面墙', 'layout', { icon: 'grid', iconOnly: true, pill: true, size: 'small', selected: wall, data: { wall: true } }),
    ], { gap: 2, radius: 18, padding: 3, surface: true, nowrap: true });
    const tools = compact => row([
        row([
            ...(compact && data?.profile ? [picture(known, 'avatar', 28, 28, 14, 'user'),
                text(data.profile.username, 'heading', 14, { truncate: true })] : []),
            ...(rows.length ? [button('连续播放', 'playPage', { icon: 'play', appearance: 'primary', pill: true }),
                compact ? text(number(window.total) + ' 首', 'muted', 12) : text(count, 'muted', 12)] : []),
            ...(state.moreBusy && rows.length ? [{ type: 'spinner', size: 15 }] : []),
            ...(state.selecting ? [button('完成多选', 'selecting', { selected: true })] : []),
        ], { gap: 12 }),
        row([
            ...(data?.canBrowse || rows.length ? [button('刷新', 'refresh', { icon: 'refresh', iconOnly: true }),
                button(filtered ? '已筛选' : '筛选', 'filters', { selected: filtered })] : []),
            switcher,
            ...(compact ? [button('下载队列', 'queue', { icon: 'download', iconOnly: true })] : []),
            ...(rows.length ? [button('更多', 'moreActions', { selected: state.showActions })] : []),
        ], { gap: 4 }),
    ], { justify: 'spaceBetween', gap: 8, paddingY: 4, borderBottom: compact });
    const tabs = row([
        navigation(state),
        ...(hasMode(filters.view) ? [modeBar(state)] : []),
    ], { justify: 'spaceBetween', borderBottom: true, gap: 6 });
    const body = [
        profileCard(state, known), tabs,
        search ? row([column([control('query')], { grow: true }),
            button('搜索谱面', 'search', { appearance: 'primary', icon: 'search', pill: true })], { gap: 8 }) : undefined,
        filters.view === 'created' ? segmented(categories, filters.category, 'category', 'category') : undefined,
        (rows.length || filtered || data?.canBrowse) ? tools(false) : undefined,
        ...(!rows.length && !state.moreError ? [state.loading || window?.hasMore ? text('正在读取谱面…', 'muted', 13)
            : filtered ? text('没有符合条件的谱面', 'muted', 13) : emptyState(filters, data)] : []),
    ].filter(Boolean);
    const footer = [
        state.moreError ? row([text(state.moreError, 'muted', 12, { truncate: true }),
            button('重试', 'retryMore', { icon: 'refresh' })], { gap: 8 }) : undefined,
        notice, state.job || state.highlighted.size || state.queue?.queue?.busy ? queuePanel(state) : undefined,
    ].filter(Boolean);
    const mania = filters.mode === 'mania' || !['bp', 'recent', 'mostPlayed'].includes(filters.view)
        || filters.mode === 'all';
    return {
        title: 'osu!', hideHeader: true, fields, escape: popup?.dismiss,
        ...(state.retain && !fields.length && !popup && rows.length ? { retainOnReturn: true } : {}),
        layout: {
            key: layoutKey, maxWidth: 1160, accent, images, retainImages: true, popover: popup,
            header: top, scrolledHeader: rows.length ? tools(true) : undefined,
            body: column(body, { gap: 8 }),
            footer: footer.length ? column(footer, { gap: 4, paddingY: 4 }) : undefined,
            grid: {
                minItemWidth: wall ? 238 : 320, maxColumns: wall && state.multiColumn ? 4 : 1, gap: wall ? 16 : 0,
                items: rows.map((item, index) => scoreRow(item, index, state, known)),
                window: rows.length ? { offset, total: window.total, itemHeight: wall ? (mania ? 271 : 231) : (mania ? 97 : 76),
                    scrollKey: state.scrollKey, animateChanges: true, request: command('查看谱面', 'scroll', { feed: state.feedKey }) } : undefined,
                more: rows.length && window.hasMore && !state.moreBusy && !state.moreError
                    ? command('继续加载', 'more', { feed: state.feedKey, offset: window.offset }) : undefined,
            },
        },
    };
}

export function previewPage({ directory, name, maps, difficulty, speed, notes, status, picker, entries, offset, hasMore, skin, notice, inline, revision, total,
    indexed, source, query }) {
    const fields = [];
    const library = source === 'library';
    if (library && (picker || !name)) fields.push(form('mania-search', '搜索曲名、曲师、难度或编号', query, 'previewSearch'));
    if (picker || !name) fields.push(form('set-id', '本地谱面集编号', '', 'previewLookup'));
    if (maps.length) {
        fields.push(choice('speed', '下落流速', speed,
            [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3].map(value => [value, value + '×'])));
    }
    if (notes) fields.push(form('seek', '跳转到（秒）', '', 'previewSeek'));
    const position = status?.currentTrackId === notes?.trackId ? status?.positionSeconds : null;
    const playing = position != null && status?.state === 'playing';
    const body = [
        row([
            row([text(name || '已导入谱面', 'heading', 19),
                ...(notes ? [text(notes.keys + 'K · ' + number(notes.count) + ' 个音符', 'muted', 12)] : []),
                button(name ? '切换谱面' : '选择谱面', 'previewPicker', { icon: 'list', selected: picker })], { gap: 8 }),
            row([button('存放目录', 'previewDirectory', { icon: 'folder' }),
                ...(inline ? [button('关闭预览', 'previewReturn', { icon: 'close', iconOnly: true })] : [])], { gap: 4 }),
        ], { justify: 'spaceBetween', borderBottom: true, gap: 8, paddingY: 4 }),
        row([
            button('选择皮肤', 'previewSkin', { icon: 'folder' }),
            ...(skin ? [text(skin.name, 'muted', 12), button('恢复默认', 'previewResetSkin')] : []),
            ...(picker || !name ? [column([control('set-id')], { width: 175 }), button('查找本地谱面', 'previewLookup')] : []),
        ], { gap: 7 }),
        ...(indexed && (picker || !name) ? [row([
            segmented([['library', '本地曲库'], ['receipts', '下载目录']], source, 'previewSource', 'source'),
            ...(library ? [column([control('mania-search')], { grow: true }),
                button('搜索', 'previewSearch', { icon: 'search', appearance: 'primary', pill: true })] : []),
        ], { gap: 8, paddingY: 5 })] : []),
        ...(notice ? [text(notice, 'accent', 12)] : []),
        ...((picker || !name) && !entries.length ? [
            text(library ? query ? '没有匹配的 mania 谱面' : '暂未找到入库的 mania 谱面'
                : directory ? '此目录暂无导入回执' : '先选择下载谱面时使用的目录', 'muted', 13),
        ] : []),
        ...(maps.length && !picker ? [row([
            text('难度', 'muted', 12),
            ...maps.map((map, i) => button(map.name.slice(0, 36), 'previewDifficulty',
                { selected: difficulty === i, data: { index: i } })),
        ], { gap: 5 }), row([
            control('speed', false),
            button('应用流速', 'previewLoad', { appearance: 'outline' }),
        ], { gap: 10, align: 'end' })] : []),
        ...(picker || !name ? [] : notes ? [
            { type: 'rhythmStage' },
            row([
                button(playing ? '暂停' : '播放', 'previewPlay', { icon: playing ? 'pause' : 'play', appearance: 'primary' }),
                column([control('seek')], { width: 118 }),
                button('跳转', 'previewSeek', { appearance: 'outline' }),
            ], { gap: 6 }),
        ] : [
            column([icon('music', 30), text('选中 mania 谱面后在此预览', 'body', 13, { color: '#f0d9e7' })], {
                minHeight: 238, background: '#181621', radius: 12, align: 'center', justify: 'center', gap: 9,
            }),
        ]),
    ];
    return {
        title: 'mania 谱面预览', hideHeader: true, fields,
        ...(notes && !picker ? { rhythmPreview: {
            lanes: notes.keys, notes: notes.notes, trackId: notes.trackId,
            leadMs: Math.round(1800 / speed), skinRevision: skin?.revision,
        } } : {}),
        escape: picker && name ? command('关闭选择', 'previewPicker') : inline ? command('关闭预览', 'previewReturn') : undefined,
        layout: {
            key: picker || !name ? 'mania-picker' : 'mania', maxWidth: 1120, accent,
            body: column(body, { gap: 10 }),
            grid: (picker || !name) && entries.length ? {
                minItemWidth: 320, maxColumns: 1, gap: 0,
                items: entries.map(entry => row([
                    column([text(entry.title, 'heading', 13, { truncate: true }), text(entry.detail, 'muted', 11)], { grow: true, gap: 2 }),
                    entry.unavailable ? text('不可用', 'muted', 12) : button('选择', 'previewSet', { data: { id: entry.id }, appearance: 'outline' }),
                ], { borderBottom: true, minHeight: 59, nowrap: true })),
                window: { offset, total, itemHeight: 60, scrollKey: 'mania-' + revision,
                    request: command('查看谱面', 'previewScroll', { revision }) },
                more: hasMore ? command('读取更多谱面', 'previewMore', { revision, total }) : undefined,
            } : undefined,
        },
    };
}
