const stamp = ms => new Date(ms).toLocaleString('zh-CN', {
    month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false,
});
const daily = '21:30';
export function activate({ui, pages, tasks, automation, inspector, queue, storage}) {
    const refresh = () => pages.invalidate('journal');
    tasks.onChanged(refresh);
    tasks.schedule('digest',{daily,retries:2,revision:1},async ({step,signal,scheduledFor})=>{
        const entry = await step('capture',async ()=>{
            const q = await queue.get({offset:0,limit:6});
            return {
                time:Date.now(), scheduledFor, total:q.total,
                songs:q.items.map(t=>[t.title.slice(0,120),t.artist.slice(0,80)]),
            };
        });
        await step('save',async ()=>{
            const history = await storage.get('journal') ?? [];
            signal.throwIfAborted();
            // A repeated write of the same occurrence replaces its previous entry.
            const key = e => e.scheduledFor ?? e.time;
            await storage.set('journal',[entry,...history.filter(e=>key(e)!==key(entry))].slice(0,7));
            return true;
        });
    });
    automation.onMessage('session.pulse',1,'pulse',{
        from:'community.pulse',debounceMs:250,when:data=>data?.kind==='ping',
    },()=>{
        if (tasks.list().find(t=>t.id==='digest').status==='idle') tasks.run('digest');
    });
    const action = pages.registerAction('journal',async ({data})=>{
        if (!['pause','resume','run'].includes(data?.op)) throw Error('未知操作');
        tasks[data.op]('digest');
        await tasks.flush();
        return render();
    });
    async function render() {
        const history = await storage.get('journal') ?? [];
        const job = tasks.list().find(t=>t.id==='digest');
        const paused = job.status==='paused', busy = ['running','queued','cancelling'].includes(job.status);
        const latest = history[0];
        const schedule = paused ? '记录已暂停' : '下次记录  '+stamp(job.calendar.nextAt);
        const button = (label,op,options) => ui.button(label,action,{op},options);
        return ui.page('暮笺 · 队列日记','journal',{
            accent:'#147b70', maxWidth:880,
            header:ui.column({gap:6,paddingY:12},
                ui.text('每天 '+daily+' · 本地时间','accent'),
                ui.text(schedule,'title'),
                ui.text('保留最近 7 次记录，每次保存队列前 6 首的曲名和艺人。','muted'),
                ui.toolbar(button(busy?'记录中…':'立即记录','run',{icon:'plus',appearance:'primary',disabled:busy||paused}),
                    button(paused?'恢复':'暂停',paused?'resume':'pause',{appearance:'quiet',icon:paused?'play':'pause'}),
                    ui.link('debug','调试器','settings')),
                job.error && ui.text(job.error,'muted')),
            body:ui.column({gap:16},
                latest ? ui.group('最近一次  ·  '+stamp(latest.time)+'  ·  队列共 '+latest.total+' 首',
                    latest.songs.length ? latest.songs.map(([title,artist],i)=>ui.line(title,artist,ui.text(i+1,'muted')))
                        : ui.text('记录时队列为空','muted'))
                    : ui.group('还没有日记',ui.text('点「立即记录」保存当前队列摘要，或等到下次自动记录。','muted')),
                history.length>1 && ui.group('更早的记录',history.slice(1).map(item=>
                    ui.line(stamp(item.time),item.songs.map(([title])=>title).join('、')||'队列为空',ui.text(item.total+' 首','muted')))),
                ui.group('联动',ui.text('启用 Pulse 后，点「发送事件」也能触发记录。','muted'))),
        });
    }
    pages.register('journal',{title:'暮笺 · 队列日记'},render);
    inspector.register('debug');
}
