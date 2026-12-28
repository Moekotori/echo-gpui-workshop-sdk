// Local fixtures only. An author can rehearse directory, subscription and playback
// flows without sending requests, opening files or touching a listener's profile.
export function previewBroadcast(read, emit, play) {
    const directory = { plugin: 'fixture.podcasts', provider: 'demo', title: 'Demo directory' };
    const hit = { title: 'Studio Notes', author: 'Echo Workshop', feedUrl: 'https://example.invalid/notes.xml' };
    let podcastRevision = 0, radioRevision = 0;
    const feeds = new Map();
    const episodes = new Map();
    const stations = new Map();
    const history = [];
    const iso = '2026-01-02T00:00:00Z';
    const urlKey = url => {
        let parsed;
        try { parsed = new URL(url); } catch { throw Error('invalid-url'); }
        if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password || url.length > 4096)
            throw Error('invalid-url');
        return parsed.href;
    };
    const inRange = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
    function subscribe(url) {
        const key = urlKey(url);
        if (feeds.has(key)) return feeds.get(key);
        const id = 'show-' + (feeds.size + 1);
        const feed = { id, title: key === hit.feedUrl ? hit.title : 'Preview show ' + id, author: hit.author,
            hasCover: false, updatedAt: iso, description: 'A recording session.' };
        feeds.set(key, feed);
        for (const n of [2, 1]) {
            const position = n === 1 ? 90 : 0;
            const row = { id: id + '-' + n, feedId: id, title: 'Session ' + n, duration: 1200,
                publishedAt: n === 2 ? iso : '2026-01-01T00:00:00Z', played: false,
                position, resumePosition: position, description: 'Inside the studio.' };
            episodes.set(row.id, row);
        }
        return feed;
    }
    const feedById = id => {
        const row = [...feeds.values()].find(f => f.id === id);
        if (!row) throw Error('podcast-not-found');
        return row;
    };
    const summary = ({description, ...row}) => row;
    const filterRows = (filter = 'all', feedId, search = '') => {
        if (!['all', 'unplayed', 'played', 'inProgress'].includes(filter)) throw Error('invalid-episode-filter');
        return [...episodes.values()].filter(row => (feedId === undefined || row.feedId === feedId)
            && row.title.toLowerCase().includes(search.toLowerCase())
            && (filter === 'all' || (filter === 'played' ? row.played :
                !row.played && (filter !== 'inProgress' || row.position > 0))));
    };
    const next = id => filterRows('inProgress', id)[0] ?? filterRows('unplayed', id)[0] ?? filterRows('all', id)[0] ?? null;
    const updated = (topic, send) => {
        if (topic === 'radio') radioRevision++;
        else podcastRevision++;
        emit(topic + '.changed').forEach(send);
    };
    const validName = name => typeof name === 'string' && Array.from(name).length <= 128 && !/[\u0000-\u001f\u007f]/u.test(name);
    function add({ url, name = '', favorite = false }) {
        const key = urlKey(url);
        if (!validName(name) || typeof favorite !== 'boolean') throw Error('invalid-station');
        if (stations.has(key)) return stations.get(key);
        const station = { id: 'station-' + (stations.size + 1), name: name.trim() || new URL(key).hostname, favorite,
            lastPlayedAt: null, country: '', language: '', tags: '', codec: '', bitrate: 0, streamCount: 0,
            hasCover: false, description: '', streams: [], defaultStream: null };
        stations.set(key, station);
        return station;
    }
    const stationById = id => {
        const row = [...stations.values()].find(s => s.id === id);
        if (!row) throw Error('station-not-found');
        return row;
    };
    subscribe(hit.feedUrl);
    const url = 'https://example.invalid/live';
    const fixture = add({ url, name: 'Studio Radio' });
    Object.assign(fixture, {country:'US', language:'english', tags:'jazz', codec:'AAC', bitrate:128,
        streamCount:1, streams:[{index:0, name:'Alternate'}]});
    const publicStation = { ...fixture, url };
    const broadcast = () => {
        const {current,sequence} = read();
        return current.broadcast ? { ...current.broadcast, sequence } : null;
    };
    return {
        events: {
            'podcasts.directoriesChanged': () => ({revision:1}),
            'podcasts.changed': () => ({revision:podcastRevision}),
            'radio.changed': () => ({revision:radioRevision}),
            'media.broadcastChanged': broadcast,
        },
        commands: {
            'media.getBroadcast': broadcast,
            'podcasts.directories': () => [directory],
            'podcasts.search': ({directory: key, query}) => {
                if (key?.plugin !== directory.plugin || key.provider !== directory.provider) throw Error('directory-unavailable');
                if (!query.trim() || [...query.trim()].length > 128) throw Error('invalid-search-query');
                return (hit.title + ' ' + hit.author).toLowerCase().includes(query.trim().toLowerCase()) ? [hit] : [];
            },
            'podcasts.list': () => [...feeds.values()].map(summary),
            'podcasts.get': ({id}) => feedById(id),
            'podcasts.subscribe': ({url}, send) => {
                const feed = subscribe(url);
                updated('podcasts', send);
                return feed;
            },
            'podcasts.refresh': ({id}, send) => {
                const feed = feedById(id);
                updated('podcasts', send);
                return feed;
            },
            'podcasts.unsubscribe': ({id}) => { feedById(id); return false; },
            'podcasts.episodes': ({feedId, filter, search = '', page = 1}) => {
                if (!feedId?.trim() || !inRange(page,1,100000) || [...search].length > 128) throw Error('invalid-episode-query');
                const rows = filterRows(filter, feedId, search);
                const total = rows.length;
                page = Math.min(page, Math.ceil(total/40) || 1);
                return {items:rows.slice((page-1)*40, page*40).map(summary), total, page, pageSize:40, hasMore:page*40 < total};
            },
            'podcasts.latest': ({filter, limit = 12} = {}) => {
                if (!inRange(limit,1,40)) throw Error('invalid-episode-limit');
                return filterRows(filter).slice(0,limit).map(summary);
            },
            'podcasts.episode': ({id}) => episodes.get(id) ?? null,
            'podcasts.next': ({id}) => next(id),
            'podcasts.markPlayed': ({id, played}, send) => {
                const row = episodes.get(id);
                if (!row || typeof played !== 'boolean') throw Error('episode-not-found');
                Object.assign(row, {played, position:0, resumePosition:0});
                updated('podcasts', send);
                return null;
            },
            'podcasts.play': ({feedId, episodeId, restart = false}, send) => {
                const feed = feedById(feedId);
                const row = episodeId == null ? next(feedId) : episodes.get(episodeId);
                if (row?.feedId !== feedId || typeof restart !== 'boolean') throw Error('episode-not-found');
                play({kind:'podcast', id:row.id, title:row.title, artist:feed.author, showId:feed.id,
                    show:feed.title, duration:row.duration, nowPlaying:null}, restart ? 0 : row.resumePosition, send);
                return null;
            },
            'radio.list': ({favoritesOnly = false, search = ''} = {}) => [...stations.values()]
                .filter(s => (!favoritesOnly || s.favorite) && [s.name,s.tags,s.country,s.language]
                    .some(value => value.toLowerCase().includes(search.trim().toLowerCase())))
                .map(({description, streams, defaultStream, ...row}) => row),
            'radio.get': ({id}) => stationById(id),
            'radio.add': (args,send) => {
                const row = add(args);
                updated('radio',send);
                return row;
            },
            'radio.edit': ({id,edit},send) => {
                const row = stationById(id);
                if (edit.action === 'favorite' && typeof edit.favorite === 'boolean') row.favorite = edit.favorite;
                else if (edit.action === 'rename' && validName(edit.name) && edit.name.trim()) row.name = edit.name.trim();
                else if (edit.action === 'defaultStream' && (edit.index === null || inRange(edit.index,0,row.streamCount-1)))
                    row.defaultStream = edit.index;
                else throw Error('invalid-station-edit');
                updated('radio',send);
                return row;
            },
            'radio.remove': ({id}) => { stationById(id); return false; },
            'radio.play': ({id,streamIndex}, send) => {
                const row = stationById(id);
                if (streamIndex != null && !inRange(streamIndex,0,row.streamCount-1)) throw Error('station-stream-unavailable');
                row.lastPlayedAt = new Date().toISOString();
                const title = 'First Light';
                history.unshift({stationId:id, stationName:row.name, playedAt:Math.floor(Date.now()/1000), title});
                if (history.length > 100) history.pop();
                play({kind:'radio', id, title:row.name, artist:'Network Radio', showId:id, show:row.name,
                    duration:0, nowPlaying:title}, 0, send);
                updated('radio',send);
                return null;
            },
            'radio.search': ({name = '', country = '', language = '', tag = '', page = 1, order = 'played'} = {}) => {
                if (!inRange(page,1,501) || (country && !/^[a-z]{2}$/i.test(country)) ||
                    !['played','loved','rising','live'].includes(order)) throw Error('invalid-radio-query');
                const matches = [name,country,language,tag].every((value,i) =>
                    [publicStation.name,publicStation.country,publicStation.language,publicStation.tags][i]
                        .toLowerCase().includes(value.toLowerCase()));
                return {items: page === 1 && matches ? [publicStation] : [], page, hasMore:false, topic:null};
            },
            'radio.history': ({stationId,limit = 20} = {}) => {
                if (!inRange(limit,1,100)) throw Error('invalid-history-limit');
                return history.filter(row => stationId == null || row.stationId === stationId).slice(0,limit);
            },
            'files.importStations': () => null,
            'files.exportStations': ({suggestedName}) => {
                if (!/^[^\\/:]+\.m3u8?$/i.test(suggestedName)) throw Error('invalid-export-name');
                return {saved:false};
            },
        },
    };
}
