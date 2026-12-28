// A local review belongs to a track, even if it occurs several times in a playlist.
function page(data, page = 1, size = 40) {
    if (!Number.isSafeInteger(page) || page <= 0) throw Error('invalid-page');
    return {items:data.slice((page-1)*size,page*size),page,hasNext:page*size<data.length};
}
function batch(ids) {
    if (!Array.isArray(ids) || !ids.length || ids.length > 256 || ids.some(id=>typeof id !== 'string' || !id)) {
        throw Error('invalid-track-batch');
    }
    return ids;
}
function previewTags({album,artistEntry,find,changed}) {
    const tags = new Map();
    let next = 1;
    function tag(id) {
        if (!tags.has(id)) throw Error('unknown-tag');
        return tags.get(id);
    }
    function name(text) {
        if (typeof text !== 'string' || !text.trim() || [...text.trim()].length > 80 || /\p{Cc}/u.test(text.trim())) {
            throw Error('invalid-tag-name');
        }
        return text.trim();
    }
    const named = title => [...tags.values()].find(t=>t.name===title);
    const key = ({kind,id}) => kind+':'+id;
    const albumTarget = {kind:'album',id:album.id};
    function assign(row,target,assigned) {
        const {kind,id} = target;
        const entry = kind==='track' ? find(id) : kind==='album' ? album : kind==='artist' ? artistEntry : null;
        if (!entry || entry.id!==id || typeof assigned!=='boolean') throw Error('invalid-tag-target');
        if (assigned) row.items.set(key(target),{kind,id,title:entry.title,subtitle:entry.subtitle,available:true});
        else row.items.delete(key(target));
    }
    function edit(change) {
        if (change.action==='create') {
            const title = name(change.name);
            const existing = named(title);
            if (existing) return {id:existing.id};
            const id = 'tag-'+next++;
            tags.set(id,{id,name:title,color:0,items:new Map()});
            return {id};
        }
        const row = tag(change.id);
        if (change.action==='rename') {
            const title = name(change.name);
            if (named(title) && named(title)!==row) throw Error('duplicate-tag');
            row.name = title;
        } else if (change.action==='assign') assign(row,change.target,change.assigned);
        else if (change.action==='delete') tags.delete(row.id);
        else throw Error('invalid-tag-edit');
        return null;
    }
    function entries(data,number) {
        const {items:entries,page:current,hasNext} = page(data,number,50);
        return {entries,page:current,hasNext};
    }
    return {
        'library.tags.change':(input,send) => { const result=edit(input); changed(send); return result; },
        'library.tags.list':({page,target}={}) => entries([...tags.values()].map(({id,name,items})=>({
            id,name,itemCount:items.size,assigned:target ? items.has(key(target)) : null,
        })),page),
        'library.tags.colors':({page:number}) => page([...tags.values()].map(({id,name,color,items})=>
            ({id,name,color,count:items.size})),number),
        'library.tags.setColor':({id,color},send) => {
            if (!Number.isInteger(color) || color < 0 || color > 0xffffff) throw Error('invalid-tag-color');
            tag(id).color=color;
            return changed(send);
        },
        'library.tags.addTracks':({id,ids},send) => {
            const row=tag(id);
            batch(ids).map(find).forEach(track=>assign(row,{kind:'track',id:track.id},true));
            return changed(send);
        },
        'library.tags.items':({id,kind,page}) => entries([...tag(id).items.values()].filter(item=>item.kind===kind),page),
        'library.tags.mixedItems':({id,page:number}) => {
            const data=[...tag(id).items.values()];
            const {items,page:current,hasNext}=page(data,number,30);
            return {items,page:current,hasMore:hasNext,pageSize:30,total:data.length};
        },
        'library.tags.merge':() => false,
        'library.albumTags':({id,source='Local'}) => {
            if (id !== album.id || source !== 'Local') throw Error('Unknown preview album.');
            return [...tags.values()].map(({id,name,items}) => ({id,name,assigned:items.has(key(albumTarget))}));
        },
        'library.editAlbumTag':({id,edit:input},send) => {
            if (id !== album.id) throw Error('Unknown preview album.');
            const row = named(input.tag ?? input.old);
            if (input.action === 'create') assign(tag(edit(input).id),albumTarget,true);
            else edit({...input,id:row?.id,target:albumTarget});
            return changed(send);
        },
    };
}

export function previewReview(context) {
    const {tracks,album,find,changed,rowsFor,pins,submit} = context;
    const reviews = new Map(tracks.map(({id})=>[id,{id,alias:'',note:'',rating:null,inbox:true}]));
    let linked = [];
    function edit(ids,fields,send) {
        batch(ids).map(find).forEach(({id})=>Object.assign(reviews.get(id),fields));
        return changed(send);
    }
    const detail = row => row.artist+' · '+row.album;
    return {
        ...previewTags(context),
        'library.trackReviews':({ids}) => batch(ids).filter(id=>reviews.has(id)).map(id=>({...reviews.get(id)})),
        'library.setTrackRatings':({ids,rating},send) => {
            if (rating!==null && (!Number.isInteger(rating) || rating<1 || rating>5)) throw Error('invalid-rating');
            return edit(ids,{rating},send);
        },
        'library.setTrackNote':({id,alias,note},send) => {
            if (typeof alias!=='string' || typeof note!=='string' || [...alias].length>120 || [...note].length>512) {
                throw Error('invalid-note');
            }
            return edit([id],{alias:alias.trim(),note:note.trim()},send);
        },
        'library.archiveInbox':({ids},send) => edit(ids,{inbox:false},send),
        'library.inbox':({page:number}) => page(tracks.filter(row=>reviews.get(row.id).inbox)
            .map(({id,title,artist,album,duration})=>({id,title,artist,album,duration})),number),
        'library.notes':({page:number}) => page([...reviews.values()].filter(r=>r.alias || r.note)
            .map(({id,alias,note})=>({id,title:[find(id).title,alias].filter(Boolean).join(' · '),detail:note})),number),
        'library.versionGroups':({page:number}) => page([],number),
        'library.changes':({page:number}) => page([],number),
        'library.linkedTracks':({id,source='Local'}) => source!=='Local' || !linked.includes(id) ? [] :
            linked.map(find).map(({id,title,artist,album,duration}) => ({id,title,artist,album,
                durationSeconds:duration,playable:true,codec:null,sampleRate:null,bitDepth:null,bitrate:null})),
        'library.editLinkedTracks':({previous,tracks,source='Local'},send) => {
            if (source!=='Local' || JSON.stringify(previous)!==JSON.stringify(linked) || !Array.isArray(tracks) ||
                tracks.length>100 || tracks.length===1 || (!previous.length && !tracks.length) ||
                new Set(tracks).size!==tracks.length) throw Error('invalid-linked-group');
            linked = tracks.map(find).map(t=>t.id);
            return changed(send);
        },
        'library.playlistDuplicates':({id,page:number}) => {
            const seen = new Set();
            return page(rowsFor(id).flatMap(row => {
                if (seen.has(row.id)) return [{id:row.itemId,title:row.title,detail:detail(row)}];
                seen.add(row.id);
                return [];
            }),number);
        },
        'library.playlistRevisions':({id,page:number}) => {
            rowsFor(id);
            return page([],number);
        },
        'library.comparePlaylists':({left,right,page:number}) => {
            const entries = new Map();
            for (const [list,side] of [[left,'left'],[right,'right']]) {
                for (const row of rowsFor(list)) {
                    const {id,title,itemId}=row;
                    if (!entries.has(id)) entries.set(id,{id,title,detail:detail(row),side,itemIds:[]});
                    const item = entries.get(id);
                    if (item.side === side) item.itemIds.push(itemId);
                    else { item.side='both'; item.itemIds=[]; }
                }
            }
            return page([...entries.values()],number);
        },
        'library.pinPlaylist':({id,pinned},send) => {
            rowsFor(id);
            if (typeof pinned!=='boolean') throw Error('invalid-pin');
            if (pinned) pins.add(id); else pins.delete(id);
            return changed(send);
        },
        'library.reorderPlaylistItems':({id,items,destination,before,source='Local'},send) => {
            const rows=rowsFor(id);
            const chosen = new Set(batch(items));
            const stayed = rows.filter(row=>!chosen.has(row.itemId));
            const index = stayed.findIndex(row=>row.itemId===destination);
            if (items.length>50 || chosen.size!==items.length || rows.length-stayed.length!==items.length ||
                index<0 || source!=='Local' || typeof before!=='boolean') throw Error('invalid-playlist-selection');
            stayed.splice(index+(before?0:1),0,...rows.filter(row=>chosen.has(row.itemId)));
            rows.splice(0,rows.length,...stayed);
            return changed(send);
        },
        'library.shufflePlaylist':({id,source='Local'},send) => {
            if (source!=='Local') throw Error('Unknown preview playlist.');
            const items = rowsFor(id).map(row=>({kind:'catalog',source,id:row.id}));
            return submit({mode:'play',tracks:items.reverse()},send);
        },
        'library.collectionResume':({kind,id}) => {
            const row = kind==='Playlist' ? rowsFor(id)[0] : kind==='Album' && id===album.id ? tracks[0] : null;
            if (!row) throw Error('resume-unavailable');
            return {trackId:row.id,itemId:row.itemId ?? null};
        },
        'library.deduplicatePlaylist':() => false, 'library.restorePlaylistRevision':() => false,
    };
}
