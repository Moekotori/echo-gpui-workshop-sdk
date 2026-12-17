// Collect timestamps in this plugin's own storage. The native catalog remains usable.
export function activate({pages,ui,workspace,hooks,storage,playback}) {
    hooks.connect('filter','timestamp',{provider:'community.marker-format',hook:'timestamp',major:1});
    if (workspace.components?.().includes('queue')) {
        workspace.register('queue-marker',{mode:'component',target:'queue',edge:'before',
            title:'队列打点',page:'capture',height:88});
        workspace.register('artist-marker',{mode:'component',target:'artist.hero',edge:'after',
            title:'艺人页记录',page:'recent',height:88});
    }
    if (workspace.components?.().includes('history.header')) {
        workspace.register('history-marker',{mode:'component',target:'history.header',edge:'after',
            title:'历史打点',page:'capture',height:88});
    }
    if (workspace.shortcuts?.().includes('key.locate')) {
        workspace.register('mark-shortcut',{mode:'handler',target:'key.locate',title:'记下此刻'},({signal})=>save(signal));
    }
    workspace.register('top',{mode:'header',page:'capture',title:'顶部打点',height:84});
    workspace.register('bottom',{mode:'footer',page:'recent',title:'底部记录',height:84,
        routes:['queue','library','history','home','workshop']});
    workspace.register('key',{mode:'shortcut',page:'list',title:'拾光',target:'key.queue'});
    workspace.register('list',{mode:'page',page:'list',title:'所有片段'});
    workspace.register('save',{mode:'action',title:'记下此刻'},({signal})=>save(signal));
    const load=async ()=>await storage.get('markers')??[];
    let busy=false,notice='';
    const update=()=>{for(const id of ['capture','recent','list']) pages.invalidate(id);};
    playback.onTrackChanged(()=>pages.invalidate('capture'));
    async function save(signal) {
        if (busy) return '正在记录，请稍候';
        busy=true;
        try {
            const now=await playback.get();
            if (!now.title) return notice='请先选择歌曲';
            const seconds=Math.max(0,Math.floor(now.position));
            let label;
            try {
                label=await hooks.filter('timestamp',{seconds},signal);
            } catch (error) {
                signal.throwIfAborted();
                return notice='时间格式插件不可用，请检查是否已启用';
            }
            if (typeof label!=='string'||!/^\d{2,6}:\d{2}$/.test(label))
                return notice='时间格式无效，未记录';
            const items=await load();
            signal.throwIfAborted();
            const entry={title:now.title.slice(0,96),artist:(now.artist||'').slice(0,80),label};
            if (items[0]?.title===entry.title && items[0]?.artist===entry.artist && items[0]?.label===label)
                return notice='这个位置已经记下了';
            await storage.set('markers',[entry,...items].slice(0,30));
            return notice='已记录 '+label;
        } finally { busy=false;update(); }
    }
    const action=pages.registerAction('mark',async ({data,signal})=>{
        await save(signal);
        return data?.list?list():capture();
    });
    const accent='#16796d';
    const button=list=>ui.button('记下此刻',action,{list},{icon:'plus',appearance:'primary'});
    const row=(...nodes)=>ui.row({align:'center',gap:12,minHeight:48},...nodes);
    const details=(title,sub)=>ui.column({grow:true,gap:3},
        ui.text(title,'heading',{truncate:true}),ui.text(sub,'muted',{truncate:true}));
    async function capture() {
        const state=await playback.get();
        return ui.page('拾光 · 打点','capture',{accent,body:row(ui.text('拾光','accent'),
            details(state.title||'未在播放',notice||state.artist||'在喜欢的地方留下时间标记'),button(false))});
    }
    async function recent() {
        const items=await load(), item=items[0];
        return ui.page('拾光 · 最近记录','recent',{accent,body:row(ui.text(item?.label??'最近','accent'),
            details(item?.title??'还没有片段',item?.artist||'打点后会在这里显示'),
            ui.link('list','查看全部（'+items.length+'）'))});
    }
    async function list() {
        const items=await load();
        return ui.page('拾光 · 听歌片段','list',{accent,maxWidth:780,
            header:row(details('听歌片段',notice||'保留最近 30 条记录'),button(true)),
            body:ui.group('最近记录',items.length?items.map(item=>
                ui.line(item.title,item.artist,ui.text(item.label,'accent'))):
                ui.text('启用配套的「拾光 · 时间格式」后，点击「记下此刻」。','muted'))});
    }
    pages.register('list',{title:'拾光 · 听歌片段'},list);
    pages.register('capture',{title:'拾光 · 打点'},capture);
    pages.register('recent',{title:'拾光 · 最近记录'},recent);
}
