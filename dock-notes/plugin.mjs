export function activate({ui,pages,storage,workspace,playback}) {
    workspace.register('notes',{mode:'panel',page:'notes',title:'听歌便笺',left:true});
    workspace.register('all',{mode:'page',page:'notes',title:'查看便笺',routes:['queue','history']});
    const method=pages.registerAction('notes',async ({fields,data})=>{
        if (data.op==='save') {
            const text=fields.note.trim().slice(0,240);
            if (text) {
                const state=await playback.get();
                const items=await storage.get('notes')??[];
                await storage.set('notes',[{title:(state.title||'未播放').slice(0,120),text},...items].slice(0,20));
                pages.invalidate('notes');
            }
        }
        return render();
    });
    async function render(){
        const notes=await storage.get('notes')??[];
        return ui.page('听歌便笺','notes',{
            accent:'#147b70',maxWidth:780,
            header:ui.column({gap:10,paddingY:10},
                ui.text('这一刻的想法','title'),
                ui.field('note',{hideLabel:true}),
                ui.toolbar(ui.button('保存便笺',method,{op:'save'},{icon:'plus',appearance:'primary'}),
                    ui.text('保留最近 20 条','muted'))),
            body:ui.group('最近记录',notes.length?notes.map(note=>
                ui.column({gap:5,paddingY:8,borderBottom:true},ui.text(note.title,'accent',{truncate:true}),
                    ui.text(note.text,'body',{lines:6}))):ui.text('保存时会一同记下当前歌名。','muted')),
        },[{id:'note',label:'便笺',value:'',placeholder:'写下听到这首歌时的想法'}]);
    }
    pages.register('notes',{title:'听歌便笺'},render);
}
