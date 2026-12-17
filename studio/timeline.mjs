// Retained by each editor scene. The playhead advances without page requests.
// Only scrub release, commands and edits go back to the plugin.
export function createTimeline(motion, ids) {
    const curves={'ease-in-out':'平滑',linear:'线性','ease-in':'渐入','ease-out':'渐出'};
    const sources={ambient:'场景', 'track-change':'歌曲', 'line-change':'逐行'};
    const repeats={loop:'循环',alternate:'往返',once:'单次'};
    const bands={off:'关闭',bass:'低频',mid:'中频',treble:'高频'};
    let start=0, revision=-1;
    function bounds(w) {
        return w<550 ? [98,w-174] : [167,w-309];
    }
    function cursor(data,w,h,p,time) {
        if (revision!==data.run) {
            revision=data.run;
            start=time;
        }
        const [left,length]=bounds(w);
        if (p.down && p.pressX>=left && p.pressX<=left+length &&
            Math.abs(p.pressY-h-26)<16) {
            return motion.snap(data.layers[data.selected],(p.x-left)/length);
        }
        return data.preview ? motion.phase(time-start,data.timing) : data.cursor;
    }
    function paint(d,data,w,top,at,accent,p) {
        const ink=0xeff4ffff, muted=0xb8c4daff, soft=0xffffff12;
        const compact=w<550, wide=w>=880;
        const clock=data.timing, layer=data.layers[data.selected], keys=layer.keyframes??[];
        const [left,length]=bounds(w), center=top+26;
        const over=(x,y,width)=>Math.abs(p.y-y)<14 && p.x>=x && p.x<x+width;
        function button(id,label,x,y,width,on=false,enabled=true) {
            d.rect(x,y-13,width,26,on?accent:enabled && over(x,y,width)?0xffffff29:soft,5);
            d.text(label,x+width/2,y,12,!enabled?0x8792a6ff:on?0x101728ff:ink,.5,on);
            if(enabled) d.hit(id,x,y-13,width,26);
        }
        d.rect(0,top,w,compact?126:88,0x101724ff);
        d.line(0,top,w,top,0xffffff22);
        const playWidth=compact?36:70;
        button(ids.preview,compact?'':data.preview?'   停止':'   预演',12,center,playWidth,true);
        const x=compact?30:28;
        if (data.preview) d.rect(x-4,center-4,8,8,0x132130ff,1);
        else d.path(0x132130ff,0,b=>{
            b.moveTo(x-3,center-5);b.lineTo(x+5,center);b.lineTo(x-3,center+5);b.close();
        });
        d.text((at*clock.durationMs/1000).toFixed(2)+'s',compact?70:119,center,12,accent,.5,true);
        const end=left+length;
        d.rect(left,center-1.5,length,3,0x384458ff,2);
        d.rect(left,center-1.5,length*at,3,accent,2);
        const ticks=length>390?20:8;
        for(let i=0;i<=ticks;i++){
            const tx=left+length*i/ticks;
            d.line(tx,center-7,tx,center-(i%4?10:13),0x61718dff);
        }
        for(const k of keys) {
            const cx=left+length*k.offset;
            d.path(Math.abs(at-k.offset)<.001?ink:accent,0,b=>{
                b.moveTo(cx,center-6); b.lineTo(cx+6,center); b.lineTo(cx,center+6); b.lineTo(cx-6,center); b.close();
            });
        }
        const head=left+length*at;
        d.line(head,center-15,head,center+11,ink,1.5);
        d.rect(head-4,center-16,8,4,ink,1);
        d.slider(ids.scrub,left,center-16,length,31);
        const exists=keys.some(k=>k.offset===data.cursor);
        const endpoint=exists && (data.cursor===0 || data.cursor===1);
        const locked=endpoint && keys.length>2;
        const full=!exists && keys.length>=data.maxKeys;
        const label=locked?'端点':full?'已满':exists?(endpoint?'清除':'删除'):'添加';
        button(ids.key,compact?label:label+'关键帧',end+14,center,compact?50:116,false,!data.preview && !full && !locked);
        const y=top+61;
        const labels=[['duration','时长',clock.durationMs/1000+'s'],['trigger','时钟',sources[clock.trigger]],
            ['repeat','播放',repeats[clock.repeat]],['easing','缓动',curves[layer.easing??'ease-in-out']],
            ['band','响应',bands[layer.band??'off']]];
        const presetWidth=compact?w-24:wide?282:196;
        const groupWidth=w-24-(compact?0:presetWidth+16);
        const cell=(groupWidth-24)/labels.length;
        for(let i=0;i<labels.length;i++) {
            const [name,title,value]=labels[i];
            button(ids[name],wide?title+'  '+value+'  ›':value+' ›',12+i*(cell+6),y,cell);
        }
        const px=w-12-presetWidth, py=compact?y+35:y;
        d.rect(px,py-13,presetWidth,26,soft,5);
        for(const [i,name] of ['浮动','呼吸','淡入淡出','静止'].entries()) {
            const a=px+presetWidth*i/4, size=presetWidth/4;
            if(over(a,py,size))d.rect(a,py-13,size,26,0xffffff1c,5);
            if(i)d.line(a,py-6,a,py+6,0xffffff30);
            d.text(name,a+size/2,py,wide||compact?12:11,i===3?muted:accent,.5,true);
        }
        d.slider(ids.preset,px,py-13,presetWidth,26);
    }
    return {cursor,paint};
}
