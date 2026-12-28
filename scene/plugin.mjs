import { composeScene, keyframes, envelope, randomStream } from './kit.mjs';

const stageScript = composeScene(orbital, { keyframes, envelope, randomStream });

// Node owns the page, asynchronous queries and user actions. The scene function
// is self-contained and runs in a separate JS context on the native host.
export function activate({ pages, playback, artwork, lyrics }) {
    const title = '星轨 · Orbital';
    let alternate = false;
    const swap = pages.registerAction('palette', request => {
        alternate = !alternate;
        return open(request);
    });
    const control = pages.registerAction('transport', async request => {
        await playback.control({ action: request.data });
        return open(request);
    });
    const seek = pages.registerAction('seek', async request => {
        const { input, x } = request.data;
        if (Number.isFinite(x)) await playback.seekTrack(input.sequence, input.duration * x);
        return open(request);
    });
    playback.onTrackChanged(() => pages.invalidate());
    lyrics.onChanged(() => pages.invalidate());
    artwork.onCurrentChanged(() => pages.invalidate());
    async function open({ lyricsView, signal, windowId }) {
        const [track, transport] = await Promise.all([
            playback.getCurrentTrack(), playback.getTransport().catch(() => null)
        ]);
        const sequence = track?.sequence;
        const [art, text] = track ? await Promise.all([
            artwork.current(sequence).catch(() => null),
            lyrics.getCurrent({ sequence }).catch(() => null),
        ]) : [];
        signal?.throwIfAborted();
        const timeline = text?.document ? lyrics.createTimeline(text.document) : null;
        const lines = (timeline?.lines ?? []).slice(0, 600).map(line =>
            [line.timeMs - timeline.offsetMs, line.text.slice(0, 72)]);
        const ready = !!track && transport?.clock.trackSequence === sequence;
        const duration = ready ? transport.clock.durationSeconds : 0;
        const state = ready ? transport.state : {};
        const controls = { duration, canSeek: !!state.canSeek, canToggle: !!state.canToggle,
            canPrevious: !!state.canPrevious, canNext: !!state.canNext, alternate };
        const deck = { type:'scene', key:'deck', height:84, script:deckScene.toString(),
            data:controls, actions:[
                { method: seek, label:'跳转进度', input:{ sequence: sequence ?? 0, duration } },
                ...['previous','toggle','next'].map((input,i) => ({
                    method:control, input, label:['上一首','播放或暂停','下一首'][i]
                }))
            ] };
        const stage = { type:'scene', key:'orbit',
            height:Math.min(2160, Math.max(120, Math.floor(lyricsView?.height || (windowId ? 336 : 440)))),
            script:stageScript, audio:true, images:['jacket'],
            data:{ title:track?.title || 'Orbital', artist:track?.artist || '星轨', lines,
                sequence:sequence ?? 0, alternate, lyricsStage:!!lyricsView, cover:!!art },
            actions:[{ method:swap, label:'切换配色' }] };
        return { title, layout: {
            images: art ? { jacket: art.dataUrl } : {},
            body: lyricsView ? stage : { type:'column', style:{gap:8}, children:[stage, deck] },
        } };
    }
    pages.register('orbit', { title }, open);
    pages.register('orbit-window', { title:'星轨 · 独立播放器', window:{ width:720, height:530 } }, open);
    pages.register('orbit-lyrics', { title, presentation: 'lyrics-view', lyricsStyle: true }, open);
}

function orbital(scene, { keyframes, envelope, randomStream }) {
    const { draw: d } = scene;
    const { sin, cos, min, max } = Math;
    const random = randomStream(2026);
    const glow = keyframes([[0,.94],[1.6,1],[3.1,.96]], 'pingpong');
    const low = envelope();
    const tiltSpring = scene.spring(0, 1.55);
    const ink = 0xfff6eaff;
    const stars = Array.from({ length: 180 }, () => [random(), random(), random()]);
    let spin = 0, wave = false, line = -1;
    scene.onData(() => { line = -1; });
    scene.onUpdate(({ data, width:w, height:h, dt, time:t, audio, pointer:p, position, sequence, playing }) => {
        const cool = data.alternate;
        const accent = cool ? 0x86efdfff : 0xffad75ff;
        const dim = cool ? 0x8bc6daff : 0xffc3a6ff;
        const wide = w > h * 1.38, r = min(w * (wide ? .155 : .22), h * (wide ? .285 : .2));
        const x = w * (wide ? .705 : .5), y = h * (wide ? .49 : .388);
        const margin = min(44, w*.058, h*.1);
        const inside = p.inside && Math.hypot(p.x-x,p.y-y) < r*1.7;
        if (p.clicks && inside) wave = !wave;
        const target = p.inside ? (p.y/h-.5)*.65 : 0;
        const tilt = tiltSpring.step(target, dt);
        spin += dt * ((playing ? .48 : .12) + (inside && p.down ? 3 : 0));
        const a = r * (.85 + low(audio.bass,dt)*.18);
        d.gradient(0,0,w,h,0x10142bff,cool ? 0x114c60ff : 0x692f4aff,118,18);
        for (const [u,v,b] of stars) {
            d.circle(8+(w-16)*u,8+(h-16)*v,.42+b*.8,0xffefde00+Math.floor(50+110*b));
        }
        const breath = glow(t);
        for (let i=36;i>0;i--) d.circle(x,y,a*(1+i/33*breath),cool ? 0x45ffcf04 : 0xff864604);
        // Draw the far and near particles on opposite sides of the artwork.
        function rings(near) {
            for (let i=0;i<520;i++) {
                const angle = i*2.39996 + spin*(.55+i%7*.038);
                const sn = sin(angle);
                if ((sn>0)!==near) continue;
                const band = audio.bins[i%audio.bins.length] || 0;
                const radius = a*(1.19 + i%47*.02 + band*.55);
                const dx = radius*cos(angle);
                const dy = radius*sn*(wave ? .56 : .28) - dx*(.31+tilt);
                d.circle(x+dx,y+dy+(wave ? 8*sin(angle*7+t) : 0),
                    (.48 + i%5*.26 + band*2)*(inside ? 1.35 : 1), i%6 ? (i%3 ? accent : dim) : ink);
            }
        }
        rings(false);
        if (data.lyricsStage) {
            d.gradient(x-a,y-a,2*a,2*a,cool ? 0xb6fff4ff : 0xffdc8bff,cool ? 0x257eacff : 0xfb565eff,145,a);
            d.circle(x,y,a*.94,0x141124ff);
            for (let i=0;i<14;i++) {
                d.circle(x,y,a*(.92-i*.038),i%2 ? 0x1a142aff : 0x292139ff);
            }
            if (data.cover && data.sequence === sequence) d.image(0,x-a*.65,y-a*.65,a*1.3,a*1.3,1,true,spin);
            else {
                d.gradient(x-a*.52,y-a*.52,a*1.04,a*1.04,accent,cool ? 0x308bafff : 0xea4965ff,155,a*.52);
                d.circle(x+cos(spin)*a*.32,y+sin(spin)*a*.32,a*.065,ink);
                d.circle(x,y,a*.078,0x24152fff);
            }
        } else {
            const half=a*.74;
            d.gradient(x-half-3,y-half-3,2*half+6,2*half+6,accent,dim,145,5);
            if (data.cover && data.sequence===sequence) d.image(0,x-half,y-half,2*half,2*half,1,false,0);
            else d.text('♪',x,y,half*.84,ink,.5,true);
        }
        rings(true);
        const align = wide ? 0 : .5, left = wide ? margin : w*.5, base = h*(wide ? .47 : .727);
        const limit = wide ? w*.39 : w*.9;
        const fit = (str,scale) => min(scale,limit/max(1,Array.from(str).reduce((n,c)=>n+(c.charCodeAt(0)>255 ? 1 : .59),0)));
        d.text('O R B I T A L    /    0 1',margin,margin,12,dim,0,true);
        d.text(data.title,left,base,fit(data.title, min(58,w*.082)),ink,align,true);
        d.text(data.artist,left,base+min(50,h*.091),min(20,h*.04),dim,align);
        const ms = position*1000, lyrics = data.lines;
        while (line>=0 && lyrics[line][0]>ms) line--;
        while (line+1<lyrics.length && lyrics[line+1][0]<=ms) line++;
        const subtitle = line>=0 && data.sequence===sequence ? lyrics[line][1] : data.lyricsStage ? '点击唱片切换轨道，按住加速' : '点击封面切换轨道，按住加速';
        d.text(subtitle,left,base+min(95,h*.175),fit(subtitle,16),0xfff8ebdd,align);
        const bx=w-margin-82, by=margin-15;
        d.rect(bx,by,82,30,0x10122ad0,15);
        d.circle(bx+16,by+15,4,accent);
        d.text('换配色',bx+29,by+15,12,ink);
        d.hit(0,bx,by,82,30);
    });
}

// A second independent surface. Only a real pointer release sends a seek.
function deckScene(scene) {
    const time = value => Math.floor(value/60) + ':' + String(Math.floor(value%60)).padStart(2,'0');
    scene.onUpdate(({ draw:d, data, width:w, height:h, pointer:p, position, playing }) => {
        const accent = data.alternate ? 0x86efdfff : 0xffb383ff;
        const ink = 0xfff6eaff, y = h/2;
        const compact = w<520;
        const x = compact ? 130 : 235, end = w-(compact ? 20 : 82);
        d.gradient(0,0,w,h,0x17192fff,data.alternate ? 0x133549ff : 0x402239ff,105,16);
        function arrow(x, sign, enabled, id) {
            const color = enabled ? ink : 0xffffff60;
            d.path(color,0,b=>{
                b.moveTo(x+sign*5,y);
                b.lineTo(x-sign*5,y-7);
                b.lineTo(x-sign*5,y+7);
                b.close();
            });
            d.rect(x+sign*7-1,y-7,2,14,color,1);
            if (enabled) d.hit(id,x-16,y-18,32,36);
        }
        const center = compact ? 63 : 89;
        arrow(center-(compact ? 39 : 48),-1,data.canPrevious,1);
        arrow(center+(compact ? 39 : 48),1,data.canNext,3);
        d.circle(center,y,21,data.canToggle ? accent : 0x888899ff);
        if (playing) {
            for (const x of [center-6,center+2]) d.rect(x,y-7,4,14,0x141629ff,1);
        } else d.path(0x141629ff,0,b=>{
            b.moveTo(center-4,y-8); b.lineTo(center+8,y); b.lineTo(center-4,y+8); b.close();
        });
        if (data.canToggle) d.hit(2,center-21,y-21,42,42);
        if (end<=x) return;
        const span = end-x;
        const dragging = data.canSeek && p.down && p.pressX>=x && p.pressX<=end && Math.abs(p.pressY-y)<=20;
        const fraction = Math.max(0,Math.min(1,dragging ? (p.x-x)/span : position/(data.duration||1)));
        if (!compact) {
            d.text(time(fraction*data.duration),x-18,y,13,ink,1);
            d.text(time(data.duration),end+18,y,13,0xf0eaffbc);
        }
        d.rect(x,y-2,span,4,0xffffff30,2);
        d.clip(x,y-6,fraction*span,12,()=>d.rect(x,y-2,span,4,accent,2));
        d.circle(x+span*fraction,y,dragging ? 8 : 5,accent);
        if (data.canSeek && data.duration>0) d.slider(0,x,y-20,span,40);
    });
}
