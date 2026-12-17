import { paintStudio, passes } from './visual.mjs';
import { motionKit, motion, motionActions, editMotion, keyAt, maxKeys } from './motion.mjs';
import { createTimeline } from './timeline.mjs';

import { types, names, make, clone, initial, openProjects, readProject, exportProject } from './projects.mjs';
const fraction = x => Math.min(1,Math.max(0,x));

export const activate = context => mountStudio(context);

export async function mountStudio({pages,playback,artwork,storage,services,lyrics,hostInvoke}, published) {
    const title = published?.title ?? '场景工作室 · Studio';
    const projects = published ? {
        active:0, slots:[{model:published.model,saved:published.model,history:[],future:[]}]
    } : await openProjects(storage);
    let slot=projects.active, notice='', generation=0, preview=false, run=0;
    const operations=['position','scale','alpha','select','add','remove','kind','front','undo','redo','reset','save','service','restore'];
    const colors=[0x78ddce,0x8eaaff,0xc799ff,0xff8eac,0xffb879];
    const first=operations.length+colors.length+names.length+1;
    const ids=Object.fromEntries(motionActions.map((name,i)=>[name,first+i]));
    const script=editor=>'scene=>{const motion=('+motionKit.toString()+')();('+paintStudio.toString()+
        ')(scene,motion,'+(editor?'('+createTimeline.toString()+')(motion,'+JSON.stringify(ids)+')':'null')+');}';
    const playerScript=script(false), editorScript=published?null:script(true);
    let {model,history,future}=projects.slots[slot];
    const isDirty=({saved,model})=>saved.color!==model.color || saved.trail!==model.trail ||
        JSON.stringify(saved.layers)!==JSON.stringify(model.layers) ||
        JSON.stringify(saved.timing)!==JSON.stringify(model.timing);
    const remember = (before=clone(model)) => {
        history.push(before);
        if (history.length>32) history.shift();
        future.length=0;
    };
    const invalidate = () => {
        for (const id of ['preview','widget','transport','lyrics','ribbon']) pages.invalidate(id);
    };
    let palettes=[], paletteIndex=0;
    const edit=published?null:pages.registerAction('edit',async ({data})=>{
        const op=data.input??data;
        notice='';
        const index=model.selected;
        const project=projects.slots[slot];
        const offset=project.cursor;
        const isPreview=op==='preview';
        if (!isPreview && op!=='save' && op!=='export') preview=false;
        if (['position','scale','alpha','select','scrub','preset'].includes(op) &&
            (!Number.isFinite(data.x) || !Number.isFinite(data.y))) throw Error('需要位置参数');
        if (op==='scrub') {
            project.cursor=motion.snap(model.layers[index],data.x);
            return page('edit');
        }
        if (isPreview) {
            preview=!preview;
            run++;
            return page('edit');
        }
        if (motionActions.includes(op)) {
            const before=clone(model);
            if (editMotion(model,op,offset,fraction(data.x??0))) {
                remember(before);
            } else notice='关键帧已满或锁定';
        } else if (['load0','load1','load2'].includes(op)) {
            slot=Number(op.slice(-1));
            ({model,history,future}=projects.slots[slot]);
            generation++;
        } else if (op==='import' || op==='export') {
            try {
                if (op==='import') {
                    const file=await hostInvoke('files.importJson');
                    if (file) {
                        const imported=readProject(file);
                        remember();
                        model=imported;
                        project.cursor=0;
                        generation++;
                        notice='已导入，可撤销';
                    }
                } else {
                    const {saved}=await hostInvoke('files.exportJson',exportProject(model));
                    notice=saved?'已导出':'';
                }
            } catch(error) {notice=String(error?.message??error).slice(0,11)}
        } else if (op==='save') {
            await projects.save(slot,model);
            notice='已保存';
        } else if (op==='undo' || op==='redo') {
            const [from,to]=op==='undo'?[history,future]:[future,history];
            if (from.length) {to.push(clone(model));model=from.pop()}
        } else if (op==='select') {
            model.selected=Math.min(model.layers.length-1,Math.floor(fraction(data.y)*model.layers.length));
        } else if (op==='service') {
            try {
                const providers=await services.providers('studio.palette',1);
                if (!providers.length) throw Error('未启用调色板插件');
                const provider=providers[0];
                const {colors}=await services.invoke(provider.pluginId,'studio.palette',1,{});
                palettes=Array.isArray(colors) ? colors.slice(0,16).filter(n=>Number.isInteger(n)&&n>=0&&n<=0xffffff) : [];
                if (!palettes.length) throw Error('调色板为空');
                remember();
                model.color=palettes[paletteIndex++%palettes.length];
                notice=provider.title.slice(0,9);
            } catch(error) {notice=String(error?.message??error).slice(0,10)}
        } else {
            const layer=model.layers[index];
            const transform=['position','scale','alpha'].includes(op);
            const before=clone(model);
            const target=transform && layer.keyframes ? keyAt(layer,offset) : layer;
            if (!target) {
                notice='每层最多 16 帧';
                return page('edit');
            }
            remember(before);
            if (op==='position') { target.x=fraction(data.x);target.y=fraction(data.y) }
            else if (op==='scale') target.scale=.35+fraction(data.x)*1.4;
            else if (op==='alpha') target.alpha=.1+fraction(data.x)*.9;
            else if (op==='add' && model.layers.length<8) {
                model.selected=model.layers.length;
                model.layers.push(make((layer.kind+1)%types.length));
            } else if (op==='kind') layer.kind=(layer.kind+1)%types.length;
            else if (op==='remove' && model.layers.length>1) {
                model.layers.splice(index,1);
                model.selected=Math.max(0,index-1);
            } else if (op==='front') {
                model.layers.push(...model.layers.splice(index,1));
                model.selected=model.layers.length-1;
            } else if (op==='reset') model=initial(slot);
            else if (op==='trail') model.trail=!model.trail;
            else if (op==='restore') model=clone(projects.slots[slot].saved);
            else if (colors.includes(op)) model.color=op;
        }
        projects.slots[slot].model=model;
        invalidate();
        return page('edit');
    });
    const transport=pages.registerAction('transport',async ({data})=>{
        if (typeof data==='string') await playback.control({action:data});
        else await playback.seekTrack(data.input.sequence,data.input.duration*fraction(data.x));
        return null;
    });
    const action=(label,input,method=edit)=>({label,input,method});
    let cached, lyricsCache;
    async function getLines(sequence) {
        if (!sequence) return [];
        if (lyricsCache?.sequence!==sequence) {
            const result=await lyrics.getCurrent({sequence}).catch(()=>null);
            const timeline=result?.document && lyrics.createTimeline(result.document);
            const lines=(timeline?.lines??[]).slice(0,600).map(line=>[line.timeMs-timeline.offsetMs,line.text.slice(0,72)]);
            lyricsCache={sequence,lines};
        }
        return lyricsCache.lines;
    }
    async function page(mode) {
        const [track,t]=await Promise.all([playback.getCurrentTrack(),playback.getTransport()]);
        const sequence=track?.sequence??0;
        if (track && cached?.sequence!==sequence) cached={sequence,art:await artwork.current(sequence).catch(()=>null)};
        const art=track && cached?.sequence===sequence && cached.art;
        const editor=mode==='edit';
        const lines=mode==='ribbon' || model.timing.trigger==='line-change' || model.layers.some(l=>l.kind===6) ? await getLines(sequence) : [];
        const controls=t.clock.trackSequence===sequence?t.state:{};
        const nodes=editor ? [
            ...operations.map(op=>action(op,op)),
            ...colors.map(color=>action('配色',color)),
            ...names.map((name,i)=>action(name,'load'+i)),action('光迹','trail'),
            ...motionActions.map(op=>action(op,op))
        ] : [];
        const transportActions=[
            action('播放或暂停','toggle',transport),
            action('下一首','next',transport),
            action('上一首','previous',transport),
            action('跳转进度',{sequence,duration:t.clock.durationSeconds},transport)
        ];
        const body={
            type:'scene', key:'studio-'+mode, height:editor?524:mode==='ribbon'?54:mode==='widget'?212:mode==='transport'?76:422,
            script:editor?editorScript:playerScript, audio:mode!=='transport',interactive:!['ribbon','transport'].includes(mode),images:['art'],
            ...(['transport','ribbon'].includes(mode)?{}:{
                gpu:model.trail?passes:passes.slice(0,2),historyKey:[generation,sequence,model.color].join('-')
            }),
            data:{...model,mode,lines,slot,
                ...(editor?{types,colors,notice,names,preview,run,maxKeys,cursor:projects.slots[slot].cursor,
                    dirty:isDirty(projects.slots[slot]),
                    drafts:projects.slots.map(isDirty),undo:!!history.length,redo:!!future.length}:{}),
                title:track?.title||'潮汐',artist:track?.artist||'ECHO Music',sequence,cover:!!art,
                duration:t.clock.durationSeconds||0,toggle:!!controls.canToggle,next:!!controls.canNext,
                previous:!!controls.canPrevious,seek:!!controls.canSeek},
            actions:editor?nodes:transportActions
        };
        return {title,layout:{key:mode,images:art?{art:art.dataUrl}:{},body,
            ...(editor||mode==='showcase'?{header:{type:'row',style:{gap:8},children:[
                {type:'sceneMount',page:'transport',slot:'player'},
                {type:'sceneMount',page:'widget',slot:'overlay'},
                {type:'sceneMount',page:'ribbon',slot:'ribbon'},
                {type:'pageLink',page:'preview',label:'独立预览'},
                ...(editor?[{type:'button',appearance:'quiet',action:action('导入作品','import')},
                {type:'button',appearance:'quiet',action:action('导出作品','export')}]:[])
            ]}}:{})}};
    }
    const main=published?'showcase':'edit';
    pages.register(main,{title},()=>page(main));
    pages.register('preview',{title:published?.title??'工作室预览',sidebar:false,window:{width:800,height:534}},()=>page('preview'));
    for(const id of ['widget','transport','ribbon']) pages.register(id,{title,sidebar:false},()=>page(id));
    pages.register('lyrics',{title:published?.title??'工作室作品',presentation:'lyrics-view',lyricsStyle:true},
        async ({lyricsView})=>{
            const result=await page('lyrics');
            result.layout.body.height=Math.max(120,Math.min(2160,Math.floor(lyricsView?.height||480)));
            return result;
        });
    lyrics.onChanged(()=>{lyricsCache=null;pages.invalidate()});
    playback.onTrackChanged(()=>{cached=null;lyricsCache=null;pages.invalidate()});
    artwork.onCurrentChanged(()=>{cached=null;pages.invalidate()});
    playback.onTransportChanged(()=>{invalidate()});
}
