// Per-preview controls, kept separate from the user's playback profile.
export function previewSettings(read, emit, preferences, rowAt) {
    let behavior = {trimDigitalSilence:false, ignoreFailedCue:false, doubleClick:false, autoPlayOnStartup:false,
        preventSleep:false, fadeEnabled:false, fadeMs:1500, resumeRewind:false, rememberLongAudio:false,
        separateShuffleArtists:false, pauseOnOutputChange:false};
    const rhythm = {crossSource:false, jump:false, kiai:false, hits:false, volume:30, synthesized:false};
    const limits = {minimum:0, maximum:100, comfortMaximum:100, keyboardStep:5, duckOtherAudio:false, duckRetainedPercent:30};
    let gain = read().playback.volume / 100;
    let rules = {mode:'Similar', strict:false, track:{enabled:true, window:100},
        artist:{enabled:false, window:3}, album:{enabled:false, window:5}};
    const policies = new Map(), bans = new Set();
    const inRange = (n,min,max) => Number.isInteger(n) && n >= min && n <= max;
    const validate = (test, message = 'invalid-payload') => { if (!test) throw Error(message); };
    const changed = (topic,send) => emit('playback.' + topic + 'Changed').forEach(send);
    const volume = () => ({...limits, gain, db: gain ? 20*Math.log10(gain) : null, percent:read().playback.volume,
        fixed:false, duckingLimit:null});
    function setGain(value,send) {
        gain = Math.round(value * 1e6) / 1e6;
        if (gain > 0) gain = Math.min(limits.maximum/100, Math.max(limits.minimum/100, gain));
        read().playback.volume = gain ? Math.max(1, Math.round(gain * 100)) : 0;
        changed('volume',send);
    }
    const transition = () => {
        const {automix, gapless, automixVersion, automixStatus} = preferences();
        return {sequence:read().sequence, enabled:automix, gapless, version:automixVersion, status:automixStatus,
            detail:null, limit:null, schedule:null};
    };
    const highlights = () => ({sequence:read().sequence, finding:false, seconds:[]});
    const banned = track => !track.source && bans.has('Local/' + track.id);
    const banKey = ({source = 'Local', id}) => {
        validate(typeof id === 'string' && id.trim() && ['Local','Legacy'].includes(source));
        return source + '/' + id;
    };
    const smartRadio = () => {
        const {queue, sequence, playback} = read();
        const index = queue.findIndex((row, i) => i >= playback.queuePosition && !banned(row));
        const available = playback.mode === 'SmartRadio' && index >= 0 && !queue[index].inserted
            && ['playing','paused'].includes(playback.status) && !queue[index].confirmed;
        return {rules:structuredClone(rules), filling:false, index:available ? index : null,
            candidate: available ? {occurrence:queue[index].occurrenceId, instance:String(sequence)} : null};
    };
    const device = id => {
        validate(typeof id === 'string' && id.trim() && Buffer.byteLength(id) <= 2048, 'invalid-device-id');
        return id;
    };
    function stats() {
        const {queue, playback, current} = read();
        const shuffled = playback.mode.startsWith('Shuffle');
        const position = playback.queuePosition;
        const played = row => Boolean(row.played) && row !== current;
        const waiting = shuffled ? queue.filter(row => !played(row) && row !== current) : queue.slice(position);
        const duration = rows => rows.reduce((sum,row) => sum + (row.duration || 0),0);
        const unknown = rows => rows.filter(row => !row.duration).length;
        const end = queue.slice(position).findIndex(row => !row.nextUp);
        return {queueId:playback.queueId, position, total:queue.length, hasMore:false, shuffled,
            played:queue.filter(played).length, ahead:end < 0 ? queue.length - position : end,
            inserted:queue.filter(row => row.inserted).length, banned:queue.filter(banned).length,
            duration:duration(queue), unknownDuration:unknown(queue), waitingDuration:duration(waiting),
            waitingUnknownDuration:unknown(waiting)};
    }
    function lastEdit() {
        const {undo, queue, playback} = read();
        if (!undo) return null;
        const previous = undo.queue ?? [];
        const removed = previous.filter(row => !queue.includes(row));
        const affected = undo.flags ? undo.flags.map(([row]) => row) : removed.length ? removed :
            queue.filter((row,i) => row !== previous[i]);
        const change = undo.flags ? (affected[0]?.temporary ? 'Marked' : 'Unmarked') :
            undo.action.startsWith('clear') ? 'Cleared' : removed.length ? 'Removed' : 'Moved';
        const rows = removed.length ? [] : affected.map(row => queue.indexOf(row));
        return {queueId:playback.queueId, change, count:affected.length, partial:false,
            titles:affected.slice(0,256).map(row => row.title), rows:rows.slice(0,256), rowsTruncated:rows.length>256,
            removedIndex:undo.removed ?? null};
    }
    const events = {
        'playback.behaviorChanged': () => ({...behavior}),
        'playback.rhythmChanged': () => ({...rhythm, available:true}),
        'playback.volumeChanged': volume,
        'playback.transitionChanged': transition,
        'playback.highlightsChanged': highlights,
        'playback.smartRadioChanged': smartRadio,
    };
    return {
        banned, events, setPercent: (value,send) => setGain(value/100,send),
        commands: {
            'playback.getBehavior': events['playback.behaviorChanged'],
            'playback.setBehavior': (input,send) => {
                validate(input && Object.keys(input).length === Object.keys(behavior).length &&
                    Object.keys(behavior).every(k => typeof input[k] === typeof behavior[k]));
                validate(inRange(input.fadeMs,1,5000),'invalid-fade-ms');
                behavior = {...input};
                changed('behavior',send);
                return {...behavior};
            },
            'playback.getRhythm': events['playback.rhythmChanged'],
            'playback.setRhythm': ({setting,value},send) => {
                validate(Object.hasOwn(rhythm,setting) && (setting === 'volume' ? inRange(value,1,100) :
                    typeof value === 'boolean'), 'invalid-rhythm-setting');
                rhythm[setting] = value;
                changed('rhythm',send);
                return events['playback.rhythmChanged']();
            },
            'playback.getVolume': volume,
            'playback.setSoftwareVolume': (level,send) => {
                validate(level && Object.keys(level).length === 1 && (
                    (Number.isFinite(level.gain) && level.gain >= 0 && level.gain <= 1) ||
                    (Number.isFinite(level.db) && level.db >= -120 && level.db <= 0)), 'invalid-software-volume');
                setGain(level.gain ?? 10 ** (level.db/20),send);
                emit('playback.changed','playback.transportChanged').forEach(send);
                return volume();
            },
            'playback.setVolumePreference': ({setting,value},send) => {
                validate(Object.hasOwn(limits,setting) && (setting === 'keyboardStep' ? inRange(value,1,10) :
                    setting === 'duckOtherAudio' ? typeof value === 'boolean' : inRange(value,0,100)), 'invalid-volume-preference');
                limits[setting] = value;
                limits.minimum = Math.min(limits.minimum, limits.maximum);
                limits.comfortMaximum = Math.min(limits.maximum, Math.max(limits.minimum, limits.comfortMaximum));
                if (gain > limits.maximum/100) {
                    setGain(limits.maximum/100,send);
                    emit('playback.changed','playback.transportChanged').forEach(send);
                } else changed('volume',send);
                return volume();
            },
            'playback.getTransition': transition,
            'playback.getHighlights': highlights,
            'playback.getSmartRadio': smartRadio,
            'playback.setRadioRules': (input,send) => {
                validate(['Similar','DeepCuts','RecentlyAdded','Night','HeadphoneTest'].includes(input.mode) &&
                    typeof input.strict === 'boolean' && Object.keys(input).length === 5);
                for (const rule of [input.track,input.artist,input.album]) {
                    validate(typeof rule?.enabled === 'boolean' && inRange(rule.window,1,100) &&
                        Object.keys(rule).length === 2, 'invalid-radio-window');
                }
                rules = structuredClone(input);
                changed('smartRadio',send);
                return smartRadio();
            },
            'playback.radioFeedback': ({candidate,keep},send) => {
                const state = smartRadio();
                validate(candidate && typeof keep === 'boolean' && state.candidate?.instance === candidate.instance
                    && state.candidate?.occurrence === candidate.occurrence && state.candidate, 'radio-candidate-changed');
                const {queue,playback} = read();
                if (keep) Object.assign(queue[state.index], {confirmed:true, nextUp:true});
                else queue.splice(state.index,1);
                playback.queueId++;
                playback.queueLength = queue.length;
                emit('queue.changed','playback.smartRadioChanged','playback.transportChanged','playback.changed').forEach(send);
                return null;
            },
            'playback.reduceRadioFrequency': ({kind,value}) => {
                validate(['Artist','Album','Genre'].includes(kind) && typeof value === 'string' && value.trim() &&
                    [...value.trim()].length <= 512 && !/[\u0000-\u001f]/u.test(value.trim()), 'invalid-radio-value');
                return null;
            },
            'library.getPlaybackBan': track => bans.has(banKey(track)),
            'library.setPlaybackBan': (track,send) => {
                const key = banKey(track);
                validate(typeof track.banned === 'boolean');
                if (track.banned) bans.add(key); else bans.delete(key);
                emit('queue.changed','playback.smartRadioChanged').forEach(send);
                return track.banned;
            },
            'audio.output.getVolumePolicy': ({id}) => policies.get(device(id)) ?? null,
            'audio.output.setVolumePolicy': ({id,remember}) => {
                validate(remember === null || typeof remember === 'boolean', 'invalid-device-volume-policy');
                if (remember === null) policies.delete(device(id)); else policies.set(device(id),remember);
                return remember;
            },
            'audio.output.setDefaultDeviceFallback': ({enabled}) => {
                validate(typeof enabled === 'boolean');
                const {configuredOutput} = read();
                configuredOutput.defaultDeviceFallback = enabled;
                return structuredClone(configuredOutput);
            },
            'queue.getStats': stats,
            'queue.getLastEdit': lastEdit,
            'queue.getUpcoming': ({queueId, sequence} = {}) => {
                const {queue, playback, sequence:trackSequence} = read();
                validate(queueId == null || queueId === playback.queueId, 'Queue changed');
                validate(sequence == null || sequence === trackSequence, 'track-changed');
                const items = [];
                const start = playback.queuePosition;
                const wrap = playback.mode.endsWith('RepeatAll') && start ? start-1 : 0;
                for (let index = start; index < queue.length + wrap && items.length < 3; index++) {
                    const i = index % queue.length;
                    if (!banned(queue[i])) items.push(rowAt(i));
                }
                return {queueId:playback.queueId, trackSequence, items};
            },
        },
    };
}
