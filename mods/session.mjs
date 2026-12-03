import { execFile, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createReadStream } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, resolve } from 'node:path';
import { promisify } from 'node:util';
import { createWire } from './wire.mjs';

const runFile = promisify(execFile);
const buildMarker = 'ECHO_GPUI_SHINAWASE_API_V1';
const ownerPattern = /^[A-Za-z0-9._-]{1,80}$/;

async function supportsModProbe(path) {
    const marker = Buffer.from(buildMarker);
    let tail = Buffer.alloc(0);
    for await (const chunk of createReadStream(path, { highWaterMark: 1024 * 1024 })) {
        const boundary = Buffer.concat([tail, chunk.subarray(0, marker.length - 1)]);
        if (chunk.includes(marker) || boundary.includes(marker)) return true;
        tail = chunk.subarray(-(marker.length - 1));
    }
    return false;
}

export async function probe(executable) {
    const path = resolve(executable);
    if (!await supportsModProbe(path)) {
        throw new Error('This executable has no ECHO native mod interface. Choose a Shinawase-enabled build.');
    }
    const { stdout } = await runFile(path, ['--shinawase-probe'], {
        cwd: dirname(path), windowsHide: true, timeout: 5000, maxBuffer: 16384,
    });
    let result;
    try { result = JSON.parse(stdout); }
    catch { throw new Error('The executable did not report an ECHO native mod interface.'); }
    if (result.protocol !== 1 || result.runtime !== 'gpui' || result.hostMarker !== buildMarker
        || typeof result.nativeBuild !== 'string' || !result.nativeBuild) {
        throw new Error('Expected a compatible ECHO Zankyo or Shinawase-enabled native build.');
    }
    return result;
}

export function bindSession(call) {
    if (typeof call !== 'function') throw new TypeError('Supply the request function of an authorized native mod session.');
    return {
        call,
        describe: () => call('session.describe'),
        core: (method, input, options) => call('core.call', { method, input: input ?? null }, options),
        views: () => call('ui.views'),
        settings: () => call('settings.get'),
        setSettings: patch => call('settings.set', patch),
        events: () => call('ui.events'),
        action: command => call('ui.action', { command }),
        forMod(owner) {
            if (typeof owner !== 'string' || !ownerPattern.test(owner)) throw new TypeError('Invalid ECHO mod ID.');
            return {
                patch: (view, tree) => call('ui.patch', { owner, view, tree }),
                remove: view => call('ui.remove', { owner, view }),
                nativeLoad: (path, input) => call('native.load', { owner, path: resolve(path), input }),
                nativeInvoke: input => call('native.invoke', { owner, input }),
                dispose: () => call('package.dispose', { owner }),
            };
        },
    };
}

function sessionFor(socket, wire, child, host) {
    const pending = new Map();
    let next = 1;
    let failure;
    let finish;
    const closed = new Promise(resolve => { finish = resolve; });
    const interval = setInterval(() => {
        if (!pending.size) void call('session.ping').catch(close);
    }, 10000);
    interval.unref();

    function close(error = new Error('ECHO mod session closed.')) {
        if (failure) return;
        failure = error;
        clearInterval(interval);
        socket.destroy();
        for (const request of pending.values()) {
            clearTimeout(request.timer);
            request.reject(error);
        }
        pending.clear();
        child.unref();
        finish();
    }

    async function call(method, params = null, { timeout = 15000 } = {}) {
        if (failure) throw failure;
        if (pending.size >= 16) throw new Error('Too many pending ECHO mod calls.');
        const id = next++;
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
                pending.delete(id);
                reject(new Error(`ECHO mod request timed out (${method}).`));
            }, timeout);
            pending.set(id, { resolve, reject, timer });
            try { wire.send({ id, method, params }).catch(close); }
            catch (error) {
                clearTimeout(timer);
                pending.delete(id);
                reject(error);
            }
        });
    }

    void (async () => {
        try {
            for (;;) {
                const reply = await wire.receive();
                const request = pending.get(reply.id);
                if (!request) continue;
                pending.delete(reply.id);
                clearTimeout(request.timer);
                if (typeof reply.error === 'string') request.reject(new Error(reply.error));
                else request.resolve(reply.result);
            }
        } catch (error) { close(error); }
    })();

    return { ...bindSession(call), pid: child.pid, process: child, host, closed, close: () => close() };
}

/** Launch an explicitly supplied ECHO native executable in an authenticated mod session. */
export async function launch({ executable, args = [], env = process.env, startupTimeout = 20000 } = {}) {
    const path = resolve(executable);
    const host = await probe(path);
    const key = randomBytes(32);
    const server = createServer();
    server.maxConnections = 4;
    const listening = once(server, 'listening');
    server.listen(0, '127.0.0.1');
    await listening;
    const candidates = new Set();
    let child;
    let connected;
    let timer;
    let lastHandshakeError;

    try {
        connected = await new Promise((resolve, reject) => {
            const onClose = () => reject(new Error('ECHO exited before its mod session opened.'));
            server.on('connection', async socket => {
                candidates.add(socket);
                socket.once('close', () => candidates.delete(socket));
                socket.setNoDelay(true);
                socket.setTimeout(2000, () => socket.destroy());
                const wire = createWire(socket, key);
                try {
                    const hello = await wire.receive();
                    if (hello.protocol !== 1 || hello.runtime !== 'gpui' || hello.pid !== child.pid) {
                        throw new Error('Unexpected ECHO mod session peer.');
                    }
                    await wire.send({ protocol: 1, accepted: true });
                    socket.setTimeout(0);
                    resolve({ socket, wire });
                } catch (error) {
                    lastHandshakeError = error;
                    socket.destroy();
                }
            });
            const address = server.address();
            const steam = ['steam', 'zankyo'].includes(host.edition) ? { SteamAppId: '5105090', SteamGameId: '5105090' } : {};
            child = spawn(path, args, { cwd: dirname(path), stdio: 'ignore', windowsHide: true, env: {
                ...env, ...steam, SHINAWASE_ENDPOINT: `127.0.0.1:${address.port}`, SHINAWASE_KEY: key.toString('hex'),
            } });
            child.once('error', reject);
            child.once('exit', onClose);
            timer = setTimeout(() => reject(new Error(lastHandshakeError
                ? `ECHO mod handshake failed: ${lastHandshakeError.message}`
                : 'Timed out waiting for ECHO to open the mod session.')), startupTimeout);
        });
        const session = sessionFor(connected.socket, connected.wire, child, host);
        await session.describe();
        return session;
    } catch (error) {
        connected?.socket.destroy();
        child?.kill();
        throw error;
    } finally {
        clearTimeout(timer);
        server.close();
        key.fill(0);
        for (const socket of candidates) if (socket !== connected?.socket) socket.destroy();
    }
}
