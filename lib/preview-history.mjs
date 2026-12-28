// Stable demo records make selection, replay and stale-queue checks repeatable.
export function previewHistory({tracks,queueId,submit}) {
    const today = '2024-05-01';
    const records = tracks.map(({id,title,artist,album,duration}, i) => {
        const time = '1' + i + ':00:00';
        return {source:'Local',completed:1,time,localEnd:today+' '+time,id:'listen-'+i,trackId:id,
            title,artist,album,started:today+' '+time,ended:today+' 1'+i+':0'+(duration/60)+':00',
            day:today,played:duration,duration,counted:true,origin:'local',originId:null,label:'',plays:1,tracks:1};
    }).reverse();
    const snapshot = [records.length,0];
    const preferences = () => ({category:'Tracks',sort:'Recent',ascending:false,sessions:false,
        counted:false,range:'All',from:'',to:'',search:''});
    function rows(query = {}) {
        const {source='Local',allSources,search='',ascending,category='Tracks',week=0} = query;
        if ((!allSources && source !== 'Local') || category !== 'Tracks' || week) return [];
        if (query.snapshot && String(query.snapshot) !== String(snapshot)) return [];
        const result = records.filter(({title,artist,album}) =>
            [title,artist,album].some(text => text.toLowerCase().includes(search.toLowerCase())));
        return ascending ? result.reverse() : result;
    }
    function list(query = {}) {
        const page = query.page ?? 1;
        const data = rows(query);
        return {entries:page === 1 ? data : [],page,pages:1,total:data.length,hasNext:false,snapshot};
    }
    const totals = data => ({plays:data.length,tracks:data.length,artists:data.length ? 1 : 0,
        counted:data.length,seconds:data.reduce((sum,entry) => sum + entry.played,0),latest:data[0]?.ended ?? null});
    function review(query) {
        const data = rows(query);
        const summary = totals(data);
        const {plays,seconds} = summary;
        const active = plays ? 1 : 0;
        const activity = plays ? [{date:today,plays,tracks:plays,pending:0,seconds}] : [];
        const breakdown = label => plays ? [{label,plays,seconds}] : [];
        const rank = (field) => plays ? [{...data[0],title:data[0][field],trackId:null,plays,tracks:plays,played:seconds}] : [];
        return {snapshot,totals:summary,previous:totals([]),activity,sessionDays:activity,
            generated:today+' 12:00:00',today,formats:breakdown('FLAC'),qualities:breakdown('Lossless'),
            insights:{activeDays:active,sessions:plays,averageSeconds:plays ? seconds/plays : 0,
                longestSeconds:Math.max(0,...data.map(r=>r.played)),longestStreak:active,
                newTracks:plays,returningTracks:0,replayedTracks:0,rediscoveredTracks:0},
            topTracks:data,topArtists:rank('artist'),topAlbums:rank('album')};
    }
    function selected({selection:{kind,value},query,week=0}) {
        const buckets = {activity:today,format:'FLAC',quality:'Lossless'};
        if (kind !== 'topTracks' && !Object.hasOwn(buckets,kind)) throw Error('invalid-bucket');
        const data = kind === 'topTracks' || value === buckets[kind] ? rows({...query,week}) : [];
        return data.map(({source,trackId:id,title,artist}) => ({source,id,title,artist}));
    }
    function play(data,mode,send,index=0,seconds=0) {
        if (!data.length) throw Error('empty-history');
        submit({mode,tracks:data.map(({id})=>({kind:'catalog',source:'Local',id})),index,seconds},send);
        return {count:data.length};
    }
    function replace(input,items,send) {
        if (input.queueId !== queueId()) throw Error('queue-changed');
        if (input.source && input.source !== 'Local') throw Error('empty-sample');
        return play(items,'play',send);
    }
    return {
        'history.list':list, 'history.review':review, 'history.week':review,
        'history.rank': query => {
            const field = {tracks:'topTracks',artists:'topArtists',albums:'topAlbums'}[query.kind];
            if (!field || !Array.isArray(review(query)[field])) throw Error('invalid-ranking-kind');
            const entries = review(query)[field];
            return {...list(query),entries:(query.page ?? 1) === 1 ? entries : [],total:entries.length};
        },
        'history.preferences':preferences,
        'history.search':({query,source}) => rows({source,search:query}).map(({title,artist,album}) => ({title,artist,album})),
        'history.streak':() => ({days:review().activity,current:1,longest:1}),
        'history.clock':() => ({minutes:Array.from({length:24},(_,hour) =>
            records.filter(r=>Number(r.time.slice(0,2))===hour).reduce((n,r)=>n+r.played/60,0))}),
        'history.tracks':input => { const items=selected(input); return {count:items.length,tracks:items}; },
        'history.playSelection':(input,send) => play(selected(input),input.mode,send),
        'history.replay':({id,query,mode},send) => {
            const item = list(query).entries.find(r=>r.id===id);
            if (!item) throw Error('history-changed');
            return play([{id:item.trackId}],mode,send);
        },
        'queue.replaceWithHistory':(input,send) => replace(input,records.map(r=>({id:r.trackId})),send),
        'queue.replaceWithSample':(input,send) => replace(input,tracks,send),
        'home.resume':({id,seconds},send) => {
            const index = tracks.findIndex(t => t.id === id);
            if (index < 0) throw Error('resume-unavailable');
            if (!Number.isFinite(seconds) || seconds < 0) throw Error('invalid-position');
            play(tracks,'play',send,index,seconds);
            return null;
        },
        'history.maintain':() => null, 'files.exportHistory':() => ({saved:false}),
    };
}
