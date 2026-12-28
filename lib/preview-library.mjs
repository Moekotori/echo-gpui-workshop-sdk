// Read-only media fixtures for the SDK. File changes are never persisted by offline preview.
export function previewLibraryCommands({ tracks, album, artistEntry, find, previewCover, rowsFor, playlists, changed, hidden, favoritesChanged, enrichment }) {
    const sortByPlaylist = new Map();
    const genre = {id:'demo-genre',name:'Demo',trackCount:tracks.length,albumCount:1};
    function genreItems(data,{id,source='Local',page=1,search=''}) {
        const items = source==='Local' && id===genre.id ? data.filter(row =>
            !hidden.Tracks.has(row.id) && !hidden.Albums.has(row.id) &&
            (row.title+' '+row.subtitle).toLowerCase().includes(search.toLowerCase())) : [];
        return {entries:page===1 ? items : [],page,hasNext:false,total:items.length};
    }
    const textRecordings = ({track, after}) => {
        const rows = tracks.filter(item => item.title.toLowerCase() === track.title.toLowerCase()
            && (!track.artist || item.artist.toLowerCase() === track.artist.toLowerCase()) && (!after || item.id > after));
        const candidates = rows.map(item => ({id:item.id, identity:'preview-'+item.id, artist:item.artist, album:item.album}));
        return {track, candidates, more:false};
    };
    const readTags = ({id,revision}) => {
        const row = find(id);
        if (revision !== undefined && revision !== 'preview-'+id) throw Error('tags-changed');
        return {id,revision:'preview-'+id,bytes:0,albumId:album.id,loudnessRangeLu:null,writeStatus:null,custom:{},
            tags:[['Title',[row.title]],['Artist',[row.artist]],['Album',[row.album]],['Genre',['Demo']]]};
    };
    function playlistSummary({id}) {
        const entry = playlists().find(row => row.id === id);
        if (!entry) throw Error('Unknown preview playlist.');
        return {id, title:entry.title, description:entry.subtitle ?? '', itemCount:entry.count, smart:false, sort:sortByPlaylist.get(id) ?? null};
    }
    return {
        'library.summary': () => ({trackCount:tracks.length-hidden.Tracks.size,albumCount:1-hidden.Albums.size,artistCount:1,
            totalDurationSeconds:tracks.reduce((sum,track) => sum + (hidden.Tracks.has(track.id) ? 0 : track.duration),0)}),
        'library.album': ({id}) => id===album.id ? {id,title:album.title,albumArtist:album.subtitle,
            trackCount:tracks.length,durationSeconds:album.duration,year:null,addedAt:null,rating:album.rating??null} : null,
        'library.artist': ({id}) => id===artistEntry.id ? {id,name:artistEntry.title,role:'trackArtist',trackCount:tracks.length,albumCount:1} : null,
        'library.artistDetails': ({id,source='Local'}) => {
            if (source!=='Local' || id!==artistEntry.id) throw Error('Unknown preview artist.');
            return {trackCount:tracks.length,albumCount:1,duration:album.duration,firstYear:2024,lastYear:2024,
                genres:[genre.name],plays:2,listened:album.duration,lastPlayed:'2024-05-01 11:04:00',
                topTracks:tracks.map(track=>({track,plays:1})),relatedArtists:[]};
        },
        'library.genres': ({page=1,source='Local',parent,search=''}={}) => {
            const local=source==='Local';
            const found=local && !parent && genre.name.toLowerCase().includes(search.toLowerCase());
            return {entries:found && page===1 ? [genre] : [],page,hasNext:false,total:Number(found),
                summary:local && parent===genre.id ? genre : null};
        },
        'library.genreTracks': query => genreItems(tracks,query),
        'library.genreAlbums': query => genreItems([album],query),
        'library.facets': ({facet,source='Local'}) => {
            const values={year:['2024'],decade:['2020'],genre:[genre.name],composer:[],conductor:[],performer:[]};
            if (!Object.hasOwn(values,facet)) throw Error('invalid-facet');
            return source==='Local' ? values[facet].map(value=>({value,label:value})) : [];
        },
        'library.setArtistFavorite': ({id,favorite},send) => {
            if (id!==artistEntry.id || typeof favorite!=='boolean') throw Error('Invalid artist.');
            artistEntry.liked = favorite;
            return favoritesChanged(send);
        },
        'library.tracksByIds': ({ids}) => [...new Set(ids)].flatMap(id=>tracks.filter(t=>t.id===id)),
        'library.trackSkipStats': ({id}) => { find(id); return {skipCount:0, lastSkippedAt:null}; },
        'library.trackFavoriteStates': ({ids}) => Object.fromEntries(ids.map(id=>[id,tracks.some(t=>t.id===id && t.liked)])),
        'library.albumFavoriteStates': ({ids}) => Object.fromEntries(ids.map(id=>[id,id===album.id && album.liked])),
        'library.setTracksLiked': ({ids,liked},send) => {
            const rows = ids.map(find);
            for (const row of rows) row.liked = liked;
            return favoritesChanged(send);
        },
        'library.toggleTrackLiked': ({id},send) => {
            const track = find(id);
            track.liked = !track.liked;
            favoritesChanged(send);
            return {trackId:id,liked:track.liked};
        },
        'library.setAlbumLiked': ({id,liked},send) => {
            if (id !== album.id) throw Error('Unknown preview album.');
            album.liked = liked;
            return favoritesChanged(send);
        },
        'library.toggleAlbumLiked': ({id},send) => {
            if (id !== album.id) throw Error('Unknown preview album.');
            album.liked = !album.liked;
            favoritesChanged(send);
            return {albumId:id, liked:album.liked};
        },
        'library.hiddenContent': ({kind='Tracks',offset=0}) => ({
            items:[...hidden[kind]].slice(offset).map(id => {
                const entry = kind==='Tracks' ? find(id) : album;
                return {id,title:entry.title,artist:entry.subtitle,tracks:entry.count};
            }),more:false,
        }),
        'library.setTracksHidden': ({ids, hidden:hide},send) => {
            for (const {id} of ids.map(find)) hide ? hidden.Tracks.add(id) : hidden.Tracks.delete(id);
            return changed(send);
        },
        'library.setAlbumHidden': ({id,hidden:hide},send) => {
            if (id !== album.id) throw Error('Unknown preview album.');
            hide ? hidden.Albums.add(id) : hidden.Albums.delete(id);
            changed(send);
            return {count:tracks.length};
        },
        'library.setTracksVocal': ({ids,verdict},send) => {
            if (!ids?.length || ids.length > 256 || ![null,'Vocal','Instrumental'].includes(verdict)) throw Error('invalid-payload');
            for (const item of ids.map(find)) enrichment.find(row => row.id === item.id).instrumental = verdict === 'Instrumental';
            return changed(send);
        },
        'library.playlistSummary': playlistSummary,
        'library.setPlaylistSort': ({id,sort}, send) => {
            playlistSummary({id});
            sortByPlaylist.set(id,sort);
            return changed(send);
        },
        'library.inspectPlaylist': ({id}) => ({items:[],examined:rowsFor(id).length,unchecked:0,next:null}),
        'library.previewTextPlaylist': ({text}) => text.split(/\r?\n/).filter(line=>line.trim()).map(line => {
            const [title,artist=''] = line.trim().split(/\t| [-–—] /);
            return textRecordings({track:{title,artist}});
        }),
        'library.textRecordings': textRecordings,
        'metadata.read': readTags,
        'metadata.pictures': request => {
            readTags(request);
            if (request.index != null && request.index !== 0) throw Error('picture-unavailable');
            return {pictures:[{kind:3,description:'Demo cover',mime:'image/jpeg',bytes:0}],preview:request.index===0?previewCover:null};
        },
        'metadata.preview': request => {
            const before = Object.fromEntries(readTags(request).tags);
            const edits = [...(request.tags ?? []), ...Object.entries(request.custom ?? {})];
            if ((!edits.length && !request.cover) || new Set(edits.map(([key])=>key)).size!==edits.length) throw Error('invalid-tag-patch');
            return {fields:edits.map(([key,after])=>({key,before:before[key]??[],after})).filter(edit=>
                JSON.stringify(edit.before)!==JSON.stringify(edit.after)),cover:Boolean(request.cover)};
        },
        'audio.getAnalysis': () => null,
    };
}
