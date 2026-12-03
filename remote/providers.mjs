import { randomUUID } from 'node:crypto';

const frameSize = 512 * 1024;
const maxRegistrations = 8;
const identifier = /^[A-Za-z0-9._-]{1,128}$/;

export class ProviderError extends Error {
    constructor(status, code) {
        super(code);
        this.status = status;
        this.code = code;
    }
}

export function providerGrant(grant) {
    return grant && grant.zone === null && (grant.access === 'provider' || grant.access === 'owner');
}

function descriptor(entry) {
    if (!entry || typeof entry.id !== 'string' || !identifier.test(entry.id)
        || typeof entry.title !== 'string' || !entry.title.trim()) {
        throw new ProviderError(400, 'invalid_provider_descriptor');
    }
    return { id: entry.id, title: entry.title };
}

function manifest(input) {
    const { sources = [], commands = [] } = input ?? {};
    if (!Array.isArray(sources) || !Array.isArray(commands) || !(sources.length + commands.length)) {
        throw new ProviderError(400, 'invalid_provider_manifest');
    }
    const normalized = {
        sources: sources.map(source => ({ ...descriptor(source), browse: source.browse === true })),
        commands: commands.map(descriptor),
    };
    for (const entries of Object.values(normalized)) {
        if (new Set(entries.map(entry => entry.id)).size !== entries.length) {
            throw new ProviderError(400, 'duplicate_provider_descriptor');
        }
    }
    return normalized;
}

function reply(input) {
    if (input?.type === 'release') return { type: 'release' };
    const id = input?.id;
    if (!Number.isSafeInteger(id) || id < 0 || (Object.hasOwn(input, 'value') === Object.hasOwn(input, 'error'))
        || (Object.hasOwn(input, 'error') && typeof input.error !== 'string')) {
        throw new ProviderError(400, 'invalid_provider_reply');
    }
    return Object.hasOwn(input, 'error') ? { id, error: input.error } : { id, value: input.value };
}

function frame(value) {
    const line = JSON.stringify(value) + '\n';
    if (Buffer.byteLength(line) > frameSize) throw new ProviderError(413, 'provider_frame_too_large');
    return line;
}

export function createProviderRegistry(connect) {
    const bySession = new Map();
    const apps = new Map();

    return {
        async *register(grant, input, { signal }) {
            const line = frame(manifest(input));
            if (signal.aborted) return;
            if (apps.has(grant.appId)) throw new ProviderError(409, 'provider_already_online');
            if (apps.size >= maxRegistrations) throw new ProviderError(429, 'provider_limit_reached');
            const channel = connect(grant.appId);
            const registration = { id: randomUUID(), grantId: grant.id, channel, pending: null, closing: false };
            apps.set(grant.appId, registration);
            const stop = () => channel.stop();
            function unregister() {
                bySession.delete(registration.id);
                if (apps.get(grant.appId) === registration) apps.delete(grant.appId);
            }
            signal.addEventListener('abort', stop, { once: true });
            let timer;
            try {
                timer = setTimeout(stop, 5000);
                await channel.write(line);
                const first = await channel.next();
                clearTimeout(timer);
                if (first.type !== 'ready') throw new ProviderError(502, 'provider_registration_failed');
                bySession.set(registration.id, registration);
                yield { type: 'ready', sessionId: registration.id, appId: grant.appId };
                while (!signal.aborted) {
                    const event = await channel.next();
                    if (event.type === 'call') registration.pending = event.id;
                    if (event.type === 'released') unregister();
                    yield event;
                    if (event.type === 'released') return;
                }
            } finally {
                clearTimeout(timer);
                unregister();
                signal.removeEventListener('abort', stop);
                stop();
            }
        },
        async send(grant, id, input) {
            const entry = bySession.get(id);
            if (!entry || entry.grantId !== grant.id) throw new ProviderError(404, 'provider_session_not_found');
            const message = reply(input);
            const line = frame(message);
            if (entry.closing || (message.type !== 'release' && message.id !== entry.pending)) {
                throw new ProviderError(409, 'provider_reply_not_pending');
            }
            if (message.type === 'release') entry.closing = true;
            entry.pending = null;
            try { await entry.channel.write(line); }
            catch (error) { entry.channel.stop(); throw error; }
        },
    };
}
