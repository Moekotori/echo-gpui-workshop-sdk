import { KINDS, LABELS, PAGE_SIZE, TAGS, TITLE, candidatesFor, fillKinds, hasPendingWrite, lookupKinds } from './inventory.mjs';

const node = (type, children, style) => ({ type, children, style });
const row = (...children) => node('row', children, { align: 'center', gap: 8 });
const column = (...children) => node('column', children, { gap: 10 });
const grow = (...children) => node('column', children, { grow: true, gap: 3 });
const text = (text, role = 'body', size, options) => ({ type: 'text', text, role, size, ...options });
const divider = { type: 'divider' };
const spinner = { type: 'spinner', size: 14 };
const icon = (glyph, options) => ({ type: 'icon', glyph, size: 16, ...options });
const field = id => ({ type: 'field', id });
const panel = (...children) => node('column', children, { surface: true, radius: 12, padding: 16, gap: 12 });
const block = (...children) => node('column', children, { gap: 7, paddingY: 7, borderBottom: true });
const button = (label, method, input = null, options) => ({
    type: 'button', action: { label, method, input }, size: 'small', ...options,
});
const primary = (label, method, input = null, glyph) =>
    button(label, method, input, { appearance: 'primary', icon: glyph, size: 'regular' });
const quiet = (label, method, input = null, glyph) =>
    button(label, method, input, { appearance: 'quiet', icon: glyph });
const tab = (label, method, input, selected) =>
    button(label, method, input, { appearance: 'tab', selected });
const checkbox = (label, method, input, selected) => ({
    type: 'pressable', action: { label, method, input },
    children: [text(selected ? '✓' : ' ', 'accent', 15, { weight: 'semibold' })],
    style: { width: 25, minHeight: 25, align: 'center', justify: 'center',
        border: true, radius: 5, surface: selected },
});
const readableTitle = track => track.title || '未命名曲目';
const number = value => Number(value).toLocaleString('zh-CN');

function clock(seconds) {
    if (!(seconds > 0)) return '';
    return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

function trackSubtitle(track) {
    return [track.artist, track.album, clock(track.duration)].filter(Boolean).join(' · ');
}

function missingDetails(track) {
    if (!track.accessible) return '文件已移动或暂时无法访问';
    return [
        ...track.missingTags.map(tag => TAGS[tag]).filter(Boolean),
        ...(track.missingCover ? ['封面'] : []),
        ...(track.missingLyrics ? ['歌词'] : []),
    ].join('、');
}

function candidateStatus(candidate) {
    return [
        candidate.versionDiffers ? '版本标记不同' : null,
        candidate.exactTitle ? '曲名一致' : '曲名相近',
        candidate.exactArtist === null ? '艺人未知' : candidate.exactArtist ? '艺人一致' : '艺人不同',
        candidate.exactAlbum ? '专辑一致' : candidate.albumDiffers ? '专辑不同' : '专辑未知',
        candidate.delta === null ? '时长未知' : `时长差 ${Math.round(candidate.delta * 10) / 10} 秒`,
    ].filter(Boolean).join(' · ');
}

const scoreLabel = candidate => `匹配度 ${candidate.score}%`;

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
    return { title, fields, layout: { key, body, maxWidth: 1120,
        grid: { minItemWidth: 300, maxColumns: 1, gap: 0, items }, images } };
}

function heading(title, subtitle, ...controls) {
    return row(grow(text(title, 'title', 28), text(subtitle, 'muted', 13, { lines: 2 })), ...controls);
}

function feedback(state, actions) {
    const { job, notice } = state;
    return [
        ...(job && job.type !== 'batch' && job.type !== 'scan' && job.type !== 'quick-write' ? [row(spinner,
            text(job.cancelled ? '正在暂停…' : job.label, 'accent'),
            ...(job.cancellable && !job.cancelled ? [quiet('取消', actions.cancel)] : []),
        )] : []),
        ...(notice ? [row(icon('list', { accent: true }), grow(text(notice, 'accent', 13, { lines: 3 })))] : []),
    ];
}

function countLabel(label, count) {
    return `${label} ${number(count)}`;
}

function inventorySummary(state, actions) {
    const { scan, job } = state;
    const scanning = job?.type === 'scan';
    if (!scan && !scanning) return panel(heading('本地曲库扫描', '检查整个本地曲库中的文件标签、封面和歌词。',
        primary('扫描整个曲库', actions.scan, null, 'search')));
    const scanned = scan?.scanned ?? 0;
    const stats = scan?.scopes;
    const status = scanning ? (job.cancelled ? '正在暂停扫描' : '正在扫描本地曲库')
        : scan.complete ? '扫描完成' : '扫描尚未完成';
    return panel(heading(status, `已检查 ${number(scanned)} 首`,
        ...(scanning ? [
            ...(job.cancelled ? [] : [button('暂停扫描', actions.cancel)]), spinner,
        ] : !job ? [
            ...(!scan.complete ? [primary('继续扫描', actions['scan-resume'], null, 'play')] : []),
            button('重新扫描', actions.scan, null, { appearance: 'outline', icon: 'refresh' }),
        ] : [])),
    ...(stats ? [row(
        text(countLabel('有缺项', stats.all.count), 'accent', 14),
        text(countLabel('可补全', stats.all.eligible), 'muted', 13),
        ...(stats.inaccessible.count ? [text(countLabel('文件不可用', stats.inaccessible.count), 'muted', 13)] : []),
    )] : []));
}

function filterControls(state, actions) {
    const { scan, filter, showFields, job } = state;
    const activeField = Object.hasOwn(TAGS, filter);
    const filterTab = scope => {
        const label = countLabel(LABELS[scope], scan.scopes[scope].count);
        return job ? text(label, filter === scope ? 'accent' : 'muted', 13)
            : tab(label, actions.filter, scope, scope === filter);
    };
    return column(row(...['all', ...KINDS, 'inaccessible', 'readonly'].map(filterTab),
        ...(!job ? [button(showFields ? '收起字段' : '按字段筛选', actions.fields, null,
            { appearance: 'outline', selected: activeField })] : [])),
    ...(showFields || activeField ? [row(...Object.keys(TAGS).map(filterTab))] : []));
}

function pagination(label, previous, next, method) {
    return row(grow(text(label, 'muted', 13)),
        ...(previous === null ? [] : [quiet('上一页', method, previous, 'left')]),
        ...(next === null ? [] : [quiet('下一页', method, next, 'right')]));
}

function inventory(state, actions) {
    const { rows, filter, picks, pickCounts, scan, job, batch, anchors, next } = state;
    const selected = pickCounts[filter];
    const eligible = rows.filter(({ track }) => lookupKinds(track, filter).length);
    const allPicked = eligible.length > 0 && eligible.every(({ track }) => picks.has(track.id));
    const total = scan?.scopes[filter].count ?? 0;
    const available = scan?.scopes[filter].eligible ?? 0;
    const pageNumber = anchors.length;
    const paginate = () => pagination(`第 ${number(pageNumber)} 页 · ${number(total)} 首`,
        pageNumber > 1 ? 'previous' : null, next !== null ? 'next' : null, actions.turn);
    const batchButton = selected
        ? [primary(`匹配所选 ${number(selected)} 首`, actions['batch-start'], 'selected', 'search')]
        : [];
    const allButton = available
        ? [button(`匹配当前筛选全部 ${number(available)} 首`, actions['batch-start'], 'all',
            { appearance: selected ? 'outline' : 'primary', icon: selected ? undefined : 'search' })]
        : [];
    const toolbar = row(
        grow(text(LABELS[filter], 'heading', 17), ...(picks.size ? [text(
            `已选 ${number(picks.size)} 首 · 当前筛选可查 ${number(selected)} 首`, 'accent', 13)] : [])),
        ...(eligible.length ? [quiet(allPicked ? '取消本页全选' : '全选本页', actions['pick-page'])] : []),
        ...(picks.size ? [quiet('清空选择', actions.clear)] : []),
        ...(batch ? [button('批量匹配结果', actions['batch-open'], null, { appearance: 'outline' })] : []),
        ...batchButton, ...allButton,
    );
    const empty = filter === 'inaccessible' ? '没有找到不可用的文件。'
        : filter === 'readonly' ? '没有找到标签只读且仍有缺项的曲目。'
        : scan?.complete && scan.scanned === 0 ? '当前本地曲库没有已导入的曲目。'
        : '当前筛选没有缺项。';
    const browse = scan && job?.type !== 'scan';
    const body = column(inventorySummary(state, actions), ...feedback(state, actions),
        ...(browse ? [filterControls(state, actions)] : []),
        ...(browse && !job ? [divider, toolbar,
            ...(rows.length ? [paginate()] : [text(empty, 'muted')]),
        ] : []));
    const items = browse ? rows.map(({ track }) => {
        const selected = picks.has(track.id);
        const canPick = !job && lookupKinds(track, filter).length > 0;
        const missing = missingDetails(track);
        const status = !track.accessible ? '文件不可用' : !track.fileTagsWritable ? '标签只读'
            : hasPendingWrite(track, 'all') ? '标签待写入' : '';
        return block(row(
            ...(canPick ? [checkbox(selected ? '取消选择' : '选择曲目', actions.pick, track.id, selected)] : []),
            grow(text(readableTitle(track), 'heading', 15, { truncate: true }),
                text(trackSubtitle(track), 'muted', 12, { truncate: true }),
                text(status ? `${missing} · ${status}` : missing, status ? 'muted' : 'accent', 12, { lines: 2 })),
            ...(!job && fillKinds(track).length ? [quiet('查看缺项', actions.review, track.id, 'right')] : [])));
    }) : [];
    if (browse && !job && (next !== null || pageNumber > 1)) items.push(paginate());
    return page(TITLE, `inventory/${filter}/${pageNumber}`, body, items);
}

function batchResults(state, actions) {
    const { batch, job } = state;
    const { rows, scope, current, page: index, count, target, matched, unmatched, queued, resolved, done } = batch;
    const running = job?.type === 'batch';
    const writing = job?.type === 'quick-write';
    const { ready, quickRun } = batch;
    const subtitle = running ? (job.cancelled ? '正在暂停…' : current.length
        ? `正在匹配 · ${current.join('、')}` : '正在读取扫描结果')
        : done ? '匹配完成' : '匹配已暂停';
    const progress = `${number(count)} / ${number(target)} 首`;
    const paginate = () => pagination(`第 ${number(index + 1)} 页 · ${progress}`, index ? index - 1 : null,
        (index + 1) * PAGE_SIZE < count ? index + 1 : null, actions['batch-page']);
    const body = column(panel(
        heading('批量匹配', `${batch.selection ? '所选曲目' : '当前筛选全部'} · ${LABELS[scope]}`,
            ...(!job ? [quiet('返回扫描结果', actions['inventory-open'], null, 'left')] : [])),
        row(grow(text(progress, 'title', 23), text(subtitle, 'muted', 13, { lines: 2 })),
            ...(!job && !done ? [primary('继续匹配', actions['batch-resume'], null, 'play')] : []),
            ...(running && !job.cancelled ? [button('暂停匹配', actions.cancel)] : []),
            ...(running ? [spinner] : [])),
        row(text(countLabel('待复核', matched), 'accent'),
            text(countLabel('暂无候选', unmatched), 'muted'),
            ...(queued ? [text(countLabel('待写入', queued), 'muted')] : []),
            text(countLabel('已补全', resolved), 'muted'))),
    ...(done ? [panel(
        row(grow(text('一键写入', 'heading', 17), text(
            '按来源顺序写入整批缺项，包含其他页和低分候选。匹配度仅供复核。', 'muted', 13, { lines: 2 })),
            ...(!job && ready ? [primary(quickRun && !quickRun.finished ? '继续一键写入'
                : `一键写入 ${number(ready)} 首`, actions['quick-write'], null, 'check')] : []),
            ...(writing && !job.cancelled ? [button('暂停写入', actions.cancel)] : []),
            ...(writing ? [spinner] : [])),
        ...(!ready && !quickRun ? [text('当前没有符合一键写入条件的曲目。', 'muted', 13)] : []),
        ...(quickRun ? [row(
            text(`已处理 ${number(quickRun.written + quickRun.queued + quickRun.failed + quickRun.skipped)} / ${number(quickRun.total)} 首`, 'accent'),
            text(countLabel('已写入', quickRun.written), 'muted', 13),
            text(countLabel('待写入', quickRun.queued), 'muted', 13),
            text(countLabel('失败', quickRun.failed), 'muted', 13),
            text(countLabel('跳过', quickRun.skipped), 'muted', 13)),
        ...(writing && current.length ? [text(`正在处理 ${current[0]}`, 'muted', 13)] : [])] : []),
    )] : []),
    ...feedback(state, actions), ...(!job && rows.length ? [paginate()] : []));
    const items = rows.map(item => {
        const names = item.kinds.map(kind => {
            const matches = candidatesFor(item.track, kind, item.results[kind], scope);
            return matches.length ? `${LABELS[kind]} ${matches[0].score}%` : '';
        }).filter(Boolean);
        const failed = item.kinds.some(kind => item.results[kind].failures.length);
        const stillMissing = lookupKinds(item.track, scope).length > 0;
        const stage = !stillMissing ? (hasPendingWrite(item.track, scope) ? '标签待写入' : '本批缺项已补全')
            : names.length ? names.join(' · ') : failed ? '暂无候选 · 有来源暂不可用'
                : item.query.title ? '暂无候选' : '缺少匹配曲名';
        const result = item.quickResult;
        const outcome = result ? { written: '已写入所选缺项', queued: '已排队', skipped: '已跳过', failed: '写入失败' }[result.status] : '';
        return block(row(grow(text(readableTitle(item.track), 'heading', 15, { truncate: true }),
            text(trackSubtitle(item.track), 'muted', 12, { truncate: true }),
            text(stage, names.length ? 'accent' : 'muted', 12),
            ...(outcome ? [text([outcome, result.message].filter(Boolean).join(' · '), 'muted', 12, { lines: 2 })] : [])),
        ...(!job && stillMissing ? [quiet(names.length ? '复核候选' : '手动匹配', actions['batch-review'], item.track.id, 'right')] : [])));
    });
    if (!job && (index || (index + 1) * PAGE_SIZE < count)) items.push(paginate());
    return page(TITLE, `batch/${index}`, body, items);
}

function review(state, actions) {
    const { detail, job } = state;
    const { track, kind, results, preview, editQuery, query, searched, scope, draft, embeddedLyrics } = detail;
    const kinds = fillKinds(track);
    const images = {};
    const matches = candidatesFor(track, kind, results[kind], scope);
    const kindTabs = kinds.map(type => {
        const count = candidatesFor(track, type, results[type], scope).length;
        const label = count ? countLabel(LABELS[type], count) : LABELS[type];
        return job ? text(label, type === kind ? 'accent' : 'muted') : tab(label, actions.kind, type, type === kind);
    });
    const previewNodes = [];
    if (preview) {
        const { candidate, value, selected } = preview;
        let content;
        if (kind === 'cover') {
            images.cover = value.dataUrl;
            content = [{ type: 'image', image: 'cover', width: 128, height: 128, radius: 6,
                alt: '候选封面', contain: true }];
        } else if (kind === 'lyrics') {
            const lines = lyricsPreview(value);
            content = lines.length ? lines.map(line => text(line))
                : [text('已读取该来源的歌词。', 'muted')];
        } else {
            content = value.map(([key, values]) => row(
                ...(!job ? [checkbox(selected.has(key) ? `取消选择${TAGS[key]}` : `选择${TAGS[key]}`,
                    actions['preview-field'], key, selected.has(key))] : []),
                text(TAGS[key], 'muted'), grow(text(values.join(' / '), 'body', 14, { lines: 2 }))));
        }
        const candidateDetails = grow(text(`预览${LABELS[kind]} · ${scoreLabel(candidate)}`, 'heading', 17),
            text([candidate.title, candidate.source, candidate.artist, candidate.album, clock(candidate.duration)]
                .filter(Boolean).join(' · '), 'muted', 13, { lines: 2 }));
        const applyLabel = kind === 'tags' ? `选用 ${selected.size} 个字段`
            : kind === 'cover' ? '选用封面' : value.instrumental ? '选用纯音乐标记' : '选用歌词';
        const destination = kind === 'lyrics' && (value.instrumental || !track.fileTagsWritable || !embeddedLyrics)
            ? '保存到曲库' : '写入音频文件';
        previewNodes.push(panel(kind === 'cover' ? row(...content, candidateDetails) : column(candidateDetails, ...content),
            ...(!job ? [row(
                ...(!selected || selected.size ? [primary(applyLabel, actions.stage, null, 'check')] : []),
                text(destination, 'muted', 13),
                quiet('关闭预览', actions['close-preview'], null, 'close'))] : [])));
    }
    const staged = Object.entries(draft);
    const draftPanel = staged.length ? [panel(
        heading('待保存', '可以切换缺项类别，选齐后一起保存。',
            ...(!job ? [primary(staged.some(([, item]) => item.file) ? '确认写入文件' : '确认保存到曲库', actions.apply, null, 'check')] : [])),
        ...staged.map(([key, item]) => row(
            grow(text(`${LABELS[key]} · ${item.source}`, 'body', 14),
                text(key === 'tags' ? item.value.map(([tag]) => TAGS[tag]).join('、')
                    : item.file ? '写入音频文件' : '保存到曲库', 'muted', 13)),
            ...(!job ? [quiet('移除', actions['discard-stage'], key, 'close')] : []))),
    )] : [];
    const active = kinds.includes(kind) && (!Object.hasOwn(TAGS, scope) || kind !== 'tags' || lookupKinds(track, scope).length);
    const missing = missingDetails(track);
    const body = column(
        ...(!job && !staged.length ? [row(quiet(detail.returnTo === 'batch' ? '返回批量匹配' : '返回扫描结果', actions['detail-back'], null, 'left'),
            ...(detail.nextId ? [quiet('下一首', actions['review-next'], detail.nextId, 'right')] : []))] : []),
        heading(readableTitle(track), trackSubtitle(track)),
        text(missing ? `缺少 ${missing}` : '这首曲目已补全。', 'accent', 13),
        ...(track.missingLyrics && (!track.fileTagsWritable || !embeddedLyrics)
            ? [text(track.fileTagsWritable ? '此版本的宿主支持将歌词保存到曲库。'
                : '标签只读，歌词可以保存到曲库。', 'muted', 13)] : []),
        ...(hasPendingWrite(track, 'all') ? [text('文件标签已排队，重新扫描可确认写入结果。', 'muted', 13)] : []),
        ...(kinds.length ? [divider, row(...kindTabs),
            ...(editQuery ? [row(grow(field('title')), grow(field('artist')))]
                : [text([query.title, query.artist].filter(Boolean).join(' · '), 'muted', 13, { truncate: true })]),
            ...(!job && active ? [row(primary(editQuery ? '按此信息匹配' : matches.length ? '重新匹配' : `匹配${LABELS[kind]}`,
                actions.search, null, 'search'), quiet(editQuery ? '取消编辑' : '编辑匹配信息', actions['edit-query']))] : []),
        ] : []),
        ...feedback(state, actions), ...draftPanel, ...previewNodes,
        ...(matches.length ? [text(countLabel(LABELS[kind] + '候选', matches.length), 'heading', 17), divider]
            : !job && active && searched.has(kind) ? [text('暂无候选。可以修改匹配信息后重试。', 'muted')] : []),
        ...(!job && active && results[kind].failures.length
            ? [text('来源暂不可用 · ' + results[kind].failures.join(' / '), 'muted', 12, { lines: 3 })] : []),
    );
    const rows = matches.map((candidate, index) => block(row(
        grow(text(candidate.title, 'heading', 15, { truncate: true }),
            text([candidate.source, candidate.artist, candidate.album, clock(candidate.duration)].filter(Boolean).join(' · '), 'muted', 12, { truncate: true }),
            text(`${scoreLabel(candidate)} · ${candidateStatus(candidate)}`, 'muted', 12, { lines: 2 })),
        ...(!job ? [button('预览', actions.candidate, index, { appearance: 'outline' })] : []),
    )));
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
