export function activate({pages,ui,playback,queue,automation,tasks,dependencies,bus,inspector}) {
    const recent=[];
    let count, delivered, refreshed;
    const refresh=()=>{ pages.invalidate('home'); pages.invalidate('panel'); };
    dependencies.declare('counter',{service:'session.count',major:1});
    tasks.register('sync',{runOnStart:true,intervalMs:60000,needs:['counter']},async ({signal})=>{
        const data=await dependencies.call('counter',{});
        signal.throwIfAborted();
        if (!Number.isSafeInteger(data?.count)) throw Error('计数器返回值无效');
        count=data.count;
        refreshed=new Date().toTimeString().slice(0,8);
        refresh();
    });
    automation.on('playback.trackChanged','recent',{initial:true,debounceMs:180},({value})=>{
        if (value && value.sequence!==recent[0]?.sequence) {
            recent.unshift({sequence:value.sequence,title:value.title,artist:value.artist});
            recent.length=Math.min(6,recent.length);
        }
        refresh();
    });
    automation.on('queue.changed','queue',{initial:false,debounceMs:300},refresh);
    tasks.register('notify',{},async ({signal})=>{
        const receipts=await bus.publish('session.pulse',1,{kind:'ping'});
        signal.throwIfAborted();
        delivered=receipts.filter(r=>r.delivered).length;
        if (tasks.list().find(job=>job.id==='sync').status!=='paused') tasks.run('sync');
        refresh();
    });
    const current=ui.component(({title,artist})=>ui.column({gap:5,paddingY:8},
        ui.text('正在收听','accent'),ui.text(title||'尚未播放','title',{truncate:true}),
        ui.text(artist||'选择一首曲目开始','muted',{truncate:true})));
    async function render(panel) {
        const [state, q]=await Promise.all([playback.get(),queue.get({limit:4})]);
        const id=panel?'panel':'home';
        const method='page.action.'+id;
        const button=(label,op,icon)=>ui.button(label,method,{op},{appearance:'quiet',icon});
        const pending=tasks.list().find(t=>t.id==='sync');
        const status=pending.status==='blocked'?'等待计数器插件':pending.status==='paused'?'同步已暂停':
            pending.error??(refreshed?'上次同步  '+refreshed:'连接中');
        return ui.page('Pulse · 播放助手',id,{
            accent:'#147b70',
            header:ui.column({gap:6,paddingY:8},
                !panel&&ui.toolbar(ui.panel('panel'),ui.app('panel'),ui.link('debug','调试器','settings')),
                current(state),
                ui.toolbar(button('上一首','previous','left'),button(state.status==='playing'?'暂停':'播放','toggle',state.status==='playing'?'pause':'play'),button('下一首','next','right'))),
            body:ui.column({gap:12},
                ui.toolbar(ui.stat('队列',q.total),ui.stat('最近播放',recent.length),ui.stat('事件计数',count??'—')),
                ui.group('跨插件通信',ui.text(status,'muted'),
                    ui.toolbar(button('发送事件','notify','up'),button('同步','sync','refresh')),
                    delivered!=null&&ui.text('已送达 '+delivered+' 个插件','accent')),
                ui.group('播放队列',q.items.length?q.items.map((track,i)=>ui.line(
                    track.title,track.artist,q.offset+i+1===q.position?ui.text('当前','accent'):
                    ui.button('播放',method,{op:'jump',queueId:q.queueId,index:q.offset+i},{appearance:'quiet',icon:'play'})))
                    :ui.text('队列为空','muted')),
                recent.length>0&&ui.group('会话记录',recent.map(track=>ui.line(track.title,track.artist))),
                panel&&ui.toolbar(ui.link('debug','调试器','settings'))),
        });
    }
    for(const id of ['home','panel']) {
        pages.register(id,{title:id==='home'?'Pulse · 播放助手':'Pulse',sidebar:id==='home'},()=>render(id==='panel'));
        pages.registerAction(id,async ({data})=>{
            if (data.op==='notify'||data.op==='sync') tasks.run(data.op);
            else if (data.op==='jump') await queue.playAt(data.queueId,data.index);
            else if (['toggle','previous','next'].includes(data.op)) await playback.control({action:data.op});
            return render(id==='panel');
        });
    }
    inspector.register('debug');
    playback.onTransportChanged(refresh);
}
