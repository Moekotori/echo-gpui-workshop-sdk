// Bundled into the original trusted module so authentication and HTTP policy stay shared.
import { createPlayback } from './stream.mjs';
import { readFriends } from './friends.mjs';
const audioPlayer = createPlayback({ details: setDetails });
let extraHost;
function profileFacts(user) {
    const level = user.statistics?.level;
    const history = user.rank_history?.data;
    return {
        coverUrl: typeof user.cover?.url === 'string' ? user.cover.url : undefined,
        level: Number.isInteger(level?.current) && level.current > 0 ? level.current : undefined,
        rankHistory: Array.isArray(history) ? history.slice(-90).map(n => Number.isSafeInteger(n) && n > 0 ? n : null) : undefined,
    };
}

function chartFacts(set, map, score, apiMode) {
    const mode = apiMode ?? map.mode ?? ['osu', 'taiko', 'fruits', 'mania'][map.mode_int];
    const facts = {
        mode, mapper: set.creator, mapperId: set.user_id ? String(set.user_id) : undefined,
        status: set.status ?? ({ '-2': 'graveyard', '-1': 'wip', 0: 'pending', 1: 'ranked',
            2: 'approved', 3: 'qualified', 4: 'loved' })[set.approved],
        bpm: Number(map.bpm ?? set.bpm) || undefined, length: Number(map.total_length) || undefined,
        keys: mode === 'mania' ? Number(map.cs ?? map.diff_size) || undefined : undefined,
    };
    if (score) {
        const stats = score.statistics ?? score;
        Object.assign(facts, {
            combo: score.max_combo ?? score.maxcombo, date: score.ended_at ?? score.created_at ?? score.date,
            scoreId: score.id ? String(score.id) : undefined,
            hits: [stats.perfect ?? stats.count_geki ?? stats.countgeki,
                stats.great ?? stats.count_300 ?? stats.count300, stats.good ?? stats.count_katu ?? stats.countkatu,
                stats.ok ?? stats.count_100 ?? stats.count100, stats.meh ?? stats.count_50 ?? stats.count50,
                stats.miss ?? stats.count_miss ?? stats.countmiss ?? (score.statistics ? 0 : undefined)],
        });
    }
    return facts;
}

function setFacts(set) {
    const charts = set.beatmaps.slice(0, 128).map(map => ({
        beatmapId: requireId(map.id), difficulty: String(map.version).slice(0, 152),
        stars: map.difficulty_rating, ...chartFacts(set, map),
    }));
    return { charts, mapperId: set.user_id ? String(set.user_id) : undefined, bpm: set.bpm };
}

async function setDetails({ id }) {
    const setId = requireId(id);
    await provider.sessionState();
    const html = await extraHost('web.fetchText', {
        url: 'https://osu.ppy.sh/beatmapsets/' + setId, requestGroup: 'browse', credentials: 'omit',
    });
    const json = html.match(/<script\b(?=[^>]*\bid=["']json-beatmapset["'])[^>]*>([\s\S]*?)<\/script>/iu)?.[1];
    if (!json) throw new Error('无法读取谱面详情');
    const value = JSON.parse(json);
    if (String(value.id) !== setId || !Array.isArray(value.beatmaps)) throw new Error('谱面信息已变化');
    return beatmapsetRow(value);
}

async function recentPage(input) {
    await provider.sessionState();
    const { pageSize, offset } = requirePage(input);
    const mode = requireMode(input.mode);
    // Profile and login are owned by the original provider. Avoid fetching BP to load recent scores.
    const own = input.userTarget || api.state().userId ? null
        : currentAccount(await extraHost('web.fetchText', { url: 'https://osu.ppy.sh/' }));
    const userId = input.userTarget || api.state().userId || own?.id;
    if (!userId) return { view: 'recent', rows: [], canBrowse: false, hasMore: false };
    const base = 'https://osu.ppy.sh/users/' + requireId(userId);
    const [profile, scores] = await Promise.all([
        extraHost('web.fetchText', { url: base + '/' + mode, requestGroup: 'profile', credentials: 'omit' }).then(profileFromHtml),
        extraHost('web.fetchJson', { url: base + '/scores/recent?mode=' + mode + '&limit=' + pageSize + '&offset=' + offset,
            requestGroup: 'browse', credentials: 'omit' }),
    ]);
    if (!Array.isArray(scores) || scores.length > pageSize) throw new Error('无法读取近期成绩');
    const rows = scores.filter(s => s.beatmapset && s.beatmap).map(s => ({ ...scoreRow(s, null), mode }));
    return { userId, profile, mode, view: 'recent', rows, pageSize, offset, hasMore: scores.length === pageSize,
        canBrowse: true, total: null };
}
