import { spawn } from 'node:child_process';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as delay } from 'node:timers/promises';
import { isDeepStrictEqual } from 'node:util';
import { createPreviewHost } from './preview-host.mjs';

async function previewLyricsFrame(process, id, lyricsView) {
    const secret = Buffer.from(randomBytes(16).toString('hex'));
    let active;
    const server = createServer();
    const frame = new Promise((resolve, reject) => {
        server.on('connection', socket => {
            if (active) {
                socket.destroy();
                return;
            }
            active = socket;
            const header = Buffer.alloc(40);
            let headerBytes = 0;
            let payloadBytes = 0;
            let rendererError;
            let width, height;
            socket.on('error', reject);
            socket.on('close', () => reject(new Error('Lyrics frame stream closed before the first frame.')));
            socket.on('data', chunk => {
                if (headerBytes < header.length) {
                    const size = Math.min(chunk.length, header.length - headerBytes);
                    chunk.copy(header, headerBytes, 0, size);
                    headerBytes += size;
                    chunk = chunk.subarray(size);
                    if (headerBytes < header.length) return;
                    width = header.readUInt32LE(32);
                    height = header.readUInt32LE(36);
                    if (!timingSafeEqual(header.subarray(0, 32), secret)
                        || (width === 0 ? height < 1 || height > 4096
                            : height < 1 || width > 3840 || height > 3840 || width * height > 3840 * 2160)) {
                        reject(new Error('Invalid lyrics frame header.'));
                        socket.destroy();
                        return;
                    }
                    if (width === 0) rendererError = Buffer.alloc(height);
                }
                if (rendererError) {
                    payloadBytes += chunk.copy(rendererError, payloadBytes, 0, rendererError.length - payloadBytes);
                    if (payloadBytes === rendererError.length) reject(new Error(rendererError.toString()));
                    return;
                }
                payloadBytes += chunk.length;
                if (payloadBytes >= width * height * 4) resolve({ width, height });
            });
        });
    });
    let timer;
    try {
        await new Promise((resolve, reject) => {
            server.once('error', reject);
            server.listen(0, '127.0.0.1', resolve);
        });
        const timeout = new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error('Lyrics page did not publish an initial frame.')), 6000);
        });
        const [, first] = await Promise.race([
            Promise.all([process.invoke('contribution.lyricsFrames', {
                id, lyricsView, port: server.address().port, secret: secret.toString(),
            }), frame]),
            timeout,
        ]);
        return first;
    } finally {
        clearTimeout(timer);
        active?.destroy();
        server.close();
    }
}

const inherited = new Set([
    'PATH', 'HOME', 'USER', 'LOGNAME', 'SHELL', 'LANG', 'LANGUAGE', 'TZ', 'TMP', 'TEMP', 'TMPDIR',
    'SYSTEMROOT', 'WINDIR', 'COMSPEC', 'PATHEXT', 'USERPROFILE', 'HOMEDRIVE', 'HOMEPATH',
    'APPDATA', 'LOCALAPPDATA', 'PROGRAMDATA', 'PROGRAMFILES', 'PROGRAMFILES(X86)', 'PROGRAMW6432',
    'USERNAME', 'USERDOMAIN', 'SYSTEMDRIVE', 'XDG_CONFIG_HOME', 'XDG_DATA_HOME', 'XDG_CACHE_HOME',
    'XDG_STATE_HOME', 'XDG_RUNTIME_DIR', 'DISPLAY', 'WAYLAND_DISPLAY', 'DBUS_SESSION_BUS_ADDRESS',
    'SSL_CERT_FILE', 'SSL_CERT_DIR', 'NODE_EXTRA_CA_CERTS', 'NODE_USE_SYSTEM_CA',
    'ECHO_WORKSHOP_CUDA_WORKER', 'ECHO_CONNECT_SRC_RENDERER_PATH', 'CUDA_VISIBLE_DEVICES', 'CUDA_DEVICE_ORDER',
]);

async function runnerSource() {
    try {
        return { source: await readFile(new URL('runtime.mjs', import.meta.url), 'utf8'), relay: new URL('mv_relay.mjs', import.meta.url) };
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
    }
    const workspace = new URL('../../../crates/echo-bridge/src/workshop/', import.meta.url);
    const sources = await Promise.all(['cuda.mjs', 'lyrics_timeline.mjs', 'components.mjs', 'dependencies.mjs', 'calendar.mjs', 'jobs.mjs', 'automation.mjs', 'workbench.mjs', 'hooks.mjs', 'source_stream.mjs', 'source_session.mjs', 'runner.mjs', 'storage.mjs', 'lyrics_candidates.mjs', 'mv_provider.mjs', 'mv_session.mjs'].map(
        file => readFile(new URL(file, workspace), 'utf8'),
    ));
    sources.unshift(await readFile(new URL('./catalog-client.mjs', import.meta.url), 'utf8'));
    return { source: sources.join('\n'), relay: new URL('mv_relay.mjs', workspace) };
}

function runPreviewProcess(plugin, runner, data, router) {
    const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => {
        const name = key.toUpperCase();
        return inherited.has(name) || name.startsWith('LC_');
    }));
    const child = spawn(process.execPath, [runner, plugin.entry, plugin.id, plugin.title, data], {
        cwd: plugin.root, env, stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true,
    });
    const host = createPreviewHost(plugin.id, plugin.lyricsPermissions);
    let cursor = 0;
    let invalidations = 0;
    const pageInvalidations = new Map();
    const pending = new Map();
    let failure;
    const send = frame => child.stdin.write(`${JSON.stringify(frame)}\n`);
    const fail = error => {
        failure ??= error;
        for (const request of pending.values()) request.reject(failure);
        pending.clear();
    };
    const exited = new Promise(resolve => child.once('close', () => {
        fail(new Error('Plugin process exited.'));
        resolve();
    }));
    child.on('error', fail);
    child.stdin.on('error', fail);
    const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
    lines.on('line', async line => {
        try {
            if (Buffer.byteLength(line) > 1024 * 1024) throw new Error('Plugin reply exceeds 1 MiB.');
            const frame = JSON.parse(line);
            if (frame.type === 'host') {
                let response;
                try {
                    if (router && frame.method === 'commands.list') {
                        response = {value:router.list()};
                    } else if (router && frame.method === 'commands.invoke') {
                        response = {value:await router.invoke(plugin.id, frame.input)};
                    } else response = { value: host.invoke(frame.method, frame.input, send) };
                } catch (error) {
                    response = { error: error.message };
                }
                send({ type: 'host-result', id: frame.id, ...response });
            } else if (frame.type === 'listen') {
                host.listen(frame.events ?? [], send);
            } else if (frame.type === 'invalidate-page') {
                if (frame.page === undefined) invalidations++;
                else pageInvalidations.set(frame.page, (pageInvalidations.get(frame.page) ?? 0) + 1);
            } else if (frame.type === 'ready') {
                host.ready(frame.contributions);
                pending.get(undefined)?.resolve(frame.contributions);
                pending.delete(undefined);
            } else if (frame.type === 'failed') {
                fail(new Error(frame.error));
            } else if (frame.type === 'result' || frame.type === 'rejected') {
                const request = pending.get(frame.id);
                pending.delete(frame.id);
                if (frame.type === 'result') request?.resolve(frame.value);
                else request?.reject(new Error(frame.error));
            }
        } catch (error) {
            fail(error);
        }
    });
    const timeout = setTimeout(() => {
        fail(new Error('Offline preview timed out.'));
        child.kill();
    }, 10_000);
    function request(frame) {
        if (failure) return Promise.reject(failure);
        return new Promise((resolve, reject) => {
            if (pending.size >= 4) return reject(Error('Preview request limit reached'));
            pending.set(frame.id, {resolve, reject});
            send(frame);
        });
    }
    return {
        start: () => request({ type: 'start' }),
        inspect: task => request({type:'inspect', id:++cursor, task}),
        invoke: (method, input) => request({ type: 'invoke', id: ++cursor, method, input }),
        pageRevision(id) { return invalidations + (pageInvalidations.get(id) ?? 0); },
        async stop() {
            clearTimeout(timeout);
            if (child.exitCode === null && child.signalCode === null && child.stdin.writable) {
                send({ type: 'shutdown' });
            }
            await Promise.race([exited, delay(750, undefined, { ref: false })]);
            if (child.exitCode === null && child.signalCode === null) child.kill();
            await exited;
            lines.close();
        },
    };
}

// Match Bridge router.rs wait_edge. Only identifiers and timings enter the trace.
function inspectionRouter(peers) {
    const waiting = new Map(), calls = [];
    return {
        calls,
        list:() => Array.from(peers, ([pluginId,peer]) =>
            peer.commands.map(({id,title}) => ({pluginId,commandId:id,title}))).flat(),
        async invoke(caller, {pluginId,commandId,input}) {
            const peer = peers.get(pluginId);
            if (!peer || !peer.commands.some(c => c.id === commandId)) throw Error('workshop-command-unavailable');
            for (let next=pluginId; next!==undefined; next=waiting.get(next)) {
                if (next===caller) throw Error('workshop-command-cycle');
            }
            if (waiting.has(caller)) throw Error('workshop-command-busy');
            waiting.set(caller, pluginId);
            const start=performance.now();
            let ok=false;
            try {
                const result=await peer.proc.invoke('contribution.command',{id:commandId,input,callerPluginId:caller});
                ok=true;
                return result;
            } finally {
                waiting.delete(caller);
                if (calls.length===64) calls.shift();
                calls.push({caller,pluginId,commandId,ok,ms:Math.round(performance.now()-start)});
            }
        },
    };
}

// Isolated data directories and real plugin runners. Only registered commands
// are routed between fixtures. The host supplies the caller's identity.
export async function inspectRuntime(plugin, providers, task, restart=false, route='workshop', tool) {
    const packages = [...providers, plugin];
    if (packages.length > 9 || new Set(packages.map(p => p.id)).size !== packages.length)
        throw Error('Use up to eight providers, all with distinct plugin IDs');
    const {source, relay} = await runnerSource();
    const temp = await mkdtemp(join(tmpdir(), 'echo-workshop-inspect-'));
    const peers = new Map(), processes = [];
    const router = inspectionRouter(peers);
    try {
        const runner = join(temp, 'runner.mjs');
        await Promise.all([writeFile(runner, source), writeFile(join(temp, 'mv_relay.mjs'), await readFile(relay))]);
        const pass = async (requested, action) => {
            const start = router.calls.length;
            for (const [index,entry] of packages.entries()) {
                const data = join(temp,'data-'+index);
                await mkdir(data,{recursive:true});
                const proc = runPreviewProcess(entry,runner,data,router);
                processes.push(proc);
                const {commands,workspace} = await proc.start();
                peers.set(entry.id,{proc,commands,workspace});
            }
            for (const {proc,workspace} of peers.values()) {
                if (workspace?.observe) await proc.invoke('workspace.navigate',{reason:'ready',route});
            }
            const main=peers.get(plugin.id).proc;
            const actionResult = action===undefined ? undefined : await main.invoke('workspace.action',{id:action,route});
            const report = await main.inspect(requested);
            const receivers = await Promise.all(providers.map(p=>peers.get(p.id).proc.inspect()));
            return {...report,actionResult,receivers,calls:router.calls.slice(start)};
        };
        const first = await pass(task,tool);
        const result = {fixture:true,providers:providers.map(p=>p.id),...first};
        if (restart) {
            await Promise.all(processes.map(proc=>proc.stop()));
            processes.length=0;
            peers.clear();
            router.calls.length=0;
            result.restarted=await pass(undefined);
        }
        return result;
    } finally {
        await Promise.allSettled(processes.map(proc=>proc.stop()));
        await rm(temp, {recursive:true,force:true});
    }
}

function previewPage(value) {
    if (typeof value?.title !== 'string'
        || ['fields', 'actions', 'headerActions', 'rows'].some(key => key in value && !Array.isArray(value[key]))
        || (value.rows?.length ?? 0) > 100) {
        throw new Error('Expected a Workshop page with a title and at most 100 rows.');
    }
    return value;
}

function pageAction(page, method, configuredInput, fieldOverrides) {
    const layoutActions = [];
    const layout = page.layout;
    const nodes = [layout?.body, layout?.header, layout?.scrolledHeader, layout?.footer,
        layout?.frameOverlay, layout?.popover?.node,
        ...(layout?.grid?.items ?? [])].filter(Boolean);
    while (nodes.length) {
        const node = nodes.pop();
        if (node.type === 'scene') layoutActions.push(...(node.actions ?? []));
        if (node.action && !node.disabled) layoutActions.push(node.action);
        for (const entry of node.contextMenu ?? []) {
            if (entry.kind === 'action') layoutActions.push(entry);
        }
        if (node.type === 'lyricsStage') {
            const addStageAction = (action, hotspot, x, y) => {
                if (!action) return;
                layoutActions.push(action.method.startsWith('lyricsView.') ? action : {
                    ...action, input: { sequence: node.sequence, hotspot, x, y, input: action.input ?? null },
                });
            };
            if (node.click) addStageAction(node.click, null, 0.5, 0.5);
            for (const { id, rect: [x, y, width, height], action } of node.hotspots ?? []) {
                addStageAction(action, id, x + width / 2, y + height / 2);
            }
        }
        if (Array.isArray(node.children)) nodes.push(...node.children);
        for (const child of [node.node, node.base, node.layer, node.idle, node.hover]) {
            if (child && typeof child === 'object') nodes.push(child);
        }
    }
    const grid = layout?.grid;
    if (grid?.more) layoutActions.push(grid.more);
    if (grid?.window?.request) {
        const { request, offset } = grid.window;
        layoutActions.push({ ...request, input: { ...request.input, index: offset } });
    }
    const actions = [
        ...layoutActions,
        ...(page.actions ?? []), ...(page.headerActions ?? []),
        ...(page.rows ?? []).flatMap(row => row.actions ?? []),
        ...(page.fields ?? []).flatMap(field => [field.submit, field.control?.commit]),
        page.escape,
    ].filter(action => action?.method === method);
    if (!actions.length) throw new Error(`Action not on this page: ${method}`);
    if (configuredInput === undefined
        && actions.some(action => !isDeepStrictEqual(action.input ?? null, actions[0].input ?? null))) {
        throw new Error(`More than one action uses ${method}. Pass its JSON data with --input.`);
    }
    const fields = Object.fromEntries((page.fields ?? []).map(field => [field.id, field.value ?? '']));
    return { fields: { ...fields, ...fieldOverrides }, data: configuredInput === undefined ? actions[0].input ?? null : configuredInput };
}

export async function preview(plugin, options) {
    const input = options.input === undefined ? undefined : JSON.parse(options.input);
    const track = options.track === undefined ? undefined : JSON.parse(options.track);
    if (track !== undefined && (typeof track?.title !== 'string' || !track.title.trim()
        || typeof track.artist !== 'string' || !track.artist.trim()
        || (track.album != null && typeof track.album !== 'string')
        || (track.trackId != null && typeof track.trackId !== 'string')
        || (track.durationSeconds != null && (!Number.isFinite(track.durationSeconds) || track.durationSeconds <= 0)))) {
        throw new Error('Use a track with title and artist, and optional album, trackId and positive durationSeconds.');
    }
    const fields = options.fields === undefined ? {} : JSON.parse(options.fields);
    if (!fields || typeof fields !== 'object' || Array.isArray(fields)
        || Object.values(fields).some(value => typeof value !== 'string')) {
        throw new Error('--fields must be a JSON object of string values.');
    }
    const { source, relay } = await runnerSource();
    const temp = await mkdtemp(join(tmpdir(), 'echo-workshop-preview-'));
    try {
        const runner = join(temp, 'runner.mjs');
        const data = join(temp, 'data');
        await Promise.all([writeFile(runner, source), writeFile(join(temp, 'mv_relay.mjs'), await readFile(relay)), mkdir(data)]);
        const process = runPreviewProcess(plugin, runner, data);
        try {
            const contributions = await process.start();
            const report = { fixture: true, pluginId: plugin.id, contributions };
            if (options['player-layout'] !== undefined) {
                const id = options['player-layout'];
                const layout = contributions.playerBarLayouts?.find(layout => layout.id === id);
                if (!layout) throw new Error(`Plugin player bar layout not found: ${id}`);
                return { ...report, playerBarLayout: layout };
            }
            const playerAction = options['player-action'];
            const trackAction = options['track-action'];
            if (playerAction !== undefined || trackAction !== undefined) {
                const id = playerAction ?? trackAction;
                const actions = playerAction !== undefined ? contributions.playerBarActions : contributions.trackContextMenus;
                if (!actions?.some(action => action.commandId === id)) throw new Error(`Plugin action not found: ${id}`);
                const track = playerAction !== undefined ? null : {
                    id: 'demo-1', source: 'Local', title: 'First Light', artist: 'Echo Workshop', album: 'Demo Sessions', durationSeconds: 180,
                };
                const result = await process.invoke('contribution.surfaceAction', { id, track });
                return { ...report, surfaceAction: { id, result } };
            }
            if (options.command) {
                if (!contributions.commands.some(command => command.id === options.command)) {
                    throw new Error(`Plugin command not found: ${options.command}`);
                }
                const result = await process.invoke('contribution.command', {
                    id: options.command, input: input ?? null, callerPluginId: plugin.id,
                });
                return { ...report, command: { id: options.command, result } };
            }
            if (options.page && !contributions.pages.some(page => page.id === options.page)) {
                throw new Error(`Plugin page not found: ${options.page}`);
            }
            const pageId = options.page ?? contributions.pages[0]?.id;
            const descriptor = contributions.pages.find(page => page.id === pageId);
            const lyricsTarget = { 'lyrics-view': 'main', 'desktop-lyrics': 'desktop', 'companion-lyrics': 'companion', 'lyrics-settings': 'settings' }[descriptor?.placement];
            const fullBleed = descriptor?.lyrics_full_bleed;
            const inStyleGallery = lyricsTarget === 'settings'
                && contributions.pages.some(parent => parent.placement === 'lyrics-view' && parent.lyrics_settings === pageId);
            const insetTop = fullBleed || inStyleGallery ? 0 : 48;
            const bar = descriptor?.lyrics_controls && contributions.playerBarLayouts
                .find(bar => bar.id === descriptor.lyrics_controls && bar.lyrics);
            const insetBottom = lyricsTarget === 'main' && !fullBleed?.ownsTransport ? (bar ? bar.lyrics.height ?? 56 : 92) : 0;
            const lyricsView = lyricsTarget ? {
                target: lyricsTarget, surfaceId: pageId,
                ...(inStyleGallery ? { inStyleGallery: true } : {}),
                externalPlayback: lyricsTarget === 'companion' ? { title: 'External audio', artist: 'Echo Workshop', album: 'Demo Sessions',
                    playing: true, durationMs: 180000, line: { timeMs: 0, text: 'First light', translation: '晨光', romanization: null, words: [] } } : null,
                width: inStyleGallery ? 562 : 960, height: inStyleGallery ? 372 : 640 - insetTop - insetBottom,
                scaleFactor: 1, pixelWidth: inStyleGallery ? 562 : 960,
                pixelHeight: inStyleGallery ? 372 : 640 - insetTop - insetBottom,
                insetTop, insetBottom,
                // Same 960 × 640 windowed fixture as the native author CLI.
                ...(lyricsTarget === 'main' ? { safeArea: {
                    top: 61, bottom: insetBottom, backButton: [18, 17, 44, 44],
                    cornerControls: [633, 4.5, 315, 30], dragRegion: [0, 0, 960, 40],
                } } : {}),
                fullBleed: Boolean(fullBleed), fullscreen: false,
                focused: true, minRefreshIntervalMs: 150,
                visible: true, reducedMotion: false, frameIntervalMs: 150, preferences: null, systemFonts: null,
                ...(descriptor.lyrics_transparent ? { hostBackdrop: true, appearance: { lyricsInk: 0xffffff, text: 0xffffff, muted: 0xaaaaaa, accent: 0x78beaf, panel: 0x222222, appBg: 0x101010 } } : { appearance: null }),
                bundledFonts: [],
            } : undefined;
            const openPage = async () => previewPage(await (pageId === undefined
                ? process.invoke('page.open', null)
                : process.invoke('contribution.page', { id: pageId, lyricsView, ...(descriptor?.window ? {windowId:pageId} : {}) })));
            const page = await openPage();
            let firstFrame;
            if (page.layout?.body?.type === 'lyricsFrames') {
                if (!descriptor?.lyrics_frames || !['main', 'desktop', 'companion'].includes(lyricsTarget)) {
                    throw new Error('lyricsFrames requires renderFrames on a lyrics page.');
                }
                firstFrame = await previewLyricsFrame(process, pageId, {
                    ...lyricsView, height: 640, pixelHeight: 640, frameIntervalMs: 1000 / 60,
                    hostBackdrop: lyricsTarget === 'main'
                        && (page.layout.body.hostBackdrop ?? descriptor.lyrics_transparent ?? false),
                });
            }
            let updated = page;
            if (options.action) {
                const revision = process.pageRevision(pageId);
                const payload = pageAction(page, options.action, input, fields);
                if (lyricsView && options.action.startsWith('lyricsView.')) {
                    return { ...report, page, nativeAction: { method: options.action, input: payload.data } };
                }
                if (descriptor?.window) payload.windowId = pageId;
                if (lyricsView) payload.lyricsView = lyricsView;
                const result = await process.invoke(options.action, payload);
                if (result !== null) updated = previewPage(result);
                else if (process.pageRevision(pageId) !== revision) updated = await openPage();
            }
            if (options.mv) {
                const call = (operation, args) => process.invoke('provider.mv', { providerId: options.mv, operation, args });
                const current = { ...track, id: track.trackId ?? 'preview', durationSeconds: track.durationSeconds ?? 0 };
                await call('observe', { track: current, enabled: options.query === undefined, active:true, state:'playing', matching:{} });
                if (options.query !== undefined) await call('search', {trackId:current.id, query:options.query});
                if (options.candidate) await call('select', {trackId:current.id, candidateId:options.candidate});
                const { automatic, video } = await call('status', {});
                const selected = video ? { id:video.sourceLabel, title:video.title, startSeconds:video.startSeconds } : null;
                return { ...report, page: updated, mv: { provider:options.mv, ...automatic, selected } };
            }
            if (options.lyrics) {
                if (!contributions.lyrics.some(provider => provider.id === options.lyrics)) {
                    throw new Error(`Lyrics provider not found: ${options.lyrics}`);
                }
                const candidates = await process.invoke('lyrics.lookup', {
                    id: options.lyrics, automatic: options.automatic === true,
                    track: { trackId: null, album: null, durationSeconds: null, ...track },
                });
                return { ...report, page: updated, lyrics: { provider: options.lyrics, candidates } };
            }
            return { ...report, page: updated, ...(firstFrame ? { lyricsFrame: firstFrame } : {}) };
        } finally {
            await process.stop();
        }
    } finally {
        await rm(temp, { recursive: true, force: true });
    }
}
