export function catalogClient(invoke) {
    return {
        folderRoots: (source = 'Local') => invoke('library.folderRoots', { source }),
        folderChildren: (root, options = {}) => invoke('library.folderChildren', { ...options, root }),
        setAlbumRating: (id, rating) => invoke('library.setAlbumRating', { id, rating }),
        listeningMix: (recipe, exclude) => invoke('library.listeningMix', { recipe, exclude }),
        searchLyricLines: (query, after = 0) => invoke('library.searchLyricLines', { query, after }),
        enrichment: Object.freeze({
            scan: (after = null, { kinds } = {}) => invoke('library.enrichment.scan', kinds?.length ? { after, kinds } : { after }),
            fillTags: (trackId, change) => invoke('library.enrichment.fillTags', { ...change, trackId }),
        }),
        query: (options = {}) => invoke('library.query', options),
        track: (id, source = 'Local') => invoke('library.track', { id, source }),
        summary: () => invoke('library.summary'),
        album: id => invoke('library.album', { id }),
        albumForTrack: id => invoke('library.albumForTrack', { id }),
        relatedAlbums: (id, source = 'Local') => invoke('library.relatedAlbums', { id, source }),
        albumVersions: (id, source = 'Local') => invoke('library.albumVersions', { id, source }),
        similarLocalTracks: id => invoke('library.similarLocalTracks', { id }),
        artist: id => invoke('library.artist', { id }),
        artistByName: (name, source = 'Local') => invoke('library.artistByName', { name, source }),
        artistCredits: (name, source = 'Local') => invoke('library.artistCredits', { name, source }),
        albumCredits: (id, source = 'Local') => invoke('library.albumCredits', { id, source }),
        trackArtistCredits: id => invoke('library.trackArtistCredits', { id }),
        albumFavoriteStates: ids => invoke('library.albumFavoriteStates', { ids }),
        searchTracks: (rules, page = {}) => invoke('library.searchTracks', { ...page, rules }),
        tracksByIds: ids => invoke('library.tracksByIds', { ids }),
        trackSkipStats: id => invoke('library.trackSkipStats', { id }),
        trackVersions: (id, source = 'Local') => invoke('library.trackVersions', { id, source }),
        editTrackVersions: (id, revision, edit) => invoke('library.editTrackVersions', { id, revision, edit }),
        linkedTracks: (id, source = 'Local') => invoke('library.linkedTracks', { id, source }),
        albums: (options = {}) => invoke('library.query', { ...options, category: 'Albums' }),
        albumTracks: (id, options = {}) => invoke('library.albumTracks', { ...options, id }),
        artists: (options = {}) => invoke('library.query', { ...options, category: 'Artists' }),
        artistTracks: (id, options = {}) => invoke('library.artistTracks', { ...options, id }),
        artistAlbums: (id, options = {}) => invoke('library.artistAlbums', { ...options, id }),
        albumDetails: (id, source = 'Local') => invoke('library.albumDetails', { id, source }),
        artistDetails: (id, source = 'Local') => invoke('library.artistDetails', { id, source }),
        genres: (options = {}) => invoke('library.genres', options),
        genreAlbums: (id, options = {}) => invoke('library.genreAlbums', { ...options, id }),
        genreTracks: (id, options = {}) => invoke('library.genreTracks', { ...options, id }),
        facets: (facet, source = 'Local') => invoke('library.facets', { facet, source }),
        likedTracks: (options = {}) => invoke('library.query', { ...options, category: 'Liked' }),
        likedAlbums: (options = {}) => invoke('library.query', { ...options, category: 'LikedAlbums' }),
        playlists: (options = {}) => invoke('library.query', { ...options, category: 'Playlists' }),
        playlistTracks: (id, options = {}) => invoke('library.playlistTracks', { ...options, id }),
        playlistItems: (id, options = {}) => invoke('library.playlistItems', { ...options, id }),
        playlistSummary: id => invoke('library.playlistSummary', { id }),
        playlistSummaries: (options = {}) => invoke('library.playlistSummaries', options),
        findTrackInPlaylists: (trackId, options = {}) => invoke('library.findTrackInPlaylists', { ...options, trackId }),
        appendPlaylistTracks: (id, trackIds, duplicates = 'ask') => invoke('library.appendPlaylistTracks', { id, trackIds, duplicates }),
        transferPlaylistItems: (id, targetId, itemIds, mode = 'copy') => invoke('library.transferPlaylistItems', { id, targetId, itemIds, mode }),
        playlistGroups: (options = {}) => invoke('library.playlistGroups', options),
        playlistsInGroup: (groupId, options = {}) => invoke('library.playlistsInGroup', { ...options, groupId }),
        editPlaylistGroup: change => invoke('library.editPlaylistGroup', change),
        createPlaylistWithDetails: details => invoke('library.createPlaylistWithDetails', details),
        prependPlaylistTracks: (id, trackIds) => invoke('library.prependPlaylistTracks', { id, trackIds }),
        removePlaylistItems: (id, itemIds) => invoke('library.removePlaylistItems', { id, itemIds }),
        playPlaylist: (id, options = {}) => invoke('library.playPlaylist', { ...options, id }),
        queuePlaylist: (id, options = {}) => invoke('library.queuePlaylist', { ...options, id }),
        createPlaylist: (title, tracks = []) => invoke('library.createPlaylist', { title, tracks }),
        renamePlaylist: (id, title) => invoke('library.renamePlaylist', { id, title }),
        updatePlaylist: (id, change) => invoke('library.updatePlaylist', { ...change, id }),
        movePlaylistTrack: (id, trackId, position) => invoke('library.movePlaylistTrack', { id, trackId, position }),
        movePlaylistItem: (id, itemId, position) => invoke('library.movePlaylistItem', { id, itemId, position }),
        archivePlaylist: id => invoke('library.archivePlaylist', { id }),
        playlistRecovery: (page = 1) => invoke('library.playlistRecovery', { page }),
        restorePlaylistRecovery: ({ kind, id }) => invoke('library.restorePlaylistRecovery', { kind, id }),
        setPlaylistTracks: (id, tracks, present) => invoke('library.setPlaylistTracks', { id, tracks, present }),
        setLiked: (id, liked) => invoke('library.setLiked', { id, liked }),
        toggleTrackLiked: id => invoke('library.toggleTrackLiked', { id }),
        toggleAlbumLiked: id => invoke('library.toggleAlbumLiked', { id }),
        moveLikedTrack: (id, position) => invoke('library.moveLikedTrack', { id, position }),
        setTracksLiked: (ids, liked) => invoke('library.setTracksLiked', { ids, liked }),
        trackFavoriteStates: ids => invoke('library.trackFavoriteStates', { ids }),
        setArtistFavorite: (id, favorite) => invoke('library.setArtistFavorite', { id, favorite }),
        setAlbumLiked: (id, liked, source = 'Local') => invoke('library.setAlbumLiked', { id, liked, source }),
        tags: Object.freeze({
            list: (options = {}) => invoke('library.tags.list', options),
            items: (id, kind, page = 1) => invoke('library.tags.items', { id, kind, page }),
            mixedItems: (id, page = 1) => invoke('library.tags.mixedItems', { id, page }),
            change: change => invoke('library.tags.change', change),
        }),
        smart: Object.freeze({
            rules: (id, source = 'Local') => invoke('library.smart.rules', { id, source }),
            preview: (rules, page = 1) => invoke('library.smart.preview', { rules, page }),
            previewSummary: rules => invoke('library.smart.previewSummary', { rules }),
            create: (title, rules) => invoke('library.smart.save', { title, rules }),
            update: (id, title, rules) => invoke('library.smart.save', { id, title, rules }),
            freeze: (id, options = {}) => invoke('library.smart.freeze', { ...options, id }),
        }),
    };
}

export function transportShortcuts(invoke) {
    const control = (action, payload = {}) => invoke('playback.control', { action, ...payload });
    return {
        toggle: () => control('toggle'),
        pause: () => control('pause'),
        resume: () => control('resume'),
        stop: () => control('stop'),
        previous: () => control('previous'),
        next: () => control('next'),
        seek: seconds => control('seek', { seconds }),
        setVolume: volume => control('setVolume', { volume }),
    };
}

export function queueShortcuts(invoke) {
    const submit = (mode, id, source = 'Local') =>
        invoke('queue.submit', { mode, tracks: [{ kind: 'catalog', id, source }] });
    return {
        playTrack: (id, source) => submit('play', id, source),
        appendTrack: (id, source) => submit('append', id, source),
        playNextTrack: (id, source) => submit('playNext', id, source),
        playCollection: (collection, source = 'Local') => invoke('queue.collection', { mode: 'play', collection, source }),
        appendCollection: (collection, source = 'Local') => invoke('queue.collection', { mode: 'append', collection, source }),
    };
}

import { execFile as executeCudaWorker } from 'node:child_process';
import { dirname as cudaDirectory, isAbsolute as absoluteCudaPath, join as cudaPath } from 'node:path';
import { mkdtemp as makeConversionDir, rm as removeConversionDir, writeFile as writeConversionPlan } from 'node:fs/promises';
import { tmpdir as conversionTemp } from 'node:os';

let cudaBatchActive = false;

function validateCudaSamples(input) {
    if (!(input instanceof Float32Array) || !input.length || input.length > 1048576)
        throw new RangeError('Expected 1 to 1048576 float32 elements');
    if (cudaBatchActive) throw new Error('A CUDA batch is already running');
}

function cudaBatchSignal(options) {
    const signals = [sourceScope.getStore(), options.signal].filter(Boolean);
    const signal = signals.length ? AbortSignal.any(signals) : undefined;
    signal?.throwIfAborted();
    return signal;
}

function cudaWorkerPath() {
    const name = process.platform === 'win32' ? 'echo-workshop-cuda.exe' : 'echo-workshop-cuda';
    const binary = process.env.ECHO_WORKSHOP_CUDA_WORKER || cudaPath(cudaDirectory(process.execPath), name);
    if (!absoluteCudaPath(binary)) throw new Error('Expected an absolute CUDA worker path');
    return binary;
}

function runBatchWorker(binary, args, packet, options) {
    return new Promise((resolve, reject) => {
        let outcome;
        let pipeError;
        const child = executeCudaWorker(binary, args, { encoding: 'buffer', windowsHide: true,
            timeout: 10000, killSignal: 'SIGKILL', ...options }, (error, stdout, stderr) => {
            outcome = { error, stdout, stderr };
        });
        // execFile can report cancellation before the child has released its files.
        child.once('close', () => {
            const { error, stdout, stderr } = outcome;
            if (options.signal?.aborted) reject(options.signal.reason);
            else if (error?.code === 'ENOENT' || (Number(error?.code) >>> 0) === 0xc0000135)
                reject(new Error('Conversion worker or runtime dependency is unavailable', { cause: error }));
            else if (error) reject(new Error(stderr?.toString().trim() || error.message, { cause: error }));
            else if (pipeError) reject(pipeError);
            else resolve({ stdout, stderr });
        });
        // A missing driver or rejected batch can close the pipe before the write completes.
        child.stdin.on('error', error => { if (!['EPIPE', 'ECONNRESET'].includes(error.code)) pipeError = error; });
        child.stdin.end(packet);
    });
}

async function getCudaStatus(options = {}) {
    if (cudaBatchActive) throw new Error('A CUDA batch is already running');
    const signal = cudaBatchSignal(options);
    cudaBatchActive = true;
    try {
        const { stdout } = await runBatchWorker(cudaWorkerPath(), ['--probe'], Buffer.alloc(0), { signal, maxBuffer: 4096 });
        return { available: true, deviceName: stdout.toString().trim(), reason: null };
    } catch (error) {
        signal?.throwIfAborted();
        return { available: false, deviceName: null, reason: error.message };
    } finally {
        cudaBatchActive = false;
    }
}

async function runCuda(ptx, input, options = {}) {
    if (typeof ptx !== 'string' || !ptx.length || ptx.length > 262144 ||
        Buffer.byteLength(ptx) > 262144 || ptx.includes('\0')) throw new RangeError('Expected up to 256 KiB of PTX');
    validateCudaSamples(input);
    const signal = cudaBatchSignal(options);
    const binary = cudaWorkerPath();
    const code = Buffer.from(ptx);
    const header = Buffer.alloc(8);
    header.writeUInt32LE(code.length);
    header.writeUInt32LE(input.length, 4);
    const byteLength = input.byteLength;
    const packet = Buffer.concat([header, code, Buffer.from(input.buffer, input.byteOffset, byteLength)]);
    cudaBatchActive = true;
    try {
        const { stdout } = await runBatchWorker(binary, [], packet, { signal, maxBuffer: Math.max(4096, byteLength) });
        if (stdout.length !== byteLength) throw new Error('Incomplete CUDA result');
        return new Float32Array(Uint8Array.from(stdout).buffer);
    } finally {
        cudaBatchActive = false;
    }
}

async function convertAudio(request, input, options = {}) {
    validateCudaSamples(input);
    if (![1, 2].includes(request.channels) || input.length % request.channels || !input.every(Number.isFinite))
        throw new RangeError('Expected complete finite mono or stereo PCM frames');
    const signal = cudaBatchSignal(options);
    const packet = Buffer.from(new Uint8Array(input.buffer, input.byteOffset, input.byteLength));
    const renderer = process.env.ECHO_CONNECT_SRC_RENDERER_PATH || cudaPath(cudaDirectory(cudaWorkerPath()), process.platform === 'win32'
        ? 'echo-connect-src-renderer.exe' : 'echo-connect-src-renderer');
    if (!absoluteCudaPath(renderer)) throw new Error('Expected an absolute conversion renderer path');
    cudaBatchActive = true;
    let directory;
    try {
        const config = await hostInvoke('audio.conversion.prepare', request);
        signal?.throwIfAborted();
        directory = await makeConversionDir(cudaPath(conversionTemp(), 'echo-workshop-convert-'));
        const path = cudaPath(directory, 'plan.json');
        await writeConversionPlan(path, JSON.stringify(config));
        const { stdout, stderr } = await runBatchWorker(renderer, ['--config', path], packet, {
            signal, maxBuffer: 72 * 1024 * 1024,
            env: { ...process.env, TEMP: directory, TMP: directory, TMPDIR: directory },
        });
        const prefix = 'ECHO_CONNECT_SRC_STATUS ';
        const line = stderr.toString().split(/\r?\n/u).find(line => line.startsWith(prefix));
        if (!line) throw new Error('Missing conversion report');
        const status = JSON.parse(line.slice(prefix.length));
        if (status.mode !== config.mode || !['cpu', 'cuda'].includes(status.backend)
            || status.inputFrames !== packet.length / (Float32Array.BYTES_PER_ELEMENT * config.channels))
            throw new Error('Invalid conversion report');
        if (config.mode === 'src') {
            if (!status.outputFrames || stdout.length !== status.outputFrames * config.channels * Float32Array.BYTES_PER_ELEMENT)
                throw new Error('Incomplete PCM output');
        } else if (status.nativeSampleRate !== config.nativeSampleRate || status.stabilityRecoveries !== 0
            || stdout.length < 92 || stdout.toString('ascii', 0, 4) !== 'DSD '
            || stdout.readBigUInt64LE(12) !== BigInt(stdout.length)) {
            throw new Error('Invalid DSF output');
        }
        const bytes = Uint8Array.from(stdout);
        const data = config.mode === 'src' ? new Float32Array(bytes.buffer) : bytes;
        return { data, firBackend: status.backend, fallbackReason: status.fallbackReason || null };
    } finally {
        try {
            if (directory) await removeConversionDir(directory, { recursive: true, force: true, maxRetries: 2 });
        } finally { cudaBatchActive = false; }
    }
}

import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';
import { Console } from 'node:console';
import { AsyncLocalStorage } from 'node:async_hooks';
import { createConnection } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
const sourceScope = new AsyncLocalStorage();

// Node's built-in fetch can report an HTTP/2 idle timeout on a stream whose response was already
// cancelled, with nothing left to listen for it. That is not the plugin failing, so it is ignored;
// any other uncaught error still ends the process as Node would.
process.on('uncaughtException', (error, origin) => {
    if (origin === 'uncaughtException' && error?.code === 'UND_ERR_INFO') return;
    process.stderr.write(`${error?.stack ?? error}\n`);
    process.exit(1);
});

const [, , pluginEntry, pluginId, pluginTitle, pluginDataRoot] = process.argv;
const write = process.stdout.write.bind(process.stdout);
globalThis.console = new Console(process.stderr);
const send = (frame) => write(JSON.stringify(frame) + '\n');
const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
let nextId = 0;
let stopping = false;
let start;
const started = new Promise(resolve => { start = resolve; });
const pending = new Map();
const events = new Map();
const subscriptions = new Map();
const latestEvents = new Map();
let listening = '';
function syncEvents() {
    const names = new Set(subscriptions.keys());
    if (events.size > 0) names.add('playback.changed');
    const ordered = [...names].sort();
    const key = ordered.join(',');
    if (stopping || key === listening) return;
    listening = key;
    send({ type: 'listen', enabled: ordered.length > 0, events: ordered });
}

function coalescedEvents(listener) {
    let active = true;
    let running = false;
    const pendingEvents = new Map();
    const deliver = async (event, value) => {
        if (!active || stopping) return;
        const key = event === 'library.changed' ? event + ':' + value.source : event;
        pendingEvents.set(key, [event, value]);
        if (running) return;
        running = true;
        while (active && !stopping && pendingEvents.size > 0) {
            const [key, next] = pendingEvents.entries().next().value;
            pendingEvents.delete(key);
            try { await listener(...next); }
            catch (error) { console.error(error); }
        }
        running = false;
    };
    return { deliver, close() { active = false; pendingEvents.clear(); } };
}

function subscribe(event, listener) {
    if (typeof listener !== 'function') throw new TypeError('Expected an event callback');
    let handlers = subscriptions.get(event);
    if (!handlers) subscriptions.set(event, handlers = new Set());
    const delivery = coalescedEvents((_, value) => listener(value));
    const deliver = value => delivery.deliver(event, value);
    handlers.add(deliver);
    const initial = latestEvents.get(event);
    if (initial) {
        for (const value of initial.values()) queueMicrotask(() => void deliver(value));
    }
    syncEvents();
    return () => {
        delivery.close();
        handlers.delete(deliver);
        if (handlers.size === 0 && subscriptions.get(event) === handlers) {
            subscriptions.delete(event);
            latestEvents.delete(event);
        }
        syncEvents();
    };
}
const hostInvoke = (method, input) => {
    if (stopping) return Promise.reject(new Error('Plugin is stopping'));
    if (pending.size >= 32) return Promise.reject(new Error('Too many pending host calls'));
    return new Promise((resolve, reject) => {
        const id = ++nextId;
        pending.set(id, { resolve, reject });
        try { send({ type: 'host', id, method, input }); }
        catch (error) { pending.delete(id); reject(error); }
    });
};
const tagProviders = {
    metadata: new Map(),
    covers: new Map(),
};
function tagProviderApi(kind) {
    const providers = tagProviders[kind];
    return Object.freeze({
        registerProvider(id, options, handler) {
            if (!registrationOpen) throw new Error('Register contributions during activation');
            if (typeof options === 'function') {
                handler = options;
                options = undefined;
            }
            if (typeof id !== 'string' || !/^[a-z0-9_.-]{1,128}$/i.test(id)
                || typeof handler !== 'function' || providers.has(id) || providers.size >= 16) {
                throw new TypeError('Invalid or duplicate tag provider');
            }
            const provider = { id, title: String(options?.title ?? id).slice(0, 160), handler };
            providers.set(id, provider);
            return () => providers.delete(id);
        },
    });
}

async function queryTagProviders(input, signal) {
    const groups = await Promise.all(Object.entries(tagProviders).flatMap(([kind, providers]) =>
        Array.from(providers.values(), async ({ id, title, handler }) => {
            const timeout = new AbortController();
            const deadline = setTimeout(() => timeout.abort(new Error('Provider timed out')), 2500);
            const providerSignal = AbortSignal.any([signal, timeout.signal]);
            let abort;
            try {
                const result = await Promise.race([
                    Promise.resolve().then(() => {
                        providerSignal.throwIfAborted();
                        return handler({
                            track: structuredClone(input.track),
                            provider: { pluginId, providerId: id },
                            signal: providerSignal,
                        });
                    }),
                    new Promise((_, reject) => {
                        abort = () => reject(providerSignal.reason);
                        if (providerSignal.aborted) abort();
                        else providerSignal.addEventListener('abort', abort, { once: true });
                    }),
                ]);
                const candidates = Array.isArray(result?.candidates) ? result.candidates : [];
                return candidates.slice(0, 12).filter(item => item && typeof item === 'object').map(item => {
                    const candidate = { kind, provider: title };
                    for (const key of ['title', 'artist', 'album', 'albumArtist', 'genre', 'source', 'description', 'imageUrl']) {
                        if (typeof item[key] === 'string') candidate[key] = item[key].slice(0, key === 'imageUrl' ? 4096 : 512);
                    }
                    for (const key of ['year', 'trackNo', 'discNo', 'bpm', 'confidence']) {
                        if (Number.isFinite(item[key])) candidate[key] = item[key];
                    }
                    return candidate;
                });
            } catch (error) {
                if (!signal.aborted) console.error(`Tag provider ${id}: ${errorText(error)}`);
                return [];
            } finally {
                clearTimeout(deadline);
                providerSignal.removeEventListener('abort', abort);
            }
        })
    ));
    return groups.flat().sort((a, b) => (b.confidence ?? 0) - (a.confidence ?? 0)).slice(0, 24);
}
const pages = new Map();
const lyricsRenderers = new Map();
const pageActions = new Map();
const commands = new Map();
const serviceCommands = new Map();
const playerBarActions = new Map();
const playerBarLayouts = new Map();
const lyricsBarLayouts = new Map();
const playerBarItems = new Set([
    'track', 'previous', 'playPause', 'next', 'seek', 'like', 'lyrics',
    'queue', 'volume', 'connect', 'spacer',
]);
const lyricsBarItems = new Set([
    'track', 'previous', 'playPause', 'next', 'seek', 'like', 'queue', 'spacer',
    'playbackMode', 'time', 'volumeSlider', 'desktopLyrics', 'lyricsSettings',
]);
const playerBarIcons = new Set(['listMusic', 'bookmark', 'heart', 'radio', 'clock', 'star']);
const trackMenuActions = new Map();
const sources = new Map();
const lyricsProviders = new Map();
const artistArtworkProviders = new Map();
const mvProviders = new Map();
const invocations = new Map();
let registrationOpen = true;

function register(registry, id, options, callbacks) {
    const title = options?.title ?? id;
    if (!registrationOpen) throw new Error('Register contributions during activate');
    if (typeof id !== 'string' || !/^[a-z0-9_.-]{1,128}$/i.test(id) || registry.has(id)
        || typeof title !== 'string' || !title.trim()
        || Object.values(callbacks).some(callback => typeof callback !== 'function')) {
        throw new TypeError('Invalid or duplicate contribution');
    }
    registry.set(id, { title, ...callbacks });
}

function descriptors(registry) {
    return Array.from(registry, ([id, { title }]) => ({ id, title }));
}

function registerSurfaceAction(registry, id, options, run) {
    if (registry.size >= 16 || typeof options?.title !== 'string'
        || Buffer.byteLength(options.title) > 512) throw new TypeError('Invalid surface action');
    register(registry, id, options, { run });
    registry.get(id).localOnly = options.localOnly === true;
}

function surfaceDescriptors(registry) {
    return Array.from(registry, ([commandId, { title, localOnly, layoutOnly, icon }]) =>
        ({ commandId, title, localOnly, layoutOnly, icon }));
}

function registerPlayerBarAction(id, options, run) {
    const { icon, layoutOnly } = options ?? {};
    if ((icon !== undefined && !playerBarIcons.has(icon))
        || (layoutOnly !== undefined && typeof layoutOnly !== 'boolean')) {
        throw new TypeError('Invalid player bar action options');
    }
    registerSurfaceAction(playerBarActions, id, options, run);
    Object.assign(playerBarActions.get(id), { icon, layoutOnly });
}

function registerPlayerBarLayout(id, options, lyrics = false) {
    const { title, items, groups, appearance = {} } = options ?? {};
    const layouts = lyrics ? lyricsBarLayouts : playerBarLayouts;
    const types = lyrics ? lyricsBarItems : playerBarItems;
    const groupNames = ['left', 'center', 'right'];
    const grouped = groups !== undefined;
    if (grouped && (items !== undefined || !groups || typeof groups !== 'object'
        || Object.keys(groups).length !== groupNames.length || !groupNames.every(name => Object.hasOwn(groups, name)))) {
        throw new TypeError('Invalid player bar groups');
    }
    const lists = grouped ? groupNames.map(name => groups[name]) : [items];
    if (layouts.size >= 4 || typeof title !== 'string' || Buffer.byteLength(title) > 128
        || !lists.every(Array.isArray) || lists.reduce((total, list) => total + list.length, 0) > 12
        || (lyrics && (!appearance || typeof appearance !== 'object' || Array.isArray(appearance)))) {
        throw new TypeError('Invalid player bar layout');
    }
    const keys = new Set();
    const normalize = item => {
        const type = item?.type;
        const action = type === 'action';
        if ((!action && !types.has(type))
            || (action && (typeof item.id !== 'string' || !/^[a-z0-9_.-]{1,128}$/i.test(item.id)))
            || Object.keys(item).some(key => key !== 'type' && !(action && key === 'id'))) {
            throw new TypeError('Invalid player bar item');
        }
        if (type === 'spacer') return { type };
        const key = action ? 'action:' + item.id : type;
        if (keys.has(key)) throw new TypeError('Duplicate player bar item');
        keys.add(key);
        return action ? { type, id: item.id } : { type };
    };
    const normalized = lists.map(list => Array.from(list, normalize));
    if (!keys.has('playPause')) throw new TypeError('Player bar layouts require playPause');
    if (lyrics && !keys.has('seek')) throw new TypeError('Lyrics bar layouts require seek');
    register(layouts, id, { title }, {});
    const layout = grouped
        ? { groups: Object.fromEntries(groupNames.map((name, index) => [name, normalized[index]])) }
        : { items: normalized[0] };
    Object.assign(layouts.get(id), { ...layout, ...(lyrics ? { lyrics: appearance } : {}) });
}

async function runSurfaceAction({ id, track }, signal) {
    const action = (track ? trackMenuActions : playerBarActions).get(id);
    if (!action) throw new Error('Surface action does not exist');
    const selected = track ?? await hostInvoke('playback.getCurrentTrack');
    signal.throwIfAborted();
    const result = await action.run({ track: selected, signal });
    if (result == null) return {};
    const { page, notice } = result;
    if (typeof result !== 'object' || Array.isArray(result)
        || (page !== undefined && !pages.has(page))
        || (notice !== undefined && (typeof notice !== 'string' || Buffer.byteLength(notice) > 512))) {
        throw new TypeError('Invalid surface action result');
    }
    return { page, notice };
}

async function readCatalog(method, source, { page = 1, pageSize = 24, query, collectionId }) {
    if (!Number.isInteger(page) || page < 1 || page > 4294967295 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 24)
        throw new Error('Invalid source page');
    if (method === 'search' && (typeof query !== 'string' || Buffer.byteLength(query) > 1024))
        throw new Error('Invalid source query');
    if (collectionId != null && (typeof collectionId !== 'string' || !collectionId.trim() || Buffer.byteLength(collectionId) > 512))
        throw new Error('Invalid source collection ID');
    const input = { page, pageSize, ...(method === 'search' ? { query } : { collectionId }) };
    if (source.plugin !== pluginId) return hostInvoke('sources.' + method, { source, ...input });
    const handler = sources.get(source.provider)?.[method];
    if (!handler) throw new Error('Source does not support this operation');
    const timeout = AbortSignal.timeout(12000);
    const parent = sourceScope.getStore();
    const signal = parent ? AbortSignal.any([parent, timeout]) : timeout;
    const result = await handler({ ...input, signal });
    signal.throwIfAborted();
    const { tracks, collections = [], hasMore = false } = result;
    if (!Array.isArray(tracks) || !Array.isArray(collections) || tracks.length + collections.length > pageSize)
        throw new Error('Invalid source page');
    return { tracks, collections, hasMore };
}

async function startLyricsFrames(input, signal) {
    const page = pages.get(input.id);
    if (!page?.renderFrames || !['lyrics-view', 'desktop-lyrics', 'companion-lyrics'].includes(page.placement))
        throw new Error('This lyrics page has no frame renderer');
    const socket = createConnection({ host: '127.0.0.1', port: input.port, signal });
    const lifecycle = new AbortController();
    socket.on('error', () => socket.destroy());
    socket.once('close', () => lifecycle.abort());
    const write = bytes => new Promise((resolve, reject) => {
        socket.write(bytes, error => error ? reject(error) : resolve());
    });
    await write(input.secret);
    let writing = false;
    let nextFrameAt = 0;
    let viewport = input.lyricsView;
    const viewportListeners = new Set();
    const updates = input.liveViewport ? createInterface({ input: socket, crlfDelay: Infinity }) : null;
    updates?.on('line', line => {
        try { viewport = JSON.parse(line); } catch { return; }
        for (const listener of viewportListeners) void listener.deliver('viewport', viewport);
    });
    const onViewportChanged = input.liveViewport ? listener => {
        const update = coalescedEvents((_, value) => listener(value));
        viewportListeners.add(update);
        if (viewport !== input.lyricsView) void update.deliver('viewport', viewport);
        return () => { viewportListeners.delete(update); update.close(); };
    } : undefined;
    const publish = async (width, height, bgra) => {
        lifecycle.signal.throwIfAborted();
        if (!Number.isInteger(width) || !Number.isInteger(height)
            || width < 1 || height < 1 || width > 3840 || height > 3840
            || width * height > 3840 * 2160
            || !(bgra instanceof Uint8Array) || bgra.byteLength !== width * height * 4)
            throw new RangeError('Invalid BGRA lyrics frame');
        if (writing) throw new Error('Await the previous published lyrics frame');
        writing = true;
        const header = Buffer.allocUnsafe(8);
        header.writeUInt32LE(width);
        header.writeUInt32LE(height, 4);
        try {
            const now = performance.now();
            const wait = nextFrameAt - now;
            if (wait >= 1) await delay(wait, undefined, { signal: lifecycle.signal });
            lifecycle.signal.throwIfAborted();
            // Keep the cadence through timer jitter without sending a backlog after a stall.
            nextFrameAt = Math.max(nextFrameAt, now)
                + Math.max(1000 / 240, viewport.frameIntervalMs ?? 1000 / 60);
            socket.cork();
            const headerWritten = write(header);
            const frameWritten = write(bgra);
            socket.uncork();
            await Promise.all([headerWritten, frameWritten]);
        } finally {
            writing = false;
        }
    };
    const previous = lyricsRenderers.get(input.id);
    previous?.stop();
    const renderer = {
        stop() {
            lifecycle.abort();
            socket.destroy();
        },
        done: Promise.resolve(previous?.done).then(() => {
            lifecycle.signal.throwIfAborted();
            return page.renderFrames({ lyricsView: viewport, signal: lifecycle.signal, publish, onViewportChanged });
        }).catch(async error => {
            if (lifecycle.signal.aborted || socket.destroyed) return;
            const message = Buffer.from(String(error?.message ?? error).trim() || 'Unknown error').subarray(0, 4096);
            const header = Buffer.alloc(8);
            header.writeUInt32LE(message.length, 4);
            await write(Buffer.concat([header, message])).catch(() => {});
        }).finally(() => {
            if (lyricsRenderers.get(input.id) === renderer) lyricsRenderers.delete(input.id);
            updates?.close();
            for (const listener of viewportListeners) listener.close();
            viewportListeners.clear();
            socket.destroy();
        }),
    };
    lyricsRenderers.set(input.id, renderer);
    return null;
}

async function invokeContribution(method, input, signal, handle, progress) {
    switch (method) {
        case 'contribution.lyricsFrames': return startLyricsFrames(input, signal);
        case 'contribution.lyricsPreset.capture': {
            const preset = pages.get(input.id)?.lyricsPreset;
            if (!preset) return null;
            const settings = (await preset.capture()) ?? null;
            if (Buffer.byteLength(JSON.stringify(settings)) > 16 * 1024) throw new RangeError('Lyrics preset exceeds 16 KiB');
            return settings;
        }
        case 'contribution.lyricsPreset.apply': {
            const preset = pages.get(input.id)?.lyricsPreset;
            if (!preset) throw new Error('This lyrics style cannot restore saved plugin settings');
            await preset.apply({ settings: input.settings, signal });
            return null;
        }
        case 'contribution.page': {
            const page = pages.get(input.id);
            if (!page) throw new Error('Plugin page does not exist');
            return page.open({ signal, windowId: page.window ? input.id : null,
                lyricsView: page.placement ? input.lyricsView ?? null : null });
        }
        case 'contribution.trackLike': return sourceTrackLike(input.id, {
            providerTrackId: input.providerTrackId, liked: input.liked, signal,
        });
        case 'contribution.search':
        case 'contribution.browse':
        case 'contribution.detail':
        case 'contribution.albumShelf':
        case 'contribution.resolve': {
            const provider = sources.get(input.id);
            if (!provider) throw new Error('Search source does not exist');
            const { id, ...request } = input;
            const fn = provider[method.slice('contribution.'.length)];
            if (!fn) throw new Error('Source does not support this operation');
            return fn({ ...request, signal });
        }
        case 'contribution.command': {
            const command = serviceCommands.get(input.id) ?? commands.get(input.id);
            if (!command) throw new Error('Plugin command does not exist');
            return command.run(input.input, { callerPluginId: input.callerPluginId, signal });
        }
        case 'contribution.surfaceAction': return runSurfaceAction(input, signal);
        case 'provider.mv': return dispatchMv(mvProviders, input, signal);
        case 'tags.lookup': return queryTagProviders(input, signal);
        case 'artistArtwork.lookup': {
            const provider = artistArtworkProviders.get(input.id);
            if (!provider) throw new Error('Artist artwork provider does not exist');
            const candidate = await provider.lookup({ artist: input.artist, signal });
            signal.throwIfAborted();
            if (candidate == null) return null;
            const { artistName, imageUrl, dataUrl } = candidate;
            const validImage = dataUrl == null && typeof imageUrl === 'string'
                && imageUrl.startsWith('https://') && Buffer.byteLength(imageUrl) <= 4096;
            const validData = imageUrl == null && typeof dataUrl === 'string'
                && /^data:image\/(png|jpeg);base64,/.test(dataUrl)
                && dataUrl.length <= Math.ceil(256 * 1024 / 3) * 4 + 'data:image/jpeg;base64,'.length;
            if (typeof artistName !== 'string' || !artistName.trim() || Buffer.byteLength(artistName) > 4096
                || !(validImage || validData)) {
                throw new TypeError('Invalid artist artwork candidate');
            }
            return { artistName, imageUrl, dataUrl };
        }
        case 'lyrics.lookup': {
            const provider = lyricsProviders.get(input.id);
            if (!provider) throw new Error('Lyrics provider does not exist');
            const exact = input.exact === true;
            if (exact) return provider.lookup(input.track, signal, { timeoutMs: 6000, collectAllCandidates: !input.automatic, exact });
            const rows = await searchLyricsSource(provider, input.track, !input.automatic, signal);
            if (rows.length) return rows;
            const title = input.track.osuIdentity?.title || input.track.title;
            if (typeof title !== 'string' || !title.trim()) return [];
            const base = title.normalize('NFKC').replace(/\s*[(\[【][^()\[\]【】]+[)\]】]\s*$/u, '').trim();
            const track = { ...input.track, title: base || title, artist: '', album: null, durationSeconds: null };
            const similar = await searchLyricsSource(provider, track, true, signal);
            return similar.map(row => ({ ...row, similarSearch: true }));
        }
        case 'lyrics.match': return matchOriginalLyrics(input.track, signal, progress, input.threshold);
        default:
            if (method.startsWith('page.action.')) {
                const action = pageActions.get(method.slice('page.action.'.length));
                if (action) return action.run({ fields: input?.fields ?? {}, data: input?.data ?? null,
                    windowId: input?.windowId ?? null, lyricsView: input?.lyricsView ?? null, signal });
            }
            if (handle) return handle({ method, input, signal }, context);
            if (method === 'page.open') return { title: pluginTitle ?? pluginId };
            throw new Error('Plugin action does not exist');
    }
}

function sourceCollectionActions() {
    return {
        detailAvailable: true,
        trackLike: (provider, providerTrackId, liked, signal) =>
            sourceTrackLike(provider, { providerTrackId, liked, signal }),
        playCollection: (providerId, collectionId, options = {}) => hostInvoke('sources.playCollection', {
            providerId, collectionId, startTrackId: options.startTrackId,
        }),
        queueCollectionTrack: (providerId, collectionId, startTrackId, queueMode) =>
            hostInvoke('sources.playCollection', { providerId, collectionId, startTrackId, queueMode }),
        cancelCollection: () => hostInvoke('sources.cancelCollection', {}),
        collectionStatus: () => hostInvoke('sources.collectionStatus', {}),
    };
}

async function sourceTrackLike(provider, request) {
    const handler = sources.get(provider)?.trackLike;
    if (!handler) return null;
    const { providerTrackId: track, liked, signal } = request;
    if (typeof track !== 'string' || !track.trim() || Buffer.byteLength(track) > 512 ||
        (liked !== undefined && typeof liked !== 'boolean')) throw new TypeError('Invalid source track like');
    signal?.throwIfAborted();
    const state = await handler(request);
    if (state == null) return null;
    if (typeof state.liked !== 'boolean') throw new TypeError('Invalid source track like response');
    if (typeof liked === 'boolean' && !stopping) send({ type: 'source-track-like', provider, track, liked: state.liked });
    return { liked: state.liked };
}

function stageRuns(line) {
    const normalized = value => value.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ');
    const time = value => Number.isInteger(value) && value >= 0 && value <= 0xffffffff;
    const text = normalized(line.text);
    const result = [];
    const words = line.words ?? [];
    let cursor = 0;
    for (const [index, word] of words.entries()) {
        if (!word.text || !time(word.startMs)) continue;
        const wordText = normalized(word.text);
        const from = text.indexOf(wordText, cursor);
        if (from < 0) continue;
        if (from > cursor) result.push({ text: text.slice(cursor, from) });
        const candidate = word.endMs ?? words[index + 1]?.startMs ?? line.endMs;
        const endMs = time(candidate) && candidate >= word.startMs ? candidate : word.startMs;
        result.push({ text: wordText, startMs: word.startMs, endMs });
        cursor = from + wordText.length;
    }
    if (cursor === 0 && text && time(line.timeMs)) {
        const endMs = time(line.endMs) && line.endMs >= line.timeMs ? line.endMs : line.timeMs;
        return [{ text, startMs: line.timeMs, endMs }];
    }
    if (cursor < text.length) result.push({ text: text.slice(cursor) });
    return result;
}

const context = Object.freeze({
    compute: Object.freeze({ getCudaStatus, runCuda, convertAudio }),
    contentRoot: process.cwd(),
    dataRoot: pluginDataRoot ?? process.cwd(),
    pluginId,
    hostInvoke,
    storage: Object.freeze({
        ...pluginStorage(true, pluginDataRoot, 'storage.json'),
        ...bucketStorage('.', 'storage'),
    }),
    credentials: Object.freeze({
        get: key => hostInvoke('credentials.get', { key }),
        set: (key, value) => hostInvoke('credentials.set', { key, value }),
        remove: key => hostInvoke('credentials.remove', { key }),
    }),
    network: Object.freeze({
        request: (url, options = {}) => hostInvoke('network.request', { ...options, url }),
    }),
    lyrics: Object.freeze({
        providers: () => hostInvoke('lyrics.providers'),
        search: (track, source) => hostInvoke('lyrics.search', { track, source }),
        applyProvider: (target, lyrics) => hostInvoke('lyrics.applyProvider', { ...target, lyrics }),
        editCurrent: (expectedSequence, edit) => hostInvoke('lyrics.editCurrent', { ...edit, expectedSequence }),
        stageRuns,
        registerProvider(id, options, handler) {
            if (typeof handler !== 'function') throw new TypeError('Expected a lyrics lookup callback');
            register(lyricsProviders, id, options, {
                async lookup(track, signal, lookup) {
                    const rows = await handler({ track, signal, automatic: !lookup.collectAllCandidates, exact: lookup.exact === true });
                    signal.throwIfAborted();
                    return normalizeProviderLyrics(rows, options?.title ?? id, pluginId + ':' + id);
                },
            });
        },
        get: trackId => hostInvoke('lyrics.readTrack', { trackId }),
        getCurrent: (expected = {}) => hostInvoke('lyrics.getCurrent', expected),
        matchAmll: sequence => hostInvoke('lyrics.matchAmll', { sequence }),
        onChanged: listener => subscribe('lyrics.changed', listener),
        fillMissing: (trackId, lyrics) => hostInvoke('lyrics.fillMissing', { trackId, lyrics }),
        applyCustom: (trackId, text, format = 'lrc') => hostInvoke('lyrics.applyCustom', { trackId, text, format }),
        setOffset: (trackId, offsetMs) => hostInvoke('lyrics.setOffset', { trackId, offsetMs }),
        setCurrentOffset: offsetMs => hostInvoke('lyrics.setCurrentOffset', { offsetMs }),
        markInstrumental: trackId => hostInvoke('lyrics.markInstrumental', { trackId }),
        clearOverride: trackId => hostInvoke('lyrics.clearOverride', { trackId }),
    }),
    sleepTimer: Object.freeze({
        getStatus: () => hostInvoke('sleepTimer.getStatus'),
        start: input => hostInvoke('sleepTimer.start', input),
        cancel: () => hostInvoke('sleepTimer.cancel'),
        onTick: listener => subscribe('sleepTimer.tick', listener),
    }),
    media: Object.freeze({
        current: () => hostInvoke('media.current'),
    }),
    home: Object.freeze({
        overview: (source = 'Local') => hostInvoke('home.overview', { source }),
        activity: (source = 'Local') => hostInvoke('home.activity', { source }),
        daily: (source = 'Local') => hostInvoke('home.daily', { source }),
        sample: (source = 'Local') => hostInvoke('home.sample', { source }),
        recommendations: (source = 'Local') => hostInvoke('home.recommendations', { source }),
        sections: (options = {}) => hostInvoke('home.sections', options),
        year: (year, source = 'Local') => hostInvoke('home.year', { year, source }),
        excludeTrack: (id, source = 'Local') => hostInvoke('home.excludeTrack', { id, source }),
    }),
    library: Object.freeze({
        ...catalogClient(hostInvoke),
        onChanged: listener => subscribe('library.changed', listener),
        onFavoritesChanged: listener => subscribe('library.likedChanged', listener),
    }),
    artwork: Object.freeze({
        previewUrl: url => hostInvoke('artwork.previewUrl', { url }),
        track: (id, source = 'Local') => hostInvoke('artwork.track', { id, source }),
        album: (id, source = 'Local') => hostInvoke('artwork.album', { id, source }),
        artist: (id, source = 'Local') => hostInvoke('artwork.artist', { id, source }),
        onArtistChanged: listener => subscribe('artwork.artistChanged', listener),
        registerArtistProvider: (id, options, lookup) => register(artistArtworkProviders, id, options, { lookup }),
        current: sequence => hostInvoke('artwork.current', { sequence }),
        getPalette: sequence => hostInvoke('artwork.getPalette', { sequence }),
        onPaletteChanged: listener => subscribe('artwork.paletteChanged', listener),
        onCurrentChanged: listener => subscribe('artwork.currentChanged', listener),
    }),
    history: Object.freeze({
        list: (options = {}) => hostInvoke('history.list', options),
        review: (options = {}) => hostInvoke('history.review', options),
    }),
    playback: Object.freeze({
        bookmarks: Object.freeze({
            list: (id, source = 'Local') => hostInvoke('playback.bookmarks.list', { id, source }),
            add: sequence => hostInvoke('playback.bookmarks.edit', { action: 'add', sequence }),
            jump: (sequence, bookmarkId) => hostInvoke('playback.bookmarks.edit', { action: 'jump', sequence, bookmarkId }),
            rename: (track, bookmarkId, label) => hostInvoke('playback.bookmarks.edit', { action: 'rename', track, bookmarkId, label }),
            remove: (track, bookmarkId) => hostInvoke('playback.bookmarks.edit', { action: 'remove', track, bookmarkId }),
        }),
        savedSegments: Object.freeze({
            list: (options = {}) => hostInvoke('playback.savedSegments.list', options),
            edit: edit => hostInvoke('playback.savedSegments.edit', edit),
            play: id => hostInvoke('playback.savedSegments.play', { id }),
        }),
        onChanged: listener => subscribe('playback.changed', listener),
        onTrackChanged: listener => subscribe('playback.trackChanged', listener),
        onClock: listener => subscribe('playback.clock', listener),
        onTransportChanged: listener => subscribe('playback.transportChanged', listener),
        get: () => hostInvoke('playback.get'),
        getClock: () => hostInvoke('playback.getClock'),
        getTransport: () => hostInvoke('playback.getTransport'),
        seekTrack: (sequence, seconds) => hostInvoke('playback.seekTrack', { sequence, seconds }),
        seekTrackBy: (sequence, seconds) => hostInvoke('playback.seekTrack', { sequence, seconds, relative: true }),
        getMusicMetadata: sequence => hostInvoke('playback.getMusicMetadata', { sequence }),
        getCurrentTrack: () => hostInvoke('playback.getCurrentTrack'),
        getRate: () => hostInvoke('playback.getRate'),
        getSpeed: () => hostInvoke('playback.getSpeed'),
        setSpeed: (rate, mode) => hostInvoke('playback.setSpeed', { rate, mode }),
        getSegmentLoop: () => hostInvoke('playback.getSegmentLoop'),
        editSegmentLoop: (trackInstance, edit) => hostInvoke('playback.editSegmentLoop', { trackInstance, edit }),
        setRate: rate => hostInvoke('playback.setRate', { rate }),
        control: command => hostInvoke('playback.control', command),
        ...transportShortcuts(hostInvoke),
        setMode: mode => hostInvoke('playback.control', { action: 'setMode', mode }),
        seekBy: seconds => hostInvoke('playback.control', { action: 'seekBy', seconds }),
        setShuffle: enabled => hostInvoke('playback.control', { action: 'setShuffle', enabled }),
        toggleShuffle: () => hostInvoke('playback.control', { action: 'toggleShuffle' }),
        setRepeat: mode => hostInvoke('playback.control', { action: 'setRepeat', mode }),
        cycleRepeat: () => hostInvoke('playback.control', { action: 'cycleRepeat' }),
        getLyrics: () => hostInvoke('lyrics.get'),
    }),
    audio: Object.freeze({
        vst3: Object.freeze({ getStatus: () => hostInvoke('audio.vst3.getStatus', {}) }),
        canvas: Object.freeze({
            start: options => hostInvoke('audio.canvas.start', options),
            analysisInput: sequence => hostInvoke('audio.canvas.analysisInput', { sequence }),
            registerCachedAsset: (sequence, relativePath) => hostInvoke('audio.canvas.registerCachedAsset', { sequence, relativePath }),
            status: id => hostInvoke('audio.canvas.status', { id }),
            release: id => hostInvoke('audio.canvas.release', { id }),
        }),
        visualization: Object.freeze({
            open: (options = {}) => hostInvoke('audio.visualization.open', options),
            read: id => hostInvoke('audio.visualization.read', { id }),
            close: id => hostInvoke('audio.visualization.close', { id }),
        }),
        getSignalPath: () => hostInvoke('audio.getSignalPath'),
        onSignalPathChanged: listener => subscribe('audio.signalPathChanged', listener),
        onAnalysis: listener => subscribe('audio.analysis', listener),
        getAnalysis: () => hostInvoke('audio.getAnalysis'),
        dsp: Object.freeze({
            getGraph: () => hostInvoke('audio.dsp.getGraph'),
            applyGraph: graph => hostInvoke('audio.dsp.applyGraph', graph),
            getRackOrder: () => hostInvoke('audio.dsp.getRackOrder'),
            setRackOrder: order => hostInvoke('audio.dsp.setRackOrder', { order }),
        }),
        output: Object.freeze({
            getStatus: () => hostInvoke('audio.output.getStatus'),
            listDevices: () => hostInvoke('audio.output.listDevices'),
            setOutput: change => hostInvoke('audio.output.setOutput', change),
            setComputeBackend: (stage, backend) => hostInvoke('audio.output.setComputeBackend', { stage, backend }),
        }),
    }),
    queue: Object.freeze({
        onChanged: listener => subscribe('queue.changed', listener),
        get: (options = {}) => hostInvoke('queue.get', options),
        getWindow: (options = {}) => hostInvoke('queue.getWindow', options),
        search: (query, options = {}) => hostInvoke('queue.search', { ...options, query }),
        playAt: (queueId, index) => hostInvoke('queue.playAt', { queueId, index }),
        saved: Object.freeze({
            onChanged: listener => subscribe('queue.saved.changed', listener),
            list: () => hostInvoke('queue.saved.list', {}),
            save: queueId => hostInvoke('queue.saved.save', { queueId }),
            restore: (queueId, snapshotId) => hostInvoke('queue.saved.restore', { queueId, snapshotId }),
            remove: snapshotId => hostInvoke('queue.saved.remove', { snapshotId }),
            undoRemove: snapshotId => hostInvoke('queue.saved.undoRemove', { snapshotId }),
        }),
        playItem: (queueId, occurrenceId) => hostInvoke('queue.playItem', { queueId, occurrenceId }),
        edit: (queueId, edit) => hostInvoke('queue.edit', { queueId, edit }),
        editItem: (queueId, occurrenceId, edit) => hostInvoke('queue.editItem', { queueId, occurrenceId, edit }),
        ...queueShortcuts(hostInvoke),
        submit: request => hostInvoke('queue.submit', request),
    }),
    commands: Object.freeze({
        register(id, options, run) { register(commands, id, options, { run }); },
        core: Object.freeze({
            list() { return hostInvoke('commands.core.list'); },
            invoke(pluginId, commandId, input) { return hostInvoke('commands.core.invoke', { pluginId, commandId, input }); },
        }),
        list() { return hostInvoke('commands.list'); },
        invoke(pluginId, commandId, input) { return hostInvoke('commands.invoke', { pluginId, commandId, input }); },
    }),
    actions: Object.freeze({
        registerPlayerBar: registerPlayerBarAction,
        registerTrackMenu: (id, options, run) => registerSurfaceAction(trackMenuActions, id, options, run),
    }),
    playerBar: Object.freeze({
        registerLayout: (id, options) => registerPlayerBarLayout(id, options),
        registerLyricsLayout: (id, options) => registerPlayerBarLayout(id, options, true),
    }),
    pages: Object.freeze({
        register(id, options, open) {
            const presentation = options?.presentation;
            const sidebar = options?.sidebar;
            if (sidebar !== undefined && typeof sidebar !== 'boolean') {
                throw new TypeError('Page sidebar visibility must be a boolean');
            }
            const renderFrames = options?.renderFrames;
            const lyricsPreset = options?.lyricsPreset;
            if (lyricsPreset !== undefined && (presentation !== 'lyrics-view'
                || typeof lyricsPreset?.capture !== 'function' || typeof lyricsPreset?.apply !== 'function')) {
                throw new TypeError('Lyrics presets require a main lyrics page with capture and apply callbacks');
            }
            if (renderFrames !== undefined && (typeof renderFrames !== 'function'
                || !['lyrics-view', 'desktop-lyrics', 'companion-lyrics'].includes(presentation))) {
                throw new TypeError('Frame renderers require a main, desktop, or companion lyrics page');
            }
            if (presentation !== undefined && (!['lyrics-view','desktop-lyrics','companion-lyrics','lyrics-settings','mv-overlay'].includes(presentation) || options.window !== undefined)) {
                throw new TypeError('Lyrics pages cannot open in an independent window');
            }
            if (presentation === 'mv-overlay' && (Array.from(pages.values()).some(page => page.placement === 'mv-overlay')
                || ['permissions', 'transparent', 'fullBleed', 'lyricsStyle', 'lyricsStylePreview', 'settingsPage', 'renderFrames', 'lyricsPreset']
                    .some(key => options[key] !== undefined))) {
                throw new TypeError('A plugin registers at most one MV overlay card, without lyrics page options');
            }
            const fullBleed = options?.fullBleed;
            const lyricsStyle = options?.lyricsStyle;
            const lyricsTarget = ['lyrics-view', 'desktop-lyrics', 'companion-lyrics'].includes(presentation);
            if (lyricsStyle !== undefined && (!lyricsTarget || typeof lyricsStyle !== 'boolean')) {
                throw new TypeError('A lyrics style requires a main, desktop, or companion lyrics page');
            }
            const lyricsStylePreview = options?.lyricsStylePreview;
            if (lyricsStylePreview !== undefined && (!lyricsTarget
                || typeof lyricsStylePreview !== 'string' || lyricsStylePreview.length > 240
                || !lyricsStylePreview.endsWith('.png')
                || lyricsStylePreview.split('/').some(part => !part || part === '.' || part === '..' || /[\\:]/.test(part)))) {
                throw new TypeError('Expected a package-relative PNG lyrics style preview');
            }
            if (fullBleed !== undefined && (presentation !== 'lyrics-view' || options.transparent === true
                || fullBleed === null || typeof fullBleed !== 'object' || Array.isArray(fullBleed)
                || typeof fullBleed.background !== 'string' || !/^#[0-9a-f]{6}$/i.test(fullBleed.background)
                || (fullBleed.ownsTransport !== undefined && typeof fullBleed.ownsTransport !== 'boolean')
                || Object.keys(fullBleed).some(key => key !== 'background' && key !== 'ownsTransport'))) {
                throw new TypeError('Invalid full-bleed lyrics options');
            }
            let window;
            if (options?.window !== undefined) {
                const spec = options.window;
                if (!spec || typeof spec !== 'object' || Array.isArray(spec)) throw new TypeError('Invalid page window options');
                const { width = 720, height = 520 } = spec;
                if (!Number.isInteger(width) || width < 240 || width > 1920 ||
                    !Number.isInteger(height) || height < 160 || height > 1200 ||
                    Array.from(pages.values()).filter(page => page.window).length >= 16) {
                    throw new RangeError('Expected at most 16 page windows, each 240–1920 × 160–1200');
                }
                window = { width, height };
            }
            register(pages, id, options, renderFrames ? { open, renderFrames } : { open });
            if (sidebar !== undefined) pages.get(id).sidebar = sidebar;
            if (lyricsPreset) pages.get(id).lyricsPreset = lyricsPreset;
            if (window) pages.get(id).window = window;
            if (presentation) {
                const permissions = options.permissions ?? [];
                if (!Array.isArray(permissions) || permissions.length > 9 ||
                    permissions.some(value => !['clipboard:write','window:fullscreen','audio:dsp-ui','lyrics:import','ui:system-fonts',
                        'audio:canvas','audio:stereo-telemetry','lyrics:match','audio:analysis-input'].includes(value))) {
                    throw new TypeError('Invalid native lyrics page permissions');
                }
                Object.assign(pages.get(id), { placement: presentation,
                    lyrics_permissions: [...new Set(permissions)], lyrics_transparent: options.transparent === true,
                    lyrics_full_bleed: fullBleed, lyrics_style: lyricsStyle,
                    lyrics_style_preview: lyricsStylePreview, lyrics_settings: options.settingsPage });
            }
        },
        registerAction(id, run) {
            register(pageActions, id, undefined, { run });
            return 'page.action.' + id;
        },
        invalidate(page) {
            if (page !== undefined && !pages.has(page)) throw new Error('Unknown page to invalidate');
            if (!stopping) send({ type: 'invalidate-page', page });
        },
    }),
    mv: Object.freeze({
        registerSessionProvider: registerMvSession,
        registerProvider(id, descriptor, handlers) {
            if (mvProviders.size >= 16) throw new Error('Too many MV providers');
            const callbacks = { search: handlers?.search, resolve: handlers?.resolve };
            if (handlers?.match !== undefined) callbacks.match = handlers.match;
            register(mvProviders, id, descriptor, callbacks);
        },
    }),
    sources: Object.freeze({
        ...sourceCollectionActions(),
        list: () => hostInvoke('sources.list', {}),
        search: (source, query, options = {}) => readCatalog('search', source, { ...options, query }),
        browse: (source, collectionId = null, options = {}) => readCatalog('browse', source, { ...options, collectionId }),
        registerProvider(id, options, handlers) {
            const callbacks = { search: handlers?.search, resolve: handlers?.resolve };
            if (handlers?.browse !== undefined) callbacks.browse = handlers.browse;
            if (handlers?.detail !== undefined) {
                if (!callbacks.browse) throw new Error('Source details require browse');
                callbacks.detail = handlers.detail;
            }
            if (handlers?.albumShelf !== undefined) {
                if (!callbacks.detail) throw new Error('Album shelves require source details');
                callbacks.albumShelf = handlers.albumShelf;
            }
            if (options?.placement === 'playlists' && !callbacks.browse) throw new Error('Playlist sources require browse');
            if (handlers?.trackLike !== undefined) callbacks.trackLike = handlers.trackLike;
            register(sources, id, options, callbacks);
            sources.get(id).albumShelfTitle = callbacks.albumShelf
                ? String(options?.albumShelfTitle ?? sources.get(id).title).trim().slice(0, 160) : undefined;
            sources.get(id).placement = options?.placement === 'playlists' ? 'playlists' : undefined;
        },
    }),
    metadata: tagProviderApi('metadata'),
    covers: tagProviderApi('covers'),
    onEvent(listener) {
        if (typeof listener !== 'function') throw new TypeError('Expected an event callback');
        const delivery = events.get(listener) ?? coalescedEvents(listener);
        events.set(listener, delivery);
        syncEvents();
        return () => {
            delivery.close();
            if (events.get(listener) === delivery) events.delete(listener);
            syncEvents();
        };
    },
});
const errorText = (error) => String(error?.message ?? error).slice(0, 1000);
const runtime = started.then(async (original) => {
    if (original) return startOriginal(original);
    const module = await import(pathToFileURL(pluginEntry).href);
    const handle = module.handle ?? module.default;
    if (handle !== undefined && typeof handle !== 'function') throw new Error('Invalid plugin handler');
    await module.activate?.(context);
    registrationOpen = false;
    for (const { items, groups } of [...playerBarLayouts.values(), ...lyricsBarLayouts.values()]) {
        for (const item of groups ? Object.values(groups).flat() : items) {
            if (item.type !== 'action') continue;
            const action = playerBarActions.get(item.id);
            if (!action || action.localOnly) throw new TypeError('Unknown player bar action: ' + item.id);
        }
    }
    return { handle, dispose: module.dispose };
});
runtime.then(({ player_bar_actions, track_context_menus }) => send({
    type: 'ready',
    contributions: {
        playerBarActions: player_bar_actions ?? surfaceDescriptors(playerBarActions),
        playerBarLayouts: [...playerBarLayouts, ...lyricsBarLayouts].map(([id, layout]) => ({ id, ...layout })),
        trackContextMenus: track_context_menus ?? surfaceDescriptors(trackMenuActions),
        pages: Array.from(pages, ([id, { title, window, placement, sidebar, lyrics_permissions, lyrics_transparent, lyrics_full_bleed, lyrics_style, lyrics_style_preview, lyrics_settings }]) =>
            ({ id, title, window, placement, sidebar, lyrics_permissions, lyrics_transparent, lyrics_full_bleed, lyrics_style, lyrics_style_preview, lyrics_settings,
                lyrics_frames: !!pages.get(id).renderFrames })),
        commands: descriptors(commands),
        serviceCommands: descriptors(serviceCommands),
        sources: Array.from(sources, ([id, provider]) => ({ id, title: provider.title, browse: !!provider.browse, detail: !!provider.detail, album_shelf_title: provider.albumShelfTitle, track_like: !!provider.trackLike, placement: provider.placement })),
        lyrics: descriptors(lyricsProviders),
        artistArtwork: descriptors(artistArtworkProviders),
        mv: Array.from(mvProviders, ([id, p]) => ({id, title:p.title, session:p.session === true})),
        metadata: descriptors(tagProviders.metadata),
        covers: descriptors(tagProviders.covers),
    },
}), error => {
    console.error(error);
    send({ type: 'failed', error: errorText(error) });
});

lines.on('line', async (line) => {
    const frame = JSON.parse(line);
    if (frame.type === 'shutdown') {
        if (stopping) return;
        stopping = true;
        resetMvSession();
        for (const p of mvProviders.values()) p.closeStream?.();
        events.clear();
        subscriptions.clear();
        latestEvents.clear();
        for (const controller of invocations.values()) controller.abort();
        for (const callback of pending.values()) callback.reject(new Error('Plugin is stopping'));
        pending.clear();
        try {
            const { dispose } = await runtime;
            await dispose?.(context);
        } catch (error) {
            console.error(error);
        } finally {
            write(JSON.stringify({ type: 'stopped' }) + '\n', () => process.exit(0));
        }
        return;
    }
    if (stopping) return;
    if (frame.type === 'start') {
        start(frame.original);
        return;
    }
    if (frame.type === 'event') {
        const handlers = subscriptions.get(frame.event);
        if (handlers) {
            let latest = latestEvents.get(frame.event);
            if (!latest) latestEvents.set(frame.event, latest = new Map());
            latest.set(frame.event === 'library.changed' ? frame.value.source : frame.event, frame.value);
            for (const listener of handlers) queueMicrotask(() => void listener(frame.value));
        }
        for (const delivery of events.values()) {
            queueMicrotask(() => void delivery.deliver(frame.event, frame.value));
        }
        return;
    }
    if (frame.type === 'host-result') {
        const callback = pending.get(frame.id);
        if (!callback) return;
        pending.delete(frame.id);
        if (frame.error === undefined) callback.resolve(frame.value);
        else callback.reject(new Error(frame.error));
        return;
    }
    if (frame.type === 'cancel') {
        const controller = invocations.get(frame.id);
        if (controller) controller.abort();
        else send({ type: 'cancelled', id: frame.id });
        return;
    }
    if (frame.type !== 'invoke') return;
    if (invocations.size >= 4) {
        send({ type: 'rejected', id: frame.id, error: 'Plugin is still handling cancelled requests' });
        return;
    }
    const controller = new AbortController();
    invocations.set(frame.id, controller);
    try {
        const { handle } = await runtime;
        controller.signal.throwIfAborted();
        const progress = value => {
            if (stopping || controller.signal.aborted) return;
            const message = JSON.stringify({ type: 'progress', id: frame.id, value });
            if (Buffer.byteLength(message) < 1024 * 1024) write(message + '\n');
        };
        const value = await sourceScope.run(controller.signal, () => invokeContribution(frame.method, frame.input, controller.signal, handle, progress));
        if (!stopping && !controller.signal.aborted) send({ type: 'result', id: frame.id, value: value ?? null });
    } catch (error) {
        if (!stopping && !controller.signal.aborted) {
            console.error(error);
            send({ type: 'rejected', id: frame.id, error: errorText(error) });
        }
    } finally {
        invocations.delete(frame.id);
        if (!stopping && controller.signal.aborted) send({ type: 'cancelled', id: frame.id });
    }
});
lines.on('close', () => process.exit(0));


import { open, writeFile, rename, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

const pluginStorageLimit = 512 * 1024;

function pluginStorage(granted, root, filename) {
    const file = join(root, filename);
    let entries;
    let pending = Promise.resolve();
    let pendingCount = 0;
    function enqueue(key, operation) {
        if (!granted) return Promise.reject(new Error('plugin_permission_denied:fs:plugin'));
        if (typeof key !== 'string' || !/^[a-z0-9][a-z0-9._-]{0,63}$/i.test(key)) {
            return Promise.reject(new Error('invalid-payload'));
        }
        if (pendingCount >= 32) return Promise.reject(new Error('storage-busy'));
        pendingCount++;
        const result = pending.then(async () => {
            entries ??= await loadPluginStorage(file);
            return operation(entries);
        }).finally(() => { pendingCount--; });
        pending = result.catch(() => {});
        return result;
    }
    async function persist(updated) {
        const data = JSON.stringify(updated);
        if (Buffer.byteLength(data) > pluginStorageLimit) throw new Error('storage-quota-exceeded');
        const temporary = join(root, `.${filename}-${randomUUID()}.tmp`);
        try {
            await writeFile(temporary, data, { flag: 'wx', mode: 0o600 });
            await rename(temporary, file);
        } finally {
            await unlink(temporary).catch(() => {});
        }
        entries = updated;
    }
    return Object.freeze({
        get: key => enqueue(key, data => structuredClone(data[key] ?? null)),
        isSecure: key => enqueue(key, () => false),
        set: (key, value) => enqueue(key, async data => {
            const encoded = JSON.stringify(value);
            if (encoded === undefined) throw new Error('invalid-payload');
            await persist(Object.assign(Object.create(null), data, { [key]: JSON.parse(encoded) }));
        }),
        remove: key => enqueue(key, async data => {
            if (!Object.hasOwn(data, key)) return;
            const updated = Object.assign(Object.create(null), data);
            delete updated[key];
            await persist(updated);
        }),
    });
}

async function loadPluginStorage(file) {
    const handle = await open(file, 'r').catch(error => {
        if (error.code !== 'ENOENT') throw error;
        return null;
    });
    if (!handle) return Object.create(null);
    try {
        const buffer = Buffer.alloc(pluginStorageLimit + 1);
        let offset = 0;
        while (offset < buffer.length) {
            const { bytesRead } = await handle.read(buffer, offset, buffer.length - offset);
            if (!bytesRead) break;
            offset += bytesRead;
        }
        if (offset > pluginStorageLimit) throw new Error('storage-quota-exceeded');
        const parsed = JSON.parse(buffer.toString('utf8', 0, offset));
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('invalid-storage');
        return Object.assign(Object.create(null), parsed);
    } finally {
        await handle.close();
    }
}

function bucketStorage(separator, prefix, invoke = hostInvoke) {
    const call = (domain, operation, input) => invoke([prefix, domain, operation].join(separator), input);
    return {
        records: Object.freeze({
            get: (bucket, key) => call('records', 'get', { bucket, key }),
            list: (bucket, { limit, before } = {}) => call('records', 'list', { bucket, limit, before }),
            set: (bucket, key, value, summary, limits, expectedRevision) =>
                call('records', 'set', { bucket, key, value, summary, limits, expectedRevision }),
            remove: (bucket, key, expectedRevision) =>
                call('records', 'remove', { bucket, key, expectedRevision }),
        }),
        cache: Object.freeze({
            get: (bucket, key) => call('cache', 'get', { bucket, key }),
            set: (bucket, key, value, limits) => call('cache', 'set', { bucket, key, value, limits }),
            remove: (bucket, key) => call('cache', 'remove', { bucket, key }),
        }),
    };
}

const lyricTextFields = ['syncedLyrics', 'plainLyrics', 'karaokeLyrics', 'translationLyrics', 'romanizationLyrics'];

// Third-party providers may omit their own timeout. Keep each search pass bounded,
// and pass cancellation to providers that have in-flight requests.
async function searchLyricsSource(provider, track, collectAllCandidates, parent) {
    parent.throwIfAborted();
    const timeoutMs = 2800;
    const timeout = new AbortController();
    const signal = AbortSignal.any([parent, timeout.signal]);
    let finish;
    const cancelled = new Promise(resolve => { finish = () => resolve([]); });
    signal.addEventListener('abort', finish, { once: true });
    const timer = setTimeout(() => timeout.abort(), timeoutMs);
    try {
        const result = await Promise.race([provider.lookup(track, signal, { timeoutMs, collectAllCandidates, exact: false }), cancelled]);
        parent.throwIfAborted();
        return result;
    } finally {
        clearTimeout(timer);
        signal.removeEventListener('abort', finish);
    }
}

function normalizeProviderLyrics(rows, provider, sourceId) {
    if (!Array.isArray(rows)) throw new TypeError('Expected an array of lyrics candidates');
    const candidates = [];
    let budget = 768 * 1024;
    for (const row of rows.slice(0, 24)) {
        if (typeof row?.title !== 'string' || row.title.length > 512 || !row.title.trim()
            || (row.artist != null && (typeof row.artist !== 'string' || row.artist.length > 512))) continue;
        const candidate = {
            provider, sourceId, title: row.title.trim(), artist: row.artist?.trim() || '',
            album: typeof row.album === 'string' ? row.album.slice(0, 512) : '',
            durationSeconds: Number.isFinite(row.durationSeconds) && row.durationSeconds > 0
                ? row.durationSeconds : null,
            instrumental: row.instrumental === true,
        };
        if (!candidate.instrumental) {
            for (const key of lyricTextFields) {
                const text = row[key];
                if (typeof text === 'string' && text.length <= 512 * 1024 && text.trim()
                    && Buffer.byteLength(text) <= 512 * 1024) candidate[key] = text;
            }
            if (!candidate.syncedLyrics && !candidate.karaokeLyrics && !candidate.plainLyrics) continue;
        }
        const bytes = Buffer.byteLength(JSON.stringify(candidate)) + 1;
        if (bytes > budget) continue;
        budget -= bytes;
        candidates.push(candidate);
    }
    return candidates;
}

import { createMvRelay } from './mv_relay.mjs';

let mvSession;
function resetMvSession() {
    mvSession?.relay?.close();
    mvSession = undefined;
}

function mvCandidates(rows) {
    if (!Array.isArray(rows)) throw new TypeError('Expected an array of MV candidates');
    const ids = new Set();
    const results = [];
    for (const row of rows.slice(0, 24)) {
        if (typeof row?.id !== 'string' || !row.id.trim() || row.id.length > 256 || ids.has(row.id)
            || typeof row.title !== 'string' || !row.title.trim() || row.title.length > 512) continue;
        ids.add(row.id);
        results.push({ id: row.id, title: row.title.trim(), artist: String(row.artist ?? '').slice(0, 512),
            durationSeconds: Number.isFinite(row.durationSeconds) ? Math.max(0, row.durationSeconds) : 0 });
    }
    return results;
}

function mvStreamHeaders(input) {
    const headers = Object.create(null);
    if (input === undefined) return headers;
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('Invalid MV headers');
    for (const [name, value] of Object.entries(input)) {
        const key = name.toLowerCase();
        if (!['authorization', 'referer', 'user-agent'].includes(key) || typeof value !== 'string'
            || value.length > 8192 || /[\x00-\x1f\x7f]/u.test(value)) throw new TypeError('Invalid MV header');
        headers[key] = value;
    }
    return headers;
}

function mvStatus(session) {
    return { loggedIn: false, username: '', video: session?.video ?? null,
        automatic: { trackId: session?.track?.id ?? null, phase: session?.phase ?? 'idle',
            message: session?.message ?? '', candidates: session?.candidates ?? [] } };
}

async function dispatchMv(providers, { providerId, operation, args }, signal) {
    const provider = providers.get(providerId);
    if (!provider) throw new Error('MV provider unavailable');
    if (provider.session) return dispatchMvSession(provider, providerId, operation, args, signal);
    if (operation === 'deactivate') {
        if (mvSession?.providerId === providerId) resetMvSession();
        return;
    }
    if (operation === 'status') return mvStatus(mvSession?.providerId === providerId ? mvSession : null);
    if (operation === 'observe') {
        if (!args.track) { resetMvSession(); return; }
        if (mvSession?.providerId !== providerId || mvSession.track.id !== args.track.id
            || mvSession.track.title !== args.track.title || mvSession.track.artist !== args.track.artist) {
            resetMvSession();
            mvSession = { providerId, track: args.track, candidates: [], attempted: false, phase: 'idle' };
        }
    }
    const session = mvSession;
    if (!session || session.providerId !== providerId || (args?.trackId && session.track.id !== args.trackId)) {
        throw new Error('MV track changed');
    }
    const track = { ...session.track };
    const check = () => {
        signal.throwIfAborted();
        if (mvSession !== session) throw new Error('MV track changed');
    };
    async function select(candidate) {
        const stream = await provider.resolve({ track, candidate: { ...candidate }, signal });
        check();
        const url = new URL(stream.url);
        if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Expected an HTTPS video URL');
        const headers = mvStreamHeaders(stream.headers);
        if (!session.relay) {
            const relay = await createMvRelay();
            if (signal.aborted || mvSession !== session) { relay.close(); check(); }
            session.relay = relay;
        }
        session.video = { url: session.relay.publish(url, headers), title: candidate.title, trackId: track.id,
            sourceLabel: candidate.id, timingKey: pluginId + '/' + providerId + '/' + candidate.id, quality: String(stream.quality ?? '').slice(0, 64),
            startSeconds: Number.isFinite(stream.startSeconds) ? Math.max(0, Math.min(86400, stream.startSeconds)) : 0,
            durationSeconds: candidate.durationSeconds };
        session.phase = 'ready';
    }
    try {
        switch (operation) {
            case 'observe':
            case 'retry': {
                if (operation === 'observe' && (!args.enabled || session.attempted)) return;
                session.attempted = true;
                const query = [track.artist, track.title].filter(Boolean).join(' ');
                let candidates, selected;
                if (provider.match) {
                    const match = await provider.match({ track, signal });
                    candidates = mvCandidates(match ? [match] : []);
                    selected = candidates[0];
                } else {
                    candidates = mvCandidates(await provider.search({ query, track, automatic: true, signal }));
                    const norm = text => text.trim().normalize('NFKC').toLowerCase();
                    const exact = candidates.filter(c => norm(c.title) === norm(track.title)
                        && !!track.artist.trim() && norm(c.artist) === norm(track.artist));
                    if (exact.length === 1) selected = exact[0];
                }
                check();
                session.candidates = candidates;
                if (selected) await select(selected);
                session.message = selected ? '已自动匹配' : '没有确定匹配，可手动搜索';
                if (!selected) session.phase = 'idle';
                return;
            }
            case 'search': {
                const candidates = mvCandidates(await provider.search({ query: args.query, track, automatic: false, signal }));
                check();
                session.candidates = candidates;
                session.message = candidates.length ? '请选择候选视频' : '未找到候选视频';
                return;
            }
            case 'select': {
                const candidate = session.candidates.find(item => item.id === args.candidateId);
                if (!candidate) throw new Error('MV candidate unavailable');
                await select(candidate);
                session.message = '已选择视频';
                return;
            }
            case 'clear':
                session.relay?.clear();
                session.video = null;
                session.message = '';
                session.phase = 'idle';
                return;
            default: throw new Error('Unsupported MV action');
        }
    } catch (error) {
        if (mvSession === session) {
            if (signal.aborted && operation === 'observe') session.attempted = false;
            else if (!signal.aborted) {
                session.phase = 'error';
                session.message = String(error?.message ?? error).slice(0, 240);
            }
        }
        throw error;
    }
}

function registerMvSession(id, descriptor, handlers) {
    if (mvProviders.size >= 16) throw new Error('Too many MV providers');
    const callbacks = {};
    for (const key of ['observe', 'status', 'search', 'select', 'retry', 'clear', 'deactivate']) callbacks[key] = handlers?.[key];
    for (const key of ['login', 'closeLogin', 'logout', 'load', 'skip', 'quality', 'lowerQuality', 'playbackFailed', 'searchUrl', 'prepare']) {
        if (handlers?.[key] !== undefined) callbacks[key] = handlers[key];
    }
    if ((callbacks.login || callbacks.logout || callbacks.closeLogin)
        && !(callbacks.login && callbacks.logout && callbacks.closeLogin)) throw new Error('Incomplete MV account handlers');
    const qualities = descriptor?.qualities ?? [];
    if (!Array.isArray(qualities) || qualities.length > 16 || qualities.some(q =>
        typeof q?.value !== 'string' || !q.value || q.value.length > 64 ||
        typeof q.label !== 'string' || !q.label || q.label.length > 80) ||
        new Set(qualities.map(q => q.value)).size !== qualities.length ||
        (!!qualities.length !== !!callbacks.quality)) throw new TypeError('Invalid MV quality options');
    register(mvProviders, id, descriptor, callbacks);
    const provider = mvProviders.get(id);
    provider.session = true;
    provider.qualities = qualities.map(({value,label}) => ({value,label}));
    provider.capabilities = Object.keys(callbacks);
    if (descriptor?.matchPreferences) provider.capabilities.push('matchPreferences');
    if (descriptor?.rememberSelection === true) provider.capabilities.push('rememberSelection');
    let relay, opening, generation = 0;
    function clear() {
        generation++;
        provider.streamUrl = null;
        provider.alignmentUrl = null;
        relay?.clear();
    }
    function open() {
        if (!opening) {
            const pending = createMvRelay();
            opening = pending;
            pending.then(created => {
                if (opening === pending) relay = created;
                else created.close();
            }, () => { if (opening === pending) opening = undefined; });
        }
        return opening;
    }
    provider.clearStream = clear;
    provider.closeStream = () => { clear(); relay?.close(); relay = undefined; opening = undefined; };
    // An upcoming song's audio: the host aligns it before the song plays.
    provider.relayPrepared = async (url, headers) => (await open()).prepare(url, headers);
    return Object.freeze({
        // `audio` is the same video's audio track. The host reads its opening to line the
        // video up with the song; it is never played.
        async publish({ trackId, url, headers, audio }) {
            const current = generation;
            const address = mvHttpsUrl(url, 'video');
            const audioAddress = audio === undefined || audio === null ? null : mvHttpsUrl(audio, 'audio');
            const forwarded = mvStreamHeaders(headers);
            if (!trackId || trackId !== provider.trackId || stopping) throw new Error('MV track changed');
            const target = await open();
            if (trackId !== provider.trackId || current !== generation || stopping) throw new Error('MV track changed');
            provider.streamUrl = target.publish(address, forwarded, audioAddress);
            provider.alignmentUrl = target.audioUrl();
            return provider.streamUrl;
        },
        clear,
        accessDenied: () => relay?.accessDenied() === true,
    });
}

function mvHttpsUrl(value, kind) {
    const address = new URL(value);
    if (address.protocol !== 'https:' || address.username || address.password) throw new Error(`Expected an HTTPS ${kind} URL`);
    return address;
}

// A provider can give each candidate its own ID while retaining the
// recording-and-page timing keys already saved by the user.
function mvTimingLabel(video) {
    const label = video.timingSourceLabel;
    return typeof label === 'string' && label.length > 0 && label.length <= 256 && !label.includes('/')
        ? label : video.sourceLabel;
}

async function prepareMvSession(provider, providerId, args, signal) {
    const track = args?.track;
    if (!track || typeof track.id !== 'string' || !track.id || track.id.length > 512) throw new TypeError('Invalid MV track');
    // Plugins answer at once: requests to a plugin run one at a time, so the match runs in
    // the background and the host asks again until it is ready.
    const result = await provider.prepare({ track, enabled: args.enabled !== false, matching: args.matching }, { signal });
    signal.throwIfAborted();
    if (result === null || result === undefined) return null;
    if (result.pending === true) return { pending: true };
    const label = mvTimingLabel(result);
    if (typeof label !== 'string' || !label || label.length > 256 || label.includes('/')) throw new TypeError('Invalid MV source label');
    const page = Number.isInteger(result.page) && result.page > 0 && result.page <= 9999 ? result.page : 1;
    const audio = mvHttpsUrl(result.audio?.url, 'audio');
    const alignmentUrl = await provider.relayPrepared(audio, mvStreamHeaders(result.audio?.headers));
    signal.throwIfAborted();
    return { timingKey: pluginId + '/' + providerId + '/' + label, page, alignmentUrl };
}

async function dispatchMvSession(provider, providerId, operation, args, signal) {
    if (typeof provider[operation] !== 'function' || !provider.capabilities.includes(operation)) throw new Error('Unsupported MV action');
    if (operation === 'observe' && provider.trackId !== args.track?.id) {
        provider.clearStream();
        provider.trackId = args.track?.id;
    }
    if (operation === 'deactivate') provider.trackId = undefined;
    if (args?.trackId && args.trackId !== provider.trackId) throw new Error('MV track changed');
    if (operation === 'prepare') return prepareMvSession(provider, providerId, args, signal);
    try {
        if (operation === 'quality' && !provider.qualities.some(q => q.value === args?.quality)) {
            args = {quality:provider.qualities[0].value};
        }
        const result = await provider[operation](args, {signal});
        signal.throwIfAborted();
        if (operation !== 'status') return result ?? null;
        const video = result.video;
        const matching = result.automatic;
        const candidates = matching.candidates.slice(0, 24).map(candidate => ({
            id:candidate.id, title:candidate.title, artist:candidate.artist ?? '',
            durationSeconds:candidate.durationSeconds ?? 0, score:candidate.score ?? 0,
            reasons:(candidate.reasons ?? []).slice(0, 8).map(reason => String(reason).slice(0, 240)),
        }));
        const preferredCandidateId = provider.capabilities.includes('rememberSelection') &&
            typeof matching.preferredCandidateId === 'string' && matching.preferredCandidateId.length <= 256
            ? matching.preferredCandidateId : undefined;
        return { loggedIn:result.loggedIn === true, username:result.username ?? '',
            qrUrl:result.qrUrl, loginMessage:result.loginMessage, credentialsError:result.credentialsError,
            searchRestricted:result.searchRestricted === true, automatic:{ trackId:matching.trackId,
                phase:matching.phase, message:matching.message, candidates, preferredCandidateId },
            capabilities:provider.capabilities, qualities:provider.qualities,
            video: video && typeof provider.streamUrl === 'string' && video.trackId === provider.trackId && video.url === provider.streamUrl
                ? {...video, timingKey:pluginId + '/' + providerId + '/' + mvTimingLabel(video),
                    alignmentUrl:provider.alignmentUrl ?? undefined,
                    previousTimingKey:typeof video.previousTimingKey === 'string' && video.previousTimingKey.length <= 256
                        && !video.previousTimingKey.includes('/') ? video.previousTimingKey : undefined} : null };
    } finally {
        if (operation === 'deactivate') provider.closeStream();
    }
}
