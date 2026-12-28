// Preview plain text and line-timed LRC. Full TTML and word alignment use the desktop parser.
function linesFor(text,format) {
    if (format==='ttml') throw Error('Use --workshop test for TTML parsing.');
    if (!['lrc','txt'].includes(format) || typeof text!=='string' || !text.trim() || text.includes('\0')) {
        throw Error('invalid-payload');
    }
    const rows = [];
    const stamp = /\[(\d{1,3}):([0-5]?\d)(?:[.:](\d{1,3}))?\]/g;
    for (const raw of text.split(/\r?\n/)) {
        const stamps = format==='lrc' ? [...raw.matchAll(stamp)] : [];
        const value = (stamps.length ? raw.replace(stamp,'') : raw).trim();
        if (!value || (format==='lrc' && !stamps.length && /^\[[a-z]+:/i.test(value))) continue;
        const line = {text:value,translation:null,romanization:null,kana:null,words:[]};
        if (!stamps.length) rows.push({...line,timeMs:0});
        for (const [,minutes,seconds,fraction=''] of stamps) {
            rows.push({...line,timeMs:(Number(minutes)*60+Number(seconds))*1000+Number(fraction.padEnd(3,'0'))});
        }
    }
    if (!rows.length) throw Error('invalid-payload');
    return rows.sort((a,b)=>a.timeMs-b.timeMs);
}

export function previewLyrics({current,find,edits,read,update}) {
    const originals = new Map();
    function save(id,document,send) {
        const row = find(id);
        if (!originals.has(id)) {
            const {missingLyrics,canUpgradeWordTiming,instrumental} = row;
            originals.set(id,{missingLyrics,canUpgradeWordTiming,instrumental});
        }
        if (document) {
            const edited = {...document,missingLyrics:document.kind==='empty',
                canUpgradeWordTiming:document.provider==='manual' ? false : row.canUpgradeWordTiming};
            edits.set(id,edited);
            Object.assign(row,{missingLyrics:edited.missingLyrics,canUpgradeWordTiming:edited.canUpgradeWordTiming,
                instrumental:edited.kind==='instrumental'});
        } else {
            edits.delete(id);
            Object.assign(row,originals.get(id));
            originals.delete(id);
        }
        update(id,send);
        return read(id);
    }
    const offset = (id,value,send) => {
        if (!Number.isFinite(value)) throw Error('lyrics-offset-invalid');
        return save(id,{...read(id),offsetMs:Math.max(-10000,Math.min(10000,Math.round(value)))},send);
    };
    return {
        'lyrics.applyCustom':({trackId,text,format='lrc'},send) => {
            const lines = linesFor(text,format);
            const synced = format==='lrc' && /\[\d{1,3}:\d/.test(text);
            return save(trackId,{...read(trackId),lines,kind:synced?'synced':'plain',provider:'manual',
                plainText:lines.map(line=>line.text).join('\n'),syncedText:synced?text:null},send);
        },
        'lyrics.markInstrumental':({trackId},send) => save(trackId,{...read(trackId),kind:'instrumental',
            provider:'manual',lines:[],plainText:null,syncedText:null},send),
        'lyrics.clearOverride':({trackId},send) => save(trackId,null,send),
        'lyrics.setOffset':({trackId,offsetMs},send) => offset(trackId,offsetMs,send),
        'lyrics.setCurrentOffset':({trackId,offsetMs},send) => {
            if (trackId!=null || Math.abs(offsetMs)>60000) throw Error('lyrics-offset-invalid');
            const track = current();
            if (!track || track.source || track.broadcast) throw Error('current-track-required');
            return offset(track.id,offsetMs,send);
        },
    };
}
