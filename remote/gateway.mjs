import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer as httpServer } from 'node:http';
import { createServer as httpsServer } from 'node:https';
import { isIP } from 'node:net';
import { pathToFileURL } from 'node:url';

import { createCoreClient } from '../standalone/core.mjs';
import { permits } from './access.mjs';
import { createGrantSource } from './grants.mjs';
import { createProviderRegistry, providerGrant, ProviderError } from './providers.mjs';

const prefix = '/echo-sdk/v1';
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
const levels = ['read', 'control', 'owner'];
const loopback = new Set(['127.0.0.1', '::1']);
const regularLimit = 512 * 1024;
const ownerLimit = 32 * 1024 * 1024 + 8192;
const tagLimit = 34 * 1024 * 1024;
const conflicts = new Set(['wrong_target', 'stale_state', 'command_id_conflict']);
const openApi = JSON.parse(readFileSync(new URL('./openapi.json', import.meta.url), 'utf8'));
const providerReplyPath = /^\/echo-sdk\/v1\/providers\/([a-f0-9-]{36})\/reply$/;

const streams = new Map([
    ['playback', (core, options) => core.watch(options)],
    ['discovery', (core, options) => core.watchDiscovery(options)],
    ['levels', (core, options) => core.owner.watchSignalLevels(options)],
    ['workspace', (core, options) => core.owner.watchWorkspace(options)],
]);

class HttpError extends Error {
    constructor(status, code) {
        super(code);
        this.status = status;
        this.code = code;
    }
}

const digest = value => createHash('sha256').update(value).digest();

function authorizationToken(header) {
    if (typeof header !== 'string' || !header.startsWith('Bearer ')) return undefined;
    const supplied = header.slice(7);
    return tokenPattern.test(supplied) ? supplied : undefined;
}

function json(response, status, value) {
    response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    response.end(JSON.stringify(value));
}

async function readJson(request, limit) {
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] ?? '')) {
        throw new HttpError(415, 'json_required');
    }
    const body = await readBody(request, limit);
    try {
        return JSON.parse(body);
    } catch {
        throw new HttpError(400, 'invalid_json');
    }
}

async function readBody(request, limit) {
    const length = request.headers['content-length'];
    if (!/^\d+$/.test(length ?? '')) throw new HttpError(411, 'content_length_required');
    if (Number(length) > limit) throw new HttpError(413, 'request_too_large');
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    return Buffer.concat(chunks);
}

async function sendEvents(response, subscribe, { waitForFirst = false } = {}) {
    const controller = new AbortController();
    const { signal } = controller;
    response.once('close', () => controller.abort());
    const events = subscribe({ signal })[Symbol.asyncIterator]();
    let heartbeat;
    try {
        let event = waitForFirst ? await events.next() : undefined;
        if (signal.aborted) return;
        response.writeHead(200, {
            'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no',
        });
        response.flushHeaders();
        heartbeat = setInterval(() => {
            if (!response.writableNeedDrain) response.write(': heartbeat\n\n');
        }, 15000);
        event ??= await events.next();
        while (!event.done && !signal.aborted) {
            if (!response.write(`data: ${JSON.stringify(event.value)}\n\n`)) await once(response, 'drain', { signal });
            event = await events.next();
        }
    } catch (error) {
        if (!response.headersSent) throw error;
        if (!signal.aborted && !response.destroyed && !response.writableNeedDrain) {
            response.write('data: {"error":{"code":"core_stream_failed"}}\n\n');
        }
    } finally {
        clearInterval(heartbeat);
        controller.abort();
        await events.return?.();
        if (response.headersSent && !response.destroyed) response.end();
    }
}

/** Publish a same-user Core through an explicitly bound, token-authenticated HTTP(S) endpoint. */
export function createGateway({ core, host = '127.0.0.1', tokens, grantDirectory, tls } = {}) {
    if (!isIP(host)) throw new TypeError('Set the gateway host to an explicit IP address.');
    if (!loopback.has(host) && (!tls?.cert || !tls?.key)) {
        throw new TypeError('A non-loopback gateway requires a TLS certificate and key.');
    }
    if (tls && (!tls.cert || !tls.key)) throw new TypeError('Set both the TLS certificate and key.');
    const credentials = levels.flatMap(level => tokens?.[level] === undefined ? [] : [[level, tokens[level]]]);
    if ((!credentials.length && !grantDirectory) || credentials.some(([, token]) => typeof token !== 'string' || !tokenPattern.test(token))
        || new Set(credentials.map(([, token]) => token)).size !== credentials.length) {
        throw new TypeError('Configure a grant directory or distinct 43-character gateway tokens.');
    }
    const hashes = credentials.map(([level, token]) => [level, digest(token)]);
    const grants = grantDirectory ? createGrantSource(grantDirectory) : null;
    const grantedRequests = new Map();
    let refreshTimer;
    let refreshing = false;
    const cores = new Map([[1, core]]);
    const providers = createProviderRegistry(application => core.openProviderChannel(application));
    let activeCalls = 0;
    let activeStreams = 0;
    let activeJobs = 0;

    async function refreshGrants() {
        if (refreshing) return;
        refreshing = true;
        try {
            await grants.refresh();
        } catch {
            // The source clears unavailable or invalid application grants.
        } finally {
            refreshing = false;
            for (const [response, grant] of grantedRequests) {
                const current = grants.lookup(grant.tokenHash);
                if (current?.id !== grant.id || current.access !== grant.access || current.zone !== grant.zone
                    || current.appId !== grant.appId || current.expiresAt !== grant.expiresAt) response.destroy();
            }
        }
    }

    async function handle(request, response) {
        const url = new URL(request.url, 'http://localhost');
        const path = url.pathname;
        if (request.method === 'GET' && path === `${prefix}/openapi.json`) {
            json(response, 200, openApi);
            return;
        }
        const supplied = authorizationToken(request.headers.authorization);
        const hash = supplied ? digest(supplied) : undefined;
        const fixedLevel = hash ? hashes.find(([, expected]) => timingSafeEqual(expected, hash))?.[0] : undefined;
        const grant = hash && !fixedLevel && grants ? grants.lookup(hash.toString('hex')) : undefined;
        const level = fixedLevel ?? grant?.access;
        if (!level) {
            response.setHeader('www-authenticate', 'Bearer');
            throw new HttpError(401, 'unauthorized');
        }
        const zone = url.searchParams.get('zone') ?? String(grant?.zone ?? 1);
        if (zone !== '1' && zone !== '2') throw new HttpError(400, 'invalid_zone');
        const number = Number(zone);
        if (grant?.zone && grant.zone !== number) throw new HttpError(403, 'zone_not_permitted');
        if (grant) {
            grantedRequests.set(response, grant);
            const release = () => grantedRequests.delete(response);
            response.once('close', release);
            response.once('finish', release);
        }
        const providerReply = providerReplyPath.exec(path);
        if (request.method === 'POST' && (path === `${prefix}/providers` || providerReply)) {
            if (!providerGrant(grant)) throw new HttpError(403, 'provider_access_required');
            const body = await readJson(request, regularLimit);
            if (response.destroyed) return;
            if (providerReply) {
                await providers.send(grant, providerReply[1], body);
                json(response, 200, { accepted: true });
            } else {
                await sendEvents(response, options => providers.register(grant, body, options), { waitForFirst: true });
            }
            return;
        }
        if (level === 'provider') {
            if (request.method === 'GET' && path === `${prefix}/capabilities`) {
                json(response, 200, { protocol: 1, access: level, appId: grant.appId, expiresAt: grant.expiresAt,
                    zone: number, commands: [], events: [], provides: ['sources', 'commands'] });
                return;
            }
            throw new HttpError(403, 'method_not_permitted');
        }
        if (path === `${prefix}/owner` || path.startsWith(`${prefix}/owner/`) || path === `${prefix}/events/workspace`) {
            if (level !== 'owner') throw new HttpError(403, 'owner_access_required');
        }
        if (!cores.has(number)) cores.set(number, core.forZone(number));
        const selected = cores.get(number);
        const event = request.method === 'GET' && path.startsWith(`${prefix}/events/`)
            ? streams.get(path.slice(`${prefix}/events/`.length)) : undefined;
        if (event) {
            if (activeStreams >= 8) throw new HttpError(429, 'event_limit_reached');
            activeStreams++;
            try { await sendEvents(response, options => event(selected, options)); }
            finally { activeStreams--; }
            return;
        }
        if (request.method === 'POST' && (path === `${prefix}/owner/scan` || path === `${prefix}/owner/album-loudness`)) {
            if (activeJobs >= 2) throw new HttpError(429, 'job_limit_reached');
            activeJobs++;
            try {
                const input = await readJson(request, 12000);
                if (path.endsWith('/scan')) {
                    if (!input?.task) throw new HttpError(400, 'invalid_scan_task');
                    await sendEvents(response, options => selected.owner.scan(input.task, options));
                } else {
                    if (typeof input?.id !== 'string' || !input.id || input.id.length > 4096) {
                        throw new HttpError(400, 'invalid_album_id');
                    }
                    await sendEvents(response, options => selected.owner.albumLoudness(input.id, {
                        ...options, force: input.force === true,
                    }));
                }
            } finally { activeJobs--; }
            return;
        }
        if (activeCalls >= 4) throw new HttpError(429, 'request_limit_reached');
        activeCalls++;
        try {
            if (request.method === 'GET' && path === `${prefix}/capabilities`) {
                const description = await selected.describe();
                const events = [...streams.keys()].filter(name => name !== 'workspace' || level === 'owner');
                json(response, 200, {
                    protocol: 1, access: level, zone: number, events,
                    ...(grant ? { appId: grant.appId, expiresAt: grant.expiresAt } : {}),
                    ...(providerGrant(grant) ? { provides: ['sources', 'commands'] } : {}),
                    commands: description.commands.filter(method => permits(level, method)),
                    ...(level === 'owner' ? { owner: await selected.owner.describe() } : {}),
                });
            } else if (request.method === 'GET' && path === `${prefix}/snapshot`) {
                json(response, 200, await selected.owner.status());
            } else if (request.method === 'POST' && path === `${prefix}/call`) {
                const body = await readJson(request, regularLimit);
                if (typeof body?.method !== 'string' || !body.method) throw new HttpError(400, 'invalid_method');
                if (!permits(level, body.method)) throw new HttpError(403, 'method_not_permitted');
                if (level !== 'owner' && body.method === 'queue.submit'
                    && Array.isArray(body.input?.tracks) && body.input.tracks.some(track => track?.kind === 'stream')) {
                    throw new HttpError(403, 'owner_access_required');
                }
                const value = grant
                    ? await selected.owner.workspace({ request: 'workshop_host', app: grant.appId, method: body.method, input: body.input ?? null })
                    : await selected.invoke(body.method, body.input);
                json(response, 200, { value });
            } else if (request.method === 'POST' && path === `${prefix}/owner`) {
                const body = await readJson(request, ownerLimit);
                if (typeof body?.type !== 'string' || !body.type) throw new HttpError(400, 'invalid_owner_request');
                json(response, 200, { value: await selected.owner.request(body) });
            } else if (request.method === 'POST' && path === `${prefix}/owner/track-tags`) {
                if (request.headers['content-type'] !== 'application/msgpack') throw new HttpError(415, 'msgpack_required');
                const payload = await readBody(request, tagLimit);
                if (!payload.length) throw new HttpError(400, 'invalid_tag_request');
                const controller = new AbortController();
                response.once('close', () => controller.abort());
                const output = await selected.owner.trackTags(payload, { signal: controller.signal });
                response.writeHead(200, { 'content-type': 'application/msgpack', 'cache-control': 'no-store' });
                response.end(output);
            } else {
                throw new HttpError(404, 'not_found');
            }
        } finally {
            activeCalls--;
        }
    }

    function route(request, response) {
        handle(request, response).catch(error => {
            if (response.destroyed || response.writableEnded) return;
            if (response.headersSent) return response.destroy();
            const conflict = conflicts.has(error.code);
            const requestError = error instanceof HttpError || error instanceof ProviderError;
            const status = requestError ? error.status : conflict ? 409 : 502;
            const code = requestError || conflict ? error.code : 'core_request_failed';
            json(response, status, { error: { code } });
        });
    }

    const server = tls ? httpsServer({ ...tls, minVersion: 'TLSv1.2' }, route) : httpServer(route);
    server.maxConnections = 24;
    server.headersTimeout = 10000;
    server.requestTimeout = 15000;
    return {
        address: () => server.address(),
        async listen(port = 26791) {
            if (grants) await grants.refresh();
            server.listen(port, host);
            await once(server, 'listening');
            if (grants) refreshTimer = setInterval(refreshGrants, 1000);
            return server.address();
        },
        async close() {
            clearInterval(refreshTimer);
            const closed = server.listening ? once(server, 'close') : Promise.resolve();
            if (server.listening) server.close();
            server.closeAllConnections();
            for (const selected of cores.values()) selected.close();
            await closed;
        },
    };
}

async function main() {
    if (process.argv[2] === 'key') {
        process.stdout.write(randomBytes(32).toString('base64url') + '\n');
        return;
    }
    const [database, host, portText, ...extra] = process.argv.slice(2);
    const port = Number(portText ?? 26791);
    if (!database || extra.length || !Number.isInteger(port) || port < 1 || port > 65535) {
        throw new TypeError('Usage: node remote/gateway.mjs <database> [bind-ip] [port]');
    }
    const { ECHO_SDK_TLS_CERT: cert, ECHO_SDK_TLS_KEY: key } = process.env;
    if (Boolean(cert) !== Boolean(key)) throw new TypeError('Set both ECHO_SDK_TLS_CERT and ECHO_SDK_TLS_KEY.');
    const tls = cert ? { cert: readFileSync(cert), key: readFileSync(key) } : undefined;
    const tokens = Object.fromEntries(levels.map(level => [level, process.env[`ECHO_SDK_${level.toUpperCase()}_TOKEN`]]));
    for (const level of levels) delete process.env[`ECHO_SDK_${level.toUpperCase()}_TOKEN`];
    const core = createCoreClient({ database, appId: 'echo.remote-gateway' });
    const gateway = createGateway({ core, host, tokens, grantDirectory: process.env.ECHO_SDK_GRANTS_DIR, tls });
    const address = await gateway.listen(port);
    console.log(`ECHO SDK gateway listening on ${address.address}:${address.port}`);
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => gateway.close());
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main().catch(error => {
        console.error(error.message);
        process.exitCode = 1;
    });
}
