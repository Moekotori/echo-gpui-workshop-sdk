// A deterministic input trace for trusted projects. Host paint and the QuickJS
// memory budget are tested separately by the native author CLI.
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

async function source() {
    try {
        return await readFile(new URL('./scene-runtime.js', import.meta.url), 'utf8');
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        return readFile(new URL('../../../crates/echo-bridge/src/workshop/page_layout/scene/runtime.js', import.meta.url), 'utf8');
    }
}

function* surfaces(layout) {
    const stack = [layout?.body, layout?.header, layout?.scrolledHeader, layout?.footer,
        layout?.frameOverlay, layout?.popover?.node, ...(layout?.grid?.items ?? [])].reverse();
    while (stack.length) {
        const node = stack.pop();
        if (!node) continue;
        if (node.type === 'scene') yield node;
        else stack.push(...[...(node.children ?? []),node.node,node.base,node.layer,node.idle,node.hover].reverse());
    }
}

// Runs entirely inside a disposable context, with no host handles or timers.
function simulate(factory, setup, spec, frames, width) {
    const { height, data, audio, wheel, actionCount, imageCount } = spec;
    if (!Number.isInteger(height) || height < 16 || height > 2160) throw Error('Invalid scene height');
    let peakRecords=0, peakHits=0, records=0, hits=0, clips=0, segments=0;
    const actions = new Set();
    const submit = (batch, used) => {
        records += used/9;
        if (records > 2048) throw Error('Exceeded 2048 scene records in one frame');
        for (let i=0; i<used; i+=9) {
            const op = batch[i];
            for (let j=1; j<9; j++) {
                if (!Number.isFinite(batch[i+j])) throw Error('Non-finite drawing argument');
            }
            if (op===4) {
                const action = batch[i+7];
                if (!Number.isInteger(action) || action<0 || action>=actionCount) throw Error('Unknown scene action '+action);
                if (++hits>64) throw Error('Too many hotspots');
                actions.add(action);
            }
            if (op===3 || op===14) {
                const image = batch[i+7];
                if (!Number.isInteger(image) || image<0 || image>=imageCount) throw Error('Unknown scene image '+image);
            }
            if (op>=5 && op<=9 && ++segments>512) throw Error('Too many path segments');
            if (op===10) segments=0;
            if (op===11 && ++clips>8) throw Error('Too many nested clips');
            if (op===12 && --clips<0) throw Error('Unbalanced clip');
        }
    };
    // Headless estimates only. GPUI uses native shaping for the selected font.
    const update = factory(setup, data, submit, (value,size) => Array.from(value).length*size*.6);
    for (let i=0; i<frames; i++) {
        records=hits=0;
        const f=i/Math.max(1,frames-1), t=i/60, x=width*(.15+f*.7), y=height*.5;
        const bins=audio ? Array.from({length:128}, (_,j)=>.3+.26*Math.sin(t*6+j*.1)) : [];
        const gesture=[+(i===1),x,y,+(i===3),x,y,0,wheel && i===4 ? 24 : 0];
        try {
            // Key down/up, gamepad confirmation and a touch zoom in the same format as GPUI.
            const events=spec.interactive ? (i===1?[1]:i===2?[17]:i===3?[37]:[]) : [];
            update(width,height,t,12+t,data?.sequence??1,true,false,x,y,i>0 && i<3,+(i>=3),bins,gesture,false,null,
                events,spec.interactive && i===4 ? .05 : 0,!!spec.interactive && i===4,!!spec.interactive,
                spec.mv ? { sourceId:'preview', currentTime:12+t, duration:120, playing:true, paused:false,
                    seeking:false, seekRevision:0, playbackRate:1, scaleFactor:1, fullscreen:false,
                    videoWidth:width, videoHeight:height, x:0, y:0, locked:false,
                    avoid:{playerBar:null, caption:null, hologram:null, transport:null} } : null);
            if (clips || segments) throw Error('Unbalanced drawing state');
        } catch (error) {
            throw Error('Frame '+(i+1)+': '+error.message);
        }
        peakRecords=Math.max(peakRecords,records);
        peakHits=Math.max(peakHits,hits);
    }
    return JSON.stringify({width,height,frames,peakRecords,peakHits,actions:[...actions]});
}

export async function previewScenes(page, frames, width) {
    if (!Number.isInteger(frames) || frames<1 || frames>300 || !Number.isInteger(width) || width<64 || width>4096) {
        throw Error('Use --scene-frames 1..300 and --scene-width 64..4096');
    }
    const runtime = await source();
    const scenes = [], keys = new Set();
    for (const node of surfaces(page?.layout)) {
        if (scenes.length>=4) throw Error('At most four scenes per page');
        if (node.key && keys.has(node.key)) throw Error('Duplicate scene key '+node.key);
        if (node.key) keys.add(node.key);
        const key=node.key || '#'+(scenes.length+1);
        const spec=JSON.stringify({height:node.height, data:node.data??null, audio:node.audio, mv:page.overlay?.mode==='transparent',
            interactive:node.interactive, wheel:node.wheel, actionCount:node.actions?.length??0, imageCount:node.images?.length??0});
        try {
            const code='('+simulate+')('+runtime+', ('+node.script+'\n), JSON.parse('+JSON.stringify(spec)+'), '+frames+', '+width+')';
            const result=runInNewContext(code, {}, {timeout: 2000, microtaskMode:'afterEvaluate',
                contextCodeGeneration:{strings:false,wasm:false}});
            scenes.push({key,...JSON.parse(result)});
        } catch (error) {
            throw Error('Scene '+key+': '+error.message);
        }
    }
    if (!scenes.length) throw Error('No scenes on this page');
    return scenes;
}
