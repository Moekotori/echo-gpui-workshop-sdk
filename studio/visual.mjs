// a.rgb = accent, a.w = low-frequency energy. b.xy = normalized artwork center.
const signature = '(uv:vec2<f32>, time:f32, previous:vec3<f32>, a:vec4<f32>, b:vec4<f32>, c:vec4<f32>, d:vec4<f32>) -> vec3<f32>';
export const passes = [
    `fn echoPass0${signature} {
        let p = (uv - b.xy) * vec2(b.z,1.);
        let wave = 0.14*sin(uv.x*5.+time*.24) + 0.09*cos(uv.x*8.-time*.18);
        let halo = exp(-3.5*length(p))*(.56+.3*a.w);
        let mist = .20*exp(-4.*abs(uv.y-.57-wave));
        return vec3(.032,.056,.102)+a.rgb*(halo+mist)+vec3(.08,.055,.18)*uv.y;
    }`,
    `fn echoPass1${signature} {
        let edge = smoothstep(.28,.85,length(uv-.5));
        let grain = fract(52.982*fract(dot(uv*1400.,vec2(.06711,.005838))));
        return previous*(1.-edge*.45)+vec3((grain-.5)*.026);
    }`,
    `fn echoPass2${signature.replace(') ->',', history:vec3<f32>) ->')} {
        let p = (uv-b.xy)*vec2(b.z,1.);
        let radius = length(p);
        let a0 = time*.63;
        let orbit = vec2(cos(a0),sin(a0));
        let ring = abs(radius-c.x);
        let beam = max(0.,dot(orbit,p)/max(.001,radius));
        let glint = exp(-132.*ring) * (.08+.86*pow(beam,52.));
        let haze = exp(-23.*ring)*pow(beam,8.)*.20;
        let light = previous + a.rgb*(glint+haze)*(1.+a.w);
        return max(light, mix(previous,history,c.y));
    }`
];

// Serialized as one standalone function for the isolated scene VM.
export function paintStudio(scene,motion,editor) {
    const layers=Array.from({length:8},()=>({}));
    const energy={bass:0,mid:0,treble:0};
    const bands=Object.keys(energy);
    let angle=0, speed=1, zoom=1, frozen=false;
    scene.onData((next,old)=>{
        if(next.slot!==old.slot) { zoom=speed=1; frozen=false; angle=0; }
    });
    const ink=0xf5f8ffff, muted=0xadb8cdff, dark=0x101728ff;
    const rgba=(rgb,alpha=1)=>rgb*256+Math.round(255*alpha);
    const timeLabel=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
    const cut=(s,n)=>s.length>n?s.slice(0,n-1)+'…':s;
    scene.onUpdate(({width:w,height:h,dt,time,draw:d,pointer:p,input,audio,data,position,playing,sequence,reducedMotion})=>{
        const edit=data.mode==='edit', bar=data.mode==='transport', widget=data.mode==='widget';
        const panel=edit?Math.min(236,w*.54):0, cw=w-panel, color=data.color, accent=rgba(color);
        const cover=data.cover && data.sequence===sequence;
        const current=data.sequence===sequence ? position : 0;
        const fraction=Math.min(1,current/(data.duration||1));
        const lit=(x,y,width,height)=>p.inside && p.x>=x && p.y>=y && p.x<x+width && p.y<y+height;
        for (const event of input.events) {
            if (!event.down) continue;
            if (event.key==='left') speed=Math.max(-3,speed-.5);
            if (event.key==='right') speed=Math.min(3,speed+.5);
            if (event.key==='up') zoom+=.1;
            if (event.key==='down') zoom-=.1;
            if (event.key==='confirm'||event.key==='space') frozen=!frozen;
        }
        zoom=Math.min(1.6,Math.max(.55,zoom+input.pinch));
        if (!frozen && !reducedMotion) angle=(angle+dt*speed*(playing ? .62 : .16))%6.283185;
        const stageH=edit?h-(w<550?126:88):widget?Math.max(10,h-66):h;
        const moving=edit && !data.preview && p.down && p.pressX<cw && p.pressY<stageH-54;
        let lyric='', lineStart=0;
        if (sequence===data.sequence && data.lines.length) {
            let lo=0, hi=data.lines.length;
            while(lo<hi) {
                const mid=(lo+hi)>>>1;
                if(data.lines[mid][0]<=position*1000) lo=mid+1;
                else hi=mid;
            }
            if(lo) [lineStart,lyric]=data.lines[lo-1];
        }
        const clock=data.timing;
        const seconds=clock.trigger==='ambient'?time:
            Math.max(0,current-(clock.trigger==='line-change'?lineStart/1000:0));
        const at=edit ? editor.cursor(data,w,stageH,p,time) : reducedMotion?0:motion.phase(seconds,clock);
        for (const band of bands) {
            const level=Math.min(1,Math.max(0,audio[band]||0));
            energy[band]+=(level-energy[band])*(-Math.expm1(-dt/(level>energy[band] ? .032 : .22)));
        }
        let disc;
        for(let index=0;index<data.layers.length;index++) {
            const original=data.layers[index];
            const layer=motion.sample(original,at,layers[index]);
            if (!reducedMotion && (!edit || data.preview) && energy[original.band])
                layer.scale*=1+.18*energy[original.band];
            if (!disc && layer.kind===0) disc=layer;
        }
        const draggingDisc=moving && layers[data.selected]===disc;
        d.channel(0,(color>>16)/255,((color>>8)&255)/255,(color&255)/255,audio.bass);
        d.channel(1,(draggingDisc?p.x:(disc?.x??.65)*cw)/w,(draggingDisc?p.y:(disc?.y??.5)*stageH)/h,w/h);
        const scale=Math.min(cw/640,stageH/408);
        d.channel(2,disc?146*scale*disc.scale*zoom/h:.31,reducedMotion?0:Math.exp(-3.5*Math.max(dt,.008)));
        function jacket(x,y,r,opacity) {
            if (cover) d.image(0,x-r,y-r,2*r,2*r,opacity,false,0);
            else {
                d.gradient(x-r,y-r,2*r,2*r,rgba(color,opacity),rgba(0x142847,opacity),135,r*.1);
                d.text('♪',x,y,r*.84,rgba(0xffffff,opacity),.5,true);
            }
        }
        function controls(x,y) {
            for(const i of [2,0,1]) {
                const center=x+(i===1?50:i===2?-50:0), enabled=[data.toggle,data.next,data.previous][i];
                const fill=enabled?ink:0xffffff62;
                if (i===0) d.circle(center,y,18,enabled?accent:0xffffff45);
                if (i===0 && playing) {
                    for (const offset of [-5,1]) d.rect(center+offset,y-6,4,12,dark,1);
                } else {
                    const sign=i===2?-1:1;
                    d.path(i===0?dark:fill,0,b=>{
                        b.moveTo(center-4*sign,y-7);b.lineTo(center+7*sign,y);b.lineTo(center-4*sign,y+7);b.close();
                    });
                    if(i) d.rect(center+6*sign,y-7,2,14,fill,1);
                }
                if (enabled) d.hit(i,center-20,y-20,40,40);
            }
        }
        function timeline(x,y,length) {
            if (length<32) return;
            d.rect(x,y-1.5,length,3,0xffffff35,2);
            d.rect(x,y-1.5,length*fraction,3,accent,2);
            d.circle(x+length*fraction,y,4,accent);
            if (data.seek && data.duration) d.slider(3,x,y-10,length,20);
        }
        if (data.mode==='ribbon') {
            d.gradient(0,0,w,h,0x0e1625ff,0x202b40ff,90);
            const y=h/2;
            jacket(29,y,15,1);
            const compact=w<640;
            if (!compact) {
                d.clip(57,0,w*.24,h,()=>{
                    d.text(data.title,58,y-8,13,ink,0,true);
                    d.text(data.artist,58,y+9,11,muted);
                });
            }
            const left=compact?54:w*.3, right=w-(compact?57:175);
            if (right>left) d.clip(left,0,right-left,h,()=>{
                d.text(lyric||(compact?data.title:data.title+'   /   '+data.artist),(left+right)/2,y,14,ink,.5,true);
            });
            if(!compact) for(let j=0;j<28;j++) {
                const a=Math.min(h-12,4+18*(audio.bins[j]??0)+8*Math.abs(Math.sin(time*2+j*.33)));
                d.rect(w-171+j*4,y-a/2,2,a,accent,1);
            }
            d.text(timeLabel(current),w-14,y,12,accent,1);
            d.rect(0,h-2,w*fraction,2,accent);
            if (data.seek && data.duration) d.slider(3,0,h-9,w,9);
            return;
        }
        if (bar) {
            d.gradient(0,0,w,h,0x10182aff,0x202a3eff,90);
            d.rect(0,0,w,2,rgba(color,.55));
            const y=h/2, x=Math.min(w-78,Math.max(w/2,233));
            if (w>310) {
                const r=Math.min(22,h*.34);
                jacket(40,y,r,1);
                d.clip(75,0,x-150,h,()=>{
                    d.text(data.title,76,y-9,14,ink,0,true);
                    d.text(data.artist,76,y+11,12,muted);
                });
            }
            controls(w>310?x:w/2,y);
            if (w>538) {
                d.text(timeLabel(current),x+94,y,11,accent);
                timeline(x+142,y,w-x-220);
                d.text(timeLabel(data.duration),w-24,y,11,muted,1);
            }
            return;
        }
        const u=scale;
        d.clip(0,0,cw,stageH,()=>{
            for (let j=0;j<48;j++) {
                const x=((.618*j)%1)*cw, y=((.273*j)%1)*stageH;
                d.circle(x,y,1+j%3*.28,rgba(color,.22+.14*Math.cos(j+time)));
            }
            if (!widget && cw>225) {
                d.circle(28,30,3,accent);
                d.text('E C H O    /    S T U D I O',41,30,10,ink,0,true);
                if (cw>405) d.text(playing?'NOW PLAYING':'PREVIEW',cw-22,30,10,accent,1,true);
            }
            let selection;
            for(let index=0;index<data.layers.length;index++) {
                const layer=layers[index];
                const active=edit && index===data.selected;
                const drag=active && moving;
                const x=drag?p.x:cw*layer.x, y=drag?p.y:stageH*layer.y;
                const alpha=layer.alpha, tint=rgba(color,alpha), s=u*layer.scale;
                let width=190*s, height=32*s, left=x;
                if (layer.kind===0) {
                    const r=131*s*zoom;
                    width=height=2*r;left=x-r;
                    if (data.mode==='lyrics') {
                        d.circle(x,y+6*s,r*1.04,rgba(0x040713,.25*alpha));
                        d.circle(x,y,r,rgba(0xcfe6ff,.36*alpha));
                        d.circle(x,y,r*.991,rgba(0x080f1c,alpha));
                        for(let k=0;k<10;k++){
                            const a=r*(.95-k*.047);
                            d.circle(x,y,a,rgba(0x91b4cd,.22*alpha));
                            d.circle(x,y,a-.9,rgba(0x0c1422,alpha));
                        }
                        for(const offset of [0,Math.PI]){
                            d.path(rgba(0xd1f7ff,.1*alpha),0,b=>{
                                b.moveTo(x,y);
                                for (let i=-4;i<=4;i++){
                                    const t=angle+offset+i*.07-.83;
                                    b.lineTo(x+Math.cos(t)*r*.98,y+Math.sin(t)*r*.98);
                                }
                                b.close();
                            });
                        }
                        d.circle(x,y,r*.49,tint);
                        if (cover) d.image(0,x-r*.47,y-r*.47,r*.94,r*.94,alpha,true,angle);
                        else {
                            d.circle(x,y,r*.41,rgba(0x142847,.88*alpha));
                            d.text('E C H O',x,y-r*.21,12*s,tint,.5,true);
                            d.text('33 ⅓',x,y+r*.2,10*s,rgba(0xffffff,alpha),.5);
                        }
                        d.circle(x,y,r*.052,rgba(0x070e20,alpha));
                    } else {
                        d.rect(x-r,y-r+6*s,2*r,2*r,rgba(0x040713,.25*alpha),r*.1);
                        jacket(x,y,r,alpha);
                    }
                } else if (layer.kind===3) {
                    width=200*s;height=56*s;
                    left=x-width/2;
                    for(let j=0;j<40;j++){
                        const v=audio.bins[j]??0;
                        const a=s*(5+Math.min(50,v*65)+Math.abs(Math.sin(j*.24+time)*Math.cos(j*.41-time))*25);
                        d.rect(left+j*5*s,y-a/2,3*s,a,tint,2*s);
                    }
                } else if (layer.kind===5) {
                    width=height=70*s;left=x-width/2;
                    for (let i=8;i>0;i--) d.circle(x,y,i*s*4,rgba(color,alpha*.08));
                    d.circle(x,y,5*s,tint);
                } else {
                    const title=layer.kind===1, artist=layer.kind===2;
                    const label=title?data.title:artist?data.artist:layer.kind===6?(lyric||data.artist):timeLabel(current);
                    const size=Math.max(8,(title?38:artist?18:22)*s);
                    width=Math.min(cw-x,Math.max(2,label.length)*size);
                    height=size*1.2;
                    d.text(cut(label,18),x,y,size,rgba(title?0xffffff:0xc5d5ea,alpha),0,title);
                }
                if(active) selection={left,y,width,height};
            }
            if(selection) {
                const {left,y,width,height}=selection;
                if (!data.preview) for(const dx of [-1,1]) for(const dy of [-1,1]){
                    const x=left+width/2+dx*(width/2+9), cy=y+dy*(height/2+9);
                    d.line(x,cy,x-dx*10,cy,accent,1.5);
                    d.line(x,cy,x,cy-dy*10,accent,1.5);
                }
                if(!data.preview) d.slider(0,0,0,cw,stageH);
                const small=cw<340;
                const gap=small?3:7, pad=small?5:20;
                const tabWidth=Math.min(76,(cw-pad*2-gap*3)/4);
                for(let i=0;i<4;i++) {
                    const x=i===3?cw-pad-tabWidth:pad+i*(tabWidth+gap);
                    const y=stageH-32, on=i===3?data.trail:data.slot===i;
                    d.rect(x,y-14,tabWidth,28,on?rgba(color,.23):lit(x,y-14,tabWidth,28)?0xffffff23:0xffffff0e,7);
                    d.text(i===3?'光迹':data.names[i],x+tabWidth/2-(small?0:4),y,small?10:12,on?accent:ink,.5,on);
                    if(!small && (i===3||data.drafts[i])) d.circle(x+tabWidth-13,y,3,on?accent:muted);
                    d.hit(19+i,x,y-14,tabWidth,28);
                }
                if(cw>595) d.text(data.preview?'正在预演   ·   拖动时间轴返回编辑':input.focused?'方向键调转速和缩放   ·   空格停转':'选择图层后，在画布上拖动定位',cw-pad-tabWidth-18,stageH-32,11,muted,1);
            }
        });
        if (widget) {
            timeline(18,h-61,w-36);
            controls(w/2,h-30);
        }
        if (!edit) return;
        editor.paint(d,data,w,stageH,at,accent,p);
        d.rect(cw,0,panel,stageH,0x131b2aff);
        const x=cw+15, span=panel-30, half=(span-8)/2, layer=layers[data.selected];
        const offsetY=stageH-436;
        const button=(id,label,left,y,width,enabled=true,primary=false)=>{
            const over=enabled && lit(left,y-13,width,26);
            d.rect(left,y-13,width,26,primary?accent:over?0xffffff24:0xffffff0d,5);
            d.text(label,left+width/2,y,12,primary?dark:enabled?ink:0x687384ff,.5,primary);
            if(enabled) d.hit(id,left,y-13,width,26);
        };
        d.text('图层  /  '+data.layers.length,x,24,13,ink,0,true);
        button(5,'−',w-78,24,28,data.layers.length>1);
        button(4,'+',w-44,24,28,data.layers.length<8);
        const row=Math.min(27,(120+offsetY/2)/data.layers.length);
        for (const [i,l] of data.layers.entries()) {
            const y=46+i*row, selected=i===data.selected;
            if(selected||lit(x,y,span,row)) d.rect(x,y,span,row-1,selected?rgba(color,.15):0xffffff0c,4);
            d.text('0'+(i+1),x+9,y+row/2,10,selected?accent:muted);
            d.text(data.types[l.kind],x+36,y+row/2,12,selected?accent:ink);
            if (l.keyframes) d.text('◆  '+l.keyframes.length,w-38,y+row/2,10,accent,1);
            if (selected) d.circle(w-29,y+row/2,3,accent);
        }
        d.slider(3,x,46,span,row*data.layers.length);
        button(6,'切换类型',x,185+offsetY/2,half);
        button(7,'置顶',x+half+8,185+offsetY/2,half,data.selected!==data.layers.length-1);
        for (const [id,label,value,max,min,y] of [[1,'大小',layer.scale,1.75,.35,219+offsetY*.62],[2,'透明',layer.alpha,1,.1,250+offsetY*.72]]) {
            const length=span-90, a=x+37;
            const f=p.down && Math.abs(p.pressY-y)<11 && p.pressX>=a && p.pressX<=a+length?
                Math.max(0,Math.min(1,(p.x-a)/length)):(value-min)/(max-min);
            d.text(label,x,y,12,muted);
            d.rect(a,y-1.5,length,3,0xffffff29,2);
            d.rect(a,y-1.5,length*f,3,accent,2);
            d.circle(a+length*f,y,5,ink);
            d.text(Math.round((min+f*(max-min))*100)+'%',w-15,y,11,ink,1);
            if(!data.preview) d.slider(id,a,y-11,length,22);
        }
        d.line(x,270+offsetY*.8,w-15,270+offsetY*.8,0xffffff19);
        for(const [i,c] of data.colors.entries()) {
            const a=x+9+i*(span-96)/4;
            if(color===c) d.circle(a,292+offsetY*.88,11,ink);
            d.circle(a,292+offsetY*.88,9,dark);
            d.circle(a,292+offsetY*.88,8,rgba(c));
            d.hit(i+14,a-10,281+offsetY*.88,20,22);
        }
        button(12,'插件配色',w-86,292+offsetY*.88,71);
        button(8,'撤销',x,332+offsetY,half,data.undo);
        button(9,'重做',x+half+8,332+offsetY,half,data.redo);
        button(10,'重置',x,367+offsetY,half);
        button(13,'还原存档',x+half+8,367+offsetY,half,data.dirty);
        d.text(cut(data.notice||(data.dirty?'未保存':'已同步'),Math.max(2,Math.floor((span-75)/11))),x,407+offsetY,11,muted);
        button(11,'保存',w-82,407+offsetY,67,true,true);
    });
}
