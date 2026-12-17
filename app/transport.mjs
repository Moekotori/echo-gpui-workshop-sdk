// The scene clock and spectrum remain local even when the user is searching.
function transportScene(scene) {
    const white=0xf7fbffff, mint=0x81ecd3ff, muted=0xa6b9cdff;
    const clock=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
    scene.onUpdate(({width:w,height:h,draw:d,data:s,sequence,position,audio,pointer:p})=>{
        const slim=w<620, x=slim?16:136, y=62;
        const controls=w-(slim?82:124), space=slim?38:57;
        const right=controls-space-28;
        const current=sequence===s.trackSequence;
        d.gradient(0,0,w,h,0x142238ff,0x153b40ff,20);
        if (!slim) {
            d.rect(17,15,100,100,0x25354cff,7);
            if(s.cover && current) d.image(0,17,15,100,100,1,false,0);
            else {
                d.circle(67,65,43,0x101925ff);
                for(let i=0;i<6;i++) d.circle(67,65,39-i*4,0x83aaff0d);
                d.circle(67,65,15,mint);
                d.circle(67,65,3,0x132033ff);
            }
        }
        const wave=w>830?Math.min(240,w*.22):0;
        if(wave) for(let i=0;i<42;i++) {
            const value=audio.bins[i]??0;
            const height=Math.min(64,3+value*80);
            d.rect(right-wave+i*wave/42,y-height/2,3,height,0x82e8d8bc,1);
        }
        d.clip(x,6,Math.max(1,right-wave-x-8),89,()=>{
            d.text('S T A T I O N     /     '+(s.showPause?'正在播放':'播放器'),x,24,11,mint,0,true);
            d.text(s.title||'从曲库选择音乐',x,53,slim?18:24,white,0,true);
            d.text(s.artist||'本地曲库',x,80,13,muted);
        });
        for(let i=0;i<3;i++){
            const a=controls+(i-1)*space, r=i===1?(slim?18:23):16;
            const enabled=[s.canPrevious,s.canToggle,s.canNext][i] && current;
            const color=i===1?0x132033ff:enabled?white:0x738494ff;
            if(i===1) d.circle(a,y,r,enabled?mint:muted);
            else if (enabled && Math.hypot(p.x-a,p.y-y)<r) d.circle(a,y,r,0xffffff20);
            if (i===1 && s.showPause) {
                d.rect(a-6,y-7,4,14,color,1); d.rect(a+2,y-7,4,14,color,1);
            } else {
                const sign=i===0?-1:1;
                d.path(color,0,b=>{
                    b.moveTo(a-5*sign,y-7); b.lineTo(a+7*sign,y); b.lineTo(a-5*sign,y+7); b.close();
                });
                if(i!==1)d.rect(a+sign*7-1,y-7,2,14,color,1);
            }
            if(enabled)d.hit(i,a-r,y-r,2*r,2*r);
        }
        const length=Math.max(1,w-x-80), t=current?position:0;
        const fraction=Math.min(1,t/(s.duration||1));
        d.rect(x,105,length,3,0xffffff35,2);
        d.rect(x,105,length*fraction,3,mint,2);
        d.circle(x+length*fraction,106,4,mint);
        d.text(clock(t),w-19,106,12,white,1);
        if(s.canSeek && current && s.duration)d.slider(3,x,95,length,24);
    });
}

export function createTransport({playback, artwork}) {
    let art;
    const script=transportScene.toString();
    return {
        reset() { art=undefined; },
        async render(action) {
            const {state,clock}=await playback.getTransport();
            const sequence=clock.trackSequence;
            if (art?.sequence!==sequence) {
                art={sequence, cover:sequence!=null ? artwork.current(sequence).catch(()=>null) : null};
            }
            const cover=await art.cover;
            const duration=clock.durationSeconds;
            const actions=['previous','toggle','next','seek'].map(op=>({
                label:op, method:action, input:{op,sequence,duration},
            }));
            return {
                images:cover?{cover:cover.dataUrl}:{},
                scene:{type:'scene',key:'station-player',height:130,interactive:true,audio:true,script,
                    images:['cover'],data:{...state,cover:!!cover,duration},actions},
            };
        },
    };
}
