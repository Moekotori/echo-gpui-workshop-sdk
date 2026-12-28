// In-memory controls for SDK previews. No audio device, model or file access.
const rates = ['compatibility48', 'family2x', 'family4x', 'family8x'];
const choices = {
    replayGainMode:['track','album','auto','smart'], srcRate:rates,
    quality:['transparent','balanced','lowLatency'], ditherDepth:['16','24'],
    dither:['off','tpdf','highpass-tpdf','ns-5','ns-9','ultra-shaped'],
};
const gainRanges = { targetTenthsLufs:[-240,-110], preampTenthsDb:[-120,120], unknownTenthsDb:[-240,0] };
const controlRanges = { headroomDb:[-12,12], ceilingDb:[-6,-0.1], releaseMs:[10,400], balance:[-1,1] };
const bandFields = {gain:['gainDb','gainDb',-24,12],frequency:['frequencyHz','hz',20,20000],q:['q','q',0.1,24]};
const within = (n, min, max) => Number.isFinite(n) && n >= min && n <= max;
function flat(enabled) {
    return { enabled, preampDb:0, strengthPercent:null, tiltDb:0, clippingRisk:false,
        bands:[20,25,31.5,40,50,63,80,100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,
            2500,3150,4000,5000,6300,8000,10000,12500,16000,20000].map(frequencyHz =>
            ({frequencyHz,gainDb:0,q:1,enabled:true,filterType:'peaking',scope:'stereo',dynamicMode:'off'})) };
}

export function previewSound(emit,output) {
    let revision = 1;
    const device = {id:'echo-preview-dac',name:'ECHO Preview DAC',isDefault:true,dedicatedMode:null};
    function setOutput({target,mode,latencyProfile}) {
        if (target?.kind==='automatic') {
            if (mode!=null || latencyProfile!=null) throw Error('invalid-automatic-output');
            Object.assign(output,{automatic:true,mode:'shared',latencyProfile:'balanced',device:null});
        } else {
            if (!target && !mode && !latencyProfile) throw Error('missing-output-setting');
            if (target && target.kind!=='systemDefault' && !(target.kind==='device' && target.id===device.id)) {
                throw Error('Unknown preview device.');
            }
            if (mode!=null && !['shared','exclusive'].includes(mode)) throw Error('Unavailable preview output mode.');
            if (latencyProfile!=null && !['balanced','stable','lowLatency'].includes(latencyProfile)) {
                throw Error('invalid-latency-profile');
            }
            output.automatic=false;
            if (target) output.device=target.kind==='device' ? device : null;
            if (mode) output.mode=mode;
            if (latencyProfile) output.latencyProfile=latencyProfile;
        }
        return structuredClone(output);
    }
    const processing = {replayGain:'off',gainOptions:{preferredMode:'track',targetTenthsLufs:-180,
        preampTenthsDb:0,unknownTenthsDb:0,preventClipping:true}, conversion:'off',srcEnabled:false,
        srcRate:'family2x',quality:'balanced',fir:false,dither:'off',ditherDepth:'24'};
    const equalizer = {equalizer:flat(false),presets:[{id:'flat',name:'Flat',user:false}],activePreset:null};
    const controls = {headroomDb:0,limiter:true,ceilingDb:null,releaseMs:100,mono:false,
        channels:{balance:0,swap:false},masterBypass:false,bitPerfect:false,comparing:false,
        matchLoudness:false,makeupDb:0,matchStatus:'Unavailable'};
    const scenes = {scenes:[{id:'demo-flat',name:'Preview'}],applied:null,bound:null};
    const defaults = structuredClone({processing,equalizer,controls});
    const separation = () => ({authorized:false,supported:false,available:false,modelInstalled:false,
        phase:'Idle',percent:0,enabled:false});
    const changed = (send, result, output = false) => {
        revision++;
        emit('audio.dsp.changed', ...(output ? ['audio.output.processingChanged'] : [])).forEach(send);
        return structuredClone(result);
    };
    function setProcessing({setting, value}, send) {
        if (Object.hasOwn(choices,setting) && choices[setting].includes(value)) {
            if (setting === 'replayGainMode') {
                processing.gainOptions.preferredMode = value;
                if (processing.replayGain !== 'off' || value === 'smart') processing.replayGain = value;
            } else processing[setting] = value;
        } else if (Object.hasOwn(gainRanges,setting) && Number.isInteger(value) && within(value,...gainRanges[setting])) {
            processing.gainOptions[setting] = value;
        } else if (typeof value === 'boolean' && ['srcEnabled','fir','preventClipping','replayGainEnabled'].includes(setting)) {
            if (setting === 'replayGainEnabled') processing.replayGain = value ? processing.gainOptions.preferredMode : 'off';
            else if (setting === 'preventClipping') processing.gainOptions.preventClipping = value;
            else processing[setting] = value;
        } else throw Error('invalid-processing-setting');
        processing.conversion = processing.srcEnabled ? 'echoSrc' : 'off';
        return changed(send,processing,true);
    }
    function editEqualizer(edit, send) {
        const {action,index,enabled} = edit;
        const eq = equalizer.equalizer;
        if (action === 'enabled' && typeof enabled === 'boolean') eq.enabled = enabled;
        else if (action === 'preset' && edit.id === 'flat' || action === 'reset') {
            equalizer.equalizer = flat(eq.enabled);
        } else if (action === 'preamp' && within(edit.db,-12,6)) eq.preampDb = edit.db;
        else if (Number.isInteger(index) && eq.bands[index]) {
            if (action === 'band' && typeof enabled === 'boolean') eq.bands[index].enabled = enabled;
            else if (Object.hasOwn(bandFields,action)) {
                const [field,key,min,max] = bandFields[action];
                if (!within(edit[key],min,max)) throw Error('invalid-equalizer-edit');
                eq.bands[index][field] = edit[key];
            } else throw Error('invalid-equalizer-edit');
        } else throw Error('invalid-equalizer-edit');
        if (action !== 'enabled') equalizer.activePreset = action === 'preset' ? edit.id : null;
        return changed(send,equalizer);
    }
    function setControl({setting,value}, send) {
        if (setting === 'toggleMono') controls.mono = !controls.mono;
        else if (setting === 'resetChannels') controls.channels = {balance:0,swap:false};
        else if (setting === 'ceilingDb' && value === null) controls.ceilingDb = null;
        else if (Object.hasOwn(controlRanges,setting) && within(value,...controlRanges[setting])) {
            if (setting === 'balance') controls.channels.balance = value;
            else controls[setting] = value;
        } else if (typeof value === 'boolean' && ['limiter','swap','masterBypass','bitPerfect','comparing','matchLoudness'].includes(setting)) {
            if (setting === 'swap') controls.channels.swap = value;
            else controls[setting] = value;
        } else throw Error('invalid-sound-setting');
        return changed(send,controls);
    }
    const getProcessing = () => structuredClone(processing);
    return {
        events:{
            'audio.levels':() => null, 'audio.output.processingChanged':getProcessing,
            'audio.dsp.changed':() => ({revision}),
        },
        commands:{
            'audio.output.listDevices':() => [{...device}], 'audio.output.setOutput':setOutput,
            'audio.output.getProcessing':getProcessing, 'audio.output.setProcessing':setProcessing,
            'audio.output.setSrcRate':({rate},send) => {
                if (rate !== null && !rates.includes(rate)) throw Error('invalid-processing-setting');
                if (rate) processing.srcRate = rate;
                return setProcessing({setting:'srcEnabled',value:rate !== null},send);
            },
            'audio.output.history':() => ({devices:[],events:[]}), 'audio.output.resetEngine':() => false,
            'audio.dsp.getEqualizer':() => structuredClone(equalizer), 'audio.dsp.editEqualizer':editEqualizer,
            'audio.dsp.getControls':() => structuredClone(controls), 'audio.dsp.setControl':setControl,
            'audio.dsp.scenes':() => structuredClone(scenes),
            'audio.dsp.applyScene':({id,bind},send) => {
                if (id !== scenes.scenes[0].id || typeof bind !== 'boolean') throw Error('Unknown preview scene.');
                Object.assign(processing,structuredClone(defaults.processing));
                Object.assign(equalizer,structuredClone(defaults.equalizer));
                Object.assign(controls,structuredClone(defaults.controls));
                scenes.applied = id;
                if (bind) scenes.bound = id;
                return changed(send,scenes,true);
            },
            'audio.dsp.saveScene':() => false, 'audio.dsp.deleteScene':() => false,
            'audio.dsp.getDynamics':({processor}) => {
                if (!['compressor','multiband','deEsser'].includes(processor)) throw Error('invalid-processor');
                return null;
            },
            'audio.getLevels':() => null, 'audio.getVocalSeparation':separation,
            'audio.stopVocalSeparation':separation, 'audio.startVocalSeparation':() => null,
        },
    };
}
