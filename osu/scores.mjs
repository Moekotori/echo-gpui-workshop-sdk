export const criteria = [
    ['stars', '星级', '4-7'], ['bpm', 'BPM', '150-200'], ['keys', '键数', '4'],
    ['length', '时长（秒）', '60-240'], ['mapper', '谱师', '用户名'], ['mods', 'Mod', 'HD DT / NM'],
];

export function readFilters(fields) {
    const filters = { status: fields['match-status'] === 'any' ? '' : fields['match-status'] ?? '' };
    for (const [name, label] of criteria) {
        const value = (fields['match-' + name] ?? '').trim();
        if (!value) continue;
        if (name !== 'mapper' && name !== 'mods') {
            if (!/^\d+(?:\.\d+)?(?:\s*-\s*\d+(?:\.\d+)?)?$/u.test(value)) throw new Error(label + '请输入数字或范围');
            const [low, high = low] = value.split('-').map(Number);
            if (low > high || !Number.isFinite(high)) throw new Error(label + '范围无效');
        }
        filters[name] = value.slice(0, 100);
    }
    return filters;
}

export function matchingRow(row, filter, mode = 'all') {
    if (!matches(row, filter, mode)) return;
    if (row.beatmapId || !row.charts?.length) return row;
    const narrowed = mode !== 'all' || ['stars', 'bpm', 'keys', 'length'].some(key => filter?.[key]);
    if (!narrowed) return row;
    // Carry the matching difficulty into local lookup, playback and the detail
    // dialog. Preserve the full list so another chart can still be chosen.
    const charts = row.charts.filter(chart => (mode === 'all' || !chart.mode || chart.mode === mode)
        && matches({ ...row, ...chart, charts: undefined }, filter, mode));
    if (!charts.length) return;
    return { ...row, ...charts[0], charts: row.charts,
        maniaBeatmaps: charts.filter(chart => chart.mode === 'mania') };
}

export function matches(row, filter, mode = 'all') {
    if (!filter || !Object.values(filter).some(Boolean)) return true;
    if (filter.status && row.status !== filter.status) return false;
    if (filter.mapper && !row.mapper?.toLowerCase().includes(filter.mapper.toLowerCase())) return false;
    if (filter.mods) {
        if (row.mods == null) return false;
        const mods = String(row.mods || 'NM').toUpperCase().split(/\s+/u);
        const wanted = filter.mods.toUpperCase().split(/[\s+,]+/u).filter(Boolean);
        if (!wanted.every(mod => mods.includes(mod))) return false;
    }
    const numeric = ['stars', 'bpm', 'keys', 'length'].filter(name => filter[name]);
    if (!numeric.length) return true;
    const charts = row.beatmapId || !row.charts?.length ? [row] : row.charts;
    return charts.some(chart => (mode === 'all' || !chart.mode || chart.mode === mode) && numeric.every(name => {
        const [low, high = low] = filter[name].split('-').map(Number);
        const value = chart[name] ?? row[name];
        return value != null && value >= low && value <= high;
    }));
}

export function speedFor(row) {
    const mods = row.analysisMods ?? String(row.mods ?? '').split(/\s+/u);
    for (const mod of mods) {
        const custom = Number(mod.settings?.speed_change);
        if (Number.isFinite(custom) && custom >= 0.5 && custom <= 2) return custom;
        const key = mod.acronym ?? mod;
        if (['DT', 'NC'].includes(key)) return 1.5;
        if (['HT', 'DC'].includes(key)) return 0.75;
    }
    return 1;
}

export function hitSummary(row) {
    const labels = row.mode === 'mania' ? ['MAX', '300', '200', '100', '50', 'Miss']
        : row.mode === 'fruits' ? ['', '水果', '', '水滴', '小水滴', 'Miss']
        : row.mode === 'taiko' ? ['', '良', '', '可', '', 'Miss'] : ['', '300', '', '100', '50', 'Miss'];
    return row.hits?.flatMap((n, i) => n == null || !labels[i] ? [] : [labels[i] + ' × ' + n]).join('   ');
}

export function summary(score) {
    const num = value => value == null ? '—' : Number(Number(value).toFixed(2));
    const short = String(score.title ?? '').replace(/\p{Cc}+/gu, ' ').replaceAll(' · ', ' ');
    const suffix = ' · ' + num(score.stars) + '★ · ' + num(score.pp) + 'pp';
    const prefix = 'BP #' + score.rank + ' · ';
    let title = '';
    for (const c of short) {
        if (Buffer.byteLength(prefix + title + c + suffix) > 137) { title += '…'; break; }
        title += c;
    }
    return prefix + title + suffix;
}

// Compare observations of the same account/ruleset. A first visit to another page isn't a new BP.
export async function highlights(storage, data, mode, fresh) {
    if (!data?.userId || data.view !== 'bp' || !data.rows.length) return;
    const key = data.userId + '.' + mode;
    const history = await storage.get('osu.bp-history') ?? {};
    const prior = history[key] ?? { byId: {}, covered: 0 };
    // A legacy snapshot stored 200 rows but claimed coverage past that point.
    prior.covered = Math.min(prior.covered, Object.keys(prior.byId).length, 1000);
    let covered = prior.covered;
    if (data.offset <= covered) covered = Math.max(covered, data.offset + data.rows.length);
    for (const row of data.rows) {
        const old = prior.byId[row.beatmapId];
        const change = [];
        if (!old && row.rank <= prior.covered) change.push('新 BP');
        if (old && old[0] > row.rank) change.push('↑' + (old[0] - row.rank) + ' 名');
        if (old && row.pp != null && old[1] != null && row.pp - old[1] > 0.005) change.push('+' + (row.pp - old[1]).toFixed(2) + 'pp');
        row.change = change.join(' · ') || (!fresh && old?.[2]) || '';
        prior.byId[row.beatmapId] = [row.rank, row.pp, row.change];
    }
    prior.covered = Math.min(covered, 1000);
    prior.byId = Object.fromEntries(Object.entries(prior.byId).sort((a, b) => a[1][0] - b[1][0]).slice(0, 1000));
    delete history[key];
    history[key] = prior;
    // Limit total persisted identities across players as well as per player.
    let remaining = 3200;
    const keep = [];
    for (const item of Object.entries(history).reverse().slice(0, 16)) {
        remaining -= Object.keys(item[1].byId).length;
        if (remaining < 0) break;
        keep.unshift(item);
    }
    await storage.set('osu.bp-history', Object.fromEntries(keep));
}

export async function practice(echo, row, trackId, fields, operation) {
    const player = echo.playback;
    if (!trackId) throw new Error('请先导入这首歌曲');
    const saved = await echo.storage.get('osu.practice') ?? {};
    const key = row.beatmapId ?? row.beatmapsetId;
    const status = await player.getStatus();
    if (status.currentTrackId !== trackId) throw new Error('请先播放当前难度对应的歌曲');
    const loop = await player.getSegmentLoop?.();
    if (operation === 'clearLoop') {
        if (loop?.available) await player.editSegmentLoop(loop.trackInstance, { action: 'clear' });
        delete saved[key];
    } else {
        const a = fields['loop-start']?.trim(), b = fields['loop-end']?.trim();
        const rate = Number(fields['practice-rate'] || speedFor(row));
        if (!Number.isFinite(rate) || rate < 0.5 || rate > 2) throw new Error('速度范围为 0.5–2×');
        if (a || b) {
            if (!a || !b || !Number.isFinite(+a) || !Number.isFinite(+b) || +a < 0 || +b - +a < 0.5
                || +b > status.durationSeconds) throw new Error('请输入歌曲范围内相隔至少 0.5 秒的 A、B 点');
            if (!loop?.available) throw new Error('当前播放不支持区间循环');
            if ((await player.getStatus()).currentTrackId !== trackId) throw new Error('播放曲目已切换');
            for (const edit of [{ action: 'clear' }, { action: 'move', point: 'Start', seconds: +a },
                { action: 'move', point: 'End', seconds: +b }, { action: 'toggle' }]) {
                await player.editSegmentLoop(loop.trackInstance, edit);
            }
        }
        if ((await player.getStatus()).currentTrackId !== trackId) throw new Error('播放曲目已切换');
        await player.setRate(rate);
        delete saved[key];
        saved[key] = { rate, a: a ?? '', b: b ?? '', updated: Date.now() };
    }
    const recent = Object.entries(saved).sort((a, b) => b[1].updated - a[1].updated).slice(0, 80);
    await echo.storage.set('osu.practice', Object.fromEntries(recent));
    return saved[key];
}

export async function exportPoster(echo, data, rows, mode, artwork, signal) {
    if (!echo.files?.exportPoster) throw new Error('请更新 ECHO 以导出 PNG 海报');
    if (!rows.length || data.view !== 'bp') throw new Error('没有可导出的 BP');
    const covers = await artwork.preparePoster?.(rows, signal);
    signal?.throwIfAborted();
    const items = rows.map(row => ({
        label: '#' + row.rank, title: row.title,
        detail: [row.artist, row.difficulty, row.grade, row.mods, row.accuracy != null ? row.accuracy.toFixed(2) + '%' : ''].filter(Boolean).join(' · '),
        metric: row.pp == null ? '—' : Number(row.pp.toFixed(2)) + ' pp',
        image: covers?.get(row.beatmapsetId) ?? artwork.cover(row.beatmapsetId),
    }));
    const result = await echo.files.exportPoster({ suggestedName: 'osu-BP-' + data.userId + '-' + mode + '-' + (data.offset + 1) + '.png',
        heading: (data.profile?.username ?? data.userId) + '   /   Best Performance',
        subtitle: ['osu!', mode, rows.length + ' 首', 'ECHO'].join('    ·    '), items });
    return result?.saved ? '已导出 PNG 海报' : '已取消导出';
}
