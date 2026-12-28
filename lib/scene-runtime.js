((setup, data, submit, measure) => {
    "use strict";
    let callback, onFrame, onData, previous, clicks = 0, opacity = 1;
    let lastX, lastY, pressX = 0, pressY = 0, pathOpen = false;
    const path = {
        moveTo(x,y) { emit(5,x,y,0,0,0,0,0,0) },
        lineTo(x,y) { emit(6,x,y,0,0,0,0,0,0) },
        quadraticTo(cx,cy,x,y) { emit(7,x,y,cx,cy,0,0,0,0) },
        cubicTo(cx,cy,cx2,cy2,x,y) { emit(8,x,y,cx,cy,cx2,cy2,0,0) },
        close() { emit(9,0,0,0,0,0,0,0,0) }
    };
    // Accumulate numeric commands, crossing the native boundary only for a
    // full batch or text. Keep the typed buffer for the lifetime of the scene.
    const batch = new Float64Array(9 * 256);
    let used = 0;
    function flush(text = "") {
        if (used) submit(batch, used, text);
        used = 0;
    }
    function fade(color) {
        return ((color & 0xffffff00) | Math.round((color & 255) * opacity)) >>> 0;
    }
    function emit(op,x,y,w,h,a,b,color,end,text) {
        if (opacity !== 1) {
            if (op === 0 || op === 1 || op === 2 || op === 10 || op === 16) color = fade(color);
            if (op === 0 || op === 16) end = fade(end);
            if (op === 3 || op === 14) a *= opacity;
        }
        batch[used++] = op;
        batch[used++] = x;
        batch[used++] = y;
        batch[used++] = w;
        batch[used++] = h;
        batch[used++] = a;
        batch[used++] = b;
        batch[used++] = color;
        batch[used++] = end;
        if (op === 2 || used === batch.length) flush(text);
    }
    const draw = {
        // Colors are unsigned 0xRRGGBBAA. The VM sends no pixels or JSON per frame.
        channel(index,x,y=0,z=0,w=0) {
            if (!Number.isInteger(index) || index<0 || index>3) throw Error("Channel index 0..3");
            emit(15,x,y,z,w,0,0,index,0);
        },
        rect(x,y,w,h,color,r=0) { emit(0,x,y,w,h,r,0,color,color,"") },
        gradient(x,y,w,h,from,to,angle=0,r=0) { emit(0,x,y,w,h,r,angle,from,to,"") },
        circle(x,y,r,color) { draw.rect(x-r,y-r,r*2,r*2,color,r) },
        line(x,y,x2,y2,color,width=1) { emit(1,x,y,x2,y2,width,0,color,0,"") },
        measureText(text,size,bold=false) {
            size = Math.max(6, Math.min(192, size));
            return { width:measure(String(text),size,!!bold), height:size*1.2 };
        },
        text(text,x,y,size,color,align=0,bold=false,effects) {
            if (effects) {
                const { stroke, shadow } = effects;
                emit(16,shadow?.x??0,shadow?.y??0,0,0,stroke?.width??0,0,stroke?.color??0,shadow?.color??0);
            }
            emit(2,x,y,+bold,0,size,align,color,0,String(text))
        },
        layer(alpha,paint) {
            if (!Number.isFinite(alpha)) throw Error("Invalid opacity");
            const previous = opacity;
            opacity *= Math.max(0, Math.min(1, alpha));
            try { paint() } finally { opacity = previous }
        },
        image(index,x,y,w,h,opacity=1,circle=false,angle=0) {
            emit(3,x,y,w,h,opacity,angle,index,+circle,"")
        },
        hit(index,x,y,w,h) { emit(4,x,y,w,h,0,0,index,0) },
        slider(index,x,y,w,h) { emit(4,x,y,w,h,1,0,index,0) },
        path(color,width,trace) {
            if (pathOpen) throw Error("Nested path");
            pathOpen = true;
            try { trace(path) } finally {
                pathOpen = false;
                emit(10,0,0,0,0,width,0,color,0);
            }
        },
        clip(x,y,w,h,paint) {
            emit(11,x,y,w,h,0,0,0,0);
            try { paint() } finally { emit(12,0,0,0,0,0,0,0,0) }
        },
        sprite(index,x,y,w,h,u=0,v=0,uw=1,vh=1,angle=0,opacity=1,tint=0xffffff,additive=false) {
            emit(13,u,v,uw,vh,0,0,tint,+additive);
            emit(14,x,y,w,h,opacity,angle,index,0);
        }
    };
    // Groups transform child anchors. Custom painters get the same transform
    // and its inverse, so their interactive regions follow the artwork.
    function group(parent, paint) {
        const children = new Set();
        const node = {
            x:0, y:0, rotation:0, scale:1, opacity:1, visible:true,
            add(fn) { return group(children, fn) },
            remove() { parent.delete(node) },
            render(frame, x, y, angle, scale, alpha) {
                if (!node.visible) return;
                const c = Math.cos(angle), s = Math.sin(angle);
                const ox = x + (node.x*c - node.y*s)*scale;
                const oy = y + (node.x*s + node.y*c)*scale;
                const size = scale*node.scale, rotation = angle+node.rotation;
                const opacity = alpha*node.opacity;
                if (!(size>0 && opacity>0)) return;
                if (paint) {
                    const dx = (frame.pointer.x-ox)/size, dy = (frame.pointer.y-oy)/size;
                    const sn = Math.sin(rotation), cs = Math.cos(rotation);
                    paint(frame, { x:ox, y:oy, rotation, scale:size, opacity,
                        pointerX:dx*cs+dy*sn, pointerY:dy*cs-dx*sn });
                }
                for (const child of children) child.render(frame,ox,oy,rotation,size,opacity);
            }
        };
        parent.add(node);
        return node;
    }
    const roots = new Set();
    const scene = {
        data, draw,
        onUpdate(fn) { callback = fn },
        onFrame(fn) { onFrame = fn },
        onData(fn) { onData = fn },
        // Exact critically damped solution stays stable across dropped frames.
        spring(initial, frequency=3) {
            let value = initial, velocity = 0;
            const omega = 2*Math.PI*Math.max(.01, frequency);
            return {
                get value() { return value },
                reset(next=initial) { value=next; velocity=0; return next },
                step(target, dt) {
                    const error=value-target, k=velocity+omega*error;
                    const decay=Math.exp(-omega*dt);
                    velocity=(velocity-omega*k*dt)*decay;
                    return value=target+(error+k*dt)*decay;
                }
            };
        },
        group(paint) { return group(roots, paint) },
        image(index, parent) {
            const paint = (_, t) => {
                const w = node.width*t.scale, h = node.height*t.scale;
                draw.image(index,t.x-w/2,t.y-h/2,w,h,t.opacity,node.mask==="circle",t.rotation);
            };
            const node = parent ? parent.add(paint) : scene.group(paint);
            return Object.assign(node, { width:100, height:100, mask:"rect" });
        }
    };
    const names = ["","left","right","up","down","confirm","back","space","menu","pageUp","pageDown"];
    setup(scene);
    if (typeof callback !== "function") throw Error("Register scene.onUpdate(fn)");
    return (width,height,time,position,sequence,playing,reducedMotion,x,y,down,total,bins,gesture,changed,next,events=[],pinch=0,touch=false,focused=false,mv=null) => {
        if (changed) {
            const old = data;
            scene.data = data = next;
            if (onData?.(data, old)?.then) throw Error("Scene callbacks must be synchronous");
        }
        const dt = Math.max(0, Math.min(.1,time - (previous ?? time)));
        previous = time;
        const [pressed,px,py,released,releaseX,releaseY,wheelX,wheelY] = gesture;
        if (pressed) { pressX=px; pressY=py }
        const pointer = { x,y,down,inside:x>=0 && y>=0 && x<width && y<height, clicks:(total-clicks)>>>0,
            pressed:!!pressed, released:!!released, pressX,pressY,releaseX,releaseY,
            dx:x-(lastX??x), dy:y-(lastY??y), wheelX,wheelY };
        lastX=x; lastY=y;
        clicks = total;
        let bass = 0, mid = 0, treble = 0;
        const low = Math.ceil(bins.length/8);
        for(let i=0;i<low;i++) bass += bins[i]/low;
        const split = Math.ceil(bins.length/2);
        for(let i=low;i<split;i++) mid += bins[i]/(split-low);
        for(let i=split;i<bins.length;i++) treble += bins[i]/(bins.length-split);
        const frame = { width,height,time,dt,position,sequence,playing,reducedMotion,mv,
            input:{focused,pinch,touch,events:events.map(id=>({
                device:id>=32?"gamepad":"keyboard", key:names[id&15], down:(id&16)===0
            }))},
            pointer,audio:{ bins,bass,mid,treble },draw,data };
        if (mv && playing && onFrame?.(frame)?.then) throw Error("Scene callbacks must be synchronous");
        const result = callback(frame);
        for (const root of roots) root.render(frame,0,0,0,1,1);
        flush();
        if (result?.then) throw Error("Scene callbacks must be synchronous");
    };
})
