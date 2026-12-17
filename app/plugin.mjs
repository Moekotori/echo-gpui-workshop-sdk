import { registerApplication } from './application.mjs';
import { createTransport } from './transport.mjs';

const text=(text,role='body')=>({type:'text',text:String(text||'—'),role,truncate:true});
const row=(...children)=>({type:'row',style:{gap:8,align:'center'},children:children.filter(Boolean)});
const grow=(...children)=>({type:'column',style:{grow:true,gap:3},children});
const info=(name,detail)=>grow(text(name,'heading'),...(detail?[text(detail,'muted')]:[]));
const field=id=>({type:'field',id,compact:true,hideLabel:true});
const button=(method,label,op,params={},icon,appearance='quiet')=>({
    type:'button',appearance,icon,action:{label,method,input:{op,...params}},
});
const item=(...nodes)=>({...row(...nodes),style:{gap:10,minHeight:52,borderBottom:true,align:'center'}});
const pageSize=40;
const unbind=[];
const sections={
    songs:['歌曲','music','Songs'],albums:['专辑','album','Albums'],artists:['艺人','user','Artists'],
    likes:['收藏','heart','Liked'],lists:['歌单','playlist','Playlists'],
    queue:['队列','list'],tools:['工具','settings'],
};

export function activate(context) {
    const {library,playback,pages,queue,artwork,audio,sleepTimer}=context;
    const transport=createTransport(context);
    const routes={};
    let snapshots, snapshotSupport;
    for(const [id,[title,icon,category]] of Object.entries(sections)) {
        const state={page:1,search:'',parent:null,pick:null};
        routes[id]={title,icon,
            run:request=>execute(state,request),
            render:({action})=>id==='queue'?queuePage(state,action):id==='tools'?toolsPage(action):
                libraryPage(state,action,title,category),
        };
    }
    registerApplication(pages,{
        title:'Station · 音乐工作台',start:'songs',player:false,routes,
        intro:[text('Station','title'),text('浏览曲库、整理歌单、管理播放队列。可随时退出并返回这里。','muted')],
        async decorate({page,action,id,links,notice}) {
            const {scene,images}=await transport.render(action);
            const tabs=links.map(link=>link.page===id
                ? {type:'row',style:{gap:6,paddingX:10},children:[{type:'icon',glyph:link.icon,accent:true},text(link.label,'accent')]}
                :link);
            const {items=[],top=[],key,empty='暂无内容'}=page.layout;
            page.layout={key:id+'-'+key,images,accent:'#147e75',
                header:{type:'column',style:{gap:12,paddingY:10},children:[
                    row(...tabs),scene,...top,...(notice?[text(notice,'accent')]:[]),
                ]},
                ...(items.length?{grid:{minItemWidth:1200,maxColumns:1,gap:0,items}}:{body:text(empty,'muted')}),
            };
        },
    });
    // No per-frame IPC. Refresh only the page subscriptions affected by an event.
    const refresh=()=>{ for(const page of Object.keys(routes)) pages.invalidate(page); };
    unbind.push(library.onChanged(event=>{
        if(event.source==='Local') for(const id of ['songs','albums','artists','likes','lists'])pages.invalidate(id);
    }),playback.onTransportChanged(refresh),queue.onChanged(()=>pages.invalidate('queue')),
    queue.saved.onChanged(event=>{snapshots=event.snapshots;pages.invalidate('queue');}),artwork.onCurrentChanged(()=>{transport.reset();refresh();}),
    audio.onSignalPathChanged(()=>pages.invalidate('tools')));

    async function execute(s,{data:d,fields}) {
        const {op,track,queueId,occurrenceId}=d;
        switch(op) {
            case 'filter': s.search=fields.query.trim(); s.page=1; break;
            case 'page': s.page=d.page; break;
            case 'open': s.parent={id:d.id,title:d.title,kind:d.kind,page:s.page}; s.page=1; break;
            case 'back': s.page=s.parent.page; s.parent=null; break;
            case 'like': await library.setLiked(track,d.liked); break;
            case 'play': await queue.playTrack(track); break;
            case 'later': await queue.playNextTrack(track); return '已设为下一首';
            case 'append': await queue.appendTrack(track); return '已加入队列';
            case 'pick': s.pick={id:track,title:d.title,page:s.page}; s.page=1; break;
            case 'cancel': s.page=s.pick.page; s.pick=null; break;
            case 'add': {
                const result=await library.appendPlaylistTracks(d.id,[s.pick.id],'onlyNew');
                s.page=s.pick.page; s.pick=null;
                return result.added?'已加入歌单':'歌单已包含这首歌曲';
            }
            case 'create': {
                const name=fields.name.trim();
                if (!name) return '请填写歌单名称';
                await library.createPlaylist(name,s.pick?[s.pick.id]:[]);
                s.page=s.pick?.page??1; s.pick=null;
                return '已创建「'+name+'」';
            }
            case 'all':
                if(s.parent.kind==='Playlist') await library.playPlaylist(s.parent.id);
                else await queue.playCollection({kind:s.parent.kind.toLowerCase(),id:s.parent.id});
                break;
            case 'at':
                if (occurrenceId) await queue.playItem(queueId,occurrenceId);
                else await queue.playAt(queueId,d.index);
                break;
            case 'remove': case 'playNext': await queue.editItem(queueId,occurrenceId,{action:op}); break;
            case 'save': await queue.saved.save(queueId); snapshots=undefined; return '已保存队列';
            case 'restore': await queue.saved.restore(queueId,d.id); s.page=1; return '已恢复队列';
            case 'previous': case 'toggle': case 'next': case 'toggleShuffle': case 'cycleRepeat':
                await playback.control({action:op}); break;
            case 'seek': await playback.seekTrack(d.sequence,d.duration*Math.max(0,Math.min(1,d.x))); break;
            case 'sleep': await sleepTimer.start({durationMinutes:d.minutes,action:'pause',fadeOut:true}); break;
            case 'cancelTimer': await sleepTimer.cancel(); break;
            case 'refresh': break;
            default: throw Error('未知操作');
        }
    }

    function pager(action,s,more) {
        return [
            s.page>1 && button(action,'上一页','page',{page:s.page-1},'left'),
            (s.page>1||more) && text('第 '+s.page+' 页','muted'),
            more && button(action,'下一页','page',{page:s.page+1},'right'),
        ];
    }

    async function libraryPage(s,action,title,category) {
        const fields=[], top=[];
        let result;
        if(s.pick) {
            const playlists=await library.playlistSummaries({page:s.page,pageSize:pageSize});
            result={entries:playlists.items,hasNext:playlists.hasMore};
            top.push(row(button(action,'取消','cancel',{},'left'),info('添加到歌单',s.pick.title),...pager(action,s,result.hasNext)));
        } else if(s.parent) {
            const method={Album:'albumTracks',Artist:'artistTracks',Playlist:'playlistTracks'}[s.parent.kind];
            result=await library[method](s.parent.id,{page:s.page});
            top.push(row(button(action,'返回'+title,'back',{},'left'),info(s.parent.title),
                result.entries.length && button(action,'播放全部','all',{},'play','primary'),...pager(action,s,result.hasNext)));
        } else {
            result=await library.query({category,search:s.search,page:s.page});
            fields.push({id:'query',label:'搜索',value:s.search,placeholder:'搜索'+title,
                live:true,search:true,submit:{method:action,input:{op:'filter'}}});
            top.push(row(text(title+(result.total==null?'':'  ·  '+result.total),'heading'),
                grow(field('query')),...pager(action,s,result.hasNext)));
        }
        if(s.pick||(!s.parent&&category==='Playlists')) {
            fields.push({id:'name',label:'新歌单',placeholder:'新歌单名称',value:'',submit:{method:action,input:{op:'create'}}});
            top.push(row(grow(field('name')),button(action,s.pick?'新建并加入':'创建歌单','create',{},'plus')));
        }
        const items=result.entries.map((entry,i)=>{
            const {id,title,kind,subtitle,liked,playable}=entry;
            const index=text(String(i+1).padStart(2,'0'),'muted');
            if(s.pick) return item(index,info(title,entry.itemCount+' 首'),entry.smart?text('智能歌单','muted'):button(action,'加入','add',{id},'plus'));
            if(kind!=='Track')return item(index,info(title,subtitle||entry.count+' 首'),button(action,'查看曲目','open',{id,title,kind},'right'));
            const ref={track:id};
            return item(index,info(title,subtitle),button(action,liked?'已收藏':'收藏','like',{...ref,liked:!liked},'heart',liked?'tab':'quiet'),
                button(action,'存入歌单','pick',{...ref,title},'playlist'),
                playable&&button(action,'下一首','later',ref),playable&&button(action,'加入队列','append',ref,'plus'),
                playable?button(action,'播放','play',ref,'play','outline'):text('不可播放','muted'));
        });
        return {fields,layout:{key:JSON.stringify([s.pick?.id,s.parent?.id,s.page,s.search]).slice(0,120),top,items,
            empty:s.search?'没有匹配的结果':'暂无'+(s.parent?'曲目':s.pick?'歌单':title)}};
    }

    async function queuePage(s,action) {
        // Snapshot support may be unavailable even while the live queue works.
        const [q,saved]=await Promise.all([queue.get({offset:(s.page-1)*pageSize,limit:pageSize}),
            snapshotSupport && snapshots ? snapshots : queue.saved.list().catch(()=>null)]);
        snapshotSupport=saved!==null;
        if (saved) snapshots=saved;
        if(s.page>1&&!q.items.length){s.page=1;return queuePage(s,action);}
        const top=[row(grow(text('播放队列  ·  '+q.total,'heading')),...pager(action,s,q.hasNext),
            saved&&q.total&&button(action,'保存队列','save',{queueId:q.queueId},'plus'))];
        const items=q.items.map((song,i)=>{
            const pos=q.offset+i+1, ref={queueId:q.queueId,occurrenceId:song.occurrenceId,index:pos-1};
            return item(text(q.position===pos?'正在播放':pos,q.position===pos?'accent':'muted'),info(song.title,song.artist),
                button(action,'播放','at',ref,'play'),
                ...(song.occurrenceId?[button(action,'下一首','playNext',ref),
                    button(action,'移除','remove',ref,'close')]:[]));
        });
        if(saved?.length)items.push(text('已保存的队列','heading'),...saved.map(snap=>item(
            info(snap.name,snap.tracks+' 首'),button(action,'恢复队列','restore',{id:snap.id,queueId:q.queueId}))));
        return {layout:{key:String(s.page),top,items,empty:'从曲库加入歌曲，即可在这里调整顺序。'}};
    }

    async function toolsPage(action) {
        const [timer,path,output,state]=await Promise.all([
            sleepTimer.getStatus(),audio.getSignalPath(),audio.output.getStatus(),playback.get(),
        ]);
        const modes={Sequential:'顺序播放',Shuffle:'随机播放',RepeatOne:'单曲循环',RepeatAll:'列表循环',SmartRadio:'智能电台'};
        return {layout:{key:'settings',top:[row(grow(text('播放工具','heading')),button(action,'刷新','refresh',{},'refresh'))],items:[
            item(info('播放模式',modes[state.mode]),button(action,'切换随机','toggleShuffle',{},'shuffle'),button(action,'切换循环','cycleRepeat',{},'repeatOne')),
            item(info('睡眠定时',timer.isActive?'约 '+Math.ceil(timer.remainingMs/60000)+' 分钟后淡出并暂停':'未开启'),
                ...[15,30,60].map(minutes=>button(action,minutes+' 分钟','sleep',{minutes},'clock')),
                timer.isActive&&button(action,'取消定时','cancelTimer')),
            item(info('音频输出',output.active?.name||output.configured.device||'系统默认'),text(output.active?.backend||output.route,'muted')),
            item(info('信号路径',path.source?[path.source.codec,path.source.sampleRate+' Hz'].filter(Boolean).join(' · '):'等待播放'),
                text(path.processing?.dspActive?'DSP 已开启':'DSP 未开启','muted')),
        ]}};
    }
}
export function dispose() {
    for(const stop of unbind.splice(0)) stop();
}
