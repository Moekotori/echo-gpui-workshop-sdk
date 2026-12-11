import { readFile } from 'node:fs/promises';

export function activate(context) {
    context.commands.register('device', { title: 'Check the CUDA device' }, () => context.compute.getCudaStatus());
    for (const format of ['pcm', 'dsf']) {
        context.commands.register(format, { title: `Convert a tone to ${format.toUpperCase()}` }, async () => {
            const tone = Float32Array.from({ length: 8192 }, (_, frame) => 0.1 * Math.sin(frame * 2 * Math.PI * 440 / 44100));
            const { data, firBackend, fallbackReason } = await context.compute.convertAudio(
                { format, sourceRate: 44100, factor: 8, channels: 1 }, tone);
            const result = { bytes: data.byteLength, firBackend, fallbackReason };
            if (format === 'pcm') {
                return { ...result, peak: data.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0) };
            }
            const header = new DataView(data.buffer, data.byteOffset, data.byteLength);
            return { ...result, signature: new TextDecoder().decode(data.subarray(0, 4)),
                sampleRate: header.getUint32(56, true) };
        });
    }
    context.commands.register('half-gain', { title: 'Apply half gain on CUDA' }, async () => {
        const ptx = await readFile(new URL('./gain.ptx', import.meta.url), 'utf8');
        const samples = Float32Array.of(-1, -0.5, 0, 0.5, 1);
        const output = await context.compute.runCuda(ptx, samples);
        return Array.from(output);
    });
}
