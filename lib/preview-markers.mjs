// Track bookmarks persist for one preview. Jumping always checks the playback instance.
export function previewMarkers({read,find,invoke}) {
    const bookmarks = new Map([['demo-1',[{id:'demo-bookmark',label:'First verse',position:12}]]]);
    const segments = [];
    let next = 1;
    function bookmarkEdit({action,sequence,track,bookmarkId,label},send) {
        const playing = read();
        if (action==='add' || action==='jump') {
            if (sequence!==playing.sequence || playing.current.source || playing.current.broadcast) throw Error('track-changed');
            track = playing.current;
        }
        if (!track || (track.source && track.source!=='Local')) throw Error('invalid-track');
        const {id} = find(track.id);
        const list = bookmarks.get(id) ?? [];
        if (action==='add') {
            if (list.length>=100) throw Error('bookmark-limit');
            list.push({id:'mark-'+next++,position:playing.playback.position,label:''});
            list.sort((a,b)=>a.position-b.position);
            bookmarks.set(id,list);
        } else {
            const i = list.findIndex(mark=>mark.id===bookmarkId);
            if (i<0) throw Error('unknown-bookmark');
            if (action==='jump') invoke('playback.control',{action:'seek',seconds:list[i].position},send);
            else if (action==='remove') list.splice(i,1);
            else if (action==='rename' && typeof label==='string' && label.length<=100 && !/[\x00-\x1f]/.test(label)) {
                list[i].label=label.trim();
            } else throw Error('invalid-bookmark');
        }
        return structuredClone(list);
    }
    function segmentName(text) {
        if (typeof text!=='string' || !text.trim() || [...text.trim()].length>120 || text.includes('\0')) {
            throw Error('invalid-segment-name');
        }
        return text.trim();
    }
    function link(id,start,end,except) {
        const {title,artist,duration} = find(id);
        if (!Number.isFinite(start) || !Number.isFinite(end) || start<0 || end-start<0.5 || end>duration ||
            segments.some(s=>s.id!==except && s.track===id && s.start===start && s.end===end)) throw Error('invalid-segment');
        return {track:id,title,artist,start,end,available:true};
    }
    segments.push({id:'demo-segment',name:'First verse',...link('demo-1',12,24)});
    return {
        'playback.bookmarks.list':({id,source='Local'}) => structuredClone(source==='Local' ? bookmarks.get(id) ?? [] : []),
        'playback.bookmarks.edit':bookmarkEdit,
        'playback.savedSegments.list':({page=1,search=''}={}) => {
            if (!Number.isInteger(page) || page<1 || page>100000 || Buffer.byteLength(search)>1024) throw Error('invalid-payload');
            const rows = segments.filter(item=>[item.name,item.title,item.artist].some(s=>s.toLowerCase().includes(search.toLowerCase())));
            return {items:structuredClone(rows.slice((page-1)*50,page*50)),page,total:rows.length};
        },
        'playback.savedSegments.edit':({action,id,name,trackId,start,end}) => {
            if (action==='save') {
                segments.unshift({id:'clip-'+next++,name:segmentName(name),...link(trackId,start,end)});
            } else {
                const item = segments.find(s=>s.id===id);
                if (!item) throw Error('unknown-segment');
                if (action==='rename') item.name=segmentName(name);
                else if (action==='remove') segments.splice(segments.indexOf(item),1);
                else if (action==='relink') Object.assign(item,link(trackId,item.start,item.end,id));
                else throw Error('invalid-segment-action');
            }
            return null;
        },
        'playback.savedSegments.play':({id},send) => {
            const item = segments.find(s=>s.id===id);
            if (!item) throw Error('unknown-segment');
            invoke('queue.submit',{mode:'play',tracks:[{kind:'catalog',source:'Local',id:item.track}],seconds:item.start},send);
            const trackInstance = String(read().sequence);
            for (const edit of [{action:'move',point:'Start',seconds:item.start},
                {action:'move',point:'End',seconds:item.end},{action:'toggle'}]) {
                invoke('playback.editSegmentLoop',{trackInstance,edit},send);
            }
            return null;
        },
    };
}
