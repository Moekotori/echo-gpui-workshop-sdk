// A native style, with no frame loop or custom audio process in the plugin.
const id = 'studio';
const title = '浮光 · Studio';
const spacing = 0.125;
const center = 0.49;
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const hex = color => '#' + color.toString(16).padStart(6, '0').slice(-6);

// Clearly identified sample lines for the SDK's silent test track.
function sample(position) {
    const start = Math.max(0, Math.floor(position / 4) - 3);
    const words = ['灯火落在窗边', '列车沿着海岸线', '晚风吹散了云烟', '听见潮汐拥抱月光',
        '我们并肩走过长街', '把夏天收进行囊', '天亮之前再唱一遍'];
    return { kind: 'synced', lines: words.map((text, i) => ({
        text, timeMs: (start + i) * 4000, endMs: (start + i + 1) * 4000,
    })) };
}

export function registerStudio({ pages, playerBar, playback, artwork, lyrics }) {
    playerBar.registerLyricsLayout('studio-bar', {
        title, items: ['like', 'previous', 'playPause', 'next', 'seek', 'time', 'volumeSlider', 'queue', 'lyricsSettings']
            .map(type => ({ type })),
        appearance: { height: 64, colorSource: 'cover', seek: { thickness: 3, thumbSize: 10 } },
    });
    let track, stopClock, reset, hovered, preview, dragFrom, revision = 0;
    const seek = pages.registerAction('studio-seek', async ({ data, lyricsView, signal }) => {
        if (track?.sequence === data.sequence && track.canSeek && data.input.seconds !== null) {
            await playback.seekTrack(data.sequence, data.input.seconds);
        }
        preview = undefined;
        return open({ lyricsView, signal });
    });
    function browse(index) {
        const next = clamp(index, 0, track.timeline.lines.length - 1);
        if (next !== preview) { preview = next; pages.invalidate(id); }
        clearTimeout(reset);
        reset = setTimeout(() => { preview = undefined; pages.invalidate(id); }, 2200);
    }
    function onStageEvent(event) {
        if (!track || event.sequence !== track.sequence || event.surfaceId !== track.surface) return;
        const index = preview ?? track.index;
        switch (event.kind) {
            case 'measure':
                // Logical text bounds are available after layout, without another page load.
                track.metrics = event.text;
                break;
            case 'enter': hovered = event.hotspot; pages.invalidate(id); break;
            case 'leave':
                if (hovered === event.hotspot) { hovered = undefined; pages.invalidate(id); }
                break;
            case 'wheel':
                if (event.dy) browse(index - Math.sign(event.dy));
                break;
            case 'longPress': browse(track.index); break;
            case 'dragStart': dragFrom = index; break;
            case 'drag': case 'dragEnd':
                browse((dragFrom ?? index) - Math.round(event.dy / (track.height * spacing)));
                break;
        }
    }
    async function open({ lyricsView, signal }) {
        const version = revision;
        const { state, clock } = await playback.getTransport();
        signal?.throwIfAborted();
        const sequence = clock.trackSequence;
        if (sequence == null) return { title, description: '播放歌曲后展示歌词' };
        if (track?.sequence !== sequence) {
            const [{ document }, palette] = await Promise.all([
                lyrics.getCurrent({ sequence }), artwork.getPalette(sequence),
            ]);
            signal?.throwIfAborted();
            if (version !== revision) return { title };
            const original = lyrics.createTimeline(document);
            const demo = !original.lines.length;
            track = { sequence, demo, palette, timeline: demo ? lyrics.createTimeline(sample(clock.positionSeconds)) : original };
            hovered = preview = undefined;
        }
        const { timeline, palette, demo } = track;
        const { lines, offsetMs } = timeline;
        const height = clamp(Math.floor(lyricsView.height), 160, 1200);
        const size = clamp(Math.floor(Math.min(lyricsView.width / 20, height * 0.055)), 16, 68);
        const active = Math.max(0, timeline.indexAt(clock.positionSeconds));
        Object.assign(track, { index: active, height, surface: lyricsView.surfaceId, canSeek: state.canSeek });
        if (!stopClock) stopClock = playback.onClock(next => {
            if (track && track.sequence === next.trackSequence
                && Math.max(0, track.timeline.indexAt(next.positionSeconds)) !== track.index) {
                track.index = Math.max(0, track.timeline.indexAt(next.positionSeconds));
                if (preview === undefined) pages.invalidate(id);
            }
        });
        const index = preview ?? active;
        const ink = hex(lyricsView.appearance?.lyricsInk ?? 0xffffff);
        const accent = palette?.colors[0] ?? '#FFC995';
        const layers = [], hotspots = [];
        const caption = (text, y, fontSize) => layers.push({ draw: { type: 'text',
            x: 0.5, y, align: 'center', size: fontSize, minSize: 10, maxWidth: 0.78, weight: 'medium',
            ink, highlight: ink, runs: lyrics.stageRuns({ text }) } });
        if (height >= 520) {
            caption(state.title || title, Math.max(0.09, (lyricsView.safeArea?.top ?? 0) / height), 16);
            for (let i = 0; i < 13; i++) {
                const h = 0.008 + 0.014 * Math.abs(Math.cos(i * 0.82));
                layers.push({ draw: { type: 'shape', command: { type: 'rect',
                    x: 0.5 + (i - 6) * 0.005, y: 0.17 - h / 2, width: 0.002, height: h, color: i % 3 ? ink : accent } },
                    clip: [0.4, 0.14, 0.2, 0.06], loopMs: 2400,
                    keyframes: [{ atMs: 0, opacity: 0.55 }, { atMs: 1200, opacity: 1 }, { atMs: 2400, opacity: 0.55 }],
                    audio: { band: i / 12, scale: 0.9, lift: 0.008 } });
            }
        }
        for (let distance = -2; distance <= 2; distance++) {
            const i = index + distance, line = lines[i];
            if (!line) continue;
            const key = 'slot-' + (distance + 2);
            const over = key === hovered;
            const frames = preview === undefined
                ? timeline.scrollFrames(i, { spacing, inactiveOpacity: over ? 0.85 : 0.42, blur: over ? 0 : 0.8 })
                : [{ atMs: 0, y: distance * spacing, scale: distance ? 0.88 : 1, opacity: distance && !over ? 0.48 : 1 }];
            layers.push({ draw: { type: 'text', x: 0.5, y: center, align: 'center', size,
                weight: 'semibold', wordLift: 3, wordGlow: 0.65, maxWidth: 0.84, minSize: 14, maxLines: 2, lineHeight: 1.1, measure: key,
                ink: distance || over ? ink : '#A7ACB3', highlight: ink, runs: lyrics.stageRuns(line).slice(0, 128) },
                keyframes: frames });
            hotspots.push({ id: key, rect: [0.08, center + distance * spacing - 0.03, 0.84, spacing],
                gestures: { hover: true, wheel: true, drag: true, longPress: true },
                action: { label: line.text.slice(0, 48), method: seek, input: { seconds: timeline.seekSeconds(i) } } });
        }
        if (height >= 320) caption(demo ? '示例歌词  /  STUDIO' : lines[index]?.translation || state.artist || title, 0.91, 15);
        return { title, layout: { body: { type: 'lyricsStage', id: 'verses', height, sequence,
            offsetMs, layers, hotspots, contextMenu: [
                { kind: 'action', label: '播放队列', method: 'lyricsView.openQueue' },
                { kind: 'action', label: '歌词设置', method: 'lyricsView.openSettings' },
                { kind: 'action', label: '切换样式', method: 'lyricsView.openStyles' },
            ] } } };
    }
    pages.register(id, { title, presentation: 'lyrics-view', lyricsStyle: true, lyricsControls: 'studio-bar',
        lyricsBackdrop: 'coverMonet', fullBleed: { background: '#16191F' }, onStageEvent }, open);
    const stop = lyrics.onChanged(() => { revision++; track = undefined; pages.invalidate(id); });
    const transport = playback.onTransportChanged(() => pages.invalidate(id));
    return () => { stop(); transport(); stopClock?.(); clearTimeout(reset); };
}
