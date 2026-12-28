// Preview state is private to a single plugin run. It never changes real recordings.
export const playbackModes = ['Sequential', 'Shuffle', 'RepeatOne', 'RepeatAll', 'SmartRadio', 'ShuffleRepeatOne', 'ShuffleRepeatAll'];

export function changeOrder(current, { action, enabled, mode }) {
    let shuffle = current.startsWith('Shuffle');
    let repeat = current.endsWith('One') ? 'one' : current.endsWith('All') ? 'all' : 'off';
    if (action === 'toggleShuffle') shuffle = !shuffle;
    else if (action === 'setShuffle' && typeof enabled === 'boolean') {
        if (enabled === shuffle) return current;
        shuffle = enabled;
    } else if (action === 'cycleRepeat') repeat = { off: 'all', all: 'one', one: 'off' }[repeat];
    else if (action === 'setRepeat' && ['off', 'one', 'all'].includes(mode)) {
        if (mode === repeat) return current;
        repeat = mode;
    } else throw Error('invalid-payload');
    return (shuffle ? 'Shuffle' : '') + { off: '', one: 'RepeatOne', all: 'RepeatAll' }[repeat] || 'Sequential';
}

export function previewPlayback(read, emit, control) {
    const settings = {
        shuffleRule: 'AvoidRecent', avoidRecent: 25, avoidInstrumental: false, automaticTrackLinks: false,
        queueRefill: false, playlistAdvance: false, albumAdvance: false, gapless: true, automix: false,
        automixVersion: 'alpha', automixStatus: 'Waiting', rememberTrackRate: false, rememberDeviceVolume: false,
    };
    const shuffleRules = { Complete: null, AllowRepeats: 0, AvoidRecent: 25, AvoidRecent100: 100 };
    const rules = new Map();
    const skipLists = new Map();
    const empty = { start: null, end: null, enabled: false };
    let loop = { ...empty };
    const preferences = () => ({ ...settings });
    const validCount = n => Number.isInteger(n) && n >= 0 && n <= 100;
    const ruleKey = ({ id, source = 'Local' }) => {
        if (typeof id !== 'string' || !id.trim() || Buffer.byteLength(id) > 4096 || !['Local', 'Legacy'].includes(source))
            throw Error('invalid-playlist');
        return source + '/' + id;
    };
    function segment() {
        const { sequence, current, playback } = read();
        const trackInstance = String(sequence);
        if (loop.trackInstance !== trackInstance) loop = { ...empty, trackInstance, bypassSkips: false };
        return { ...loop, available: ['playing', 'paused'].includes(playback.status) && playback.duration >= 0.5,
            skips: current.source ? [] : structuredClone(skipLists.get(current.id) ?? []) };
    }
    function editSegment({ trackInstance, edit }, send) {
        const state = segment();
        if (state.trackInstance !== trackInstance) throw Error('track-changed');
        if (!state.available) throw Error('segment-loop-unavailable');
        const { playback, current } = read();
        const { action, point, seconds, span } = edit;
        const seek = start => control({ action: 'seek', seconds: start }, send);
        const valid = () => loop.start !== null && loop.end !== null && loop.end - loop.start >= 0.5 - 1e-9;
        if (action === 'clear') Object.assign(loop, empty);
        else if (action === 'toggleSkips') loop.bypassSkips = !loop.bypassSkips;
        else if (action === 'jumpToStart') {
            if (loop.start !== null) seek(loop.start);
        } else if (action === 'toggle') {
            if (!valid()) throw Error('invalid-loop');
            if (!loop.enabled) seek(loop.start);
            loop.enabled = !loop.enabled;
        } else if (['move', 'mark'].includes(action) && ['Start', 'End'].includes(point)) {
            const position = action === 'mark' ? playback.position : seconds;
            if (!Number.isFinite(position) || position < 0) throw Error('invalid-payload');
            const old = loop;
            loop = { ...loop, [point.toLowerCase()]: Math.min(playback.duration, Math.round(position * 1000) / 1000) };
            if (loop.start !== null && loop.end !== null && !valid()) {
                if (action === 'move') { loop = old; throw Error('invalid-loop'); }
                loop[point === 'Start' ? 'end' : 'start'] = null;
                loop.enabled = false;
            }
        } else if (!current.source && action === 'removeSkip' && Number.isSafeInteger(span?.start_ms)
            && Number.isSafeInteger(span.end_ms) && span.end_ms > span.start_ms && span.start_ms >= 0) {
            skipLists.set(current.id, state.skips.filter(s => s.start_ms !== span.start_ms || s.end_ms !== span.end_ms));
        } else if (!current.source && (action === 'saveIntro' || action === 'saveSkip')) {
            const intro = action === 'saveIntro';
            if (intro ? !Number.isFinite(seconds) || seconds < 0.5 || seconds > playback.duration - 1 : !valid())
                throw Error('invalid-skip-span');
            const start_ms = intro ? 0 : Math.round(loop.start * 1000);
            const end_ms = Math.round((intro ? seconds : loop.end) * 1000);
            if (state.skips.length >= 16 || state.skips.some(s => s.start_ms < end_ms && start_ms < s.end_ms))
                throw Error('invalid-skip-span');
            skipLists.set(current.id, [...state.skips, { start_ms, end_ms }].sort((a, b) => a.start_ms - b.start_ms));
            Object.assign(loop, empty, { bypassSkips: false });
        } else throw Error('invalid-skip-span');
        emit('playback.segmentLoopChanged').forEach(send);
        return segment();
    }
    return {
        events: { 'playback.preferencesChanged': preferences, 'playback.segmentLoopChanged': segment },
        commands: {
            'playback.getSegmentLoop': segment,
            'playback.editSegmentLoop': editSegment,
            'playback.getPreferences': preferences,
            'playback.setPreference': ({ setting, value }, send) => {
                if (setting === 'shuffleRule' && typeof value === 'string' && Object.hasOwn(shuffleRules, value)) {
                    if (value === 'Complete') {
                        settings.queueRefill = false;
                        control({ action: 'setMode', mode: 'Shuffle' }, send);
                    } else settings.avoidRecent = shuffleRules[value];
                } else if (setting === 'avoidRecent') {
                    if (!validCount(value)) throw Error('invalid-avoid-recent');
                    settings.shuffleRule = value === 0 ? 'AllowRepeats' : value < 50 ? 'AvoidRecent' : 'AvoidRecent100';
                } else if (setting === 'automixVersion') {
                    if (!['classic', 'alpha'].includes(value)) throw Error('invalid-automix-version');
                } else if (typeof setting !== 'string' || !Object.hasOwn(settings, setting)
                    || typeof settings[setting] !== 'boolean' || typeof value !== 'boolean') throw Error('invalid-payload');
                if (setting === 'gapless') settings.automix = false;
                settings[setting] = value;
                emit('playback.preferencesChanged').forEach(send);
                if (['gapless','automix','automixVersion'].includes(setting)) emit('playback.transitionChanged').forEach(send);
                return preferences();
            },
            'playback.getPlaylistRule': request => structuredClone(rules.get(ruleKey(request)) ?? null),
            'playback.setPlaylistRule': request => {
                const key = ruleKey(request);
                const { rule } = request;
                const row = { mode: null, transition: null, avoidRecent: null, avoidInstrumental: null, advance: null };
                if (rule !== null) {
                    if (!rule || typeof rule !== 'object' || Array.isArray(rule) || Object.keys(rule).some(k => !Object.hasOwn(row, k))
                        || (rule.mode != null && !playbackModes.includes(rule.mode))
                        || (rule.transition != null && !['Normal', 'Gapless', 'AutoMix'].includes(rule.transition))
                        || ['advance', 'avoidInstrumental'].some(k => rule[k] != null && typeof rule[k] !== 'boolean'))
                        throw Error('invalid-payload');
                    if (rule.avoidRecent != null && !validCount(rule.avoidRecent)) throw Error('invalid-avoid-recent');
                    Object.assign(row, rule);
                }
                if (Object.values(row).every(v => v == null)) rules.delete(key);
                else rules.set(key, row);
                return null;
            },
        },
    };
}
