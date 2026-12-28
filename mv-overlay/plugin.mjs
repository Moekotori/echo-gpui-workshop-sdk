// @ts-check
// Copy registerOverlay and paintComments into the plugin that owns the MV provider.
// This standalone fixture has no provider, network requests, clock or timers.
/** @typedef {import('../starter/echo-workshop.js').WorkshopContext} WorkshopContext */
/** @typedef {import('../starter/echo-workshop.js').WorkshopPage} WorkshopPage */
/** @typedef {import('../starter/echo-workshop.js').MvPlayback} MvPlayback */
/** @typedef {{line:string, lane:number, start:number, ink:number, bubble:boolean}} Comment */
/** @typedef {{size:number, opacity:number, offset:number, avoid:boolean}} Style */
/** @typedef {{rows:Comment[], style:Style, handles:boolean}} CommentWindow */

/** @param {import('../starter/echo-workshop.js').WorkshopScene<CommentWindow>} scene */
function paintComments(scene) {
    const effects = { stroke: { width: 1, color: 0x071324a0 }, shadow: { x: 0, y: 2, color: 0x00000080 } };
    const { draw } = scene;
    // onFrame advances only during playback. onUpdate also paints a single still
    // after a paused seek or resize, so derive positions from absolute video time.
    let time = 0;
    scene.onFrame(({mv}) => { time = mv.currentTime; });
    scene.onUpdate(({width, height, mv, position, data}) => {
        if (!mv?.playing) time = mv?.currentTime ?? position;
        const {style, rows, handles} = data;
        const now = time + style.offset / 1000;
        const size = Math.max(10, Math.min(style.size, width / 26, height / 10));
        const reserved = mv && style.avoid ? Object.values(mv.avoid) : [];
        draw.clip(0, 0, width, height, () => draw.layer(style.opacity / 100, () => {
            for (const {line, lane, start, ink, bubble} of rows) {
                const t = (now - start) / 12;
                if (t < 0 || t >= 1) continue;
                const y = (lane + 0.55) * height / 6;
                // Each lane uses the wider free side of an intersecting box.
                let left = 0, right = width;
                for (const box of reserved) {
                    if (!box || !mv) continue;
                    const [x0, y0, w, h] = box;
                    const x = x0 - mv.x, top = y0 - mv.y;
                    if (y + size < top || y - size > top + h || x >= right || x + w <= left) continue;
                    if (x - left > right - x - w) right = x - 8;
                    else left = x + w + 8;
                }
                const span = right - left;
                if (span < size * 4) continue;
                const {width: advance, height: lineHeight} = draw.measureText(line, size, true);
                const x = right - t * (span + advance + size) + size / 2;
                draw.clip(left, 0, span, height, () => {
                    if (bubble) draw.rect(x-size/2, y-lineHeight*.7, advance+size, lineHeight*1.4, 0x10192f88, size);
                    draw.text(line, x, y, size, ink, 0, true, effects);
                });
            }
        }));
        // Optional visual hints for the host's default grips. These draw no new
        // hit regions. Empty space still passes through to the video.
        if (!handles || !mv || mv.locked) return;
        const corner = Math.min(16, width / 4, height / 4);
        if (corner >= 4) {
            for (const x of [0, width - corner]) {
                for (const y of [0, height - corner]) {
                    const hx = x === 0 ? 0 : width - 4, hy = y === 0 ? 0 : height - 4;
                    draw.rect(x, hy, corner, 4, 0x10192fb0, 2);
                    draw.rect(hx, y, 4, corner, 0x10192fb0, 2);
                    draw.rect(x+1, hy+1, corner-2, 2, 0xffffffff, 1);
                    draw.rect(hx+1, y+1, 2, corner-2, 0xffffffff, 1);
                }
            }
        }
        const w = Math.min(100, width / 2), h = Math.min(22, height / 2);
        const x = (width - w) / 2, y = Math.min(44, height / 4);
        draw.rect(x, y, w, h, 0x10192fdf, h/2);
        if (w >= 72 && h >= 18) {
            draw.text('按住移动', width/2, y+h/2, 12, 0xffffffff, .5, true);
        } else {
            draw.rect(x+w/4, y+h*.4, w/2, h*.2, 0xffffffff, 1);
        }
    });
}

/** @param {WorkshopContext} ctx */
export async function registerOverlay(ctx) {
    const comments = [
        { line: '前排集合！', lane: 0, start: 3.2, ink: 0xffffffff, bubble: false },
        { line: '这个转场好漂亮', lane: 0, start: 9.1, ink: 0xffe1a1ff, bubble: false },
        { line: '好喜欢这里的光', lane: 1, start: 6.3, ink: 0xffffffff, bubble: true },
        { line: '终于等到这一段', lane: 2, start: 2, ink: 0x9deaffff, bubble: false },
        { line: '耳机党狂喜', lane: 2, start: 8, ink: 0xffffffff, bubble: false },
        { line: '一起去看海吧', lane: 3, start: 4.7, ink: 0xffc1d6ff, bubble: false },
        { line: '这一帧可以做壁纸了', lane: 4, start: 7.2, ink: 0xffffffff, bubble: false },
        { line: '再看一遍！', lane: 5, start: 9.3, ink: 0xb8ffeaff, bubble: true },
    ];
    const defaults = {size: 26, opacity: 96, offset: 0, avoid: true};
    // Layout hints start off on each activation and never enter saved style.
    let handles = false;
    const saved = await ctx.storage.get('comment-style');
    let style = {...defaults};
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
        if (typeof saved.size === 'number') style.size = Math.min(40, Math.max(14, saved.size));
        if (typeof saved.opacity === 'number') style.opacity = Math.min(100, Math.max(20, saved.opacity));
        if (typeof saved.offset === 'number') style.offset = Math.min(5000, Math.max(-5000, saved.offset));
        if (typeof saved.avoid === 'boolean') style.avoid = saved.avoid;
    }

    // Simulate a time index. Replace this with a range query on your own cache.
    // Include comments already on screen and provide enough look-ahead to load early.
    /** @param {number} seconds @returns {CommentWindow} */
    function dataAt(seconds) {
        const base = Math.floor((seconds + style.offset / 1000) / 12) * 12;
        const rows = [-12, 0, 12].flatMap(delta => comments.map(c => ({...c, start: base + delta + c.start})));
        return {rows, style, handles};
    }

    /** @param {Readonly<MvPlayback> | null} playback */
    async function publish(playback) {
        if (!playback?.sourceId || playback.seeking) return;
        const {sourceId, seekRevision, currentTime} = playback;
        await ctx.mv.setOverlayData({sourceId, seekRevision, data: dataAt(currentTime), requestAt: currentTime + 8});
    }
    ctx.mv.onPlayback(({type, playback}) => {
        if (['sourceChanged', 'seeked', 'timeChanged', 'overlayDataNeeded'].includes(type)) {
            return publish(playback);
        }
    });
    ctx.pages.register('comments', {title: 'MV 弹幕', presentation: 'mv-overlay'}, ({mvPlayback}) => ({
        title: 'MV 弹幕',
        overlay: {
            mode: 'transparent', sourceId: mvPlayback?.sourceId ?? undefined,
            rect: {x: .05, y: .12, w: .90, h: .46, unit: 'fraction'},
            placementKey: 'comments-v1',
        },
        layout: {body: {
            type: 'scene', key: 'comments', height: 320, maxFps: 0,
            script: paintComments.toString(), data: dataAt(mvPlayback?.currentTime ?? 8),
        }},
    }));

    const method = ctx.pages.registerAction('commentStyle', async ({fields, data}) => {
        handles = data !== 'reset' && fields.handles === 'true';
        style = data === 'reset' ? {...defaults} : {
            size: Number(fields.size), opacity: Number(fields.opacity),
            offset: Number(fields.offset), avoid: fields.avoid === 'true',
        };
        await Promise.all([ctx.storage.set('comment-style', style), ctx.mv.getPlayback().then(publish)]);
        return controls();
    });
    /** @returns {WorkshopPage} */
    function controls() {
        const commit = {method};
        return {
            title: '弹幕设置',
            fields: [
                {id:'size', label:'字号', value:String(style.size), control:{kind:'range', min:14, max:40, step:1, unit:'px', commit}},
                {id:'opacity', label:'不透明度', value:String(style.opacity), control:{kind:'range', min:20, max:100, step:1, unit:'%', commit}},
                {id:'offset', label:'时间微调', value:String(style.offset), control:{kind:'range', min:-5000, max:5000, step:100, unit:'ms', commit}},
                {id:'avoid', label:'避开歌词和播放栏', value:String(style.avoid), control:{kind:'toggle', commit}},
                {id:'handles', label:'显示调节手柄', value:String(handles), control:{kind:'toggle', commit}},
            ],
            layout: {body: {type:'column', style:{padding:16, gap:12}, children:[
                {type:'text', text:'弹幕设置', role:'heading'},
                {type:'field', id:'size', compact:true},
                {type:'field', id:'opacity', compact:true},
                {type:'field', id:'offset', compact:true},
                {type:'field', id:'avoid', compact:true},
                {type:'field', id:'handles', compact:true},
                {type:'button', appearance:'quiet', size:'small', action:{method, input:'reset', label:'恢复默认'}},
            ]}},
        };
    }
    ctx.pages.register('comment-tools', {title:'弹幕设置', presentation:'mv-controls'}, controls);
}

export function activate(/** @type {WorkshopContext} */ ctx) {
    return registerOverlay(ctx);
}
