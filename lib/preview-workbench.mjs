// Synthetic audio only. A preview never chooses a local path or starts an encoder.
function bitrates(format, rate, mono) {
    switch (format) {
        case 'mp3': return rate < 32000 ? [96,128,160] : [96,128,160,192,256,320];
        case 'ogg':
            if (rate === 22050 && mono) return [64];
            if (rate === 22050 || (rate === 32000 && mono)) return [64,96,128];
            return mono ? [64,96,128,192] : [64,96,128,192,256,320];
        case 'm4a':
            if (mono && rate === 22050) return [96,128];
            if (mono && rate === 32000) return [96,128,192];
            return mono || rate === 22050 ? [96,128,192,256] : [96,128,192,256,320];
        case 'opus': return mono ? [96,128,192,256] : [96,128,192,256,320];
        default: return [];
    }
}

function formats() {
    const names = ['wav','flac','alac','aiff','wv','mp3','m4a','ogg','opus'];
    return {localLibrary:true, listeningScenes:false, maxClips:200, formats:names.map(format => {
        const lossy = ['mp3','m4a','ogg','opus'].includes(format);
        const rates = format === 'opus' ? [48000] : lossy ? [22050,32000,44100,48000]
            : [22050,32000,44100,48000,88200,96000,192000];
        return {format, extension:format === 'alac' ? 'm4a' : format, lossy, rates:rates.map(sampleRate => ({
            sampleRate, mono:bitrates(format,sampleRate,true), stereo:bitrates(format,sampleRate,false),
        }))};
    })};
}

function fixture(track, buckets, options) {
    const samples = (count, fn) => Array.from({length:count}, (_,i) => fn(i/count));
    const wave = x => 0.45 + 0.21*Math.sin(x*19) + 0.13*Math.sin(x*227) + 0.1*Math.cos(x*83);
    const peak = samples(buckets, wave);
    const profile = {durationSeconds:track.duration, sampleRate:48000, peak, rms:peak.map(n=>n*0.55),
        leftMax:peak.slice(), leftMin:peak.map(n=>-n), rightMax:peak.map(n=>n*0.9), rightMin:peak.map(n=>-n*0.8)};
    const channel = offset => Buffer.from(samples(64*32, x => Math.round(255*wave(x+offset)))).toString('base64');
    const levels = samples(track.duration,wave);
    return {kind:'analysis',id:track.id,profile,unavailable:[],
        spectrogram: options.spectrogram ? {columns:64,bins:32,leftBase64:channel(0),rightBase64:channel(0.01)} : null,
        bands: options.bands ? samples(256,x=>[0,0.1,0.2].map(offset=>Math.round(255*wave(x+offset)))) : null,
        loudness: options.loudness ? {bucketSeconds:1,levels,highlights:[30,90],heat:levels.map(n=>[-26+16*n,-17+16*n])} : null,
        tempo: options.tempo ? {bpm:120,confidence:0.92,beatOffsetMs:50} : null};
}

export function previewWorkbench({find,permissions,emit}) {
    const topic = 'audio.workbench.changed';
    let serial = 0;
    const jobs = [];
    const list = () => jobs.map(({job})=>({...job}));
    const notify = (send = () => {}) => emit(topic).forEach(send);
    const get = id => {
        const entry = jobs.find(item => item.job.id === id);
        if (!entry) throw Error('unknown-audio-job');
        return entry;
    };
    const idle = () => {
        if (jobs.some(({job})=>job.state==='running')) throw Error('audio-job-busy');
    };
    const dismiss = () => { idle(); return null; };
    return {events:{[topic]:list}, commands:{
        'audio.workbench.formats':formats,
        'audio.workbench.list':list,
        'audio.workbench.get':({id}) => ({...get(id).job}),
        'audio.workbench.analyze':({id,buckets=1024,...options},send) => {
            if (!permissions.includes('audio:canvas')) throw Error('capability-denied: audio:canvas');
            if (!Number.isInteger(buckets) || buckets<1 || buckets>4096) throw Error('canvas-invalid-buckets');
            if (Object.entries(options).some(([key,v])=> !['bands','tempo','loudness','spectrogram'].includes(key)
                || typeof v !== 'boolean')) throw Error('invalid-audio-options');
            idle();
            const track = find(id);
            const total = 1 + ['bands','tempo','loudness'].filter(k=>options[k]).length;
            const job = {id:'preview-'+(++serial),kind:'analysis',state:'running',stage:'waveform',
                completed:0,total,failed:0,issues:0,fraction:null,error:null,hasResult:false};
            const entry = {job};
            jobs.unshift(entry);
            if (jobs.length>4) jobs.pop();
            entry.timer = setTimeout(()=>{
                entry.result = fixture(track,buckets,options);
                Object.assign(job,{completed:total,state:'completed',stage:'finishing',hasResult:true});
                notify(send);
            },20);
            notify(send);
            return {...job};
        },
        'audio.workbench.read':({id,page=1,issuesOnly=false}) => {
            const {job,result} = get(id);
            if (!Number.isInteger(page) || page<1) throw Error('invalid-page');
            if (!result) throw Error(job.state==='running' ? 'audio-job-not-finished' : 'audio-job-no-result');
            if (page!==1 || issuesOnly) throw Error('not-an-audio-report');
            return structuredClone(result);
        },
        'audio.workbench.cancel':({id},send) => {
            const {job,timer} = get(id);
            if (job.state==='running') {
                clearTimeout(timer);
                job.state='cancelled';
                notify(send);
            }
            return {...job};
        },
        'audio.workbench.release':({id},send) => {
            const entry = get(id);
            if (entry.job.state==='running') throw Error('audio-job-active');
            jobs.splice(jobs.indexOf(entry),1);
            notify(send);
            return null;
        },
        'audio.workbench.openCue':dismiss,
        'audio.workbench.splitCue':dismiss,
        'audio.workbench.exportTracks':dismiss,
        'audio.workbench.inspect':dismiss,
        'audio.workbench.exportReport':()=>false,
    }};
}
