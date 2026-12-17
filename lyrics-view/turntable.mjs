// The entire lyrics column is a host component. No document fetch, clock
// listener, manual scroll calculations, album image transfer or frame loop.
export function registerTurntable({ pages, playback, lyrics }) {
    const id = 'turntable';
    const title = '唱片室 · Turntable';
    const ink = '#FFF3D9';
    const accent = '#F7BA75';
    const jump = pages.registerAction('turntable-jump', async ({ data, lyricsView, signal }) => {
        const { left, width, duration } = data.input;
        const fraction = Math.max(0, Math.min(1, (data.x - left) / width));
        await playback.seekTrack(data.sequence, duration * fraction);
        return open({ lyricsView, signal });
    });

    async function open({ lyricsView: viewport, signal }) {
        const { state, clock } = await playback.getTransport();
        signal?.throwIfAborted();
        const sequence = clock.trackSequence;
        if (sequence === null) return { title, description: '播放歌曲后展示歌词' };
        const width = Math.max(1, viewport.width);
        const height = Math.max(32, Math.min(1200, Math.floor(viewport.height)));
        const total = Math.max(1, viewport.height + viewport.insetTop + viewport.insetBottom);
        const compact = width < 780 || height < 370;
        const cx = compact ? 0.5 : 0.265;
        const cy = 0.408;
        const diameter = Math.min(width * 0.33, height * 0.53);
        const layers = [], hotspots = [];
        function wash(rect, from, to, opacity, radius = 0, angle = 135) {
            layers.push({ draw: { type: 'gradient', rect, from, to, radius: Math.min(radius, rect[2] * width * 0.5, rect[3] * height * 0.5), angle,
                fromOpacity: opacity, toOpacity: opacity } });
        }
        function disc(fraction) {
            const w = diameter * fraction / width, h = diameter * fraction / height;
            return [cx - w / 2, cy - h / 2, w, h];
        }
        function caption(text, y, size, color, weight) {
            layers.push({ draw: { type: 'text', x: cx, y, size, minSize: 12, maxWidth: compact ? 0.8 : 0.38,
                ink: color, highlight: color, weight, align: 'center', runs: lyrics.stageRuns({ text }) } });
        }

        layers.push({ draw: { type: 'gradient', rect: [0, 0, 1, 1], from: '#110F19', to: '#110F19',
            angle: 180, fromOpacity: 0.65, toOpacity: 0 } });
        if (!compact) {
            // Concentric grooves and a center-cropped native album texture.
            wash(disc(1.04), '#FFD099', '#5F3F38', 0.82, diameter);
            wash(disc(1.026), '#32272A', '#080A11', 1, diameter);
            for (let ring = 0; ring < 7; ring++) {
                wash(disc(0.988 - ring * 0.029), '#49414A', '#16151B', 1, diameter);
                wash(disc(0.981 - ring * 0.029), '#211F27', '#0F0C15', 1, diameter);
            }
            layers.push({ draw: { type: 'cover', rect: disc(0.79), circle: true, hole: 0.027, rpm: 3.5 } });
            wash(disc(0.032), '#FFF3CC', '#B66F41', 1, diameter);
            layers.push({ draw: { type: 'spectrum', rect: [cx - 0.095, 0.71, 0.19, 0.055],
                bars: 48, ink: accent, endInk: ink, floor: 0.09, gain: 1.7, mirror: true } });
            caption(state.title || title, 0.793, Math.min(34, Math.round(width / 38)), ink, 'semibold');
            caption(state.artist || 'ECHO', 0.88, 17, accent, 'medium');
            hotspots.push({ id: 'queue', rect: [0.08, 0.78, 0.37, 0.15],
                action: { label: '播放队列', method: 'lyricsView.openQueue' } });
        } else if (height > 300) {
            caption(state.title || title, 0.13, 19, ink, 'semibold');
        }
        const left = compact ? 0.1 : 0.53;
        const span = compact ? 0.8 : 0.39;
        if (clock.durationSeconds > 0) {
            layers.push({ draw: { type: 'progress', rect: [left, 0.905, span, 3 / height],
                ink: accent, track: '#70615C', thumb: 9, endMs: Math.min(0xffffffff, Math.max(1, Math.round(clock.durationSeconds * 1000))) } });
            if (state.canSeek) hotspots.push({ id: 'seek', rect: [left, 0.87, span, 0.09],
                action: { method: jump, label: '跳转到此处', input: { left, width: span, duration: clock.durationSeconds } } });
        }
        const top = Math.max(viewport.safeArea?.top ?? 48, height * (compact ? 0.24 : 0.12));
        const lyricsReader = { rect: [left, top / total, span, (height * 0.84 - top) / total],
            align: compact ? 'center' : 'left', size: Math.max(19, Math.min(34, Math.round(width / 44))),
            ink, contextOpacity: 0.48, rowHeight: Math.max(56, Math.round(height * 0.135)) };
        return { title, layout: {
            ...(height * 0.84 > top + 30 ? { lyricsReader } : {}),
            body: { type: 'lyricsStage', height, sequence, layers, hotspots,
                dragRegions: compact ? [] : [[0.055, 0.12, 0.415, 0.6]],
                contextMenu: [
                    { kind: 'action', label: '歌词设置', method: 'lyricsView.openSettings' },
                    { kind: 'action', label: '切换样式', method: 'lyricsView.openStyles' },
                ] },
        } };
    }
    pages.register(id, { title, presentation: 'lyrics-view', lyricsStyle: true,
        lyricsControls: 'studio-bar', lyricsBackdrop: 'coverMonet', fullBleed: { background: '#15131B' } }, open);
    return playback.onTransportChanged(() => pages.invalidate(id));
}
