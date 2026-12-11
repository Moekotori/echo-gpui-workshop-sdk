import { scoreCandidate } from './matching.mjs';

const agent = 'ECHO-Metadata-Enrichment/1.7 (https://github.com/Moekotori/echo-gpui)';
const SEARCH_CACHE = 256;
// One quiet retry rides out dropped connections and brief server errors.
const RETRIES = 1;
const RETRY_MS = 700;
// A source that keeps failing rests instead of taking request slots from the others.
const TRIP_AFTER = 4;
const REST_MS = 20_000;
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const netease = 'https://music.163.com/';
const qq = 'https://y.qq.com/';
const tagFields = new Set(['Title', 'Artist', 'Album', 'AlbumArtist', 'Genre', 'Year', 'Track', 'Disc']);
const titles = ['网易云音乐', 'QQ 音乐', 'MusicBrainz', 'Apple iTunes', 'LRCLIB'];

const url = (path, params) => path + '?' + new URLSearchParams(params);
const text = value => typeof value === 'string' ? value.trim() : '';
const name = value => text(value).normalize('NFKC').toLowerCase().replace(/[\p{P}\s]+/gu, '');
const year = value => text(value).match(/^\d{4}/)?.[0];
const artists = values => (Array.isArray(values) ? values : []).map(item => text(item?.name)).filter(Boolean);
const tag = (value, key) => value.tags?.[key];
const validId = value => /^[\da-z]+$/i.test(String(value ?? ''));
const validRelease = value => /^[a-f0-9-]{36}$/i.test(value ?? '');
const image = value => /^https?:\/\//i.test(value ?? '') ? value.replace(/^http:/i, 'https:') : null;

function lyricsText(value) {
    const body = text(value);
    if (!body) return {};
    return /^\[\d+:\d{2}/m.test(body) ? { syncedLyrics: body } : { plainLyrics: body };
}

function decodeLyric(value) {
    const lyric = text(value);
    if (!lyric) return null;
    if (/^[a-z\d+/]{16,}={0,2}$/i.test(lyric) && lyric.length % 4 === 0) {
        try { return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.from(lyric, 'base64')); }
        catch { /* The provider also returns unencoded text. */ }
    }
    return lyric.replace(/&(?:#(\d+)|amp|lt|gt|quot|apos);/g, (entity, code) => {
        if (code && Number(code) <= 0x10ffff) return String.fromCodePoint(Number(code));
        return ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" })[entity] ?? entity;
    });
}

// Requests in flight per source: enough to keep the pipe full without
// tripping a service's burst limits.
const SOURCE_CONCURRENCY = 6;

function limiter(max) {
    let active = 0;
    const queue = [];
    return async work => {
        while (active >= max) await new Promise(resolve => queue.push(resolve));
        active++;
        try { return await work(); }
        finally {
            active--;
            queue.shift()?.();
        }
    };
}

function asCandidate(source, identity, tags, assets = {}) {
    const title = tags.Title;
    const artist = tags.Artist.join(' / ');
    return { source, identity, title, artist, artists: tags.Artist, album: tags.Album, tags, ...assets };
}

export class Cancelled extends Error {
    constructor() { super('已取消'); this.cancelled = true; }
}

// `slots` matches the host's request limit, so a request that holds a slot is sent right away.
// Queuing in the host instead would let cancelled work run and rate-limited requests bunch up.
export function createProviders(network, slots = 4) {
    let active = 0;
    const waiting = [];
    async function slot(cancelled) {
        while (active >= slots) await new Promise(resolve => waiting.push(resolve));
        if (cancelled?.()) {
            waiting.shift()?.();
            throw new Cancelled();
        }
        active++;
    }
    function release() {
        active--;
        waiting.shift()?.();
    }

    // MusicBrainz allows one request per second, measured when requests leave, not when they queue.
    let nextMusicBrainzRequest = 0;
    async function spacedSlot(cancelled) {
        for (;;) {
            const wait = nextMusicBrainzRequest - Date.now();
            if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
            await slot(cancelled);
            if (Date.now() >= nextMusicBrainzRequest) {
                nextMusicBrainzRequest = Date.now() + 1100;
                return;
            }
            release();
        }
    }

    async function request(endpoint, referer, body, cancelled, spaced = false) {
        const headers = { Accept: 'application/json', 'User-Agent': agent };
        if (referer) headers.Referer = referer;
        if (body) headers['Content-Type'] = 'application/json';
        const init = { headers, ...(body ? { body: JSON.stringify(body) } : {}) };
        for (let attempt = 0; ; attempt++) {
            await (spaced ? spacedSlot : slot)(cancelled);
            let response, failure;
            try { response = await network.request(endpoint, init); }
            catch (error) { failure = error; }
            finally { release(); }
            // MusicBrainz uses 503 for its rate limit, so that one is not retried here.
            const transient = failure || (response.status >= 500 && response.status !== 503);
            if (transient && attempt < RETRIES && !cancelled?.()) {
                await pause(RETRY_MS);
                continue;
            }
            if (failure) throw failure;
            if (response.status !== 200) {
                const error = new Error('HTTP ' + response.status);
                error.status = response.status;
                throw error;
            }
            try { return JSON.parse(response.body); }
            catch { throw new Error('返回的数据无法解析'); }
        }
    }

    const lyrics = {
        async netease(id) {
            const data = await request(url(netease + 'api/song/lyric/v1', {
                id, cp: 'false', lv: '0', kv: '0', tv: '0', yv: '0', rv: '0', ytv: '0', yrv: '0',
            }), netease);
            if (data.code !== 200) throw new Error('歌词服务暂不可用');
            return {
                ...lyricsText(data.lrc?.lyric),
                karaokeLyrics: text(data.yrc?.lyric) || text(data.klyric?.lyric) || undefined,
                translationLyrics: text(data.ytlrc?.lyric) || text(data.tlyric?.lyric) || undefined,
                romanizationLyrics: text(data.yromalrc?.lyric) || text(data.romalrc?.lyric) || undefined,
                instrumental: data.nolyric === true,
            };
        },
        async qq(id) {
            const data = await request(url('https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg', {
                songmid: id, g_tk: '5381', loginUin: '0', hostUin: '0',
                format: 'json', platform: 'yqq', needNewCode: '0', nobase64: '1',
            }), qq);
            if (data.code !== 0) throw new Error('歌词服务暂不可用');
            return {
                ...lyricsText(decodeLyric(data.lyric)),
                instrumental: false,
                translationLyrics: decodeLyric(data.trans) ?? undefined,
            };
        },
        async lrclib(id) {
            const song = await request(`https://lrclib.net/api/get/${encodeURIComponent(id)}`);
            return {
                instrumental: !!song.instrumental,
                syncedLyrics: text(song.syncedLyrics) || undefined,
                plainLyrics: text(song.plainLyrics) || undefined,
            };
        },
    };

    const sources = [
        async (query, cancelled) => {
            const payload = await request(url(netease + 'api/cloudsearch/pc', {
                type: '1', s: query.term, limit: '12', offset: '0',
            }), netease, null, cancelled);
            if (payload.code !== 200) throw new Error('服务暂不可用');
            return (payload.result?.songs ?? []).filter(song => validId(song.id)).map(song => {
                const album = song.al ?? song.album ?? {};
                return asCandidate(titles[0], String(song.id), {
                    Title: text(song.name), Artist: artists(song.ar ?? song.artists),
                    Album: text(album.name), Track: song.no,
                }, {
                    duration: Number(song.dt ?? song.duration) / 1000,
                    cover: image(album.picUrl),
                    lyricSource: 'netease',
                });
            });
        },
        async (query, cancelled) => {
            const payload = await request('https://u.y.qq.com/cgi-bin/musicu.fcg', qq, {
                comm: { ct: 11, cv: '1003006', v: '1003006', tmeAppID: 'qqmusiclight', uin: '0' },
                req_1: { module: 'music.search.SearchCgiService', method: 'DoSearchForQQMusicLite',
                    param: { query: query.term.slice(0, 60), remoteplace: 'search.android.keyboard',
                        page_num: 1, num_per_page: 12, search_type: 7 } },
            }, cancelled);
            if (payload.req_1?.code !== 0) throw new Error('服务暂不可用');
            const body = payload.req_1?.data?.body;
            return (body?.item_song ?? body?.song?.list ?? []).filter(song => validId(song.mid)).map(song => {
                const album = song.album ?? {};
                return asCandidate(titles[1], song.mid, {
                    Title: text(song.name ?? song.title), Artist: artists(song.singer), Album: text(album.name ?? album.title),
                    Track: song.index_album, Disc: song.index_cd,
                    Year: year(song.time_public),
                }, {
                    duration: Number(song.interval),
                    cover: validId(album.mid) ? `https://y.gtimg.cn/music/photo_new/T002R500x500M000${album.mid}.jpg` : null,
                    lyricSource: 'qq',
                });
            });
        },
        async (query, cancelled) => {
            const quote = value => '"' + value.replace(/["\\]/g, '\\$&') + '"';
            const clauses = [`recording:${quote(query.title)}`];
            if (query.artist) clauses.push(`artist:${quote(query.artist)}`);
            const payload = await request(url('https://musicbrainz.org/ws/2/recording/', {
                query: clauses.join(' AND '), fmt: 'json', limit: '8',
            }), null, null, cancelled, true);
            return (payload.recordings ?? []).flatMap(song => {
                const releases = (song.releases ?? []).filter(release => release.status === 'Official');
                const chosen = releases.sort((a, b) => Number(name(b.title) === name(query.album))
                    - Number(name(a.title) === name(query.album))).slice(0, 2);
                return (chosen.length ? chosen : [{}]).map(release => {
                    const media = release.media?.[0];
                    return asCandidate(titles[2], release.id ?? song.id, {
                        Title: text(song.title), Artist: artists(song['artist-credit']), Album: text(release.title),
                        AlbumArtist: artists(release['artist-credit']),
                        Year: year(release.date ?? song['first-release-date']),
                        Track: media?.tracks?.[0]?.position, Disc: media?.position,
                    }, {
                        duration: Number(song.length) / 1000,
                        cover: validRelease(release.id) ? `https://coverartarchive.org/release/${release.id}/front-500` : null,
                        coverSource: 'Cover Art Archive',
                    });
                });
            });
        },
        async (query, cancelled) => {
            const payload = await request(url('https://itunes.apple.com/search', {
                term: query.term, media: 'music', entity: 'song', limit: '12',
            }), null, null, cancelled);
            // Store artwork is promotional content. Use catalog fields here.
            return (payload.results ?? []).filter(song => song.kind === 'song').map(song =>
                asCandidate(titles[3], String(song.trackId), {
                    Title: text(song.trackName), Artist: [text(song.artistName)].filter(Boolean), Album: text(song.collectionName),
                    Track: song.trackNumber, Disc: song.discNumber, Year: year(song.releaseDate), Genre: text(song.primaryGenreName),
                }, { duration: Number(song.trackTimeMillis) / 1000 }));
        },
        async (query, cancelled) => {
            const params = { track_name: query.title };
            if (query.artist) params.artist_name = query.artist;
            const rows = await request(url('https://lrclib.net/api/search', params), null, null, cancelled);
            return rows.filter(song => /^\d+$/.test(String(song.id)) && (song.instrumental || song.syncedLyrics || song.plainLyrics))
                .map(song => asCandidate(titles[4], String(song.id), {
                    Title: text(song.trackName), Artist: [text(song.artistName)].filter(Boolean), Album: text(song.albumName),
                }, { duration: Number(song.duration), lyricSource: 'lrclib' }));
        },
    ];

    const capabilities = [
        ['cover', 'lyrics', 'tags'], ['cover', 'lyrics', 'tags'], ['cover', 'tags'], ['tags'], ['lyrics'],
    ];
    const fields = [
        ['Title', 'Artist', 'Album', 'Track'],
        ['Title', 'Artist', 'Album', 'Track', 'Disc', 'Year'],
        ['Title', 'Artist', 'Album', 'AlbumArtist', 'Year', 'Track', 'Disc'],
        ['Title', 'Artist', 'Album', 'Track', 'Disc', 'Year', 'Genre'],
        [],
    ];
    // Search rows do not depend on the missing kind, so switching kinds or resuming a batch reuses them.
    const sourceLimits = sources.map(() => limiter(SOURCE_CONCURRENCY));
    const searches = new Map();
    function cachedSearch(index, query, cancelled) {
        const key = [index, query.title, query.artist, query.album].join('\u0000');
        const cached = searches.get(key);
        if (cached) {
            searches.delete(key);
            searches.set(key, cached);
            // A search started by a cancelled job may still settle as cancelled; run it again for this one.
            return cached.catch(error => error?.cancelled && !cancelled?.()
                ? cachedSearch(index, query, cancelled) : Promise.reject(error));
        }
        const pending = sourceLimits[index](() => sources[index](query, cancelled));
        searches.set(key, pending);
        if (searches.size > SEARCH_CACHE) searches.delete(searches.keys().next().value);
        pending.catch(() => { if (searches.get(key) === pending) searches.delete(key); });
        return pending;
    }

    // Album artist, year and front cover belong to the release. Once one track of an album found
    // its MusicBrainz release, the album's other tracks reuse it instead of waiting for the rate limit.
    const releases = new Map();
    const albumKey = (album, artist) => name(album) && name(artist) ? name(album) + '\u0000' + name(artist) : null;
    function sharedRelease(row, track) {
        return { ...row, title: track.title, duration: NaN, sharedAlbum: true,
            tags: { Title: track.title, Artist: row.tags.Artist, Album: row.tags.Album,
                AlbumArtist: row.tags.AlbumArtist, Year: row.tags.Year } };
    }

    const providers = sources.map((_, index) => {
        let retryAt = 0;
        let resting = '';
        let failures = 0;
        async function lookup(track, query, kinds, scope, cancelled, { albumOnly = false } = {}) {
            if (Date.now() < retryAt) throw new Error(resting);
            const key = index === 2 ? albumKey(track.album, query.artist) : null;
            const shared = albumOnly && key ? await releases.get(key) : null;
            let rows;
            if (shared) rows = [sharedRelease(shared, track)];
            else {
                let settle = null;
                if (key && !releases.has(key)) {
                    releases.set(key, new Promise(resolve => { settle = resolve; }));
                    if (releases.size > SEARCH_CACHE) releases.delete(releases.keys().next().value);
                }
                try {
                    rows = await cachedSearch(index, {
                        ...query, album: track.album, term: [query.title, query.artist].filter(Boolean).join(' '),
                    }, cancelled);
                } catch (error) {
                    if (settle) {
                        settle(null);
                        releases.delete(key);
                    }
                    if (!error?.cancelled) {
                        failures++;
                        // MusicBrainz answers 503 when a client exceeds its rate.
                        if (error.status === 429 || error.status === 503) {
                            retryAt = Date.now() + 30_000;
                            resting = '来源限流，稍后恢复';
                        } else if (failures >= TRIP_AFTER) {
                            retryAt = Date.now() + REST_MS;
                            resting = '来源连续失败，稍后自动重试';
                            failures = 0;
                        }
                    }
                    throw error;
                }
                failures = 0;
                settle?.(rows.find(row => name(row.album) === name(track.album) && entries(row.tags.AlbumArtist).length) ?? null);
            }
            const local = { ...track, ...query };
            const provides = {
                cover: row => row.cover,
                lyrics: row => row.lyricSource,
                tags: row => track.missingTags.some(key =>
                    (!tagFields.has(scope) || key === scope) && entries(tag(row, key)).length),
            };
            return Object.fromEntries(kinds.map(kind => {
                const seen = new Set();
                const matches = [];
                for (const [position, row] of rows.entries()) {
                    if (!row.title || !provides[kind](row)) continue;
                    const key = kind === 'cover' ? row.cover : row.identity;
                    if (seen.has(key)) continue;
                    seen.add(key);
                    matches.push(scoreCandidate(local, { ...row, sourceOrder: index, resultOrder: position }));
                    if (matches.length === 3) break;
                }
                return [kind, matches];
            }));
        }
        // MusicBrainz is rate limited and iTunes only adds tags. Batches ask them for what the
        // Chinese catalogs left uncertain; picking by source order would rarely reach them anyway.
        return { title: titles[index], kinds: capabilities[index], fields: fields[index],
            deferred: index === 2 || index === 3, lookup };
    });
    const lyricLimits = Object.fromEntries(Object.keys(lyrics).map(source => [source, limiter(SOURCE_CONCURRENCY)]));
    return { providers, readLyrics: (candidate, cancelled) =>
        lyricLimits[candidate.lyricSource](() => lyrics[candidate.lyricSource](candidate.identity, cancelled)) };
}

export function entries(value) {
    return (Array.isArray(value) ? value : [value])
        .map(item => typeof item === 'number' && item > 0 ? String(Math.trunc(item)) : text(item)).filter(Boolean);
}
