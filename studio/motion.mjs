// This factory runs both in Node (edit a sampled pose) and in the scene VM.
// Keep it self-contained. Sampling writes into reusable per-layer objects.
export function motionKit() {
    function phase(seconds, timing) {
        const t=Math.max(0,seconds*1000/timing.durationMs);
        if (timing.repeat==='once') return Math.min(1,t);
        return timing.repeat==='alternate' ? 1-Math.abs(1-t%2) : t%1;
    }
    function sample(layer, offset, out={}) {
        const frames=layer.keyframes;
        let a=layer, b=layer, t=0;
        if (frames?.length) {
            let lo=0, hi=frames.length-1;
            while (hi-lo>1) {
                const mid=(lo+hi)>>1;
                if (frames[mid].offset<=offset) lo=mid;
                else hi=mid;
            }
            a=frames[lo]; b=frames[hi];
            t=Math.max(0,Math.min(1,(offset-a.offset)/(b.offset-a.offset)));
            if (t===1) a=b;
            if (layer.easing==='ease-in') t=t*t;
            else if (layer.easing==='ease-out') t=t*(2-t);
            else if (layer.easing!=='linear') t=t*t*(3-2*t);
        }
        out.kind=layer.kind;
        out.x=a.x+(b.x-a.x)*t;
        out.y=a.y+(b.y-a.y)*t;
        out.scale=a.scale+(b.scale-a.scale)*t;
        out.alpha=a.alpha+(b.alpha-a.alpha)*t;
        return out;
    }
    function snap(layer, value) {
        const offset=Math.round(Math.max(0,Math.min(1,value))*1000)/1000;
        let closest=offset, distance=.014;
        for(const frame of layer.keyframes??[]) {
            const delta=Math.abs(frame.offset-offset);
            if (delta<distance) { distance=delta; closest=frame.offset; }
        }
        return closest;
    }
    return {phase,sample,snap};
}

export const motion=motionKit();
export const durations=[1000,2000,4000,6000,8000,12000,16000];
export const easing=['ease-in-out','linear','ease-in','ease-out'];
export const triggers=['ambient','track-change','line-change'];
export const repeats=['loop','alternate','once'];
export const bands=['off','bass','mid','treble'];
export const timing=()=>({durationMs:4000,trigger:'ambient',repeat:'loop'});
export const motionActions=['scrub','key','preview','duration','easing','trigger','repeat','preset','band'];
export const maxKeys=16;
export const cycle=(values,value)=>values[(values.indexOf(value)+1)%values.length];

function pose({x,y,scale,alpha}) { return {x,y,scale,alpha}; }
function frame(layer,offset) { return {offset,...pose(layer)}; }

// Endpoints always span [0,1]. Between markers, editing adds a new key.
export function keyAt(layer,offset) {
    const frames=layer.keyframes??=[frame(layer,0),frame(layer,1)];
    const index=frames.findIndex(k=>k.offset>=offset);
    if (frames[index]?.offset===offset) return frames[index];
    if (index<1 || frames.length>=maxKeys) return null;
    const next=frame(motion.sample(layer,offset),offset);
    frames.splice(index,0,next);
    return next;
}
export function flatten(layer,offset) {
    Object.assign(layer,pose(motion.sample(layer,offset)));
    delete layer.keyframes;
}

export function preset(layer,index,offset) {
    flatten(layer,offset);
    if (index===3) {
        delete layer.easing;
        delete layer.band;
        return;
    }
    const start=frame(layer,0), mid=frame(layer,.5), end=frame(layer,1);
    if (index===0) mid.y+=mid.y>.12?-.07:.07;
    if (index===1) mid.scale*=mid.scale>1.5 ? .87 : 1.14;
    if (index===2) {
        start.alpha=end.alpha=.1;
        mid.alpha=Math.max(.8,layer.alpha);
    }
    layer.keyframes=[start,mid,end];
}

export function editMotion(model,op,offset,x) {
    const layer=model.layers[model.selected], clock=model.timing;
    switch(op) {
        case 'duration': clock.durationMs=cycle(durations,clock.durationMs); break;
        case 'repeat': clock.repeat=cycle(repeats,clock.repeat); break;
        case 'trigger': clock.trigger=cycle(triggers,clock.trigger); break;
        case 'band':
            layer.band=cycle(bands,layer.band??'off');
            if (layer.band==='off') delete layer.band;
            break;
        case 'easing': layer.easing=cycle(easing,layer.easing??easing[0]); break;
        case 'preset': preset(layer,Math.min(3,Math.floor(x*4)),offset); break;
        case 'key': {
            const frames=layer.keyframes;
            const i=frames?.findIndex(k=>k.offset===offset)??-1;
            if (i<0) return !!keyAt(layer,offset);
            if (i===0 || i===frames.length-1) {
                if (frames.length>2) return false;
                flatten(layer,offset);
            } else frames.splice(i,1);
            break;
        }
        default: return false;
    }
    return true;
}
