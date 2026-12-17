// Only function source travels to the scene. Pass mutable state via scene.data.
// Helpers must be self-contained and synchronous, without captured Node objects.
export function composeScene(setup, helpers = {}) {
    function source(fn) {
        const text = Function.prototype.toString.call(fn);
        if (text.includes('[native code]') || /^\s*async\b/.test(text)) {
            throw Error('Use synchronous functions or arrows for scene code');
        }
        return '(' + text + '\n)';
    }
    const entries = Object.entries(helpers).map(([name, fn]) =>
        '[' + JSON.stringify(name) + ']:' + source(fn));
    const script = 'scene => ' + source(setup) + '(scene,{' + entries.join(',') + '})';
    if (Buffer.byteLength(script) > 96 * 1024) throw Error('Scene script exceeds 96 KiB');
    return script;
}

// Each element is [seconds, value]. Time may move backwards when seeking.
export function keyframes(points, repeat = 'once', easing = 'smooth') {
    if (!Array.isArray(points) || points.length < 2 ||
        !['once','loop','pingpong'].includes(repeat) || !['linear','smooth','step'].includes(easing) ||
        points.some(([t,v],i) => !Number.isFinite(t) || !Number.isFinite(v) || (i && t<=points[i-1][0]))) {
        throw Error('Use increasing keyframe times and finite values');
    }
    const first = points[0][0], last = points.length-1, span = points[last][0]-first;
    return time => {
        if (repeat !== 'once') {
            const period = repeat === 'loop' ? span : 2 * span;
            const offset = ((time-first) % period + period) % period;
            time = first + (offset > span ? period-offset : offset);
        }
        if (time <= first) return points[0][1];
        if (time >= points[last][0]) return points[last][1];
        let lo=0, hi=last;
        while (hi-lo>1) {
            const mid=(lo+hi)>>1;
            if (points[mid][0] <= time) lo=mid;
            else hi=mid;
        }
        const [start,a]=points[lo], [end,b]=points[hi];
        const t=(time-start)/(end-start);
        return easing==='step' ? a : a+(b-a)*(easing==='linear' ? t : t*t*(3-2*t));
    };
}

// Exponential attack and release in seconds, independent of the refresh rate.
export function envelope(attack=.025, release=.24) {
    let value=0;
    return (sample,dt) => {
        const duration = sample>value ? attack : release;
        value += (sample-value)*(duration<=0 ? 1 : -Math.expm1(-dt/duration));
        return value;
    };
}

// Repeatable particle seeds keep a composition stable across preview sessions.
export function randomStream(seed=1) {
    let state=seed>>>0 || 1;
    return () => {
        state ^= state<<13;
        state ^= state>>>17;
        state ^= state<<5;
        return (state>>>0)/4294967296;
    };
}
