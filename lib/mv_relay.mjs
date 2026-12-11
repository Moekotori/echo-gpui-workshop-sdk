import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

// Serves the current MV stream to the host's decoder over loopback, with the video's audio
// beside it (`/mva-…`) for aligning the video with the song. One more audio slot holds an
// upcoming song's match, prepared before it plays. Each entry counts its own reads.
export async function createMvRelay(upstreamHeaders = {}) {
    let stream = null, previous = null, prepared = null, retireTimer, preparedTimer;
    const entry = (prefix, extension, url, headers) => ({
        path: `/${prefix}-${randomBytes(24).toString('hex')}.${extension}`, url, headers, reads: new Set(),
    });
    const abort = current => { for (const read of current?.reads ?? []) read.abort(); };
    function retirePrevious() {
        clearTimeout(retireTimer);
        abort(previous);
        abort(previous?.audio);
        previous = null;
    }
    function find(path) {
        for (const current of [stream, previous]) {
            if (current?.path === path) return current;
            if (current?.audio?.path === path) return current.audio;
        }
        return prepared?.path === path ? prepared : null;
    }
    const server = createServer((request, response) => {
        const current = find(request.url);
        const range = request.headers.range;
        if (!current || request.method !== 'GET' ||
            (range && !/^bytes=\d{1,15}-\d{0,15}$/u.test(range)) || current.reads.size >= 3) {
            response.writeHead(404).end();
            return;
        }
        if (current.accessDenied) {
            response.writeHead(403).end();
            return;
        }
        if (current === stream && previous) retirePrevious();
        const controller = new AbortController();
        current.reads.add(controller);
        response.once('close', () => controller.abort());
        response.setTimeout(45_000, () => response.destroy());
        const headers = { ...current.headers,
            Range: range ?? 'bytes=0-' };
        void (async () => {
            const headersTimeout = setTimeout(() => controller.abort(), 8000);
            const upstream = await fetch(current.url, { headers, redirect: 'error', signal: controller.signal })
                .finally(() => clearTimeout(headersTimeout));
            if (upstream.status === 403) {
                current.accessDenied = true;
                await upstream.body?.cancel();
                if (!response.destroyed) response.writeHead(403).end();
                return;
            }
            if (upstream.status !== 206 || !upstream.body || !/^bytes \d+-\d+\/\d+$/u.test(upstream.headers.get('content-range') ?? '')) {
                await upstream.body?.cancel();
                throw new Error('MV 范围读取失败');
            }
            const forwarded = {};
            for (const name of ['content-type', 'content-length', 'content-range', 'accept-ranges']) {
                const value = upstream.headers.get(name);
                if (value) forwarded[name] = value;
            }
            response.writeHead(upstream.status, forwarded);
            await pipeline(Readable.fromWeb(upstream.body), response);
        })().catch(() => {
            if (!response.headersSent && !response.destroyed) response.writeHead(502).end();
            else response.destroy();
        }).finally(() => current.reads.delete(controller));
    });
    await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', resolve);
    });
    server.unref();
    const address = path => `http://127.0.0.1:${server.address().port}${path}`;
    const clearPrepared = () => {
        clearTimeout(preparedTimer);
        abort(prepared);
        prepared = null;
    };
    const clear = () => {
        retirePrevious();
        abort(stream);
        abort(stream?.audio);
        stream = null;
    };
    return {
        // `audio`, when given, is the same video's audio track, read only to align it.
        publish(url, headers = upstreamHeaders, audio = null) {
            if (stream?.accessDenied && String(stream.url) === String(url)
                && JSON.stringify(stream.headers) === JSON.stringify(headers)) {
                throw new Error('视频源已拒绝该地址（403）');
            }
            retirePrevious();
            previous = stream;
            if (previous) {
                retireTimer = setTimeout(retirePrevious, 5000);
                retireTimer.unref();
            }
            stream = entry('mv', 'mp4', url, headers);
            if (audio) stream.audio = entry('mva', 'm4a', audio, headers);
            return address(stream.path);
        },
        audioUrl() { return stream?.audio ? address(stream.audio.path) : null; },
        // An upcoming song's audio, kept for two minutes or until the next one is prepared.
        prepare(url, headers = upstreamHeaders) {
            clearPrepared();
            prepared = entry('mva', 'm4a', url, headers);
            preparedTimer = setTimeout(clearPrepared, 120_000);
            preparedTimer.unref();
            return address(prepared.path);
        },
        accessDenied() { return stream?.accessDenied === true; },
        clear,
        close() { clear(); clearPrepared(); server.close(); server.closeAllConnections(); },
    };
}
