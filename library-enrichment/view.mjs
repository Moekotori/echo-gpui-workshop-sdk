import { bestScore } from './batch.mjs';
import { AUTO_SCORE, KINDS, LABELS, PAGE_SIZE, TAGS, TITLE, candidatesFor, fillKinds, hasPendingWrite, lookupKinds } from './inventory.mjs';

// Plain rows and type carry the page: no cards, capsules or rules between rows.
const node = (type, children, style) => ({ type, children, style });
const row = (children, style) => node('row', children, { align: 'center', gap: 10, ...style });
const column = (children, style) => node('column', children, { gap: 4, ...style });
const grow = (children, gap = 3) => node('column', children, { grow: true, gap });
const text = (value, role = 'body', size, options) => ({ type: 'text', text: value, role, size, ...options });
const spinner = { type: 'spinner', size: 15 };
const icon = (glyph, options) => ({ type: 'icon', glyph, size: 14, ...options });
const field = id => ({ type: 'field', id });
const button = (label, method, input = null, options) => ({
    type: 'button', action: { label, method, input }, ...options,
});
const primary = (label, method, input = null, glyph) => button(label, method, input, { appearance: 'primary', icon: glyph });
const quiet = (label, method, input = null, glyph) => button(label, method, input, { appearance: 'quiet', icon: glyph });
const outline = (label, method, input = null) => button(label, method, input, { appearance: 'outline', size: 'small' });
const iconButton = (label, method, input, glyph) =>
    button(label, method, input, { appearance: 'quiet', icon: glyph, iconOnly: true, size: 'small' });
const pressable = (label, method, input, children, style) => ({
    type: 'pressable', hover: 'fade', action: { label, method, input }, children,
    style: { gap: 0, ...style },
});

const readableTitle = track => track.title || '未命名曲目';
const number = value => Number(value).toLocaleString('zh-CN');

// The outgoing value leaves quickly so the two never read as a blur.
const ENTER = { durationMs: 260, offsetY: 8 };
const EXIT = { durationMs: 120, offsetY: -4 };

// Text and images that change in place slide in from below. Older hosts show them without motion.
function live(ui, id, revision, content) {
    if (!ui.motion) return content;
    return { type: 'keyedTransition', id, revision: String(revision).slice(0, 600) || '-', node: content,
        enter: ENTER, exit: EXIT };
}

const PROGRESS_INK = '#8E8E93';
// Hosts with native bars ease between refreshes in the theme accent. Older ones draw a neutral
// canvas bar, which reads on every theme without guessing the accent. `null` means unknown length.
function progressBar(ui, id, ratio) {
    if (ui.progress) return { type: 'progress', id, value: ratio === null ? null : clampRatio(ratio) };
    if (ratio === null) return null;
    const done = clampRatio(ratio);
    if (!ui.canvas) return text(`${Math.floor(done * 100)}%`, 'muted', 12);
    return { type: 'canvas', height: 16, commands: [
        { type: 'rect', x: 0, y: 7.5 / 16, width: 1, height: 1 / 16, color: PROGRESS_INK },
        ...(done > 0 ? [{ type: 'rect', x: 0, y: 6 / 16, width: done, height: 4 / 16, color: PROGRESS_INK }] : []),
    ] };
}
const clampRatio = ratio => Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));

const progressNodes = (ui, id, ratio) => [progressBar(ui, id, ratio)].filter(Boolean);

function clock(seconds) {
    if (!(seconds > 0)) return '';
    return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

const trackSubtitle = track => [track.artist, track.album, clock(track.duration)].filter(Boolean).join(' · ');

function box(on) {
    return node('column', on ? [icon('check', { accent: true, size: 13 })] : [], {
        width: 18, minHeight: 18, radius: 5, border: true, align: 'center', justify: 'center', gap: 0,
    });
}

function toggle(label, method, input, on) {
    return pressable(`${on ? '取消' : '选择'}${label}`, method, input,
        [row([box(on), text(label, 'body', 14)], { gap: 8, nowrap: true })]);
}

function checkbox(label, method, input, on) {
    return pressable(label, method, input, [box(on)]);
}

const placeholder = node('column', [], { width: 18, gap: 0 });

function tab(label, count, method, input, selected, enabled) {
    const content = [row([
        text(label, selected ? 'accent' : 'body', 14, { weight: selected ? 'semibold' : 'regular' }),
        ...(count === null ? [] : [text(number(count), 'muted', 12)]),
    ], { gap: 5, nowrap: true })];
    return enabled ? pressable(`${label}筛选`, method, input, content) : column(content, { opacity: selected ? 100 : 60 });
}

function missingSummary(track, filter) {
    if (!track.accessible) return '文件不可用';
    const parts = [];
    const tags = track.missingTags.map(tag => TAGS[tag]).filter(Boolean);
    if (tags.length) {
        parts.push(filter === 'tags' || Object.hasOwn(TAGS, filter)
            ? tags.length > 3 ? `${tags.slice(0, 3).join('、')} 等 ${tags.length} 项` : tags.join('、')
            : `标签 ${tags.length} 项`);
    }
    if (track.missingCover) parts.push('封面');
    if (track.missingLyrics) parts.push('歌词');
    const status = !track.fileTagsWritable ? '只读' : hasPendingWrite(track, 'all') ? '待写入' : '';
    return [parts.length ? '缺 ' + parts.join(' · ') : '', status].filter(Boolean).join(' · ');
}

function candidateStatus(candidate) {
    return [
        candidate.versionDiffers ? '版本不同' : null,
        candidate.exactTitle ? '曲名一致' : '曲名相近',
        candidate.exactArtist === null ? null : candidate.exactArtist ? '艺人一致' : '艺人不同',
        candidate.exactAlbum ? '专辑一致' : candidate.albumDiffers ? '专辑不同' : null,
        candidate.delta === null ? null : `时长差 ${Math.round(candidate.delta * 10) / 10} 秒`,
    ].filter(Boolean).join(' · ');
}

function lyricsPreview(value) {
    if (value.instrumental) return ['该来源标记为纯音乐。'];
    const document = value.syncedLyrics ?? value.plainLyrics ?? value.karaokeLyrics ?? '';
    return document.split(/\r?\n/).map(line => line.trim())
        .filter(line => line && !line.startsWith('{') && !/^\[[a-z]+:/i.test(line))
        .map(line => line.replace(/^(?:\[\d+:[^\]]*\]|\[\d+,\d+\])+/g, '')
            .replace(/\(\d+,\d+,\d+\)/g, '').trim())
        .filter(Boolean).slice(0, 6).map(line => line.slice(0, 180));
}

function page(title, key, body, items = [], { fields = [], images = {} } = {}) {
    return { title, fields, layout: { key, body, maxWidth: 920,
        grid: { minItemWidth: 300, maxColumns: 1, gap: 0, items }, images } };
}

function feedback(state, actions) {
    const { job, notice } = state;
    const quietJob = job && !['batch', 'scan', 'apply-ready', 'quick-write'].includes(job.type);
    return [
        ...(quietJob ? [row([spinner, text(job.cancelled ? '正在暂停…' : job.label, 'muted', 13),
            ...(job.cancellable && !job.cancelled ? [quiet('取消', actions.cancel)] : [])], { gap: 8 })] : []),
        ...(notice ? [live(state.ui, 'notice', notice, text(notice, 'accent', 13, { lines: 3 }))] : []),
    ];
}

// A big number with its unit, then one muted line of context.
function headline(value, unit, detail, controls) {
    return row([
        grow([
            row([text(value, 'title', 30), text(unit, 'muted', 14)], { align: 'end', gap: 6, nowrap: true }),
            text(detail, 'muted', 13, { truncate: true }),
        ], 4),
        ...controls,
    ], { gap: 12, align: 'end' });
}

function settingRow(label, children) {
    return row([column([text(label, 'muted', 13)], { width: 44 }), ...children], { gap: 18 });
}

function settings(state, actions, auto = actions['auto-apply']) {
    return column([
        settingRow('检查', KINDS.map(kind => toggle(LABELS[kind], actions['scan-kind'], kind, state.kinds.has(kind)))),
        settingRow('写入', [
            toggle(`匹配度达到 ${AUTO_SCORE}% 时自动写入`, auto, null, state.autoApply),
            text(state.autoApply ? '低于此值的曲目留给你决定' : '先列出匹配结果，再一并写入', 'muted', 12),
        ]),
    ], { gap: 12 });
}

function sameKinds(scan, kinds) {
    return !scan?.kinds || (scan.kinds.size === kinds.size && [...kinds].every(kind => scan.kinds.has(kind)));
}

function summary(state, actions) {
    const { scan, job } = state;
    const scanning = job?.type === 'scan';
    if (!scan && !scanning) {
        return column([
            text('找出缺少标签、封面或歌词的曲目，在线匹配后直接写入音频文件。', 'muted', 14),
            settings(state, actions),
            row([primary('开始扫描', actions.scan, null, 'search')]),
        ], { gap: 18 });
    }
    const stats = scan?.scopes;
    const scanned = number(scan?.scanned ?? 0);
    const kinds = [...(scan?.kinds ?? state.kinds)].map(kind => LABELS[kind]).join('、');
    const detail = scanning
        ? `${job.cancelled ? '正在暂停' : '正在检查'}${kinds} · 已检查 ${scanned} 首`
        : [`检查${kinds}`, `已检查 ${scanned} 首`, scan.complete ? '扫描完成' : '扫描未完成',
            stats.inaccessible.count ? `${number(stats.inaccessible.count)} 个文件不可用` : null].filter(Boolean).join(' · ');
    const changed = !sameKinds(scan, state.kinds);
    const controls = scanning ? [spinner, ...(job.cancelled ? [] : [quiet('暂停', actions.cancel)])]
        : job ? []
            : !scan.complete && !changed ? [primary('继续扫描', actions['scan-resume'], null, 'play'), quiet('重新扫描', actions.scan, null, 'refresh')]
                : changed ? [primary('按新范围扫描', actions.scan, null, 'refresh')]
                    : [quiet('重新扫描', actions.scan, null, 'refresh')];
    return column([
        headline(number(stats?.all.count ?? 0), '首有缺项', detail, controls),
        ...(scanning ? progressNodes(state.ui, 'scan', null) : []),
        ...(!scanning && !job ? [settings(state, actions)] : []),
    ], { gap: 18 });
}

function filters(state, actions) {
    const { scan, filter, showFields, job } = state;
    const activeField = Object.hasOwn(TAGS, filter);
    const make = scope => tab(LABELS[scope], scan.scopes[scope].count, actions.filter, scope, scope === filter, !job);
    const shown = scope => scope === filter || scan.scopes[scope].count > 0;
    const main = ['all', ...KINDS, 'inaccessible', 'readonly'].filter(shown);
    const fields = Object.keys(TAGS).filter(shown);
    const showTags = scan.kinds?.has('tags') ?? true;
    return column([
        row([...main.map(make),
            ...(showTags && fields.length ? [tab(showFields || activeField ? '收起字段' : '按字段', null,
                actions.fields, null, activeField, !job)] : [])], { gap: 20 }),
        ...(showFields || activeField ? [row(fields.map(make), { gap: 20 })] : []),
    ], { gap: 10 });
}

function pagination(label, previous, next, method) {
    return row([grow([text(label, 'muted', 12)]),
        ...(previous === null ? [] : [quiet('上一页', method, previous, 'left')]),
        ...(next === null ? [] : [quiet('下一页', method, next, 'right')])], { paddingY: 8 });
}

function inventory(state, actions) {
    const { rows, filter, picks, pickCounts, scan, job, batch, anchors, next, autoApply } = state;
    const selected = pickCounts[filter];
    const eligible = rows.filter(({ track }) => lookupKinds(track, filter).length);
    const allPicked = eligible.length > 0 && eligible.every(({ track }) => picks.has(track.id));
    const total = scan?.scopes[filter].count ?? 0;
    const available = scan?.scopes[filter].eligible ?? 0;
    const pageNumber = anchors.length;
    const paginate = () => pagination(`第 ${number(pageNumber)} 页`,
        pageNumber > 1 ? 'previous' : null, next !== null ? 'next' : null, actions.turn);
    const verb = autoApply ? '补全' : '匹配';
    const startButtons = [
        ...(selected ? [primary(`${verb}所选 ${number(selected)} 首`, actions['batch-start'], 'selected', 'sparkles')] : []),
        ...(available ? [selected ? quiet(`${verb}全部 ${number(available)} 首`, actions['batch-start'], 'all')
            : primary(`${verb}全部 ${number(available)} 首`, actions['batch-start'], 'all', 'sparkles')] : []),
    ];
    const header = row([
        grow([text(LABELS[filter], 'heading', 17),
            text(picks.size ? `已选 ${number(picks.size)} 首` : `${number(total)} 首 · ${number(available)} 首可在线补全`,
                picks.size ? 'accent' : 'muted', 12)], 2),
        ...(eligible.length ? [quiet(allPicked ? '取消全选' : '全选本页', actions['pick-page'])] : []),
        ...(picks.size ? [quiet('清空', actions.clear)] : []),
        ...(batch ? [quiet('上次结果', actions['batch-open'])] : []),
        ...startButtons,
    ], { gap: 6 });
    const empty = filter === 'inaccessible' ? '没有不可用的文件。'
        : filter === 'readonly' ? '没有标签只读且仍有缺项的曲目。'
            : scan?.complete && scan.scanned === 0 ? '本地曲库还没有导入曲目。'
                : '这一类没有缺项。';
    const scanning = job?.type === 'scan';
    const browse = scan && (!scanning || rows.length > 0);
    const body = column([summary(state, actions), ...feedback(state, actions),
        ...(browse && !scanning ? [filters(state, actions)] : []),
        ...(browse && !job ? [header, ...(rows.length ? [] : [text(empty, 'muted', 13)])] : []),
    ], { gap: 22, paddingY: 4 });
    const items = browse ? rows.map(({ track }) => {
        const canPick = !job && lookupKinds(track, filter).length > 0;
        const status = missingSummary(track, filter);
        return row([
            canPick ? checkbox(picks.has(track.id) ? '取消选择' : '选择曲目', actions.pick, track.id, picks.has(track.id)) : placeholder,
            grow([text(readableTitle(track), 'body', 14, { truncate: true, weight: 'medium' }),
                text(trackSubtitle(track), 'muted', 12, { truncate: true })], 2),
            text(status, track.accessible && track.fileTagsWritable ? 'accent' : 'muted', 12),
            ...(!job && fillKinds(track).length ? [iconButton('手动补全', actions.review, track.id, 'right')] : [placeholder]),
        ], { paddingY: 8, gap: 14, nowrap: true });
    }) : [];
    if (browse && !job && (next !== null || pageNumber > 1)) items.push(paginate());
    return page(TITLE, `inventory/${filter}/${pageNumber}`, body, items);
}

function itemStatus(item, scope, auto) {
    const result = item.quickResult;
    if (result?.status === 'written') return [`已写入 ${result.applied.join('、')}`, 'accent'];
    if (result?.status === 'queued') return ['文件占用中，已排队写入', 'muted'];
    if (result?.status === 'failed') return ['写入失败', 'muted'];
    if (!lookupKinds(item.track, scope).length) return [hasPendingWrite(item.track, scope) ? '已排队写入' : '已补全', 'accent'];
    const best = bestScore(item, scope);
    if (best === null) return [item.query.title ? '没有找到' : '缺少曲名，无法匹配', 'muted'];
    if (!auto && best >= AUTO_SCORE) return [`可写入 · ${best}%`, 'accent'];
    return [`最高 ${best}%`, 'muted'];
}

function batchResults(state, actions) {
    const { batch, job, autoApply, ui } = state;
    const { rows, scope, current, page: index, count, target, matched, unmatched, queued, resolved, failed, ready, sourceReady, quickRun, done } = batch;
    const running = job?.type === 'batch';
    const writing = job?.type === 'apply-ready' || job?.type === 'quick-write';
    const busy = running || writing;
    const handled = quickRun ? quickRun.written + quickRun.queued + quickRun.failed + quickRun.skipped : 0;
    const subject = `${batch.selection ? '所选曲目' : '全部'} · ${LABELS[scope]}`;
    const detail = running ? (job.cancelled ? '正在暂停…' : current.length ? `正在匹配 ${current.slice(0, 3).join('、')}` : '正在读取')
        : writing ? (job.cancelled ? '正在暂停…' : `正在写入 ${current.slice(0, 3).join('、')}`)
            : done ? `${subject} · 匹配完成` : `${subject} · 已暂停`;
    const controls = busy ? [spinner, ...(job.cancelled ? [] : [quiet('暂停', actions.cancel)])]
        : job ? []
            : [...(!done ? [primary('继续', actions['batch-resume'], null, 'play')] : []),
                ...(done && sourceReady ? [primary(quickRun && !quickRun.finished ? '继续一键写入'
                    : `一键写入 ${number(sourceReady)} 首`, actions['quick-write'], null, 'check')] : []),
                ...(ready ? [outline(`写入 ${number(ready)} 首可信结果`, actions['apply-ready'])] : [])];
    const stats = [
        ['已补全', resolved, 'accent'], ['已排队', queued, 'muted'], ['可信结果', ready, 'accent'],
        ['待复核', matched - ready, 'muted'], ['没有找到', unmatched, 'muted'], ['写入失败', failed, 'muted'],
    ].filter(([, value]) => value > 0);
    const paginate = () => pagination(`第 ${number(index + 1)} 页`, index ? index - 1 : null,
        (index + 1) * PAGE_SIZE < count ? index + 1 : null, actions['batch-page']);
    const body = column([
        ...(!job ? [row([quiet('返回列表', actions['inventory-open'], null, 'left')])] : []),
        headline(number(count), `/ ${number(target)} 首`, detail, controls),
        ...(running ? progressNodes(ui, 'match', target ? count / target : null) : []),
        ...(job?.type === 'apply-ready' ? progressNodes(ui, 'apply-ready', count ? batch.applyRun.offset / count : null) : []),
        ...(quickRun && job?.type !== 'apply-ready' ? [
            ...progressNodes(ui, 'quick-write', quickRun.total ? handled / quickRun.total : null),
            text(`一键写入 · 已写入 ${number(quickRun.written)} · 排队 ${number(quickRun.queued)} · 失败 ${number(quickRun.failed)} · 跳过 ${number(quickRun.skipped)}`, 'muted', 12),
        ] : []),
        ...(!job && done && sourceReady ? [text('一键写入按来源顺序选取候选，匹配度供复核参考。', 'muted', 12)] : []),
        ...(stats.length ? [row(stats.map(([label, value, role]) =>
            row([text(label, 'muted', 13), text(number(value), role, 13, { weight: 'semibold' })], { gap: 5, nowrap: true })),
        { gap: 18 })] : []),
        ...(!job ? [settingRow('写入', [
            toggle(`匹配度达到 ${AUTO_SCORE}% 时自动写入`, actions['batch-auto-apply'], null, autoApply),
            text('之后匹配的曲目生效', 'muted', 12)])] : []),
        ...feedback(state, actions),
    ], { gap: 18, paddingY: 4 });
    const items = rows.map(item => {
        const [status, role] = itemStatus(item, scope, autoApply);
        const open = !job && lookupKinds(item.track, scope).length > 0;
        const canWrite = open && bestScore(item, scope) !== null && item.quickResult?.status !== 'queued';
        const message = item.quickResult?.message;
        return row([
            grow([text(readableTitle(item.track), 'body', 14, { truncate: true, weight: 'medium' }),
                text(message || trackSubtitle(item.track), 'muted', 12, { truncate: true })], 2),
            text(status, role, 12),
            ...(canWrite ? [outline('写入', actions['batch-apply'], item.track.id)] : []),
            ...(open ? [iconButton('手动补全', actions['batch-review'], item.track.id, 'right')] : [placeholder]),
        ], { paddingY: 8, gap: 14, nowrap: true });
    });
    if (!job && (index || (index + 1) * PAGE_SIZE < count)) items.push(paginate());
    return page(TITLE, `batch/${index}`, body, items);
}

function review(state, actions) {
    const { detail, job } = state;
    const { track, kind, results, preview, editQuery, query, searched, scope, embeddedLyrics } = detail;
    const kinds = fillKinds(track);
    const images = {};
    const matches = candidatesFor(track, kind, results[kind], scope);
    const active = kinds.includes(kind) && (!Object.hasOwn(TAGS, scope) || kind !== 'tags' || lookupKinds(track, scope).length);
    const previewNodes = [];
    if (preview) {
        const { candidate, value, selected } = preview;
        let content;
        if (kind === 'cover') {
            images.cover = value.dataUrl;
            content = [{ type: 'image', image: 'cover', width: 160, height: 160, radius: 8, alt: '候选封面', contain: true }];
        } else if (kind === 'lyrics') {
            const lines = lyricsPreview(value);
            content = lines.length ? lines.map(line => text(line, 'body', 13)) : [text('已读取该来源的歌词。', 'muted', 13)];
        } else {
            content = value.map(([key, values]) => row([
                ...(!job ? [checkbox(selected.has(key) ? `不写入${TAGS[key]}` : `写入${TAGS[key]}`,
                    actions['preview-field'], key, selected.has(key))] : []),
                column([text(TAGS[key], 'muted', 13)], { width: 64 }),
                grow([text(values.join(' / '), 'body', 14, { lines: 2 })])], { gap: 12 }));
        }
        const destination = kind === 'lyrics' && (value.instrumental || !track.fileTagsWritable || !embeddedLyrics)
            ? '保存到曲库' : '写入音频文件';
        const applyLabel = kind === 'tags' ? `写入 ${selected.size} 个字段` : value.instrumental ? '标记为纯音乐' : `写入${LABELS[kind]}`;
        previewNodes.push(column([
            row([grow([text(`${candidate.title} · ${candidate.score}%`, 'heading', 15, { truncate: true }),
                text([candidate.source, candidate.artist, candidate.album].filter(Boolean).join(' · '), 'muted', 12, { truncate: true })], 2),
            ...(!job ? [quiet('关闭预览', actions['close-preview'], null, 'close')] : [])]),
            ...(kind === 'cover' ? [row(content)] : content),
            ...(!job && (!selected || selected.size) ? [row([primary(applyLabel, actions.stage, null, 'check'),
                text(destination, 'muted', 12)])] : []),
        ], { gap: 12, paddingY: 4 }));
    }
    const missing = missingSummary(track, scope);
    const body = column([
        ...(!job ? [row([quiet(detail.returnTo === 'batch' ? '返回结果' : '返回列表', actions['detail-back'], null, 'left'),
            grow([]), ...(detail.nextId ? [quiet('下一首', actions['review-next'], detail.nextId, 'right')] : [])])] : []),
        column([text(readableTitle(track), 'title', 26, { truncate: true }),
            text(trackSubtitle(track), 'muted', 13, { truncate: true }),
            text(fillKinds(track).length ? missing : '这首曲目已补全。', 'accent', 13)], { gap: 4 }),
        ...(kinds.length ? [row(kinds.map(type => {
            const found = candidatesFor(track, type, results[type], scope).length;
            return tab(LABELS[type], found || null, actions.kind, type, type === kind, !job);
        }), { gap: 20 }),
        ...(editQuery ? [row([grow([field('title')]), grow([field('artist')]),
            ...(!job ? [primary('查找', actions.search, null, 'search'), quiet('取消', actions['edit-query'])] : [])], { align: 'end' })]
            : [row([text(`按「${[query.title, query.artist].filter(Boolean).join(' · ')}」查找`, 'muted', 13, { truncate: true }),
                ...(!job && active ? [quiet('修改', actions['edit-query']),
                    ...(searched.has(kind) ? [quiet('重新查找', actions.search, null, 'refresh')]
                        : [quiet('查找', actions.search, null, 'search')])] : [])], { gap: 6 })]),
        ] : []),
        ...feedback(state, actions), ...previewNodes,
        ...(!matches.length && !job && active && searched.has(kind) ? [text('没有找到。可以修改曲名或艺人后重试。', 'muted', 13)] : []),
        ...(!job && active && results[kind].failures.length
            ? [text('部分来源暂不可用 · ' + results[kind].failures.join(' / '), 'muted', 12, { lines: 2 })] : []),
    ], { gap: 18, paddingY: 4 });
    const thumbnail = (candidate, index) => {
        const image = detail.thumbs?.get(candidate.cover);
        if (image) {
            images[`thumb-${index}`] = image;
            return { type: 'image', image: `thumb-${index}`, width: 56, height: 56, radius: 8, alt: '候选封面', shadow: true };
        }
        // Still loading pulses; a cover that failed to load keeps a quiet album glyph.
        return node('column', image === null ? [icon('album', { size: 18 })] : [], {
            width: 56, minHeight: 56, radius: 8, surface: true, align: 'center', justify: 'center', gap: 0,
            skeleton: image === undefined && detail.thumbs.has(candidate.cover),
        });
    };
    const rows = matches.map((candidate, index) => row([
        ...(kind === 'cover' ? [thumbnail(candidate, index)] : []),
        grow([text(candidate.title, 'body', 14, { truncate: true, weight: 'medium' }),
            text([candidate.source, candidate.artist, candidate.album, clock(candidate.duration)].filter(Boolean).join(' · '), 'muted', 12, { truncate: true }),
            text(candidateStatus(candidate), 'muted', 12, { truncate: true })], 2),
        text(`${candidate.score}%`, candidate.score >= AUTO_SCORE ? 'accent' : 'muted', 16, { weight: 'semibold' }),
        ...(!job ? [quiet('预览', actions.candidate, index), outline('写入', actions['candidate-apply'], index)] : []),
    ], { paddingY: 9, gap: 14, nowrap: true }));
    const fields = editQuery ? [
        { id: 'title', label: '曲名', value: query.title }, { id: 'artist', label: '艺人', value: query.artist },
    ] : [];
    return page(readableTitle(track), `track/${track.id}/${kind}`, body, rows, { fields, images });
}

export function makeView(state, actions) {
    if (state.screen === 'batch') return batchResults(state, actions);
    if (state.screen === 'detail') return review(state, actions);
    return inventory(state, actions);
}
