export function activate({ services, pages }) {
    // The host supplies callerPluginId and signal. Do not accept an identity from input.
    services.register('studio.palette', 1, {title:'晚霞'}, (_input, {signal}) => {
        signal.throwIfAborted();
        return { colors:[0xff8870,0xffc686,0xd896ff] };
    });
    pages.register('about', {title:'晚霞调色板', sidebar:false}, () => ({
        title:'晚霞调色板', description:'打开场景工作室，选择「插件配色」即可使用晚霞、杏黄和紫藤。'
    }));
}
