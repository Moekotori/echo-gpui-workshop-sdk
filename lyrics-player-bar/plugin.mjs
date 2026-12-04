/** @param {import('../starter/echo-workshop').WorkshopContext} ctx */
export function activate({ playerBar }) {
    playerBar.registerLyricsLayout('edge', {
        title: 'Edge Lyrics Bar',
        items: [
            { type: 'like' },
            { type: 'spacer' },
            { type: 'previous' },
            { type: 'playPause' },
            { type: 'next' },
            { type: 'playbackMode' },
            { type: 'time' },
            { type: 'seek' },
            { type: 'spacer' },
            { type: 'queue' },
            { type: 'desktopLyrics' },
            { type: 'volumeSlider' },
        ],
        appearance: {
            height: 60,
            durationMs: 220,
            hideDelayMs: 280,
            background: 0x161c24f5,
            foreground: 0xf3f4f6,
            shadow: 0x000000,
            seek: { thickness: 3, thumbSize: 10, track: 0x465263, fill: 0x93c5fd },
            volume: { thickness: 3, thumbSize: 8, track: 0x465263, fill: 0xdbeafe },
        },
    });
    playerBar.registerLyricsLayout('centered', {
        title: 'Centered Lyrics Bar',
        groups: {
            left: [{ type: 'like' }],
            center: [
                { type: 'previous' },
                { type: 'playPause' },
                { type: 'next' },
                { type: 'playbackMode' },
                { type: 'time' },
                { type: 'seek' },
            ],
            right: [{ type: 'queue' }, { type: 'desktopLyrics' }, { type: 'volumeSlider' }],
        },
        appearance: {
            height: 60,
            colorSource: 'cover',
            volumeBehavior: 'hoverFocus',
            seek: { thickness: 3, thumbSize: 10 },
            volume: { thickness: 3, thumbSize: 8 },
        },
    });
}
