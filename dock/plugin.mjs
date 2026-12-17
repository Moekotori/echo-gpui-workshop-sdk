// A bounded, read-only queue summary. Playback changes require a user click.
export function activate({pages,ui,workspace,queue,playback,hooks}) {
    const routes={home:'主页',library:'资料库',history:'历史',folders:'文件夹',queue:'播放队列',
        workshop:'插件',settings:'设置',genres:'流派',bands:'乐队',online:'在线',dsp:'调音台',listen:'收听',mv:'MV'};
    const refresh=()=>pages.invalidate('queue');
    let lastRead=0;
    hooks.use('host','queue.get',async ({input},next)=>{
        const started=performance.now();
        const result=await next({...input,limit:Math.min(8,input?.limit??8)});
        lastRead=Math.round(performance.now()-started);
        return result;
    });
    workspace.register('pinned',{title:'随行队列',mode:'panel',page:'queue'});
    workspace.register('focus',{title:'专注模式',mode:'app',page:'queue'});
    workspace.register('replace',{title:'随行',mode:'replace',page:'queue',target:'queue'});
    workspace.register('info',{title:'队列概览',mode:'action',routes:['queue','library','workshop','home']},async ()=>{
        const q=await queue.get({limit:1});
        return q.total?'当前第 '+q.position+' 首，共 '+q.total+' 首':'队列为空';
    });
    workspace.onNavigate(refresh);
    queue.onChanged(refresh);
    playback.onTransportChanged(refresh);
    const method=pages.registerAction('queue',async ({data})=>{
        if (data.op==='play') await queue.playAt(data.queueId,data.index);
        else if (['previous','next','toggle'].includes(data.op)) await playback.control({action:data.op});
        return render();
    });
    async function render() {
        const [q,state]=await Promise.all([queue.get({offset:0,limit:20}),playback.get()]);
        const location=workspace.current();
        const label=location?.reason==='redirect'?'侧栏队列 · 随行':routes[location?.route]??'工作区';
        const control=(label,op,icon)=>ui.button(label,method,{op},{appearance:'quiet',icon});
        const playing=state.status==='playing';
        return ui.page('随行 · 队列工具','queue',{
            accent:'#147b70',maxWidth:860,
            header:ui.column({gap:6,paddingY:10},
                ui.text(label,'accent'),ui.text(state.title||'尚未播放','title',{truncate:true}),
                ui.text(state.artist||'选择一首歌开始','muted',{truncate:true}),
                ui.toolbar(control('上一首','previous','left'),
                    ui.button(playing?'暂停':'播放',method,{op:'toggle'},{appearance:'primary',icon:playing?'pause':'play'}),
                    control('下一首','next','right'))),
            body:ui.column({gap:14},
                ui.toolbar(ui.stat('队列',q.total),ui.stat('当前位置',q.position||'—'),ui.stat('读取耗时',lastRead+' ms')),
                ui.group('队列前八首',q.items.length?q.items.map((song,i)=>ui.line(song.title,song.artist,
                    q.position===q.offset+i+1?ui.text('当前','accent'):
                    ui.button('播放',method,{op:'play',index:q.offset+i,queueId:q.queueId},{appearance:'quiet',icon:'play'})))
                    :ui.text('队列为空','muted')),
                ui.text('点顶部「队列 → 随行」可以更换侧栏的队列入口。','muted',{lines:2})),
        });
    }
    pages.register('queue',{title:'随行 · 队列工具'},render);
}
