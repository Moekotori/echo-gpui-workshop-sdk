const modes = { osu: 'osu!', taiko: '太鼓', fruits: '接水果', mania: 'mania' };
const rounds = {
    'Grand Finals': '总决赛', Finals: '决赛', Semifinals: '半决赛', Quarterfinals: '四分之一决赛',
    'Group stage': '小组赛', Qualifiers: '资格赛', 'Offline stage': '线下赛', 'Online qualifiers': '线上资格赛',
    'Online play-in stage': '线上入围赛', 'Knockout stage': '淘汰赛', 'Round Robin': '循环赛',
    'Semifinals & Finals': '半决赛及决赛', '3rd Place Playoffs': '季军赛', 'Play-off': '附加赛',
};
export const roundName = round => rounds[round] ?? round.replace(/^Round of (\d+)$/u, '$1 强赛');
const label = (key, value, cup) => {
    if (key === 'event') return value.slice(cup.length).trim();
    if (key === 'round') return value ? roundName(value) : '全部轮次';
    if (key === 'kind') return value || '全部选曲位';
    return value;
};
const row = (children, style) => ({ type: 'row', children, style });
const column = (children, style) => ({ type: 'column', children, style });
const text = (text, role = 'body', size = 13, options) => ({
    type: 'text', text: String(text), role, size, truncate: true, ...options,
});
const button = (action, icon, style) => ({ type: 'button', appearance: 'quiet', action, icon, ...style });

function selector(state, action, key, value) {
    const title = label(key, value, state.edition.cup);
    const expanded = state.menu === key;
    return {
        type: 'pressable', action: action(title, 'menu', { key }), popoverAnchor: expanded,
        style: { paddingX: 7, radius: 6 }, children: [
            row([text(title, expanded ? 'accent' : 'heading', 14), { type: 'disclosure', expanded }],
                { minHeight: 30, gap: 6, nowrap: true }),
        ],
    };
}

function popup(state, action, selection, dismiss) {
    const key = state.menu;
    return {
        width: 244, top: 82, menuMaxHeight: 328, dismiss,
        node: column(state.choices[key].map(value => {
            const title = label(key, value, state.edition.cup);
            const current = selection[key] === value;
            return {
                type: 'pressable', action: action(title, 'choose', { key, value }),
                style: { paddingX: 10, radius: 6 },
                children: [row([text(title, current ? 'accent' : 'body'),
                    ...(current ? [{ type: 'icon', glyph: 'check', size: 15 }] : [])],
                { minHeight: 32, justify: 'spaceBetween', nowrap: true })],
            };
        }), { gap: 1, padding: 4 }),
    };
}

const command = (label, operation) => ({ label, method: 'original.panel', input: { operation } });
const downloads = command('下载队列', 'queue');
const iconOnly = { iconOnly: true };
const small = { size: 'small' };
const press = (action, children, style, activation = 'click') => ({
    type: 'pressable', action, children, style, activation,
});
const slotColor = (state, pick) => '#' + (state.colors[pick.kind] ?? 0x867f95).toString(16).padStart(6, '0');

function cover(known, pick, large = false) {
    const background = 'background-' + pick.beatmapsetId;
    const image = large && known.has(background) ? background : 'map-' + pick.beatmapsetId;
    const [width, height, radius] = large ? [184, 110, 9] : [72, 44, 6];
    return known.has(image) ? { type: 'image', image, width, height, radius }
        : column([{ type: 'icon', glyph: 'music', size: large ? 26 : 18 }],
            { width, minHeight: height, align: 'center', justify: 'center', surface: true, radius });
}

function playButton(state, pick, act, full = false) {
    const current = state.playing(pick);
    const label = current === 'playing' ? '暂停' : current === 'paused' ? '继续播放'
        : current === 'loading' ? '正在加载' : '从这里连播';
    return button(act(label, current ? 'toggle' : 'playFrom', { intent: current }), current === 'playing' ? 'pause' : 'play',
        { iconOnly: !full, appearance: full || current ? 'primary' : 'outline', disabled: current === 'loading', pill: true });
}

function downloadButton(state, pick, act, full = false) {
    const phase = state.phase(pick);
    if (state.local(pick)) return pick.mode === 'mania'
        ? button(act('mania 预览', 'preview'), 'music', full ? {} : iconOnly)
        : text('本地', 'muted', 11);
    if (state.busy(pick)) {
        const label = phase === 'pending' ? '排队中' : phase === 'importing' ? '导入中' : '下载中';
        return button({ ...downloads, label }, undefined, small);
    }
    const retry = phase === 'error' || phase === 'cancelled';
    return button(act(retry ? '重新下载并导入' : '下载并导入', 'download'), retry ? 'refresh' : 'download',
        { iconOnly: !full, selected: retry });
}

function pickRow(pick, state, known, action) {
    const tint = slotColor(state, pick);
    const act = (label, task, extra) => action(label, task, { id: pick.pickId, ...extra });
    const item = (label, task, icon) => ({ kind: 'action', icon, ...act(label, task) });
    const local = state.local(pick);
    const current = state.playing(pick);
    const contextMenu = [
        ...(pick.downloadable ? [current ? { kind: 'action', icon: current === 'playing' ? 'pause' : 'play',
            ...act(current === 'playing' ? '暂停' : '继续播放', 'toggle', { intent: current }) }
            : item('从这里连播', 'playFrom', 'play')] : []),
        item('查看选曲详情', 'detail', 'list'),
        ...(pick.downloadable ? [
            item('只播放这首', 'play', 'music'),
            item('下一首播放', 'playNext', 'right'), item('加入队列', 'append', 'plus'),
            ...(!local && !state.busy(pick) ? [item('下载并导入', 'download', 'download')] : []),
            ...(local && pick.mode === 'mania' ? [item('mania 预览', 'preview', 'music')] : []),
        ] : []),
        item(pick.downloadable ? '在 osu! 官网打开' : '在 osu! 官网搜索', 'official', 'search'),
        { kind: 'copyText', label: '复制曲名', text: pick.title },
    ];
    const credits = [pick.artist, pick.mapper && '谱师 ' + pick.mapper].filter(Boolean);
    const info = [roundName(pick.round), pick.rate && pick.rate + '×'].filter(Boolean);
    const filterKind = action(state.kind ? '取消选曲位筛选' : '只看 ' + pick.kind, 'choose',
        { key: 'kind', value: state.kind ? '' : pick.kind });
    const primary = current ? act(current === 'playing' ? '暂停' : '继续播放', 'toggle', { intent: current }) : act('从这里连播', 'playFrom');
    const track = (children, style, hover) => pick.downloadable
        ? { ...press(primary, children, style), hover } : column(children, style);
    const title = text(pick.title, current ? 'accent' : 'heading', 14, { weight: 'semibold' });
    const subtitle = state.phase(pick) === 'error' && !local ? '下载失败'
        : pick.beatmapId ? '#' + pick.beatmapId : '暂无谱面链接';
    return {
        ...row([
            press(filterKind, [text(pick.slot, 'heading', 12, { color: tint, weight: 'bold' })],
                { width: 48, align: 'center', justify: 'center', minHeight: 26, tint, radius: 6 }),
            track([cover(known, pick)], { width: 72, radius: 6 }, state.lift ? 'lift' : 'fade'),
            track([
                current ? row([{ type: 'playingIndicator', playing: current === 'playing' }, title],
                    { gap: 7, nowrap: true }) : title,
                text(credits.join('   ·   '), 'muted', 12),
            ], { grow: true, gap: 4, radius: 6, paddingX: 4, minHeight: 48, justify: 'center' }, 'none'),
            track([text(info.join('  ·  '), 'body', 12), text(subtitle, 'muted', 11)],
                { width: 116, align: 'end', justify: 'center', gap: 3, minHeight: 44, radius: 6 }),
            ...(pick.downloadable ? [playButton(state, pick, act), downloadButton(state, pick, act)]
                : [button(act('关联谱面', 'detail'), 'search', small)]),
        ], { minHeight: 63, paddingX: 4, gap: 8, borderBottom: true, nowrap: true }),
        primaryOnClick: pick.downloadable, contextMenuButton: true, contextMenu,
    };
}

function detailPopup(state, action, known, dismiss) {
    const pick = state.detail;
    const act = (label, task, extra) => action(label, task, { id: pick.pickId, ...extra });
    const info = [state.edition.event, roundName(pick.round), pick.slot, pick.rate && pick.rate + '×'].filter(Boolean);
    const online = pick.downloadable && !state.local(pick);
    const ids = pick.downloadable ? '谱面集 #' + pick.beatmapsetId + '   ·   难度 #' + pick.beatmapId
        : '这条选曲缺少准确的谱面链接，可在官网搜索';
    return {
        width: 596, top: 0, dismiss,
        dialog: {
            height: !pick.downloadable ? 508 : 380, scrollKey: 'cup-pick-' + pick.pickId,
            header: row([text(info.join('   ·   '), 'heading', 15), button(dismiss, 'close', iconOnly)],
                { paddingX: 20, minHeight: 52, justify: 'spaceBetween' }),
            footer: row([text(state.notice || ids, state.notice ? 'accent' : 'muted', 12)],
                { paddingX: 20, minHeight: 38 }),
        },
        node: column([
            row([cover(known, pick, true), column([
                text(pick.title, 'heading', 18, { truncate: false, lines: 2 }),
                text(pick.artist, 'body', 13),
                text('谱师 ' + (pick.mapper || '未知'), 'muted', 12),
                ...(pick.downloadable ? [text(online ? '在线音源' : '已匹配本地歌曲', 'accent', 12)] : []),
            ], { grow: true, gap: 6 })], { gap: 16, nowrap: true }),
            row([
                ...(pick.downloadable ? [playButton(state, pick, act, true),
                    button(act('下一首播放', 'playNext'), 'right'),
                    button(act('加入队列', 'append'), 'plus'),
                    downloadButton(state, pick, act, true)] : []),
            ], { gap: 5 }),
            row([
                button(action('查看本轮图池', 'roundOnly', { id: pick.pickId }), 'grid'),
                button(act(pick.downloadable ? '官网谱面' : '官网搜索', 'official'), 'search'),
                ...(pick.rate ? [button(act(state.cupSpeed ? '使用原速' : '跟随赛事倍速', 'cupSpeed'), 'music')] : []),
                ...(pick.linked ? [button(act('取消关联', 'unlink'), 'close')] : []),
            ], { gap: 5 }),
            ...(!pick.downloadable ? [
                row([column([{ type: 'field', id: 'cup-link', compact: true, hideLabel: true }], { grow: true }),
                    button(act('查找谱面', 'findLink'), 'search')], { gap: 6 }),
                ...(state.candidates ?? []).map(hit => row([column([
                    text(hit.artist + ' · ' + hit.title, 'heading', 13),
                    text([hit.mapper, hit.difficulty, '#' + hit.beatmapId].filter(Boolean).join('  ·  '), 'muted', 12),
                ], { grow: true }), button(act('关联', 'bind', { chart: hit.beatmapId }), 'check')], { gap: 6, paddingY: 4 })),
            ] : []),
        ], { paddingX: 20, paddingY: 4, gap: 14 }),
    };
}

export function tournamentPage(state, { images, known }) {
    const action = (label, task, data = {}) => ({ label, method: 'original.panel',
        input: { operation: 'tournament', task, revision: state.revision, ...data } });
    const close = command('关闭比赛', 'tournamentClose');
    const dismiss = action(state.detail ? '关闭详情' : '收起选项', 'dismiss');
    const selection = { cup: state.edition.cup, event: state.edition.event, round: state.round, kind: state.kind };
    const playable = state.results.filter(row => row.downloadable).length;
    const reset = action('重置筛选', 'clearFilters');
    const header = column([
        row([
            text('比赛图池', 'heading', 16),
            row(state.choices.mode.map(value => button(action(modes[value], 'choose', { key: 'mode', value }),
                undefined, { appearance: 'tab', selected: state.mode === value })), { gap: 2 }),
            column([{ type: 'field', id: state.queryId, compact: true, hideLabel: true }], { grow: true }),
            button(downloads, 'download', { iconOnly: true, selected: Boolean(state.queue?.busy) }),
            button(close, 'close', iconOnly),
        ], { gap: 8, paddingY: 4 }),
        row([
            row([...Object.entries(selection).map(([key, value]) => selector(state, action, key, value)),
                ...(state.round || state.kind || state.query ? [button(reset, 'refresh', iconOnly)] : [])], { gap: 3 }),
            row([text(playable === state.results.length ? playable + ' 首' : playable + ' / ' + state.results.length + ' 首有链接', 'muted', 12),
                button(action('全部加入队列', 'appendAll'), 'plus', { disabled: !playable, iconOnly: true }),
                button(action('连续播放', 'playAll'), 'play', { appearance: 'primary', pill: true, disabled: !playable })], { gap: 6 }),
        ], { gap: 6, justify: 'spaceBetween', paddingY: 5, borderBottom: true }),
    ], { gap: 2 });
    const failure = state.queueError || state.lookupError;
    const message = state.notice || failure;
    const { method, input } = action('搜索图池', 'search', { editor: state.queryId });
    const popover = state.detail ? detailPopup(state, action, known, dismiss)
        : state.menu ? popup(state, action, selection, dismiss) : undefined;
    return {
        title: '比赛', hideHeader: true, escape: popover ? dismiss : state.query ? action('清空搜索', 'reset') : close,
        fields: [...(state.detail && !state.detail.downloadable ? [{ id: 'cup-link', label: '曲名、谱面集编号或官网链接',
            value: state.linkQuery ?? '', submit: { method, input: action('查找谱面', 'findLink', { id: state.detail.pickId }).input } }] : []),
            { id: state.queryId, label: '搜索图池', value: state.query, placeholder: '曲名、曲师、谱师或谱面编号    Ctrl + F',
            search: true, live: true, submit: { method, input } }],
        layout: {
            key: state.key, maxWidth: 1120, accent: '#bb2863', retainImages: true, images, header, popover,
            body: !state.results.length ? column([
                text('本届没有符合条件的选曲', 'heading', 15),
                row([...(state.query ? [button(action('清空搜索', 'reset'), 'close')] : []),
                    button(reset, 'refresh', { appearance: 'outline' })], { gap: 8 }),
            ], { align: 'center', justify: 'center', minHeight: 152, gap: 10 }) : undefined,
            footer: !state.detail && message ? row([
                column([text(message, 'accent', 12, { lines: 2, truncate: false })], { grow: true }),
                ...(failure ? [button(action('重试', 'refresh'), 'refresh', small)]
                    : [button(action('关闭提示', 'dismiss'), 'close', iconOnly)]),
            ], { gap: 8, paddingY: 4 }) : undefined,
            grid: { minItemWidth: 320, maxColumns: 1, gap: 0,
                items: state.rows.map(pick => pickRow(pick, state, known, action)),
                window: state.results.length ? { offset: state.start, total: state.results.length,
                    itemHeight: 64, scrollKey: state.key, animateChanges: true, request: action('加载图池', 'window') } : undefined },
        },
    };
}
