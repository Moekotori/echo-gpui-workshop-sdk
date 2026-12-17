// An offline fixture. A network provider can map the same offsets to its media segments.
function tone(rate) {
    const size = 44 + rate * 2 * 5;
    const header = Buffer.alloc(44);
    header.write('RIFF');
    header.writeUInt32LE(size - 8, 4);
    header.write('WAVEfmt ', 8);
    header.writeUInt32LE(16, 16);
    header.writeUInt16LE(1, 20);
    header.writeUInt16LE(1, 22);
    header.writeUInt32LE(rate, 24);
    header.writeUInt32LE(rate * 2, 28);
    header.writeUInt16LE(2, 32);
    header.writeUInt16LE(16, 34);
    header.write('data', 36);
    header.writeUInt32LE(size - 44, 40);
    return {
        mime: 'audio/wav', size,
        read({ offset, length, signal }) {
            signal.throwIfAborted();
            if (offset < 44) return header.subarray(offset, offset + length);
            const block = Buffer.alloc(Math.min(length, 16384));
            for (let i = 0; i < block.length; i++) {
                const pos = offset + i - 44;
                const sample = Math.round(1500 * Math.sin(2 * Math.PI * 440 * Math.floor(pos / 2) / rate));
                block[i] = sample >> (8 * (pos % 2));
            }
            return block;
        },
    };
}

export function activate({ sources, commands }) {
    const track = { providerTrackId: 'tone', title: 'Test Tone', artist: 'Stream Source', duration: 5 };
    const qualities = [{ id: 'standard', title: '22.05 kHz' }, { id: 'high', title: '44.1 kHz' }];
    let quality = 'high';
    sources.registerProvider('catalog', { title: 'Stream Source', stream: true }, {
        session(action) {
            if (action.type === 'selectQuality') quality = action.quality;
            return { state: 'guest', quality, qualities };
        },
        search({ query, page }) {
            return { tracks: page === 1 && track.title.toLowerCase().includes(query.toLowerCase()) ? [track] : [] };
        },
        resolve({ providerTrackId, quality }) {
            if (providerTrackId !== track.providerTrackId) throw Error('Unknown track');
            return { ...track, stream: tone(quality === 'high' ? 44100 : 22050) };
        },
    });
    commands.register('quality', { title: 'Select quality' }, async input => {
        const current = await sources.session('catalog');
        if (!input?.quality) return current;
        return sources.session('catalog', { type: 'selectQuality', quality: input.quality });
    });
}
