// Read targets from the running host so the list follows the installed version.
export function activate({pages, workspace, ui}) {
    const positions = {before:'前置', after:'后置', replace:'替换', overlay:'叠加'};
    const preview = {queue:'队列', 'album.hero':'专辑头图', 'artist.hero':'艺人头图'};
    for (const [target, title] of Object.entries(preview)) {
        if (!workspace.components().includes(target)) continue;
        workspace.register(target, {title:'预览 · '+title,mode:'component',target,edge:'before',page:target});
        pages.register(target,{title,sidebar:false},()=>ui.page(title,target,{
            body:ui.line(title+' · '+target,'前置组件预览，点击右侧关闭按钮可撤销。'),
        }));
    }
    const size=10;
    let offset=0, edge='before';
    const turn=pages.registerAction('turn',({data})=>{
        const count=workspace.components().length;
        if (data===1 && offset+size<count) offset+=size;
        if (data===-1 && offset>=size) offset-=size;
        return inspect();
    });
    const select=pages.registerAction('position',({data})=>{
        if (Object.hasOwn(positions,data)) edge=data;
        return inspect();
    });
    function inspect() {
        const targets=workspace.components();
        const rows=targets.slice(offset,offset+size).map(target=>{
            const options={mode:'component',target,edge,title:target,page:'home',height:96};
            const code="context.workspace.register('panel', "+JSON.stringify(options)+");";
            const prompt='在 ECHO Workshop 默认模板的 activate(context) 中，为 '+target+' 实现'+positions[edge]+
                '组件。声明 workspace.components 和 workspace.components.v2，使用原生 GPUI 页面，注册代码为 '+code;
            return {...ui.line(target,preview[target] || (target.includes('.')?'页面组件':'原生页面'),ui.text(positions[edge],'accent')),
                contextMenu:[{kind:'copyText',label:'复制组件 ID',text:target},
                    {kind:'copyText',label:'复制注册代码',text:code},
                    {kind:'copyText',label:'复制 AI 提示词',text:prompt}]};
        });
        return ui.page('原生组件检查器','inspect',{
            header:ui.toolbar(...Object.entries(positions).map(([id,label])=>
                ui.button(label,select,id,id===edge?{appearance:'primary'}:{}))),
            body:ui.column({gap:8},ui.toolbar(
                offset>0 && ui.button('上一页',turn,-1),
                ui.text((1+offset/size)+' / '+Math.ceil(targets.length/size),'muted'),
                offset+size<targets.length && ui.button('下一页',turn,1)),
                ui.group(targets.length+' 个可用位置 · 右键复制代码或提示词',...rows)),
        });
    }
    pages.register('inspect',{title:'原生组件检查器'},inspect);
}
