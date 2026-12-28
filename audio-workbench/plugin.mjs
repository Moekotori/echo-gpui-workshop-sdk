// @ts-check
/** @typedef {import('../starter/echo-workshop.js').WorkshopContext} Context */
/** @typedef {import('../starter/echo-workshop.js').WorkshopNode} Node */
/** @typedef {import('../starter/echo-workshop.js').WorkshopField} Field */
/** @typedef {import('../starter/echo-workshop.js').AudioJob} Job */
/** @typedef {import('../starter/echo-workshop.js').TrackAnalysisResult} Analysis */
/** @typedef {import('../starter/echo-workshop.js').CatalogPage} Catalog */
/** @typedef {import('../starter/echo-workshop.js').CanvasCommand} Stroke */

const title = '音频工作台';
const tabs = {analysis:'音频分析', export:'批量导出', cue:'CUE 分轨', inspection:'曲库体检'};
const stages = {
    starting:'准备', resolving:'定位曲目', waveform:'读取波形', spectrogram:'分析频谱', bands:'提取频段',
    loudness:'计算响度', tempo:'估算节拍', inventory:'统计文件', verify:'检查完整性',
    reading:'读取分轨表', splitting:'分轨', rendering:'渲染音效', encoding:'编码', finishing:'收尾',
};
const issues = {missing:'文件丢失', unreadable:'无法读取', decode:'解码异常', checksum:'校验不符',
    cueSource:'分轨源文件异常', cueInvalid:'分轨表异常', changed:'检查时文件发生变化', timeout:'超时', directory:'文件夹异常'};

/** @param {number} seconds */
function duration(seconds) {
    const t = Math.floor(seconds);
    return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
}

/** A single native canvas. Each pair of bars shows the same time in L and R.
 * @param {Analysis} result @returns {Node} */
function waveform({profile, bands}) {
    /** @type {Stroke[]} */
    const commands = [];
    const n = profile.peak.length;
    for (let i = 0; i < n; i++) {
        const [low, mid, high] = bands?.[Math.floor(i*bands.length/n)] ?? [1,0,0];
        const color = !bands ? '#9399a1' : high > Math.max(low, mid) ? '#d29953' : mid > low ? '#7296df' : '#2bb099';
        for (const [y, min, max] of [[0.25,profile.leftMin[i],profile.leftMax[i]],
            [0.75,profile.rightMin[i],profile.rightMax[i]]]) {
            const a = Math.min(0.23, Math.max(0.005,-min*0.23));
            const b = Math.min(0.23, Math.max(0.005,max*0.23));
            commands.push({type:'rect', x:i/n, y:y-b, width:0.82/n, height:a+b, color});
        }
    }
    return {type:'canvas',height:110,commands};
}

/** @param {Context} context */
export function activate({library, audio:{workbench:w,dsp}, pages, commands, actions, ui}) {
    const {row, column, text, button, field, line} = ui;
    /** @type {keyof typeof tabs} */
    let tab = 'analysis';
    /** @type {Map<string,string>} */
    const selected = new Map();
    /** @type {Record<string,string>} */
    const form = {search:'', format:'flac', start:'', end:'', gainDb:'0', speed:'1', fadeMs:'0'};
    /** @type {Catalog | undefined} */
    let catalog;
    let search = '', page = 1, offset = 0, reportOffset = 0, detailsOffset = 0;
    let issuesOnly = false, selectedOnly = false, notice = '';
    /** @type {Map<string,string>} */
    const titles = new Map();
    /** @type {{id:string, name:string, start:string, end:string} | undefined} */
    let focused;
    /** @type {{id:string,name:string}[] | undefined} */
    let scenes;
    /** @type {{id:string,name:string} | undefined} */
    let scene;
    let sceneOffset=0;
    let folders = false, folderOffset = 0;
    /** @type {{value:string,label:string}[] | undefined} */
    let roots;
    const limit = 7;
    const refresh = () => pages.invalidate('studio');
    const listeners = [w.onChanged(jobs=>{
        for (const id of titles.keys()) if (!jobs.some(j=>j.id===id)) titles.delete(id);
        refresh();
    }), library.onChanged(() => { catalog = undefined; roots = undefined; refresh(); })];
    disposePage = () => listeners.forEach(stop=>stop());

    // Only a compact, read-only overview is shared with other plugins.
    commands.register('overview', {title:'工作台概览'}, async () => {
        const [caps,jobs] = await Promise.all([w.formats(),w.list()]);
        return {formats:caps.formats.map(f=>f.format),local:caps.localLibrary,
            selected:selected.size, jobs:jobs.length, listeningScenes:caps.listeningScenes};
    });
    /** @param {string} id @param {string} name */
    async function analyze(id, name) {
        const job = await w.analyze(id,{buckets:120,bands:true,loudness:true,tempo:true});
        titles.set(job.id,name);
        selectedOnly = false;
        tab = 'analysis';
    }
    actions.registerTrackMenu('analyze',{title:'分析音频',localOnly:true},async ({track})=>{
        notice = '';
        await analyze(track.id,track.title);
        return {page:'studio'};
    });
    actions.registerTrackMenu('collect',{title:'加入批量导出',localOnly:true},({track})=>{
        if (selected.size >= 200 && !selected.has(track.id)) return {notice:'本批次最多选择 200 首歌'};
        selected.set(track.id,track.title);
        refresh();
        return {notice:'已加入音频工作台，共 '+selected.size+' 首'};
    });

    async function readCatalog() {
        if (!catalog) {
            const query = {category:/** @type {const} */('Songs'),search,page};
            const result = await library.query(query);
            if (query.page === page && query.search === search) catalog = result;
            return result;
        }
        return catalog;
    }

    /** @param {string} key @param {number} min @param {number} max */
    function number(key,min,max) {
        const value = Number(form[key]);
        if (!Number.isFinite(value) || value < min || value > max) {
            throw Error('请填写 '+min+' 到 '+max+' 之间的数值');
        }
        return value;
    }
    async function exportSelection() {
        const caps = await w.formats();
        const format = caps.formats.find(f=>f.format === form.format)?.format;
        const ids=focused ? [focused.id] : [...selected.keys()];
        if (!format || !ids.length) throw Error('请先选择曲目和格式');
        if (scene && !caps.listeningScenes) throw Error('当前无法使用听音方案，请移除方案后再导出');
        const start = form.start.trim() ? number('start',0,86400) : undefined;
        const end = form.end.trim() ? number('end',0,86400) : undefined;
        if (end !== undefined && end <= (start ?? 0)) throw Error('结束时间必须晚于开始时间');
        const clip = {start,end,gainDb:number('gainDb',-24,12),speed:number('speed',0.5,2),fadeMs:number('fadeMs',0,500)};
        if (!Number.isInteger(clip.fadeMs)) throw Error('淡入淡出时长须为整数毫秒');
        return w.exportTracks(ids.map(id=>({id,...clip})),{format,sceneId:scene?.id});
    }

    // An analysis cut is independent of the batch, including its time range.
    function restoreBatch() {
        if (!focused) return;
        form.start=focused.start;
        form.end=focused.end;
        focused=undefined;
    }

    /** @param {string} data */
    async function run(data) {
        const [op,id] = data.split('/');
        const song = catalog?.entries.find(e => e.id===id);
        if (op==='tab' && Object.hasOwn(tabs,id)) {
            if (id!=='export') restoreBatch();
            tab = /** @type {keyof typeof tabs} */ (id);
            selectedOnly = false;
            offset = 0;
            detailsOffset = 0;
        } else if (op==='cut' || op==='highlight') {
            const data=await w.read(id);
            if (data.kind!=='analysis') return;
            restoreBatch();
            focused={id:data.id,name:titles.get(id)||'单曲剪辑',start:form.start,end:form.end};
            const peak=data.loudness?.highlights[0];
            const length=data.profile.durationSeconds;
            const start=op==='highlight' && peak!==undefined ? Math.max(0,Math.min(peak-10,length-20)) : 0;
            form.start=start.toFixed(2);
            form.end=op==='highlight' && start+20<length ? (start+20).toFixed(2) : '';
            tab='export';
            detailsOffset=0;
        } else if (op==='batch') restoreBatch();
        else if (op==='scenes') {
            scenes=scenes ? undefined : (await dsp.scenes()).scenes;
            sceneOffset=0;
        } else if (op==='scenesNext') sceneOffset+=5;
        else if (op==='scenesBack') sceneOffset=Math.max(0,sceneOffset-5);
        else if (op==='scene') { scene=scenes?.[Number(id)]; scenes=undefined; }
        else if (op==='dry') { scene=undefined; scenes=undefined; }
        else if (op==='search') {
            page=1; offset=0; search=form.search.trim(); catalog=undefined; selectedOnly=false;
        } else if (op==='analyze' && song) await analyze(id,song.title);
        else if (op==='select') {
            if (selected.has(id)) selected.delete(id);
            else if (song && selected.size<200) selected.set(id,song.title);
            else throw Error('本批次最多选择 200 首歌');
            if (!selected.size) selectedOnly=false;
            if (selectedOnly && offset>=selected.size) offset=Math.max(0,offset-limit);
        } else if (op==='selected') { selectedOnly=!selectedOnly; offset=0; }
        else if (op==='clear') { selected.clear(); selectedOnly=false; offset=0; }
        else if (op==='next') {
            if (!selectedOnly && catalog && offset+limit>=catalog.entries.length && catalog.hasNext) {
                page++; catalog=undefined; offset=0;
            } else offset+=limit;
        } else if (op==='back') {
            if (!selectedOnly && !offset && page>1) {
                page--; catalog=undefined;
                offset=Math.floor(Math.max(0,(await readCatalog()).entries.length-1)/limit)*limit;
            } else offset=Math.max(0,offset-limit);
        } else if (op==='export') { if (await exportSelection()) detailsOffset=0; }
        else if (op==='openCue') { if (await w.openCue()) detailsOffset=0; }
        else if (op==='flac' || op==='wav') { if (await w.splitCue(id,op)) detailsOffset=0; }
        else if (op==='folders') { folders=!folders; folderOffset=0; }
        else if (op==='foldersNext') folderOffset+=5;
        else if (op==='foldersBack') folderOffset=Math.max(0,folderOffset-5);
        else if (op==='inspect' || op==='folder') {
            const root = roots?.[Number(id)]?.value;
            if (op==='folder' && !root) throw Error('目录已刷新，请重新选择文件夹');
            const job = await w.inspect(op==='folder' && root ? {kind:'folder',root}
                : id==='selected' ? {kind:'tracks',ids:[...selected.keys()]} : {kind:'library'});
            if (job) { reportOffset=0; issuesOnly=false; folders=false; }
        } else if (op==='report') {
            if (await w.exportReport(id)) notice='报告已保存';
        } else if (op==='filter') { issuesOnly=!issuesOnly; reportOffset=0; }
        else if (op==='reportNext') reportOffset+=10;
        else if (op==='reportBack') reportOffset=Math.max(0,reportOffset-10);
        else if (op==='more') detailsOffset+=10;
        else if (op==='less') detailsOffset=Math.max(0,detailsOffset-10);
        else if (op==='cancel') await w.cancel(id);
        else if (op==='dismiss') { await w.release(id); detailsOffset=reportOffset=0; }
    }

    const method = pages.registerAction('edit',async ({data,fields,signal})=>{
        notice='';
        Object.assign(form,fields);
        if (typeof data==='string') {
            try { await run(data); }
            catch (error) {
                notice=String(error instanceof Error ? error.message : error).slice(0,180);
            }
        }
        signal.throwIfAborted();
        return render();
    });
    /** @param {string} label @param {string} op @param {boolean} [disabled] */
    const link = (label,op,disabled=false)=>button(label,method,op,{appearance:'quiet',size:'small',disabled});
    /** @param {string} label @param {string} op @param {boolean} [disabled] */
    const primary = (label,op,disabled=false)=>button(label,method,op,{appearance:'primary',disabled});
    /** @param {string} name */
    const groupTitle = name=>column({grow:true},text(name,'heading',{truncate:true}));
    /** @param {number} start @param {number} total @param {boolean} [report] */
    const pager = (start,total,report=false)=>row({gap:4,align:'center'},
        link('上一页',report?'reportBack':'less',!start),
        text((start+1)+'–'+Math.min(start+10,total)+' / '+total,'muted'),
        link('下一页',report?'reportNext':'more',start+10>=total));

    /** @param {Job} job @returns {Promise<Node>} */
    async function result(job) {
        const data = await w.read(job.id,job.kind==='inspection' ? {page:1+Math.floor(reportOffset/100),issuesOnly} : {});
        const close = link('收起结果','dismiss/'+job.id);
        if (data.kind==='analysis') {
            const {tempo,profile,loudness} = data;
            const metrics = [duration(profile.durationSeconds),'分析采样率 '+(profile.sampleRate/1000)+' kHz',
                tempo ? Math.round(tempo.bpm)+' BPM' : '节拍不确定'];
            if (loudness?.heat.length) {
                const peak = loudness.heat.reduce((v,[,n])=>Math.max(v,n ?? -Infinity),-Infinity);
                if (Number.isFinite(peak)) metrics.push('峰值 '+peak.toFixed(1)+' dBFS');
            }
            return column({gap:6},
                row({align:'center'},groupTitle(titles.get(job.id) || '曲目分析'),
                    !!loudness?.highlights.length && link('截取高能片段','highlight/'+job.id),
                    link('剪辑导出','cut/'+job.id),close),
                text(metrics.join('    ·    '),'muted'),
                waveform(data),
                row({align:'center',gap:14},
                    text('左 / 右声道','muted'),!!data.bands && text('低频','body',{color:'#2bb099'}),
                    !!data.bands && text('中频','body',{color:'#7296df'}),!!data.bands && text('高频','body',{color:'#d29953'}),
                    data.unavailable.length>0 && text('部分指标不可用','muted')));
        }
        if (data.kind==='inspection') {
            const start=reportOffset%100;
            return column({gap:6},
                row({align:'center'},groupTitle((data.cancelled?'已停止，':'')+'已检查 '+data.checked+' 项，异常 '+data.issues+' 项'),
                    link(issuesOnly?'查看全部':'仅看异常','filter'),link('保存报告','report/'+job.id),close),
                data.items.slice(start,start+10).map(item=>line(item.name || item.file || '未知文件',
                    item.issue ? issues[item.issue] : item.pcm || '未发现异常',item.crc32 ? text(item.crc32,'muted') : null)),
                !data.items.length && text(issuesOnly?'未发现异常':'本次检查没有记录','muted'),
                data.total>10 && pager(reportOffset,data.total,true));
        }
        if (data.kind==='cue') {
            return column({gap:6},
                row({align:'center',gap:6}, groupTitle(data.tracks.length+' 轨'),
                    data.supportsFlac && primary('分轨为 FLAC','flac/'+job.id),
                    button('分轨为 WAV',method,'wav/'+job.id,{appearance:'outline'}),close),
                data.tracks.slice(detailsOffset,detailsOffset+10).map(track=>line(
                    String(track.number).padStart(2,'0')+'    '+track.title,null,text(duration(track.duration),'muted'))),
                data.tracks.length>10 && pager(detailsOffset,data.tracks.length));
        }
        const errors = data.kind==='export' ? data.items.filter(i=>i.error).map(i=>'第 '+(i.index+1)+' 项 · '+i.error)
            : data.issues.map(i=>'第 '+i.number+' 轨 · '+i.error);
        return column({gap:6},
            row({align:'center'},groupTitle((job.state==='cancelled'?'已停止，':'')+'已生成 '+data.completed+' 个文件，失败 '+data.failed+' 个'),close),
            !!data.folder && text('输出文件夹 · '+data.folder,'muted',{truncate:true}),
            errors.slice(detailsOffset,detailsOffset+10).map(error=>text(error,'muted',{lines:2})),
            errors.length>10 && pager(detailsOffset,errors.length));
    }

    /** @param {Field[]} fields @param {boolean} busy @returns {Promise<Node>} */
    async function songs(fields,busy) {
        const list=await readCatalog();
        fields.push({id:'search',label:'搜索',placeholder:'搜索歌名、歌手或专辑',value:form.search,submit:{method,input:'search'}});
        const entries=selectedOnly ? Array.from(selected,([id,title])=>({id,title,subtitle:'',duration:0,playable:true})) : list.entries;
        const batch=tab!=='analysis';
        const prev=!!offset || (!selectedOnly && page>1);
        const next=offset+limit<entries.length || (!selectedOnly && list.hasNext);
        return column({gap:4},
            row({gap:8,align:'center',paddingY:6},
                column({grow:true,border:true,radius:6,paddingX:10},field('search',{compact:true,hideLabel:true,inline:true})),
                button('搜索',method,'search',{icon:'search',appearance:'outline'}),
                batch && selected.size>0 && link(selectedOnly?'显示曲库':'已选 '+selected.size+' 首','selected'),
                batch && selected.size>0 && link('清空','clear')),
            entries.slice(offset,offset+limit).map(track=>{
                const chosen=selected.has(track.id);
                return row({gap:12,minHeight:54,align:'center',borderBottom:true},
                    column({gap:2,grow:true},
                        text(track.title,'body',{weight:'medium',truncate:true}),
                        !!track.subtitle && text(track.subtitle,'muted',{truncate:true})),
                    !!track.duration && column({minLayoutWidth:450,width:56},text(duration(track.duration),'muted')),
                    batch ? button(chosen?'已选择':'选择',method,'select/'+track.id,
                        {icon:chosen?'check':'plus',selected:chosen,appearance:'quiet',disabled:!track.playable && !chosen})
                        : button('分析',method,'analyze/'+track.id,{appearance:'quiet',icon:'sparkles',disabled:busy||!track.playable}));
            }),
            !entries.length && text(search?'没有匹配的歌曲，试试其他关键词':'请先在曲库中添加本地歌曲','muted'),
            (prev||next) && row({align:'center',gap:6,justify:'end'},
                link('上一页','back',!prev),link('下一页','next',!next)));
    }

    /** @returns {Promise<import('../starter/echo-workshop.js').WorkshopPage>} */
    async function render() {
        const [caps,jobs]=await Promise.all([w.formats(),w.list()]);
        const active=jobs.find(j=>j.state==='running'||j.state==='cancelling');
        const latest=jobs.find(j=>j.kind===tab || (tab==='cue' && j.kind==='split'));
        /** @type {Field[]} */
        const fields=[];
        /** @type {Node[]} */
        const body=[];
        const showCatalog=caps.localLibrary && tab!=='cue' && !(focused && tab==='export');
        const header=column({gap:10,paddingY:8},
            row({gap:6,align:'center'},...Object.entries(tabs).map(([id,label])=>
                button(label,method,'tab/'+id,{appearance:'tab',selected:id===tab}))),
            active && row({gap:10,align:'center'},
                text(active.state==='cancelling'?'正在停止':stages[active.stage],'heading'),
                column({grow:true},{type:'progress',id:'job',value:active.total ?
                    Math.min(1,(active.completed+active.failed+(active.fraction??0))/active.total) : null}),
                text((active.completed+active.failed)+' / '+(active.total??'…'),'muted'),
                link('停止','cancel/'+active.id,active.state==='cancelling')));
        if (notice) body.push(text(notice,'accent',{lines:3}));
        if (!caps.localLibrary && tab!=='cue') {
            body.push(text('请切换到本机曲库后使用。','muted'));
        } else if (tab==='analysis') {
            if (!latest && !active) body.push(text('选择一首歌，查看双声道波形、频段分布、节拍和峰值。','muted'));
        } else if (tab==='cue') {
            body.push(row({gap:8,align:'center'},column({grow:true,gap:4},text('无损分轨','heading'),
                text('先查看曲名和时长，再另存到新文件夹。','muted',{lines:2})),
                primary('打开 CUE','openCue',!!active)));
        } else if (tab==='export') {
            fields.push({id:'format',label:'输出格式',value:form.format,control:{kind:'choice',
                options:caps.formats.map(({format})=>({label:format.toUpperCase(),value:format}))}});
            const inputs=Object.entries({start:'开始 · 秒',end:'结束 · 秒',speed:'倍速',gainDb:'增益 · dB',fadeMs:'淡入淡出 · ms'});
            for (const [id,label] of inputs) fields.push({id,label,value:form[id],placeholder:id==='end'?'到结尾':'0'});
            body.push(column({gap:8},
                focused && row({align:'center'},groupTitle(focused.name),link('返回批量选择','batch')),
                row({gap:8,align:'center'},column({grow:true},field('format',{compact:true,hideLabel:true})),
                    primary(focused?'导出片段':'导出 '+selected.size+' 首','export',!!active||(!focused&&!selected.size))),
                row({gap:12},inputs.map(([id])=>column({flex:1},field(id,{compact:true})))),
                text(focused?'按原曲时间截取，留空可导出至结尾。':'起止时间留空可导出整首歌。所有选中曲目共用以上参数，原文件会保留。','muted',{lines:2}),
                (caps.listeningScenes || !!scene) && row({gap:8,align:'center'},
                    groupTitle(scene ? '听音方案 · '+scene.name : '不应用听音方案'),
                    !!scene && link('移除方案','dry'),link(scenes?'收起':'选择听音方案','scenes',!caps.listeningScenes)),
                scenes && column({gap:4},
                    !scenes.length && text('请先在调音台保存听音方案。','muted'),
                    scenes.slice(sceneOffset,sceneOffset+5).map((s,i)=>line(s.name,null,link('使用','scene/'+(sceneOffset+i)))),
                    scenes.length>5 && row({gap:6},link('上一页','scenesBack',!sceneOffset),
                        link('下一页','scenesNext',sceneOffset+5>=scenes.length)))));
        } else {
            body.push(row({gap:8,align:'center'},
                primary('检查选中曲目','inspect/selected',!!active||!selected.size),
                link(folders?'收起文件夹':'选择文件夹','folders',!!active),
                button('检查整个曲库',method,'inspect/library',{disabled:!!active,appearance:'outline'})));
            if (folders) {
                roots ??= await library.folderRoots();
                if (folderOffset>=roots.length) folderOffset=0;
                body.push(column({gap:2},
                    roots.slice(folderOffset,folderOffset+5).map((folder,i)=>line(folder.label,folder.value,
                        link('检查','folder/'+(folderOffset+i),!!active))),
                    !roots.length && text('还没有添加曲库文件夹','muted'),
                    roots.length>5 && row({gap:6},link('上一页','foldersBack',!folderOffset),
                        link('下一页','foldersNext',folderOffset+5>=roots.length))));
            }
        }
        if (latest?.hasResult) body.push(await result(latest));
        else if (latest && (latest.state==='failed' || latest.state==='cancelled')) {
            body.push(row({align:'center',gap:8},
                column({grow:true},text(latest.error || '任务已停止','muted',{lines:3})),link('关闭','dismiss/'+latest.id)));
        }
        if (showCatalog) body.push(await songs(fields,!!active));
        return ui.page(title,'workbench-'+tab,{accent:'#28aa94',maxWidth:960,header,body:column({gap:12},body)},fields);
    }
    pages.register('studio',{title},render);
}

let disposePage = () => {};
export function dispose() { disposePage(); }
