// Project files contain an allowlisted drawing model, never the page or its script.
import { durations, repeats, triggers, easing, bands, maxKeys, timing, preset } from './motion.mjs';

export const types = ['唱片','曲名','艺术家','频谱','时间','光点','歌词'];
export const names = ['潮汐','余晖','星夜'];
export const make = (kind,x=.5,y=.5,scale=1) => ({kind,x,y,scale,alpha:1});
export const clone = value => structuredClone(value);
const format='echo.scene-studio';
const storageKey='studio-projects-v2';
export function initial(index) {
    const layers = [
        [make(0,.715,.5),make(1,.085,.41),make(2,.085,.535),make(3,.245,.73)],
        [make(0,.26,.5,.88),make(1,.51,.36,.95),make(6,.51,.525,.84),make(3,.68,.685,.93)],
        [make(0,.5,.365,.68),make(1,.082,.69,.82),make(3,.75,.73,.88),make(2,.082,.8,.94)]
    ][index];
    if (index===2) {
        preset(layers[0],0,0);
        preset(layers[1],1,0);
        layers[0].band='bass';
    }
    return {timing:timing(),layers,color:[0x78ddce,0xff986a,0xb6a3ff][index],selected:0,trail:true};
}

function modelOf(value) {
    const inRange=(x,min,max)=>Number.isFinite(x) && x>=min && x<=max;
    if (!Array.isArray(value?.layers) || !inRange(value.layers.length,1,8) ||
        !Number.isInteger(value.selected) || !value.layers[value.selected] ||
        !Number.isInteger(value.color) || !inRange(value.color,0,0xffffff) ||
        (value.trail!==undefined && typeof value.trail!=='boolean')) return null;
    const clock = value.timing===undefined ? timing() : value.timing;
    if (!durations.includes(clock?.durationMs) || !triggers.includes(clock.trigger) ||
        !repeats.includes(clock.repeat)) return null;
    const {durationMs,trigger,repeat}=clock;
    const validPose=p=>inRange(p?.x,0,1) && inRange(p.y,0,1) &&
        inRange(p.scale,.35,1.75) && inRange(p.alpha,.1,1);
    const layers=[];
    for (const layer of value.layers) {
        if (!Number.isInteger(layer?.kind) || !types[layer.kind] || !validPose(layer)) return null;
        const {kind,x,y,scale,alpha}=layer;
        const clean={kind,x,y,scale,alpha};
        if (layer.easing!==undefined) {
            if (!easing.includes(layer.easing)) return null;
            clean.easing=layer.easing;
        }
        if (layer.band!==undefined) {
            if (!bands.includes(layer.band)) return null;
            clean.band=layer.band;
        }
        if (layer.keyframes!==undefined) {
            const frames=layer.keyframes;
            if (!Array.isArray(frames) || !inRange(frames.length,2,maxKeys) ||
                frames[0]?.offset!==0 || frames.at(-1)?.offset!==1) return null;
            clean.keyframes=[];
            let last=-1;
            for (const k of frames) {
                if (!validPose(k) || !inRange(k.offset,0,1) || k.offset<=last) return null;
                last=k.offset;
                clean.keyframes.push({offset:k.offset,x:k.x,y:k.y,scale:k.scale,alpha:k.alpha});
            }
        }
        layers.push(clean);
    }
    return {timing:{durationMs,trigger,repeat},layers,color:value.color,selected:value.selected,trail:value.trail??true};
}

export async function openProjects(storage) {
    const state = await storage.get(storageKey) ?? await storage.get('studio-projects-v1');
    const legacy = state ? null : modelOf(await storage.get('studio-v1'));
    const slots = names.map((_,i)=>{
        const saved=modelOf(state?.slots?.[i]) || (i===0 && legacy) || initial(i);
        return {saved,model:clone(saved),history:[],future:[],cursor:0};
    });
    const active=Number.isInteger(state?.active) && slots[state.active] ? state.active : 0;
    async function save(index,model) {
        const saved=clone(model);
        // Saving one slot never commits the drafts in other slots.
        await storage.set(storageKey,{active:index,slots:slots.map((slot,i)=>i===index?saved:slot.saved)});
        slots[index].saved=saved;
    }
    return {slots,active,save};
}

export function exportProject(model) {
    const clean=modelOf(model);
    if (!clean) throw Error('无效的工作室作品');
    // Static projects still open in Studio 0.4.
    const animated=clean.layers.some(l=>l.keyframes || l.band || l.easing) ||
        JSON.stringify(clean.timing)!==JSON.stringify(timing());
    if (!animated) delete clean.timing;
    return {suggestedName:'Echo-Studio.json',data:{format,version:animated?2:1,model:clean}};
}

export function readProject(file) {
    const version=file?.version;
    const model=file?.format===format && (version===1 || version===2) && modelOf(file.model);
    if (!model || (version===1 && (file.model.timing!==undefined ||
        model.layers.some(l=>l.keyframes || l.band || l.easing)))) throw Error('无效的工作室作品');
    return model;
}
