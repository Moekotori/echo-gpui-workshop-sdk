// Count messages per host-authenticated caller, without receiving track metadata.
export function activate({bus,services,pages,ui}) {
    const counts=new Map();
    bus.on('session.pulse',1,(_value,{callerPluginId,signal})=>{
        signal.throwIfAborted();
        if (!counts.has(callerPluginId) && counts.size>=64) counts.delete(counts.keys().next().value);
        counts.set(callerPluginId,(counts.get(callerPluginId)??0)+1);
        pages.invalidate('monitor');
    });
    services.register('session.count',1,{title:'会话计数'},(_input,{callerPluginId})=>({
        count:counts.get(callerPluginId)??0,
    }));
    pages.register('monitor',{title:'事件计数器',sidebar:false},()=>ui.page('事件计数器','monitor',{
        body:ui.group('本次会话',counts.size
            ? Array.from(counts,([name,n])=>ui.line(name,n+' 条事件'))
            : ui.text('等待其他插件发送事件','muted')),
    }));
}
