import { randomUUID } from 'node:crypto';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { Readable } from 'node:stream';

const apiPath = /^\/echo-link\/(?:v1|v2|peer\/v1)\/[a-zA-Z\d_%./-]+$/;
const eventLimit = 1024 * 1024;

function deviceOrigin(address) {
    const url = new URL(address);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password
        || url.pathname !== '/' || url.search || url.hash) {
        throw new TypeError('Expected an HTTP(S) device origin.');
    }
    return url.origin;
}

export function parsePairingLink(link) {
    let url = new URL(link);
    let origin;
    if (url.protocol === 'http:' || url.protocol === 'https:') {
        if (!/^\/echo-link\/v2\/(?:remote|big-screen)\/?$/.test(url.pathname) || url.username || url.password) {
            throw new TypeError('Expected an Echo Link pairing page.');
        }
        origin = url.origin;
        url = new URL(new URLSearchParams(url.hash.slice(1)).get('pair') ?? '');
    }

    const { searchParams: params } = url;
    const pairingId = params.get('pairingId');
    const secret = params.get('secret');
    const scheme = params.get('scheme') ?? 'http';
    const host = params.get('host');
    const port = params.get('port');
    if (url.protocol !== 'echo:' || url.host !== 'pair' || url.username || url.password
        || params.get('version') !== '2'
        || !pairingId || !secret || !['http', 'https'].includes(scheme)
        || !host || !/^(?:[\w.-]+|\[[a-f\d:]+\])$/i.test(host) || !/^\d{1,5}$/.test(port ?? '')
        || Number(port) < 1 || Number(port) > 65535) {
        throw new TypeError('Invalid Echo Link v2 pairing link.');
    }
    const address = deviceOrigin(`${scheme}://${host}:${port}`);
    if (origin && origin !== address) {
        throw new TypeError('The pairing address differs from the pairing page origin.');
    }
    return { origin: address, pairingId, secret };
}

export class EchoLinkError extends Error {
    constructor(status, code, requestId) {
        super(code ?? `http_${status}`);
        this.name = 'EchoLinkError';
        this.status = status;
        this.code = code ?? null;
        this.requestId = requestId ?? null;
    }
}

async function checkResponse(response) {
    if (response.ok) return response;
    const body = await response.json().catch(() => null);
    throw new EchoLinkError(response.status, body?.error?.code, body?.error?.requestId);
}

// Echo Link's native routes distinguish native clients from browser requests.
// Node fetch attaches Sec-Fetch-Mode, so use Node's HTTP transport here.
function httpResponse(url, { method = 'GET', headers, body, signal }) {
    const request = url.protocol === 'https:' ? httpsRequest : httpRequest;
    return new Promise((resolve, reject) => {
        const outgoing = request(url, { method, headers, signal }, incoming => {
            const status = incoming.statusCode;
            const empty = method === 'HEAD' || [204, 205, 304].includes(status);
            if (empty) incoming.resume();
            const stream = empty ? null : Readable.toWeb(incoming, {
                strategy: { highWaterMark: 64 * 1024, size: chunk => chunk.byteLength },
            });
            resolve(new Response(stream, { status, headers: incoming.headers }));
        });
        outgoing.on('error', reject);
        outgoing.end(body);
    });
}

export async function pairEchoLink(link, { clientName, platform, signal } = {}) {
    const { origin, pairingId, secret } = parsePairingLink(link);
    if (typeof clientName !== 'string' || !clientName.trim()) {
        throw new TypeError('Set a clientName that the ECHO user can recognize.');
    }
    const response = await httpResponse(new URL('/echo-link/v2/pair', origin), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pairingId, secret, clientName, platform }),
        signal,
    });
    const grant = await (await checkResponse(response)).json();
    return { ...grant, origin };
}

export function createEchoLinkClient({ origin, accessToken, direct = false }) {
    const address = deviceOrigin(origin);
    if (direct ? accessToken !== undefined : typeof accessToken !== 'string' || !accessToken) {
        throw new TypeError('Provide a paired access token or explicitly enable LAN direct access.');
    }
    const authentication = direct
        ? { 'x-echo-link-direct': '1', 'x-echo-link-version': '1' }
        : { authorization: `Bearer ${accessToken}` };

    async function send(path, { method = 'GET', query, body, signal } = {}) {
        if (typeof path !== 'string' || !apiPath.test(path)) {
            throw new TypeError('Expected an Echo Link API path.');
        }
        const url = new URL(path, address);
        if (url.pathname !== path || (direct && path.startsWith('/echo-link/v2/'))) {
            throw new TypeError('Invalid path for this Echo Link connection.');
        }
        for (const [key, value] of Object.entries(query ?? {})) {
            if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
        }
        const headers = { ...authentication };
        if (body !== undefined) headers['content-type'] = 'application/json';
        return checkResponse(await httpResponse(url, {
            method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal,
        }));
    }

    async function request(path, options) {
        return (await send(path, options)).json();
    }

    return {
        request,
        status: ({ signal } = {}) => request('/echo-link/v2/status', { signal }),
        queue: ({ page, clamp, upcoming, signal } = {}) => request('/echo-link/v2/queue', {
            query: { page, clamp: clamp ? 1 : undefined, upcoming: upcoming ? 1 : undefined }, signal,
        }),
        action: (action, { requestId = randomUUID(), signal } = {}) => request('/echo-link/v2/actions/playback', {
            method: 'POST', body: { ...action, requestId }, signal,
        }),
        catalog: (query, { signal } = {}) => request('/echo-link/peer/v1/catalog', { query, signal }),
        artwork: ({ signal } = {}) => send('/echo-link/v2/artwork/current', { signal }),
        stream: (trackId, { sourceRange = false, acceptDsd = false, acceptTta = false, signal } = {}) =>
            request(`/echo-link/v1/library/tracks/${encodeURIComponent(trackId)}/stream`, {
                method: 'POST', body: { target: 'phone', sourceRange: Number(sourceRange), acceptDsd, acceptTta }, signal,
            }),
        async *events({ signal } = {}) {
            const response = await send('/echo-link/v2/events', { signal });
            if (!response.body || !response.headers.get('content-type')?.startsWith('text/event-stream')) {
                await response.body?.cancel();
                throw new TypeError('Expected an Echo Link event stream.');
            }
            yield* readEvents(response.body.pipeThrough(new TextDecoderStream()));
        },
    };
}

async function* readEvents(stream) {
    let pending = '';
    let data = [];
    let eventSize = 0;
    for await (const chunk of stream) {
        pending += chunk;
        let start = 0;
        let end;
        while ((end = pending.indexOf('\n', start)) !== -1) {
            const line = pending.slice(start, end).replace(/\r$/, '');
            start = end + 1;
            if (line === '') {
                if (data.length) yield JSON.parse(data.join('\n'));
                data = [];
                eventSize = 0;
            } else if (line.startsWith('data:')) {
                eventSize += Buffer.byteLength(line);
                if (eventSize > eventLimit) throw new RangeError('Echo Link event exceeds 1 MiB.');
                data.push(line.slice(5).replace(/^ /, ''));
            }
        }
        pending = pending.slice(start);
        if (Buffer.byteLength(pending) > eventLimit) throw new RangeError('Echo Link event line exceeds 1 MiB.');
    }
}
