// Styling and visibility are independent tools. Each requires an explicit user selection.
export function activate({workspace}) {
    workspace.register('accent', {
        title:'历史页描边', mode:'decorate', target:'history.header',
        decoration:{border:0x168777, padding:8, radius:12},
    });
    workspace.register('compact', {
        title:'隐藏历史页标题', mode:'decorate', target:'history.header',
        decoration:{hidden:true},
    });
}
