import { readEvents } from '../lib/event-stream.mjs';
import { provide } from '../standalone/provider.mjs';

const eventNames = new Set(['playback', 'discovery', 'levels', 'workspace']);
const loopback = new Set(['127.0.0.1', '[::1]', 'localhost']);

export class GatewayError extends Error {
    constructor(status, code) {
        super(code ?? `http_${status}`);
        this.name = 'GatewayError';
        this.status = status;
        this.code = code ?? null;
    }
}

export function createRemoteClient({ origin, token, zone }) {
    const base = new URL(origin);
    const supportedOrigin = base.protocol === 'https:' || (base.protocol === 'http:' && loopback.has(base.hostname));
    if (!supportedOrigin || base.username || base.password || base.pathname !== '/' || base.search || base.hash) {
        throw new TypeError('Use an HTTPS gateway origin, or HTTP on loopback.');
    }
    if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token) || (zone !== undefined && ![1, 2].includes(zone))) {
        throw new TypeError('Set a gateway token and a valid playback zone.');
    }
    async function send(path, body, signal) {
        const url = new URL(`/echo-sdk/v1/${path}`, base);
        if (zone !== undefined) url.searchParams.set('zone', String(zone));
        const headers = { authorization: `Bearer ${token}` };
        const binary = body instanceof Uint8Array;
        if (body !== undefined) headers['content-type'] = binary ? 'application/msgpack' : 'application/json';
        const response = await fetch(url, {
            method: body === undefined ? 'GET' : 'POST', headers,
            body: binary || body === undefined ? body : JSON.stringify(body),
            redirect: 'error', signal,
        });
        if (!response.ok) {
            const payload = await response.json().catch(() => null);
            throw new GatewayError(response.status, payload?.error?.code);
        }
        return response;
    }
    async function request(path, body, { signal = AbortSignal.timeout(25000) } = {}) {
        return (await send(path, body, signal)).json();
    }
    async function* subscribe(path, body, { signal } = {}) {
        const response = await send(path, body, signal);
        if (!response.body || !response.headers.get('content-type')?.startsWith('text/event-stream')) {
            await response.body?.cancel();
            throw new TypeError('Expected an ECHO SDK event stream.');
        }
        for await (const value of readEvents(response.body.pipeThrough(new TextDecoderStream()))) {
            if (value?.error?.code === 'core_stream_failed') throw new GatewayError(502, value.error.code);
            yield value;
        }
    }
    function providerChannel(signal) {
        const controller = new AbortController();
        const abort = () => controller.abort(signal?.reason);
        if (signal?.aborted) abort();
        else signal?.addEventListener('abort', abort, { once: true });
        let events;
        let session;
        return {
            async write(line) {
                const value = JSON.parse(line);
                if (!events) events = subscribe('providers', value, { signal: controller.signal });
                else await request(`providers/${session}/reply`, value, { signal: controller.signal });
            },
            async next() {
                const { value, done } = await events.next();
                if (done) throw new Error('ECHO provider stream closed.');
                if (value.type === 'ready') {
                    if (typeof value.sessionId !== 'string' || !/^[a-f0-9-]{36}$/.test(value.sessionId)) {
                        throw new Error('Invalid ECHO provider session.');
                    }
                    session = value.sessionId;
                }
                return value;
            },
            stop() {
                signal?.removeEventListener('abort', abort);
                controller.abort();
                events?.return().catch(() => {});
            },
        };
    }
    return {
        forZone: other => createRemoteClient({ origin, token, zone: other }),
        capabilities: options => request('capabilities', undefined, options),
        snapshot: options => request('snapshot', undefined, options),
        call: async (method, input = null, options) => (await request('call', { method, input }, options)).value,
        owner: async (input, options) => (await request('owner', input, options)).value,
        provide: (contributions, { signal } = {}) => provide(contributions, () => providerChannel(signal), new Set()),
        events(name, options) {
            if (!eventNames.has(name)) throw new TypeError('Unknown gateway event stream.');
            return subscribe(`events/${name}`, undefined, options);
        },
        scan: (task, options) => subscribe('owner/scan', { task }, options),
        albumLoudness: (id, { force = false, signal } = {}) => subscribe('owner/album-loudness', { id, force }, { signal }),
        async trackTags(payload, { signal = AbortSignal.timeout(30000) } = {}) {
            if (!(payload instanceof Uint8Array)) throw new TypeError('Expected a MessagePack tag payload.');
            const response = await send('owner/track-tags', payload, signal);
            return new Uint8Array(await response.arrayBuffer());
        },
    };
}
