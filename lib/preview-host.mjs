import { previewHomeCommands } from './preview-home.mjs';
import { previewHistory } from './preview-history.mjs';
import { previewReview } from './preview-review.mjs';
import { previewMaintenance } from './preview-maintenance.mjs';
import { previewSound } from './preview-sound.mjs';
import { previewWorkbench } from './preview-workbench.mjs';
import { previewMarkers } from './preview-markers.mjs';
import { previewLyrics } from './preview-lyrics.mjs';
import { previewBroadcast } from './preview-broadcast.mjs';
import { previewSettings } from './preview-settings.mjs';
import { previewLibraryCommands } from './preview-library.mjs';
import { changeOrder, playbackModes, previewPlayback } from './preview-playback.mjs';
import { previewRecordCommands } from './preview-records.mjs';
import { capabilities } from './capabilities.mjs';

const { original: { pageFeatures }, workspaceComponents, workspaceShortcuts, maxQueueItems: queueSubmitLimit,
    queueCapacity, maxSourcePageSize, maxCollectionPlaybackPages } = await capabilities();

export function createPreviewHost(pluginId, lyricsPermissions = []) {
    const artist = 'Echo Workshop';
    const tracks = [
        { id: 'demo-1', title: 'First Light', duration: 180, liked: true },
        { id: 'demo-2', title: 'Night Drive', duration: 240, liked: false },
    ].map(track => ({
        ...track, artist, subtitle: artist, kind: 'Track', playable: true, count: 1,
        album: 'Demo Sessions', album_artist: artist,
    }));
    const lyricRevisions = new Map();
    let enrichmentRevision = 0;
    const enrichment = tracks.map((track, index) => ({
        identity: track.id, instrumental: false,
        id: track.id, title: track.title, artist: track.artist, album: track.album, duration: track.duration,
        accessible: true, fileTagsWritable: true, missingCover: index === 1, missingLyrics: index === 0,
        canUpgradeWordTiming: index === 1,
        missingTags: index === 1 ? ['Year', 'Genre'] : [],
    }));
    const playlist = {
        id: 'demo-playlist', title: 'Demo Sessions', subtitle: artist, kind: 'Playlist',
        duration: 420, count: 2, playable: true, liked: false, album: null, album_artist: null,
    };
    const album = { ...playlist, kind: 'Album', id: 'demo-album' };
    const hidden = { Tracks:new Set(), Albums:new Set() };
    let albumRating = null;
    const folderRoot = '/demo/music';
    const albumFolder = folderRoot + '/Demo Sessions';
    const relatedAlbum = { ...album, id: 'demo-album-related', title: 'Demo Sessions Live' };
    const editions = new Map([album, relatedAlbum].map(item => [item.id, item]));
    let primaryAlbumId = null;
    const artistEntry = { ...playlist, id: 'demo-artist', kind: 'Artist', title: artist, subtitle: '' };
    const artistRelation = { kind: 'Performer', id: artist, title: artist, trackCount: tracks.length, parent: null };
    const matchesArtist = (name, source) => {
        const trimmed = name.trim();
        if (!trimmed || Buffer.byteLength(trimmed) > 4096) throw new Error('Invalid artist name.');
        return source === 'Local' && trimmed.toLowerCase() === artist.toLowerCase();
    };
    const stagingPlaylist = { ...playlist, id: 'demo-playlist-staging', title: 'Listening Queue', duration: 0, count: 0 };
    const playlistTracks = tracks.map(track => ({ ...track, itemId: `track:${playlist.id}:${track.id}` }));
    const stagingTracks = [];
    const playlistRows = new Map([[playlist.id, playlistTracks], [stagingPlaylist.id, stagingTracks]]);
    const playlistGroups = [];
    const groupAssignments = new Map();
    let nextItem = 1;
    let nextGroup = 1;
    const archived = new Set();
    const likedOrder = tracks.slice();
    const likedTracks = () => likedOrder.filter(track => track.liked);
    let nextRecovery = 1;
    const removals = new Map();
    let revision = 1;
    let favoriteRevision = 0;
    const idleTimer = { isActive: false, remainingMs: 0, durationMinutes: 0, action: 'pause', fadeOutEnabled: false };
    let timer = idleTimer;
    let playback = {
        status: 'paused', title: tracks[0].title, artist, position: 12, duration: tracks[0].duration,
        volume: 50, rate: 1, mode: 'Sequential', queueId: 1, queuePosition: 1, queueLength: 1,
    };
    const previewCover = { width: 12, height: 12, dataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAMAAwDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAABf/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AIgBEY//2Q==' };
    const savedQueues = new Map();
    let nextSnapshot = 1;
    let deletedSnapshot = null;
    const summaries = () => Array.from(savedQueues.values(), record => record.summary)
        .sort((a, b) => Number(b.id) - Number(a.id));
    let nextOccurrence = 1;
    const queueEntry = track => ({ ...track, occurrenceId: String(nextOccurrence++) });
    let queue = [queueEntry(tracks[0])];
    let sequence = 1;
    let current = queue[0];
    let speedMode = 'Speed';
    let stopPlan = null;
    let stopId = null;
    let undo;
    const queueState = () => ({ queueId: playback.queueId, position: playback.queuePosition, total: queue.length,
        remainingCapacity: queueCapacity - queue.length, canUndo: Boolean(undo), hasMore: false, playingInsert: Boolean(current.inserted) });
    const sessionId = 'preview:' + pluginId;
    const token = track => sessionId + ':' + track.occurrenceId;
    const projected = row => ({ id: row.source ? token(row) : row.id, title: row.title, artist: row.artist,
        album: row.album ?? '', unavailable: false });
    const recommendationContext = () => ({
        sessionId, revision: playback.queueId, currentQueueId: playback.queuePosition ? token(current) : null,
        currentTrack: playback.queuePosition ? projected(current) : null,
        repeatMode: playback.mode.endsWith('One') ? 'one' : playback.mode.endsWith('All') ? 'all' : 'off',
        shuffleEnabled: playback.mode.startsWith('Shuffle'),
        upcoming: playback.queuePosition ? queue.slice(playback.queuePosition, playback.queuePosition + 4)
            .map(row => ({queueId:token(row), queuedNext:!!row.nextUp, track:projected(row)})) : [],
    });
    const matchesQueue = identity => identity?.sessionId === sessionId && identity.revision === playback.queueId
        && playback.queuePosition > 0 && identity.currentQueueId === token(current);
    const checkBatch = ids => {
        if (!Array.isArray(ids) || !ids.length || ids.length > 3 || new Set(ids).size !== ids.length ||
            ids.some(id => typeof id !== 'string' || !id.length || Buffer.byteLength(id) > 160)) throw Error('invalid-payload');
    };
    const stopState = () => ({ queueId: playback.queueId, sequence, plan: stopPlan, occurrenceId: stopId,
        plannedIndex: null, remainingTracks: stopPlan?.Tracks ?? null, canStopAfterTrack: playback.queuePosition > 0,
        canStopAfterAlbum: Boolean(current.album), canStopAfterInserts: Boolean(current.inserted || queue.some(t => t.inserted)) });
    let contributions = { commands: [], sources: [] };
    const fixtureSource = { plugin: 'fixture.music', provider: 'catalog', title: 'Demo Sessions', browse: true,
        capabilities: {session:false, stream:false, detail:true, albumShelf:true, trackLike:true} };
    const checkSource = source => {
        if (source.plugin !== fixtureSource.plugin || source.provider !== fixtureSource.provider) throw Error('Unknown preview source.');
    };
    const sourceAlbum = { id: album.id, title: album.title, trackCount: tracks.length };
    const sourceArtist = { id: artistEntry.id, title: artist };
    const catalogRef = track => ({ providerTrackId: track.id, title: track.title, artist, album: track.album, duration: track.duration });
    const sourceList = () => [fixtureSource, ...(contributions.sources ?? []).map(s => ({
        plugin: pluginId, provider: s.id, title: s.title, browse: s.browse ?? false,
        ...(s.source_capabilities && { capabilities: s.source_capabilities }),
    }))];
    const fixturePage = ({ source, page, pageSize, query, collectionId }, browse) => {
        checkSource(source);
        if (browse && collectionId == null) return { tracks: [], collections: page === 1 ? [{kind:'album', id:'demo-album', title:'Demo Sessions'}] : [], hasMore:false };
        const list = browse ? (collectionId === 'demo-album' ? tracks : []) : tracks.filter(t =>
            [t.title, artist, t.album].some(v => v.toLowerCase().includes(query.toLowerCase())));
        const start = (page - 1) * pageSize;
        return { tracks: list.slice(start, start + pageSize).map(catalogRef), collections: [], hasMore: start + pageSize < list.length };
    };
    let events = new Set();
    const reference = track => track.source
        ? { kind: 'source', source: { plugin: track.source.plugin, provider: track.source.provider },
            track: { providerTrackId: track.id, title: track.title, artist: track.artist, album: track.album, duration: track.duration } }
        : { kind: 'catalog', source: 'Local', id: track.id };
    const currentTrack = () => ({
        sequence, reference: current.broadcast ? null : reference(current), title: current.title, artist: current.artist,
        catalog: current.source || current.broadcast ? null : { source: 'Local', id: current.id },
    });
    let clockGeneration = 0;
    const playbackClock = () => ({
        trackSequence: sequence, generation: clockGeneration, status: playback.status,
        positionSeconds: playback.position, durationSeconds: playback.duration,
        playbackRate: playback.rate, sampledAtMs: Date.now(),
    });
    const queueNavigation = () => {
        const index = queue.indexOf(current);
        const wraps = playback.mode.endsWith('RepeatAll') && queue.length > 0;
        return {
            currentIndex: index < 0 ? null : index,
            previousIndex: index > 0 ? index - 1 : wraps ? queue.length - 1 : null,
            nextIndex: index + 1 < queue.length ? index + 1 : wraps ? 0 : null,
        };
    };
    const transportState = () => {
        const { previousIndex, nextIndex } = queueNavigation();
        return {
            trackSequence: sequence, generation: clockGeneration, title: playback.title, artist: playback.artist,
            status: playback.status, showPause: playback.status === 'playing', canToggle: Boolean(current || queue.length),
            canSeek: playback.duration > 0 && ['playing', 'paused', 'starting'].includes(playback.status),
            canPrevious: previousIndex !== null, canNext: nextIndex !== null, mode: playback.mode, volume: playback.volume,
            fixedVolume: false, reverse: null, canSleepAfterTrack: playback.duration > 0,
            queueId: playback.queueId, queuePosition: playback.queuePosition, queueLength: queue.length,
            previousIndex, nextIndex,
        };
    };
    const lyricEdits = new Map();
    let lyricRevision = 0;
    const lyricsState = () => ({ sequence, revision: lyricRevision, available: Boolean(current) });
    const configuredOutput = { mode: 'shared', automatic: true, defaultDeviceFallback:false, device: null, latencyProfile: 'balanced',
        computeBackends: { pcm: 'cpu', sdm: 'cpu' } };
    const signalPath = () => ({
        status: playback.status, trackSequence: sequence, input: current.source ? 'online' : 'local', route: 'local',
        source: { codec: 'FLAC', sampleRate: 44100, bitDepth: 16, channels: 2 }, output: null,
        processing: { dspActive: false, preampDb: null, replayGainDb: null, pcmResampleRate: null, nativeDsdRate: null,
            pcmFirBackend: null, sdmFirBackend: null, sdmTerminalBackend: null },
        bufferMs: null, underruns: null,
    });
    const session = previewPlayback(() => ({ playback, current, sequence }),
        (...topics) => emit(...topics), (change, send) => handlers['playback.control'](change, send));
    const broadcast = previewBroadcast(() => ({current,sequence}), (...topics) => emit(...topics), (info, position, send) => {
        selectTrack({id:info.id, title:info.title, artist:info.artist, duration:info.duration, broadcast:info}, 'playing', position, send);
    });
    const settings = previewSettings(() => ({playback, current, sequence, queue, undo, configuredOutput}),
        (...topics) => emit(...topics), () => session.commands['playback.getPreferences'](),
        index => handlers['queue.get']({offset:index, limit:1}).items[0]);
    const sound = previewSound((...topics) => emit(...topics),configuredOutput);
    const workbench = previewWorkbench({find:id=>find(id),permissions:lyricsPermissions,emit:(...topics)=>emit(...topics)});
    const maintenance = previewMaintenance({folderRoot,albumFolder,enrichment,find:id=>find(id),changed:send=>libraryChanged(send)});
    const eventData = {
        ...maintenance.events,
        ...sound.events,
        ...workbench.events,
        'history.changed': () => ({revision:1}),
        ...broadcast.events,
        ...settings.events,
        ...session.events,
        ...Object.fromEntries(['lyrics.providersChanged', 'metadata.providersChanged', 'covers.providersChanged',
            'sources.changed', 'commands.changed'].map(event => [event, () => ({ revision: 1 })])),
        'library.changed': () => ({ source: 'Local', revision }),
        'library.playlistsChanged': () => ({ revision, scope: null }),
        'library.likedChanged': () => ({ source: 'Local', revision: favoriteRevision }),
        'artwork.artistChanged': () => ({ revision: '1' }),
        'playback.changed': () => playback,
        'playback.trackChanged': currentTrack,
        'playback.clock': playbackClock,
        'playback.transportChanged': transportState,
        'playback.speedChanged': () => ({ rate: playback.rate, mode: speedMode }),
        'playback.stopPlanChanged': stopState,
        'artwork.paletteChanged': () => ({ sequence, palette: { average: [90, 120, 160], colors: ['#5a78a0', '#242831'] } }),
        'artwork.currentChanged': () => ({ sequence, available: sequence !== null }),
        'lyrics.changed': lyricsState,
        'queue.saved.changed': () => ({ snapshots: summaries(), undoRemoveId: deletedSnapshot?.summary.id ?? null }),
        'queue.changed': queueState,
        'audio.analysis': () => null,
        'audio.signalPathChanged': signalPath,
        'sleepTimer.tick': () => ({ remainingMs: timer.remainingMs }),
    };
    const frame = event => ({ type: 'event', event, value: eventData[event]() });
    const emit = (...topics) => topics.filter(topic => events.has(topic)).map(frame);
    const find = id => {
        const track = tracks.find(track => track.id === id);
        if (!track) throw new Error(`Unknown preview track: ${id}`);
        return track;
    };
    const page = (entries, number = 1) => ({
        entries: number === 1 ? entries : [], page: number, hasNext: false, total: entries.length,
    });
    const playlists = [playlist,stagingPlaylist];
    const requirePlaylist = (id, expectedArchived = false) => {
        const item = playlists.find(entry=>entry.id===id);
        if (!item || archived.has(id) !== expectedArchived) throw new Error('Preview playlist is unavailable.');
        return item;
    };
    const pins = new Set();
    const activePlaylists = () => playlists.filter(entry=>!archived.has(entry.id))
        .sort((a,b) => Number(pins.has(b.id)) - Number(pins.has(a.id))).map(entry => ({
            ...entry, count: playlistRows.get(entry.id).length,
            duration:playlistRows.get(entry.id).reduce((total,t)=>total+t.duration,0),
        }));
    const rowsFor = id => {
        requirePlaylist(id);
        const rows = playlistRows.get(id);
        if (!rows) throw new Error('Preview playlist is unavailable.');
        return rows;
    };
    const appendRow = (rows, id, track) => {
        const row = { ...track, itemId: rows.some(other => other.id === track.id)
            ? `entry:${id}:${nextItem++}` : `track:${id}:${track.id}` };
        rows.push(row);
        return row;
    };
    const pagedItems = (rows, page, size) => {
        if (!Number.isInteger(page) || page < 1 || page > 100000) throw new Error('Invalid preview page.');
        const offset = (page - 1) * size;
        return { items: rows.slice(offset, offset + size), page, hasMore: offset + size < rows.length };
    };
    const libraryChanged = send => {
        revision++;
        emit('library.changed').forEach(send);
        return null;
    };
    const favoritesChanged = send => {
        favoriteRevision++;
        emit('library.likedChanged').forEach(send);
        return libraryChanged(send);
    };
    const itemId = track => track.itemId;
    const movePlaylistItem = (rows, from, to, send) => {
        if (from < 0 || !Number.isInteger(to) || to < 0 || to >= rows.length) {
            throw new Error('Invalid preview playlist item or position.');
        }
        const [track] = rows.splice(from, 1);
        rows.splice(to, 0, track);
        return libraryChanged(send);
    };
    const requireQueue = id => {
        if (id !== playback.queueId) throw new Error('Queue changed. Read it again.');
    };
    const selectQueueTrack = (index, status, position, send) => selectTrack(queue[index], status, position, send);
    const selectTrack = (track, status, position, send) => {
        if (current !== track) current.played = true;
        current = track;
        sequence++;
        Object.assign(playback, { title: current.title, artist: current.artist, duration: current.duration, status,
            position, queuePosition: queue.indexOf(track) + 1, queueLength: queue.length });
        emit('playback.changed', 'playback.trackChanged', 'playback.clock', 'playback.transportChanged', 'lyrics.changed',
            'media.broadcastChanged', 'playback.highlightsChanged', 'playback.transitionChanged', 'playback.smartRadioChanged',
            'queue.changed', 'audio.signalPathChanged', 'artwork.paletteChanged', 'artwork.currentChanged',
            'playback.segmentLoopChanged', 'playback.stopPlanChanged').forEach(send);
    };
    const submitQuery = (query, mode, send) => {
        if (!['Songs','Liked'].includes(query.category ?? 'Songs')) throw Error('song-query-required');
        const {entries} = query.parent?.kind === 'Playlist'
            ? handlers['library.playlistTracks']({id:query.parent.id, page:query.page})
            : handlers['library.query'](query);
        const index = query.trackId == null ? 0 : entries.findIndex(entry => entry.id === query.trackId);
        if (index < 0) throw Error('track-unavailable');
        return handlers['queue.submit']({mode, tracks:entries.map(reference), index},send);
    };
    const queueChange = send => {
        playback.queueId++;
        playback.queuePosition = queue.indexOf(current) + 1;
        playback.queueLength = queue.length;
        if (stopId && !queue.some(row => row.occurrenceId === stopId)) stopId = null;
        emit('playback.changed','playback.transportChanged','queue.changed','playback.stopPlanChanged','playback.smartRadioChanged').forEach(send);
        return null;
    };
    const queueItems = items => {
        if (!Array.isArray(items) || !items.length || items.length > queueSubmitLimit) throw Error('Invalid submission size.');
        return items.map(item => {
            if (item.kind === 'catalog' && item.source === 'Local') return queueEntry(find(item.id));
            if (item.kind === 'source' && sourceList().some(s => s.plugin === item.source.plugin && s.provider === item.source.provider)
                && item.track?.providerTrackId && item.track.title) {
                return queueEntry({ ...item.track, album: item.track.album ?? '', artist: item.track.artist ?? '', source: item.source, id: item.track.providerTrackId, duration: item.track.duration ?? 0 });
            }
            throw new Error('Unknown queue item or source.');
        });
    };
    const insert = (items, offset, send, {temporary=false, immediate=false, seconds=0, nextUp=true} = {}) => {
        if (!Number.isSafeInteger(offset) || offset<0 || offset>queue.length || items.length + queue.length > queueCapacity ||
            !Number.isFinite(seconds) || seconds<0 || seconds>604800) throw Error('Invalid queue insertion.');
        undo = undefined;
        queue.splice(offset,0,...items.map(item => Object.assign(item, {inserted:true,temporary,nextUp})));
        if (!immediate) return queueChange(send);
        playback.queueId++;
        selectQueueTrack(offset,'playing',seconds,send);
        return null;
    };
    const submit = (request, send) => handlers['queue.submit'](request,send);
    const handlers = {
        ...maintenance.commands,
        ...sound.commands,
        ...workbench.commands,
        ...previewHistory({tracks,queueId:()=>playback.queueId,submit}),
        ...previewReview({tracks,album,artistEntry,find,changed:libraryChanged,rowsFor,pins,submit}),
        ...previewHomeCommands(tracks, album),
        ...previewLibraryCommands({ tracks, album, artistEntry, find, previewCover, rowsFor, playlists:activePlaylists, enrichment,
            changed:libraryChanged, favoritesChanged, hidden }),
        ...previewRecordCommands(),
        ...broadcast.commands,
        ...settings.commands,
        'mv.getPlayback': () => null,
        'mv.setOverlayData': () => false,
        'host.describe': () => ({
            maxSourcePageSize, maxCollectionPlaybackPages,
            workspaceComponents: [...workspaceComponents], workspaceShortcuts: [...workspaceShortcuts],
            protocol: 1, features: ['pages.scene', 'pages.scene.interactive', 'pages.scene.maxFps', 'pages.scene.viewport', 'pages.workspaceLayout', 'pages.windowShortcuts', 'pages.scene.gpu', 'pages.scene.feedback', 'pages.application', 'pages.panel', 'ui.components', 'runtime.tasks', 'runtime.hooks', 'workspace.tools', 'workspace.navigation', 'workspace.panels', 'workspace.slots', 'workspace.components', 'workspace.handlers', 'workspace.components.v2', 'workspace.decorations', 'workspace.shortcuts', 'runtime.sharedHooks', 'runtime.calendar', 'runtime.messages', 'runtime.automation', 'runtime.dependencies', 'runtime.bus', 'runtime.inspector', 'pages.scene.ribbon', 'pages.scene.mount', 'pages.scene.input', 'services.versioned', 'compute.cudaBatch', 'mv.session', 'pages.layout', 'pages.window', 'pages.sidebarVisibility', 'pages.lyricsView', 'pages.lyricsView.surfaceId', 'pages.lyricsView.safeArea', 'lyrics.timeline', 'lyrics.timeline.window', 'pages.animatedTransform', 'pages.lyricsFullBleed', 'pages.lyricsStyles', 'pages.lyricsStyles.open', 'pages.lyricsStyles.preview', 'pages.lyricsStyles.presets', 'pages.lyricsStyles.accessories', 'pages.lyricsSettingsGallery', 'pages.lyricsTargets', 'pages.lyricsStage', 'pages.lyricsStage.weight', 'pages.lyricsStage.layout', 'pages.lyricsStage.motion', 'pages.lyricsStage.events', 'pages.lyricsStage.audio', 'pages.lyricsReader', 'pages.lyricsStage.media', 'pages.lyricsStage.effects', 'pages.lyricsStage.dragRegions', 'pages.lyricsStage.actions', 'pages.lyricsView.controls', 'pages.lyricsView.backdrop', 'pages.lyricsFrames', 'pages.lyricsFrames.liveViewport', 'pages.lyricsFrames.alphaModes', 'pages.lyricsFrames.controls', 'pages.lyricsGpu', 'pages.lyricsGpu.animationClock', 'pages.lyricsGpu.lightBackground', 'pages.lyricsFrameBackdrop', 'pages.mvOverlay', 'pages.mvOverlay.transparent', 'pages.mvOverlay.data', 'pages.mvOverlay.controls', 'pages.mvOverlay.avoid', 'pages.liveSpectrum', 'themes.native', 'pages.wgsl', 'pages.vst3Inventory', 'sources.catalog', 'sources.localMatch', 'commands.core', 'queue.references', 'library.enrichment', 'library.enrichment.embeddedLyrics', 'network.request', 'artwork.artistProvider', 'actions.native', 'playerBar.layout', 'playerBar.layout.multipleSpacers', 'playerBar.layout.groups', 'playerBar.lyricsLayout', 'playerBar.lyricsLayout.multipleSpacers', 'playerBar.lyricsLayout.groups', 'playerBar.lyricsLayout.time', 'playerBar.lyricsLayout.expandableVolume', 'playerBar.lyricsLayout.coverPalette', ...pageFeatures], commands: Object.keys(handlers), events: Object.keys(eventData), maxQueueItems: queueSubmitLimit, queueCapacity, maxNetworkRequests: 16,
        }),
        'sources.list': sourceList,
        'sources.search': request => fixturePage(request, false),
        'sources.browse': request => fixturePage(request, true),
        'sources.detail': ({source, kind, collectionId, section, page, pageSize}) => {
            checkSource(source);
            const isArtist = kind === 'artist' && collectionId === artistEntry.id;
            if (section === 'albums' && isArtist && Number.isInteger(page) && page >= 1
                && Number.isInteger(pageSize) && pageSize >= 1 && pageSize <= maxSourcePageSize)
                return { albums: page === 1 ? [sourceAlbum] : [], hasMore: false };
            if (section === 'overview' && isArtist) return {title:artist, artists:[], albumCount:1, trackCount:tracks.length};
            if (section === 'overview' && kind === 'album' && collectionId === album.id)
                return {title:album.title, artists:[sourceArtist], trackCount:tracks.length};
            throw Error('invalid-source-page');
        },
        'sources.albumShelf': ({source, query}) => {
            checkSource(source);
            if (!query.artist.trim()) throw Error('invalid-source-query');
            return query.artist === artist ? {albums:[sourceAlbum], artist:sourceArtist} : {albums:[]};
        },
        'sources.getTrackLike': ({source, providerTrackId, ...extra}) => {
            checkSource(source);
            if (Object.keys(extra).length) throw Error('invalid-payload');
            return {liked:find(providerTrackId).liked};
        },
        'commands.core.list': () => [{ pluginId: 'fixture.toolbox', commandId: 'echo', title: 'Echo input' }],
        'commands.core.invoke': ({ pluginId, commandId, input }) => {
            if (pluginId !== 'fixture.toolbox' || commandId !== 'echo') throw new Error('Unknown preview Core command.');
            return input ?? null;
        },
        'commands.list': () => contributions.commands.map(command => ({
            pluginId, commandId: command.id, title: command.title,
        })),
        'library.search': ({ query, source, limit = 6 }) => {
            if (!query?.trim() || Buffer.byteLength(query) > 1024) throw Error('invalid-search-query');
            if (!Number.isInteger(limit) || limit < 1 || limit > 16) throw Error('invalid-search-limit');
            return Object.fromEntries(['Songs','Albums','Artists','Playlists'].map(category => {
                const {entries} = handlers['library.query']({category, source, search:query.trim()});
                return [category === 'Songs' ? 'tracks' : category.toLowerCase(), { entries:entries.slice(0,limit), hasNext:entries.length > limit }];
            }));
        },
        'library.searchNavigation': ({query, source = 'Local'}) => {
            if (!query?.trim()) throw Error('invalid-search-query');
            const matches = text => source === 'Local' && text.toLowerCase().includes(query.trim().toLowerCase());
            return { folders: matches(folderRoot) ? [{ value:folderRoot, label:'Music' }] : [],
                genres: matches('Demo') ? [{id:'demo-genre',name:'Demo'}] : [] };
        },
        'library.searchFolders': ({query, source = 'Local'}) => {
            if (!query?.trim()) throw Error('invalid-search-query');
            const paths = [folderRoot, albumFolder].filter(path => source === 'Local' && path.toLowerCase().includes(query.trim().toLowerCase()));
            return {paths:paths.map(path => ({root:folderRoot,path})),limited:false};
        },
        'library.folderSummary': options => handlers['library.folderChildren']({...options, includeSummary:true}).summary,
        'library.songProfile': ({id}) => {
            find(id);
            return { composer:null, conductor:null, performer:null, discTotal:null, gainDb:null, first:null, last:null,
                seconds:0, listens:0, completed:0, completionSamples:0, months:[] };
        },
        'library.randomTrack': ({query, currentId}) => {
            const {entries} = handlers['library.query']({...query,category:'Songs'});
            return entries.find(entry => entry.id !== currentId) ?? entries[0] ?? null;
        },
        'library.playQuery': (query, send) => submitQuery(query, 'play', send),
        'library.queueQuery': (query, send) => submitQuery(query, 'append', send),
        'library.query': (input = {}) => {
            if (input.source === 'Legacy') return page([], input.page);
            const folder = input.options?.filters?.find(filter => filter?.FolderPath)?.FolderPath;
            if (folder && folder.path !== albumFolder && !(folder.path === folderRoot && folder.recursive)) return page([], input.page);
            const entries = ({
                Songs: tracks, Liked: likedTracks(), Playlists: activePlaylists(),
                Albums: [album],
                Artists: input.options?.filters?.includes('FavoriteArtists') && !artistEntry.liked ? [] : [artistEntry],
                LikedAlbums: album.liked ? [album] : [],
            })[input.category ?? 'Songs'];
            if (!Array.isArray(entries)) throw new Error('Unknown preview catalog category');
            const query = (input.search ?? '').toLocaleLowerCase();
            return page(entries.filter(entry => !hidden.Tracks.has(entry.id) && !hidden.Albums.has(entry.id) &&
                `${entry.title} ${entry.subtitle}`.toLocaleLowerCase().includes(query)), input.page);
        },
        'library.folderRoots': ({ source = 'Local' } = {}) =>
            source === 'Local' ? [{ value: folderRoot, label: 'Music' }] : [],
        'library.folderChildren': ({ source = 'Local', root, parent = root, after, includeSummary = false }) => {
            if (source !== 'Local' || root !== folderRoot || ![root, albumFolder].includes(parent)) {
                throw new Error('Unknown preview folder.');
            }
            const atRoot = parent === root;
            const folders = atRoot && !after ? [{ path: albumFolder, trackCount: tracks.length, bytes: null }] : [];
            const summary = includeSummary ? { tracks: tracks.length, duration: album.duration, bytes: 0, children: atRoot ? 1 : 0 } : null;
            return { folders, next: null, summary };
        },
        'library.albumDetails': ({ id, source = 'Local' }) => {
            if (source !== 'Local' || id !== album.id) throw new Error('Unknown preview album.');
            return { trackCount: tracks.length, duration: album.duration, likedCount: tracks.filter(t => t.liked).length,
                discs: [1], discTitles: {}, year: null, addedAt: null, liked: album.liked, rating: albumRating,
                genres: ['Demo'], unplayed: null, quality: null, withLyrics: null };
        },
        'library.setAlbumRating': ({ id, source = 'Local', rating }, send) => {
            if (id !== album.id || source !== 'Local' || (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5))) {
                throw new Error('Expected a preview album and a rating of 1–5 or null.');
            }
            albumRating = rating;
            album.rating = rating;
            return libraryChanged(send);
        },
        'library.track': ({ id }) => find(id),
        'library.localAudioFile': () => null,
        'library.artistByName': ({ name, source = 'Local' }) => matchesArtist(name, source) ? artistEntry : null,
        'library.artistCredits': ({ name, source = 'Local' }) => matchesArtist(name, source) ? [artistRelation] : [],
        'library.albumCredits': ({ id, source = 'Local' }) => ({
            relations: source === 'Local' && id === album.id ? [artistRelation] : [],
            namedCredits: [],
        }),
        'library.trackArtistCredits': ({ id }) => {
            const { artist } = find(id);
            return { artist, names: [artist], split: [artist], overridden: false };
        },
        'library.relatedAlbums': ({ id, source = 'Local' }) =>
            source === 'Local' && id === album.id ? [relatedAlbum] : [],
        'library.albumVersions': ({ id, source = 'Local' }) => ({
            primaryAlbumId: source === 'Local' && editions.has(id) ? primaryAlbumId : null,
            members: source === 'Local' && editions.has(id) && primaryAlbumId ? [...editions.values()] : [],
            suggestions: !primaryAlbumId && source === 'Local' && id === album.id ? [relatedAlbum] : [],
            loudnessRangeByAlbum: {},
        }),
        'library.editAlbumVersions': ({id, edit}, send) => {
            const ids = edit.action === 'group' ? edit.versions : [edit.version];
            if (!editions.has(id) || !ids?.length || !ids.every(key => editions.has(key))) throw Error('invalid-version');
            if (edit.action === 'remove') primaryAlbumId = null;
            else if (edit.action === 'primary' && primaryAlbumId) primaryAlbumId = edit.version;
            else if (['add', 'group'].includes(edit.action) && ids.some(key => key !== id)) primaryAlbumId ??= id;
            else throw Error('invalid-version');
            return libraryChanged(send);
        },
        'library.compareAlbums': ({ids, page=1, source='Local'}) => {
            if (source !== 'Local' || ids?.length !== 2 || ids[0] === ids[1] || !ids.every(id => editions.has(id))
                || !Number.isInteger(page) || page < 1 || page > 100000) throw Error('invalid-comparison');
            const albums = ids.map(() => handlers['library.albumDetails']({id:album.id}));
            const rows = page === 1 ? tracks.map((track, index) => ({disc:1, number:index+1,
                tracks:ids.map(id => ({...track, album:editions.get(id).title}))})) : [];
            return {albums, rows, page, hasNext:false};
        },
        'library.similarLocalTracks': ({ id }) => {
            const seed = find(id);
            return tracks.filter(track => track !== seed);
        },
        'library.enrichment.scan': ({ after, changesSince }) => ({
            revision: String(enrichmentRevision), removed: [],
            tracks: changesSince === String(enrichmentRevision) ? [] : enrichment.slice(after ? enrichment.findIndex(track => track.id === after) + 1 : 0),
            next: null,
        }),
        'library.enrichment.fillTags': ({ trackId, tags = [], coverUrl, lyrics }) => {
            const track = enrichment.find(track => track.id === trackId);
            if (!track) throw new Error('Unknown preview track.');
            const fields = tags.map(([field]) => field).filter(field => track.missingTags.includes(field));
            const cover = !!coverUrl && track.missingCover;
            if (cover) track.missingCover = false;
            track.missingTags = track.missingTags.filter(field => !fields.includes(field));
            if (lyrics && !lyrics.instrumental && track.fileTagsWritable && track.missingLyrics) {
                track.missingLyrics = false;
                fields.push('Lyrics');
            }
            return { fields, cover, queued: false, originalSyncError: null };
        },
        'library.findTrackInPlaylists': ({ trackId, groupId, page = 1 }) => pagedItems(activePlaylists().flatMap(entry =>
            groupId != null && groupAssignments.get(entry.id) !== groupId ? [] : playlistRows.get(entry.id)
                .filter(track => track.id === trackId)
                .map(track => ({ playlistId: entry.id, playlistTitle: entry.title, itemId: itemId(track) }))), page, 4),
        'library.appendPlaylistTracks': ({ id, trackIds, duplicates = 'ask' }, send) => {
            const rows = rowsFor(id);
            if (!['ask', 'onlyNew', 'keepAll'].includes(duplicates) || trackIds.length < 1 || trackIds.length > 1000) {
                throw new Error('Invalid preview append selection.');
            }
            const selected = trackIds.map(find);
            const seen = new Set(rows.map(track => track.id));
            const fresh = selected.filter(track => {
                if (seen.has(track.id)) return false;
                seen.add(track.id);
                return true;
            });
            const duplicateCount = selected.length - fresh.length;
            if (duplicates === 'ask' && duplicateCount) return { kind: 'duplicates', newCount: fresh.length, duplicateCount };
            const added = duplicates === 'keepAll' ? selected : fresh;
            added.forEach(track => appendRow(rows, id, track));
            if (added.length) libraryChanged(send);
            return { kind: 'appended', added: added.length };
        },
        'library.transferPlaylistItems': ({ id, targetId, itemIds, mode = 'copy' }, send) => {
            const source = rowsFor(id);
            const target = rowsFor(targetId);
            const distinct = new Set(itemIds);
            const selected = source.map((track, position) => ({ track, position }))
                .filter(({ track }) => distinct.has(itemId(track)));
            if (source === target || !['copy', 'move'].includes(mode) || itemIds.length < 1 || itemIds.length > 1000
                || selected.length !== distinct.size) throw new Error('Invalid preview transfer selection.');
            const remaining = new Map();
            for (const track of target) remaining.set(track.id, (remaining.get(track.id) ?? 0) + 1);
            const added = [];
            for (const { track } of selected) {
                const count = remaining.get(track.id) ?? 0;
                if (count) remaining.set(track.id, count - 1);
                else added.push(appendRow(target, targetId, track));
            }
            let recoveryId = null;
            if (mode === 'move') {
                for (const { position } of selected.slice().reverse()) source.splice(position, 1);
                recoveryId = String(nextRecovery++);
                removals.set(recoveryId, { id, removed: selected, targetId, added });
            }
            if (added.length || recoveryId) libraryChanged(send);
            return { recoveryId };
        },
        'library.playlistGroups': ({ page = 1, playlistId }) => pagedItems(playlistGroups
            .slice().sort((a, b) => a.title.localeCompare(b.title))
            .map(group => ({ ...group, assigned: groupAssignments.get(playlistId) === group.id })), page, 50),
        'library.playlistsInGroup': ({ groupId, page: number = 1, search = '' }) => page(activePlaylists().filter(entry =>
            (groupAssignments.get(entry.id) ?? null) === groupId && entry.title.toLowerCase().includes(search.toLowerCase())), number),
        'library.editPlaylistGroup': ({ action, title, playlistId, groupId }, send) => {
            if (playlistId !== undefined) rowsFor(playlistId);
            let group = playlistGroups.find(group => group.id === groupId);
            if (action === 'create' || action === 'rename') {
                const name = title.trim();
                if (!name || [...name].length > 200) throw new Error('Invalid preview group title.');
                if (action === 'create') {
                    group = { id: String(nextGroup++), title: name };
                    playlistGroups.push(group);
                } else {
                    if (!group) throw new Error('Preview group is unavailable.');
                    group.title = name;
                }
            } else if (action !== 'assign' || playlistId === undefined || (groupId != null && !group)) {
                throw new Error('Invalid preview group edit.');
            }
            if (playlistId !== undefined) {
                if (group) groupAssignments.set(playlistId, group.id);
                else groupAssignments.delete(playlistId);
            }
            return libraryChanged(send);
        },
        'library.albumTracks': ({ id, page: number, source = 'Local' }) =>
            page(source === 'Local' && id === album.id ? tracks : [], number),
        'library.artistTracks': ({ id, page: number, source = 'Local' }) =>
            page(source === 'Local' && id === artistEntry.id ? tracks : [], number),
        'library.albumForTrack': ({id}) => find(id) && handlers['library.album']({id:album.id}),
        'library.artistAlbums': ({id,page:number}) => page(id===artistEntry.id ? [album] : [],number),
        'library.queuePlaylist': ({id},send) => handlers['queue.collection']({collection:{kind:'playlist',id},mode:'append'},send),
        'library.playlistSummaries': ({ page = 1, pageSize = 50, search = '' }) => {
            const all = activePlaylists().filter(p => p.title.toLowerCase().includes(search.toLowerCase()))
                .map(entry => handlers['library.playlistSummary'](entry));
            const size = Math.max(1, Math.min(100, pageSize));
            return { ...pagedItems(all, page, size), total: all.length, pageSize: size };
        },
        'library.createPlaylistWithDetails': ({title,description=''},send) => {
            const {id} = handlers['library.createPlaylist']({title,description},send);
            return handlers['library.playlistSummary']({id});
        },
        'library.createPlaylist': ({ title, tracks: ids = [], description = '' }, send) => {
            title = title.trim();
            if (!title || [...title].length > 120) throw Error('Invalid playlist name.');
            const id = 'created-' + (playlists.length - 1);
            const rows = [];
            for (const track of ids.map(find)) appendRow(rows, id, track);
            const subtitle = description.trim();
            playlistRows.set(id, rows);
            playlists.unshift({ ...playlist, id, title, subtitle, duration: 0 });
            libraryChanged(send);
            return { id };
        },
        'library.createTextPlaylist': ({title,tracks:matches,groupId},send) => {
            if (!matches.length || matches.length > 300) throw Error('Invalid playlist size.');
            if (groupId && !playlistGroups.some(group=>group.id===groupId)) throw Error('Unknown group.');
            const ids = matches.map(([track, identity]) => {
                const candidate = handlers['library.textRecordings']({track}).candidates.find(c => c.identity === identity);
                if (!candidate) throw Error('Use GPUI --workshop test for unavailable tracks.');
                return candidate.id;
            });
            const {id} = handlers['library.createPlaylist']({title,tracks:ids},send);
            if (groupId) groupAssignments.set(id,groupId);
            return {id,count:ids.length};
        },
        'library.playPlaylist': ({ id, trackId }, send) => {
            const tracks = rowsFor(id).map(row => ({ kind: 'catalog', source: 'Local', id: row.id }));
            const index = trackId == null ? 0 : tracks.findIndex(t => t.id === trackId);
            return handlers['queue.submit']({ mode: 'play', tracks, index }, send);
        },
        'library.playlistTracks': ({ id, page: number }) => page(rowsFor(id).map(track => find(track.id)), number),
        'library.prependPlaylistTracks': ({id,trackIds},send) => {
            if (!Array.isArray(trackIds) || !trackIds.length || trackIds.length>200) throw Error('invalid-track-batch');
            const rows = rowsFor(id);
            const existing = new Set(rows.map(track=>track.id));
            const added = [];
            for (const track of [...new Set(trackIds)].map(find)) {
                if (!existing.has(track.id)) appendRow(added,id,track);
            }
            if (!added.length) return [];
            rows.unshift(...added);
            libraryChanged(send);
            return [1,2].flatMap(page=>handlers['library.playlistItems']({id,page,pageSize:100}).items).slice(0,added.length);
        },
        'library.setPlaylistTracks': ({id,tracks:selected,present},send) => {
            if (!Array.isArray(selected) || !selected.length || selected.length>256 || typeof present!=='boolean') {
                throw Error('invalid-track-batch');
            }
            const ids = new Set(selected.map(find).map(track=>track.id));
            if (present) {
                handlers['library.appendPlaylistTracks']({id,trackIds:selected,duplicates:'onlyNew'},send);
            } else {
                const itemIds = rowsFor(id).filter(row=>ids.has(row.id)).map(itemId);
                if (itemIds.length) handlers['library.removePlaylistItems']({id,itemIds},send);
            }
            return null;
        },
        'library.playlistItems': ({ id, page: number = 1, pageSize = 50 }) => {
            const rows = rowsFor(id);
            const page = Math.max(1, number);
            const size = Math.max(1, Math.min(pageSize, 100));
            const offset = (page - 1) * size;
            return {
                page, pageSize: size, total: rows.length, hasMore: offset + size < rows.length,
                items: rows.slice(offset, offset + size).map((track, index) => ({
                    id: itemId(track), playlistId: id, position: offset + index, unavailable: false,
                    title: track.title, artist,
                    track: {
                        id: track.id, title: track.title, artist, album: track.album, albumArtist: track.album_artist,
                        mediaType: 'local', durationSeconds: track.duration, unavailable: false,
                        trackNo: null, discNo: null, year: null, genre: null, codec: null,
                        sampleRate: null, bitDepth: null, bitrate: null, coverUrl: null,
                    },
                })),
            };
        },
        'library.removePlaylistItems': ({ id, itemIds }, send) => {
            const rows = rowsFor(id);
            const selected = new Set(itemIds);
            const removed = rows.map((track, position) => ({ track, position }))
                .filter(({ track }) => selected.has(itemId(track)));
            if (!removed.length || removed.length !== itemIds.length) throw new Error('Invalid preview playlist items.');
            for (const { position } of removed.slice().reverse()) rows.splice(position, 1);
            const recoveryId = String(nextRecovery++);
            removals.set(recoveryId, { id, removed });
            libraryChanged(send);
            return { affectedCount: removed.length, recoveryId };
        },
        'library.setLiked': ({ id, liked }, send) => {
            find(id).liked = Boolean(liked);
            favoriteRevision++;
            emit('library.likedChanged').forEach(send);
            return libraryChanged(send);
        },
        'library.moveLikedTrack': ({id,position},send) => {
            const liked = likedTracks();
            const track = find(id);
            if (!track.liked || !Number.isInteger(position) || !liked[position]) throw Error('invalid-liked-position');
            liked.splice(liked.indexOf(track),1);
            liked.splice(position,0,track);
            likedOrder.splice(0,likedOrder.length,...liked,...likedOrder.filter(t=>!t.liked));
            return favoritesChanged(send);
        },
        'library.renamePlaylist': ({id,title},send) => handlers['library.updatePlaylist']({id,title},send),
        'library.updatePlaylist': ({ id, title, description }, send) => {
            const item = requirePlaylist(id);
            if (title === undefined && description === undefined) throw new Error('Specify a playlist title or description.');
            if (title !== undefined && (!title.trim() || [...title.trim()].length>120)) throw Error('Invalid playlist name.');
            if (title !== undefined) item.title = title.trim();
            if (description !== undefined) item.subtitle = description.trim();
            return libraryChanged(send);
        },
        'library.movePlaylistTrack': ({ id, trackId, position }, send) => {
            const rows = rowsFor(id);
            const from = rows.findIndex(track => track.id === trackId);
            const target = Number.isInteger(position) ? position - 1 : -1;
            return movePlaylistItem(rows, from, target, send);
        },
        'library.movePlaylistItem': ({ id, itemId: target, position }, send) => {
            const rows = rowsFor(id);
            return movePlaylistItem(rows, rows.findIndex(track => itemId(track) === target), position, send);
        },
        'library.archivePlaylist': ({ id }, send) => {
            requirePlaylist(id);
            archived.add(id);
            return libraryChanged(send);
        },
        'library.playlistRecovery': ({ page: number = 1 } = {}) => {
            const entries = Array.from(removals, ([id, { id: source, removed, targetId }]) => ({
                id, kind: 'items', action: targetId ? 'move' : 'remove', title: playlists.find(entry=>entry.id===source).title,
                count: removed.length, createdAt: '2026-01-01T00:00:00Z',
            }));
            for (const id of archived) entries.unshift({
                id, kind: 'playlist', action: 'delete', title: requirePlaylist(id,true).title,
                count: playlistRows.get(id).length, createdAt: '2026-01-01T00:00:00Z',
            });
            return page(entries, number);
        },
        'library.restorePlaylistRecovery': ({ id, kind }, send) => {
            if (kind === 'playlist') {
                requirePlaylist(id, true);
                archived.delete(id);
            } else if (kind === 'items' && removals.has(id)) {
                const { id: source, targetId, added, removed } = removals.get(id);
                const rows = rowsFor(source);
                if (targetId) {
                    const target = rowsFor(targetId);
                    for (const row of added) {
                        const index = target.indexOf(row);
                        if (index !== -1) target.splice(index, 1);
                    }
                }
                for (const { track, position } of removed) {
                    rows.splice(position, 0, track);
                }
                removals.delete(id);
            } else {
                throw new Error('Preview recovery record is unavailable.');
            }
            return libraryChanged(send);
        },
        'sleepTimer.getStatus': () => timer,
        'sleepTimer.afterTrack': ({sequence: expected, action, fadeOut}, send) => {
            if (expected !== sequence || !playback.duration) throw Error('track-changed');
            if (!['pause', 'stop', 'quit'].includes(action) || typeof fadeOut !== 'boolean') throw Error('invalid-payload');
            timer = { isActive:true, afterTrack:true, durationMinutes: Math.floor(playback.duration / 60),
                remainingMs:Math.round((playback.duration - playback.position)*1000), action, fadeOutEnabled:fadeOut };
            emit('sleepTimer.tick').forEach(send);
            return timer;
        },
        'sleepTimer.start': ({ durationMinutes, action, fadeOut } = {}, send) => {
            if (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 720 ||
                !['pause', 'stop', 'quit'].includes(action) || typeof fadeOut !== 'boolean') {
                throw new Error('invalid-payload');
            }
            timer = { isActive: true, remainingMs: durationMinutes * 60_000, durationMinutes, action, fadeOutEnabled: fadeOut };
            emit('sleepTimer.tick').forEach(send);
            return timer;
        },
        'sleepTimer.cancel': (_, send) => {
            const active = timer.isActive;
            timer = idleTimer;
            if (active) emit('sleepTimer.tick').forEach(send);
            return timer;
        },
        'playback.get': () => playback,
        'playback.getRate': () => playback.rate,
        'playback.getSpeed': eventData['playback.speedChanged'],
        ...session.commands,
        'playback.getStopPlan': stopState,
        'playback.setStopPlan': ({plan}, send) => {
            if (![null, 'Current','Album','Playlist','Inserts'].includes(plan) && ![3,5].includes(plan?.Tracks)) throw Error('invalid-stop-count');
            if (plan) handlers['sleepTimer.cancel']({},send);
            stopPlan = plan;
            stopId = null;
            emit('playback.stopPlanChanged').forEach(send);
            return null;
        },
        'playback.adjustVolume': ({delta},send) => {
            if (!Number.isInteger(delta) || Math.abs(delta) > 100) throw Error('invalid-volume-delta');
            return handlers['playback.control']({action:'setVolume',volume:Math.max(0,Math.min(playback.volume+delta,100))},send);
        },
        'playback.controlTrack': ({sequence: expected,action},send) => {
            if (expected !== sequence) throw Error('track-changed');
            if (action === 'restart') return handlers['playback.seekTrack']({sequence,seconds:0},send);
            if (!['pause','resume'].includes(action)) throw Error('Use the audio host to test this playback action.');
            return handlers['playback.control']({action},send);
        },
        'playback.setSpeed': ({rate,mode},send) => {
            if (!['Speed','Nightcore','Daycore'].includes(mode) || !Number.isFinite(rate) || rate<0.5 || rate>2) throw Error('invalid-payload');
            speedMode = mode;
            handlers['playback.setRate']({rate},send);
            return eventData['playback.speedChanged']();
        },
        'playback.setRate': ({ rate: speed }, send) => {
            if (!Number.isFinite(speed) || speed < 0.5 || speed > 2) throw new Error('Playback rate must be 0.5–2.');
            playback.rate = Math.round(speed * 100) / 100;
            emit('playback.changed','playback.speedChanged').forEach(send);
            return playback.rate;
        },
        'playback.control': (change, send) => {
            const statusBefore = playback.status;
            const { action, mode, seconds, volume } = change;
            if (action === 'pause' || action === 'resume' || action === 'toggle' || action === 'stop') {
                playback.status = action === 'stop' ? 'stopped'
                    : (action === 'pause' || (action === 'toggle' && playback.status === 'playing')) ? 'paused' : 'playing';
            } else if (action === 'previous' || action === 'next') {
                const { previousIndex, nextIndex } = queueNavigation();
                const index = action === 'previous' ? previousIndex : nextIndex;
                if (index !== null) selectQueueTrack(index, 'playing', 0, send);
                return null;
            } else if ((action === 'seek' || action === 'seekBy') && Number.isFinite(seconds)) {
                playback.position = Math.min(playback.duration, Math.max(0, action === 'seekBy' ? playback.position + seconds : seconds));
            } else if (action === 'setVolume' && Number.isInteger(volume) && volume >= 0 && volume <= 100) {
                settings.setPercent(volume,send);
            } else if (action === 'setMode' && playbackModes.includes(mode)) {
                playback.mode = mode;
            } else if (['toggleShuffle', 'setShuffle', 'setRepeat', 'cycleRepeat'].includes(action)) {
                playback.mode = changeOrder(playback.mode, change);
            } else {
                throw new Error(`Offline preview cannot apply playback action ${action}.`);
            }
            if (action === 'seek' || action === 'seekBy') clockGeneration++;
            if (action === 'setMode' || statusBefore !== playback.status) emit('playback.smartRadioChanged').forEach(send);
            emit('playback.changed', 'playback.clock', 'playback.transportChanged',
                ...(statusBefore !== playback.status ? ['audio.signalPathChanged', 'playback.segmentLoopChanged'] : [])).forEach(send);
            return null;
        },
        'media.current': () => ({ ...currentTrack(), album: current.album ?? null, durationSeconds: current.duration,
            mvTrack: { id: current.id, title: current.title, artist: current.artist, durationSeconds: current.duration } }),
        'lyrics.providers': () => [{ plugin: 'fixture.lyrics', provider: 'demo', title: 'Demo lyrics' },
            ...(contributions.lyrics ?? []).map(p => ({ plugin: pluginId, provider: p.id, title: p.title }))],
        'lyrics.search': ({ track, source }) => {
            if (!lyricsPermissions.includes('lyrics:match')) throw new Error('capability-denied: lyrics:match');
            if (source && (source.plugin !== 'fixture.lyrics' || source.provider !== 'demo')) {
                throw new Error('Offline preview supports the fixture.lyrics/demo provider.');
            }
            return tracks.filter(t => t.title === track.title && t.artist === track.artist).map(t => ({
                title: t.title, artist: t.artist, album: t.album, durationSeconds: t.duration, provider: 'Demo lyrics',
                sourceId: 'demo', instrumental: false, plainLyrics: t.title, syncedLyrics: null, karaokeLyrics: null,
                translationLyrics: null, romanizationLyrics: null,
            }));
        },
        'playback.getCurrentTrack': currentTrack,
        'playback.getClock': playbackClock,
        'playback.getTransport': () => ({ state: transportState(), clock: playbackClock() }),
        'playback.seekTrack': ({ sequence: expected, seconds, relative = false }, send) => {
            if (!Number.isFinite(seconds) || (relative ? Math.abs(seconds) > 604800 : seconds < 0)) {
                throw new Error('invalid-seek-position');
            }
            if (expected !== sequence || !transportState().canSeek) throw new Error('Playback changed. Read it again.');
            return handlers['playback.control']({ action: relative ? 'seekBy' : 'seek', seconds }, send);
        },
        'playback.getMusicMetadata': ({ sequence: expected }) => {
            if (expected !== sequence) throw new Error('track-changed');
            return { sequence, bpm: 120, bpmEstimated: false, beatOffsetMs: null, genre: 'Demo' };
        },
        'lyrics.matchCurrent': () => { throw new Error('Offline preview does not use the network.'); },
        'audio.canvas.start': () => { throw new Error('Offline preview does not decode audio.'); },
        'audio.canvas.analysisInput': () => null,
        'files.importAudio': () => null,
        'files.importPlaylist': () => null,
        'files.addPlaylistAudio': () => null,
        'files.setPlaylistCover': () => null,
        'files.exportPlaylist': () => ({saved:false,count:0}),
        'files.exportLikedTracks': () => ({saved:false,count:0}),
        'files.pickPath': () => null,
        'files.importText': () => null,
        'files.exportText': () => ({saved:false}),
        'files.exportCsv': () => ({saved:false}),
        'ui.confirm': () => false,
        'ui.notify': () => null,
        'ui.copyText': () => null,
        'ui.openSourceLink': () => null,
        'workspace.navigate': () => null,
        'metadata.providers': () => [{plugin:'fixture.tags',provider:'tags',title:'Demo metadata'}],
        'covers.providers': () => [{plugin:'fixture.art',provider:'covers',title:'Demo covers'}],
        'metadata.search': ({provider,track}) => {
            if (provider.plugin !== 'fixture.tags' || provider.provider !== 'tags') throw Error('workshop-provider-unavailable');
            if (!track.title?.trim()) throw Error('invalid-track');
            return [{title:track.title,detail:'Demo',tags:[['Title',[track.title]],['Genre',['Demo']]],imageUrl:null}];
        },
        'covers.search': ({provider,track}) => {
            if (provider.plugin !== 'fixture.art' || provider.provider !== 'covers') throw Error('workshop-provider-unavailable');
            if (!track.title?.trim()) throw Error('invalid-track');
            return [{title:track.title,detail:'Demo',tags:[],imageUrl:'https://example.invalid/preview.jpg'}];
        },
        'metadata.write': () => null,
        'metadata.undo': () => null,
        'files.importJson': () => null,
        'files.exportJson': () => ({ saved:false }),
        'audio.vst3.getStatus': () => ({ available: false, name: null, bypassed: false, formatReady: false, editorOpen: false }),
        'audio.canvas.registerCachedAsset': () => { throw new Error('Offline preview cannot access cached audio.'); },
        'audio.canvas.status': () => { throw new Error('Offline preview has no audio analysis jobs.'); },
        'audio.canvas.release': () => null,
        'audio.visualization.open': () => { throw new Error('Offline preview has no Native Audio Host.'); },
        'audio.visualization.read': () => { throw new Error('Offline preview has no Native Audio Host.'); },
        'audio.visualization.close': () => null,
        'audio.getSignalPath': signalPath,
        'audio.conversion.prepare': () => { throw new Error('Use the ECHO Workshop test host for built-in audio conversion'); },
        'audio.output.getStatus': () => ({ status: playback.status, route: 'local', configured: configuredOutput, active: null }),
        'audio.output.setComputeBackend': ({ stage, backend }) => {
            if (!['pcm', 'sdm'].includes(stage) || !['cpu', 'cuda'].includes(backend)) throw new Error('Invalid compute backend');
            configuredOutput.computeBackends[stage] = backend;
            return configuredOutput;
        },
        ...previewMarkers({find,read:()=>({current,sequence,playback}),invoke:(name,input,send)=>handlers[name](input,send)}),
        'library.trackVersions': ({ id }) => {
            const track = find(id);
            return { revision: '1', manual: false, preferencePinned: false, sharedRecording: false, family: null,
                preferred: id, suggestions: [], members: [{ sourceName: null, track: { id, title: track.title,
                    artist, album: track.album, durationSeconds: track.duration, playable: true, codec: null,
                    sampleRate: null, bitDepth: null, bitrate: null } }] };
        },
        'network.request': () => { throw new Error('Offline preview does not use the network.'); },
        'lyrics.inspectCompletion': ({ trackId, upgrade }) => {
            const track = enrichment.find(item => item.id === trackId);
            if (!track) throw Error('Unknown preview track.');
            const { identity, title, artist, album, duration } = track;
            return { identity, title, artist, album, duration, allowed: !!(upgrade ? track.canUpgradeWordTiming : track.missingLyrics) };
        },
        ...previewLyrics({
            current:()=>current, edits:lyricEdits,
            find:id => {
                const track=enrichment.find(row=>row.id===id);
                if (!track) throw Error('Unknown preview track.');
                return track;
            },
            read:id => id===current.id ? handlers['lyrics.getCurrent']().document : handlers['lyrics.readTrack']({trackId:id}),
            update:(id,send) => {
                enrichmentRevision++;
                if (current.id===id) { lyricRevision++; emit('lyrics.changed').forEach(send); }
            },
        }),
        'lyrics.readTrack': ({ trackId }) => {
            const track = enrichment.find(item => item.id === trackId);
            if (!track) return null;
            if (lyricEdits.has(trackId)) return structuredClone(lyricEdits.get(trackId));
            const { missingLyrics, canUpgradeWordTiming } = track;
            return { ...track, missingLyrics, canUpgradeWordTiming, kind: missingLyrics ? 'empty' : 'plain',
                durationSeconds:track.duration,offsetMs:0,plainText:missingLyrics?null:'Preview',syncedText:null,
                provider: missingLyrics ? 'none' : 'local', lines: missingLyrics ? [] :
                    [{timeMs:0,text:'Preview',translation:null,romanization:null,kana:null,words:[]}] };
        },
        'lyrics.revise': ({ trackId, identity, token, upgrade, undo, lyrics, manual, requireWords }) => {
            const track = enrichment.find(item => item.id === trackId && item.identity === identity);
            if (!track || !token) throw Error('Unknown preview track or token');
            const old = lyricRevisions.get(token);
            if (undo) {
                if (!old || old.id !== trackId) throw Error('Unknown preview receipt');
                if (old.undone) return null;
                if (track.token !== token) throw Error('Lyrics changed');
                Object.assign(track, old.previous);
                old.undone = true;
            } else {
                if (old && track.token === token) return null;
                if (old || !lyrics || !(upgrade ? track.canUpgradeWordTiming : track.missingLyrics)) throw Error('Lyrics changed');
                const words = !!lyrics.karaokeLyrics || /<span|<\d+:/.test(lyrics.syncedLyrics ?? '');
                if ((upgrade || requireWords) && !words) throw Error('Word timing required');
                lyricRevisions.set(token, { id: trackId, previous: { ...track, token: track.token } });
                Object.assign(track, { token, missingLyrics: false, canUpgradeWordTiming: !words && !manual });
            }
            enrichmentRevision++;
            return null;
        },
        'lyrics.upgradeWordTiming': ({ trackId, lyrics }) => {
            const track = enrichment.find(track => track.id === trackId);
            if (!track?.canUpgradeWordTiming || !(lyrics.karaokeLyrics || lyrics.syncedLyrics)) {
                throw new Error('No preview timing upgrade available.');
            }
            track.canUpgradeWordTiming = false;
            return null;
        },
        'lyrics.fillMissing': ({ trackId }) => {
            const track = enrichment.find(track => track.id === trackId);
            if (!track?.missingLyrics) throw new Error('The preview track already has lyrics.');
            track.missingLyrics = false;
            return null;
        },
        'artwork.previewUrl': () => previewCover,
        'artwork.playlist': ({id}) => playlistRows.has(id) ? previewCover : null,
        'artwork.paletteFor': ({kind,id,source}) => {
            if (!['track','album','artist','playlist'].includes(kind)) throw Error('invalid-artwork-kind');
            return handlers['artwork.'+kind]({id,source}) ? eventData['artwork.paletteChanged']().palette : null;
        },
        'artwork.getPalette': ({ sequence: expected } = {}) => {
            if (expected != null && expected !== sequence) throw new Error('track-changed');
            return eventData['artwork.paletteChanged']().palette;
        },
        'lyrics.get': () => ({ lines: [], trackOffsetMs: 0 }),
        'lyrics.applyProvider': ({ trackId, expectedSequence, lyrics }, send) => {
            if (trackId == null && expectedSequence == null) throw new Error('expectedSequence required');
            if (expectedSequence != null && (expectedSequence !== sequence || (trackId != null && trackId !== current.id))) {
                throw new Error('track-changed');
            }
            const track = trackId == null ? current : find(trackId);
            const plainText = lyrics.plainLyrics || null;
            const syncedText = lyrics.syncedLyrics || lyrics.karaokeLyrics || null;
            if (!lyrics.instrumental && !plainText && !syncedText) throw new Error('Empty provider lyrics');
            const document = { title: track.title, artist: track.artist, album: track.album, durationSeconds: track.duration,
                kind: lyrics.instrumental ? 'instrumental' : syncedText ? 'synced' : 'plain', plainText, syncedText,
                offsetMs: lyricEdits.get(track.id)?.offsetMs ?? 0, provider: 'remote', lines: [] };
            lyricEdits.set(track.id, document);
            if (track.id === current.id) { lyricRevision++; emit('lyrics.changed').forEach(send); }
            return trackId == null ? null : document;
        },
        'lyrics.editCurrent': ({ expectedSequence, operation, offsetMs }, send) => {
            if (expectedSequence !== sequence) throw new Error('track-changed');
            const method = {offset:'lyrics.setOffset',clear:'lyrics.clearOverride',instrumental:'lyrics.markInstrumental'};
            if (!Object.hasOwn(method,operation)) throw Error('invalid-payload');
            handlers[method[operation]]({trackId:current.id,offsetMs},send);
            return null;
        },
        'lyrics.getCurrent': ({ sequence: expected, revision } = {}) => {
            const state = lyricsState();
            if ((expected != null && expected !== state.sequence) || (revision != null && revision !== state.revision)) {
                throw new Error('lyrics-changed');
            }
            if (lyricEdits.has(current.id)) return { state, document: lyricEdits.get(current.id) };
            const lines = [
                { timeMs: 0, endMs: 15000, text: 'First light', translation: '晨光', romanization: null, kana: null, words: [{ text: 'First', startMs: 0, endMs: 7000 }, { text: 'light', startMs: 7000, endMs: 15000 }] },
                { timeMs: 15_000, endMs: 25000, text: 'Miles ahead', translation: '长路在前', romanization: null, kana: null, words: [{ text: 'Miles', startMs: 15000, endMs: 20000 }, { text: 'ahead', startMs: 20000, endMs: 25000 }] },
            ];
            return { state, document: { kind: 'synced', title: current.title, artist, album: current.album ?? null,
                durationSeconds: current.duration, offsetMs: 0, provider: 'local', lines,
                plainText: 'First light\nMiles ahead', syncedText: '[00:00.000]First light\n[00:15.000]Miles ahead' } };
        },
        'artwork.track': ({ id, source = 'Local' }) => {
            if (source !== 'Local') throw new Error('Unknown preview track.');
            return find(id) === tracks[0] ? previewCover : null;
        },
        'artwork.album': ({ id, source = 'Local' }) => source === 'Local' && id === 'demo-album' ? previewCover : null,
        'artwork.artist': ({ id, source = 'Local' }) => source === 'Local' && id === 'demo-artist' ? previewCover : null,
        'artwork.current': ({ sequence: expected }) => {
            if (expected !== undefined && expected !== sequence) throw new Error('track-changed');
            return !current.source && current.id === tracks[0].id ? previewCover : null;
        },
        'queue.getState': queueState,
        'queue.recommendationContext': recommendationContext,
        'queue.prepareNext': ({identity, trackIds},send) => {
            const rejected = reason => ({committed:false, reason, items:[]});
            if (!matchesQueue(identity) || playback.status !== 'playing') return rejected('stale');
            checkBatch(trackIds);
            if (recommendationContext().repeatMode === 'one') return rejected('repeat-one');
            if (queue[playback.queuePosition]?.nextUp) return rejected('next-up-exists');
            const items = trackIds.map(id => queueEntry({...find(id), prepared:true}));
            insert(items, playback.queuePosition, send);
            return {committed:true, items:items.map(row => ({queueId:token(row),track:projected(row)}))};
        },
        'queue.cancelPrepared': ({identity, queueIds},send) => {
            if (!matchesQueue(identity)) return {committed:false,reason:'stale',items:[]};
            checkBatch(queueIds);
            const keep = queue.filter(row => row === current || !row.prepared || !row.nextUp || !queueIds.includes(token(row)));
            if (keep.length !== queue.length) {
                queue = keep;
                undo = undefined;
                queueChange(send);
            }
            return {committed:true, items:[]};
        },
        'queue.createPlaylist': ({queueId,title},send) => {
            requireQueue(queueId);
            if (queue.some(t=>t.source) || !queue.length) throw Error('Expected a local playlist.');
            const tracks = queue.map(row=>row.id);
            const {id} = handlers['library.createPlaylist']({title,tracks},send);
            return {id,count:tracks.length};
        },
        'queue.toggleStop': ({queueId,occurrenceId},send) => {
            requireQueue(queueId);
            if (!queue.some(row => row.occurrenceId === occurrenceId)) throw Error('invalid-occurrence-id');
            stopId = stopId === occurrenceId ? null : occurrenceId;
            handlers['sleepTimer.cancel']({},send);
            emit('playback.stopPlanChanged').forEach(send);
            return null;
        },
        'queue.insertAt': ({queueId,offset,tracks},send) => {
            requireQueue(queueId);
            return insert(queueItems(tracks),offset,send);
        },
        'queue.insertFirst': ({tracks},send) => insert(queueItems(tracks),playback.queuePosition,send),
        'queue.playFrom': ({tracks,index=0,seconds},send) => {
            if (!Number.isFinite(seconds) || seconds<0 || seconds>604800) throw Error('invalid-seek-position');
            return handlers['queue.submit']({mode:'play',tracks,index,seconds},send);
        },
        'queue.playInterlude': ({track,seconds=0},send) =>
            insert(queueItems([track]),playback.queuePosition,send,{temporary:true, immediate:true, seconds}),
        'queue.selection': ({queueId,indices,mode},send) => {
            requireQueue(queueId);
            if (!['play','playNext'].includes(mode) || !Array.isArray(indices) || !indices.length ||
                !indices.every((n,i)=>Number.isInteger(n) && queue[n] && (!i || n>indices[i-1]))) throw Error('invalid-queue-selection');
            return insert(indices.map(n=>queueEntry(queue[n])),playback.queuePosition,send,{temporary:true,immediate:mode==='play'});
        },
        'queue.edit': ({queueId,edit:{action,input}},send) => {
            requireQueue(queueId);
            const valid = index => Number.isInteger(index) && index >= 0 && index < queue.length;
            if (action === 'setRemoveAfterPlay') {
                if (!Array.isArray(input.indices) || !input.indices.length || !input.indices.every(valid)
                    || typeof input.enabled !== 'boolean') throw Error('invalid-queue-selection');
                const rows = [...new Set(input.indices)].map(i => queue[i]).filter(row => Boolean(row.temporary) !== input.enabled);
                if (!rows.length) return null;
                undo = { action, flags: rows.map(row => [row, row.temporary]) };
                for (const row of rows) row.temporary = input.enabled;
                emit('queue.changed').forEach(send);
                return null;
            }
            if (['undo','undoClear','undoRemoval'].includes(action)) {
                if (!undo || (action==='undoClear' && !undo.action.startsWith('clear')) ||
                    (action==='undoRemoval' && input.index!==undo.removed)) return null;
                if (undo.flags) {
                    for (const [row, old] of undo.flags) row.temporary = old;
                    undo = undefined;
                    emit('queue.changed').forEach(send);
                    return null;
                }
                queue = undo.queue;
                undo = undefined;
                return queueChange(send);
            }
            const previous = {queue:[...queue], action};
            if (action==='clear') queue = [];
            else if (action==='clearUpcoming') queue = queue.slice(0,playback.queuePosition);
            else if (action==='move' && valid(input.from) && valid(input.to)) queue.splice(input.to,0,...queue.splice(input.from,1));
            else if (action==='reorder' && input.length===queue.length && input.every(valid) && new Set(input).size===queue.length)
                queue = input.map(i=>queue[i]);
            else if (action==='cancelInsert' && valid(input.index) && queue[input.index].inserted && input.index>=playback.queuePosition)
                queue.splice(input.index,1);
            else if (['moveTo','remove','moveAfterCurrent'].includes(action)) {
                const indices = action==='moveTo' ? input.indices : input;
                if (!Array.isArray(indices) || !indices.every(valid)) throw Error('invalid-queue-selection');
                const selected = new Set(indices);
                if (action==='moveAfterCurrent') selected.delete(queue.indexOf(current));
                const moved = queue.filter((_,i)=>selected.has(i));
                const offset = action==='moveTo' ? input.offset : playback.queuePosition;
                if (!Number.isInteger(offset) || offset<0 || offset>queue.length) throw Error('invalid-queue-index');
                queue = queue.filter((_,i)=>!selected.has(i));
                if (action!=='remove') queue.splice(offset - [...selected].filter(i=>i<offset).length,0,...moved);
                else if (indices.length===1) previous.removed = indices[0];
            } else throw Error('Unsupported preview edit. Use GPUI --workshop test.');
            undo = previous;
            return queueChange(send);
        },
        'queue.get': ({ offset = 0, limit = 256, queueId } = {}) => {
            if (queueId !== undefined) requireQueue(queueId);
            if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isInteger(limit) || limit < 1 || limit > 256)
                throw new Error('Invalid queue page.');
            offset = Math.min(offset, queue.length);
            return { queueId: playback.queueId, position: playback.queuePosition, offset,
                total: queue.length, hasNext: offset + limit < queue.length,
                items: queue.slice(offset, offset + limit).map((track, i) => ({
                    index: offset + i, inserted: Boolean(track.inserted), banned: settings.banned(track),
                    linked: false, played: Boolean(track.played),
                    removeAfterPlay: Boolean(track.temporary),
                    title: track.title, artist: track.artist, occurrenceId: track.occurrenceId, reference: reference(track), catalog: track.source ? null : { source: 'Local', id: track.id },
                })) };
        },
        'queue.getWindow': ({ before = 2, after = 5, queueId, sequence: expected } = {}) => {
            if (![before, after].every(value => Number.isInteger(value) && value >= 0 && value <= 16)) {
                throw new Error('invalid-queue-limit');
            }
            if (expected != null && expected !== sequence) throw new Error('track-changed');
            const navigation = queueNavigation();
            const anchor = navigation.currentIndex ?? 0;
            const offset = Math.max(0, anchor - before);
            const window = handlers['queue.get']({ offset, limit: anchor - offset + after + 1, queueId });
            return { ...window, ...navigation, trackSequence: sequence };
        },
        'queue.editItem': ({ queueId, occurrenceId, edit }, send) => {
            requireQueue(queueId);
            const index = queue.findIndex(track => track.occurrenceId === occurrenceId);
            if (index < 0) throw new Error('Unknown queue occurrence.');
            if (edit.action !== 'remove' && edit.action !== 'playNext') throw new Error('Unknown queue item edit.');
            if (edit.action === 'playNext' && queue[index] === current) return null;
            const [track] = queue.splice(index, 1);
            if (edit.action === 'playNext') queue.splice(queue.indexOf(current) + 1, 0, track);
            playback.queuePosition = queue.indexOf(current) + 1;
            playback.queueLength = queue.length;
            playback.queueId++;
            emit('playback.changed', 'playback.transportChanged', 'queue.changed').forEach(send);
            return null;
        },
        'queue.search': ({ query, source = 'Local', remoteId }) => {
            if (typeof query !== 'string' || Buffer.byteLength(query) > 1024) throw new Error('Invalid queue query.');
            query = query.trim().toLowerCase();
            if (!query || source !== 'Local' || remoteId) return [];
            return queue.flatMap((track, index) => [track.title, track.artist, track.album].some(value =>
                value.toLowerCase().includes(query)) ? [{ queueId: playback.queueId, index, title: track.title, artist: track.artist }] : []).slice(0, 16);
        },
        'queue.playItem': ({ queueId, occurrenceId }, send) => {
            requireQueue(queueId);
            const index = queue.findIndex(track => track.occurrenceId === occurrenceId);
            if (index < 0) throw new Error('Unknown queue occurrence.');
            selectQueueTrack(index, 'playing', 0, send);
            return null;
        },
        'queue.playAt': ({ queueId, index }, send) => {
            requireQueue(queueId);
            if (!Number.isInteger(index) || !queue[index]) throw new Error('Invalid queue index.');
            selectQueueTrack(index, 'playing', 0, send);
            return null;
        },
        'queue.saved.list': summaries,
        'queue.saved.save': ({ queueId }, send) => {
            requireQueue(queueId);
            if (!queue.length) throw new Error('Cannot save an empty queue.');
            const id = String(nextSnapshot++);
            savedQueues.set(id, { summary: { id, name: current.title + ' 等 ' + queue.length + ' 首', tracks: queue.length },
                items: [...queue], index: playback.queuePosition - 1, position: playback.position });
            if (savedQueues.size > 12) savedQueues.delete(summaries().at(-1).id);
            deletedSnapshot = null;
            emit('queue.saved.changed').forEach(send);
            return null;
        },
        'queue.saved.resume': (request, send) => handlers['queue.saved.restore']({...request,resume:true},send),
        'queue.saved.restore': ({ queueId, snapshotId, resume=false }, send) => {
            requireQueue(queueId);
            const snapshot = savedQueues.get(snapshotId);
            if (!snapshot) throw new Error('Unknown queue snapshot.');
            queue = [...snapshot.items];
            playback.queueId++;
            const index = queue.indexOf(current);
            const keep = !resume && ['playing', 'paused'].includes(playback.status) && index >= 0;
            selectQueueTrack(keep ? index : snapshot.index, keep ? playback.status : resume ? 'playing' : 'stopped',
                keep ? playback.position : snapshot.position, send);
            return null;
        },
        'queue.saved.remove': ({ snapshotId }, send) => {
            if (typeof snapshotId !== 'string' || !/^\d+$/.test(snapshotId)) throw new Error('Invalid snapshot ID.');
            const record = savedQueues.get(snapshotId);
            if (!record) throw new Error('Unknown queue snapshot.');
            deletedSnapshot = record;
            savedQueues.delete(snapshotId);
            emit('queue.saved.changed').forEach(send);
            return null;
        },
        'queue.saved.undoRemove': ({ snapshotId }, send) => {
            if (!deletedSnapshot || deletedSnapshot.summary.id !== snapshotId) throw new Error('Cannot undo this removal.');
            savedQueues.set(snapshotId, deletedSnapshot);
            deletedSnapshot = null;
            emit('queue.saved.changed').forEach(send);
            return null;
        },
        'queue.collection': ({ collection, mode, source = 'Local' }, send) => {
            if (collection.kind === 'playlist') return submitQuery({source,parent:{kind:'Playlist',id:collection.id}},mode,send);
            if (collection.kind === 'folder') return submitQuery({source,options:{filters:[{FolderPath:collection}]}},mode,send);
            const ids = { album: album.id, artist: artistEntry.id, genre: 'demo-genre' };
            if (source !== 'Local' || !['play', 'append'].includes(mode) || (collection.kind !== 'liked'
                && (!Object.hasOwn(ids, collection.kind) || ids[collection.kind] !== collection.id))) {
                throw new Error('Unknown preview collection or mode.');
            }
            const items = collection.kind === 'liked' ? likedTracks() : tracks;
            return handlers['queue.submit']({ mode, tracks: items.map(({ id }) => ({ kind: 'catalog', source, id })) }, send);
        },
        'queue.submit': ({ mode, tracks: items, index = 0, seconds = 0 }, send) => {
            if (!['play', 'append', 'playNext'].includes(mode) || !Array.isArray(items)) {
                throw new Error('Offline queue preview accepts example catalog tracks.');
            }
            if (!items.length || items.length > queueSubmitLimit) {
                throw new Error(`Submit between 1 and ${queueSubmitLimit} tracks.`);
            }
            if (mode !== 'play' && queue.length + items.length > queueCapacity) {
                throw new Error(`The playback queue can hold up to ${queueCapacity} tracks.`);
            }
            const selected = queueItems(items);
            if (mode === 'play') {
                if (!selected[index]) throw new Error('Preview queue index is out of range.');
                undo = undefined;
                stopId = stopPlan = null;
                queue = selected;
                playback.queueId++;
                selectQueueTrack(index, 'playing', seconds, send);
            } else {
                return insert(selected,mode === 'playNext' ? playback.queuePosition : queue.length,send,{nextUp:mode === 'playNext'});
            }
            return null;
        },
    };
    return {
        ready(value) { contributions = value; },
        listen(names, send) {
            const next = new Set(names.filter(name => Object.hasOwn(eventData, name)));
            for (const name of next) {
                if (!events.has(name) && (name !== 'sleepTimer.tick' || timer.isActive)) send(frame(name));
            }
            events = next;
        },
        invoke(method, input, send) {
            if (!Object.hasOwn(handlers, method)) {
                throw new Error(`Offline preview does not provide ${method}. Use GPUI --workshop test.`);
            }
            const result = handlers[method](input, send);
            if (method === 'queue.createPlaylist' || /^library\.(create|update|rename|archive|prepend|append|remove|transfer|move|edit|restore|set|pin|reorder).*Playlist/.test(method)) {
                emit('library.playlistsChanged').forEach(send);
            }
            return result;
        },
    };
}
