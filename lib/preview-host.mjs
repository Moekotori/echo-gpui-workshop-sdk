import { previewHomeCommands } from './preview-home.mjs';
import { previewRecordCommands } from './preview-records.mjs';
import { capabilities } from './capabilities.mjs';

const { original: { pageFeatures }, workspaceComponents, workspaceShortcuts } = await capabilities();
const queueSubmitLimit = 1_000;
const queueCapacity = 1024;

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
    let albumRating = null;
    const folderRoot = '/demo/music';
    const albumFolder = folderRoot + '/Demo Sessions';
    const relatedAlbum = { ...album, id: 'demo-album-related', title: 'Demo Sessions Live' };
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
    let archived = false;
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
    let contributions = { commands: [], sources: [] };
    const fixtureSource = { plugin: 'fixture.music', provider: 'catalog', title: 'Demo Sessions', browse: true };
    const catalogRef = track => ({ providerTrackId: track.id, title: track.title, artist, album: track.album, duration: track.duration });
    const sourceList = () => [fixtureSource, ...(contributions.sources ?? []).map(s => ({
        plugin: pluginId, provider: s.id, title: s.title, browse: s.browse ?? false,
        ...(s.source_capabilities && { capabilities: s.source_capabilities }),
    }))];
    const fixturePage = ({ source, page, pageSize, query, collectionId }, browse) => {
        if (source.plugin !== fixtureSource.plugin || source.provider !== fixtureSource.provider) throw new Error('Unknown preview source.');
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
        sequence, reference: reference(current), title: current.title, artist: current.artist, catalog: current.source ? null : { source: 'Local', id: current.id },
    });
    let clockGeneration = 0;
    const playbackClock = () => ({
        trackSequence: sequence, generation: clockGeneration, status: playback.status,
        positionSeconds: playback.position, durationSeconds: playback.duration,
        playbackRate: playback.rate, sampledAtMs: Date.now(),
    });
    const queueNavigation = () => {
        const index = queue.indexOf(current);
        const wraps = playback.mode === 'RepeatAll' && queue.length > 0;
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
            fixedVolume: false, queueId: playback.queueId, queuePosition: playback.queuePosition, queueLength: queue.length,
            previousIndex, nextIndex,
        };
    };
    const lyricEdits = new Map();
    let lyricRevision = 0;
    const lyricsState = () => ({ sequence, revision: lyricRevision, available: Boolean(current) });
    const configuredOutput = { mode: 'shared', automatic: true, device: null, latencyProfile: 'balanced',
        computeBackends: { pcm: 'cpu', sdm: 'cpu' } };
    const signalPath = () => ({
        status: playback.status, trackSequence: sequence, input: current.source ? 'online' : 'local', route: 'local',
        source: { codec: 'FLAC', sampleRate: 44100, bitDepth: 16, channels: 2 }, output: null,
        processing: { dspActive: false, preampDb: null, replayGainDb: null, pcmResampleRate: null, nativeDsdRate: null,
            pcmFirBackend: null, sdmFirBackend: null, sdmTerminalBackend: null },
        bufferMs: null, underruns: null,
    });
    const eventData = {
        'library.changed': () => ({ source: 'Local', revision }),
        'library.likedChanged': () => ({ source: 'Local', revision: favoriteRevision }),
        'artwork.artistChanged': () => ({ revision: '1' }),
        'playback.changed': () => playback,
        'playback.trackChanged': currentTrack,
        'playback.clock': playbackClock,
        'playback.transportChanged': transportState,
        'artwork.paletteChanged': () => ({ sequence, palette: { average: [90, 120, 160], colors: ['#5a78a0', '#242831'] } }),
        'artwork.currentChanged': () => ({ sequence, available: sequence !== null }),
        'lyrics.changed': lyricsState,
        'queue.saved.changed': () => ({ snapshots: summaries(), undoRemoveId: deletedSnapshot?.summary.id ?? null }),
        'queue.changed': () => ({ queueId: playback.queueId, position: playback.queuePosition, total: queue.length }),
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
    const requirePlaylist = (id, expectedArchived = false) => {
        if (id !== playlist.id || archived !== expectedArchived) throw new Error('Preview playlist is unavailable.');
    };
    const createdPlaylists = [];
    const activePlaylists = () => [...createdPlaylists, ...(archived ? [stagingPlaylist] : [playlist, stagingPlaylist])].map(entry => ({
        ...entry, count: playlistRows.get(entry.id).length,
    }));
    const rowsFor = id => {
        if (id === playlist.id) requirePlaylist(id);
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
    const itemId = track => track.itemId;
    const movePlaylistItem = (from, to, send) => {
        if (from < 0 || !Number.isInteger(to) || to < 0 || to >= playlistTracks.length) {
            throw new Error('Invalid preview playlist item or position.');
        }
        const [track] = playlistTracks.splice(from, 1);
        playlistTracks.splice(to, 0, track);
        return libraryChanged(send);
    };
    const requireQueue = id => {
        if (id !== playback.queueId) throw new Error('Queue changed. Read it again.');
    };
    const selectQueueTrack = (index, status, position, send) => {
        current = queue[index];
        sequence++;
        Object.assign(playback, { title: current.title, artist: current.artist, duration: current.duration, status,
            position, queuePosition: index + 1, queueLength: queue.length });
        emit('playback.changed', 'playback.trackChanged', 'playback.clock', 'playback.transportChanged', 'lyrics.changed', 'queue.changed', 'audio.signalPathChanged', 'artwork.paletteChanged', 'artwork.currentChanged').forEach(send);
    };
    const handlers = {
        ...previewHomeCommands(tracks, album),
        ...previewRecordCommands(),
        'host.describe': () => ({
            workspaceComponents: [...workspaceComponents], workspaceShortcuts: [...workspaceShortcuts],
            protocol: 1, features: ['pages.scene', 'pages.scene.interactive', 'pages.scene.maxFps', 'pages.scene.viewport', 'pages.workspaceLayout', 'pages.windowShortcuts', 'pages.scene.gpu', 'pages.scene.feedback', 'pages.application', 'pages.panel', 'ui.components', 'runtime.tasks', 'runtime.hooks', 'workspace.tools', 'workspace.navigation', 'workspace.panels', 'workspace.slots', 'workspace.components', 'workspace.handlers', 'workspace.components.v2', 'workspace.decorations', 'workspace.shortcuts', 'runtime.sharedHooks', 'runtime.calendar', 'runtime.messages', 'runtime.automation', 'runtime.dependencies', 'runtime.bus', 'runtime.inspector', 'pages.scene.ribbon', 'pages.scene.mount', 'pages.scene.input', 'services.versioned', 'compute.cudaBatch', 'mv.session', 'pages.layout', 'pages.window', 'pages.sidebarVisibility', 'pages.lyricsView', 'pages.lyricsView.surfaceId', 'pages.lyricsView.safeArea', 'lyrics.timeline', 'lyrics.timeline.window', 'pages.animatedTransform', 'pages.lyricsFullBleed', 'pages.lyricsStyles', 'pages.lyricsStyles.open', 'pages.lyricsStyles.preview', 'pages.lyricsStyles.presets', 'pages.lyricsStyles.accessories', 'pages.lyricsSettingsGallery', 'pages.lyricsTargets', 'pages.lyricsStage', 'pages.lyricsStage.weight', 'pages.lyricsStage.layout', 'pages.lyricsStage.motion', 'pages.lyricsStage.events', 'pages.lyricsStage.audio', 'pages.lyricsReader', 'pages.lyricsStage.media', 'pages.lyricsStage.effects', 'pages.lyricsStage.dragRegions', 'pages.lyricsStage.actions', 'pages.lyricsView.controls', 'pages.lyricsView.backdrop', 'pages.lyricsFrames', 'pages.lyricsFrames.liveViewport', 'pages.lyricsFrames.alphaModes', 'pages.lyricsFrames.controls', 'pages.lyricsGpu', 'pages.lyricsGpu.animationClock', 'pages.lyricsGpu.lightBackground', 'pages.lyricsFrameBackdrop', 'pages.mvOverlay', 'pages.liveSpectrum', 'themes.native', 'pages.wgsl', 'pages.vst3Inventory', 'sources.catalog', 'commands.core', 'queue.references', 'library.enrichment', 'library.enrichment.embeddedLyrics', 'network.request', 'artwork.artistProvider', 'actions.native', 'playerBar.layout', 'playerBar.layout.multipleSpacers', 'playerBar.layout.groups', 'playerBar.lyricsLayout', 'playerBar.lyricsLayout.multipleSpacers', 'playerBar.lyricsLayout.groups', 'playerBar.lyricsLayout.time', 'playerBar.lyricsLayout.expandableVolume', 'playerBar.lyricsLayout.coverPalette', ...pageFeatures], commands: Object.keys(handlers), events: Object.keys(eventData), maxQueueItems: queueSubmitLimit, queueCapacity, maxNetworkRequests: 16,
        }),
        'sources.list': sourceList,
        'sources.search': request => fixturePage(request, false),
        'sources.browse': request => fixturePage(request, true),
        'commands.core.list': () => [{ pluginId: 'fixture.toolbox', commandId: 'echo', title: 'Echo input' }],
        'commands.core.invoke': ({ pluginId, commandId, input }) => {
            if (pluginId !== 'fixture.toolbox' || commandId !== 'echo') throw new Error('Unknown preview Core command.');
            return input ?? null;
        },
        'commands.list': () => contributions.commands.map(command => ({
            pluginId, commandId: command.id, title: command.title,
        })),
        'library.query': (input = {}) => {
            if (input.source === 'Legacy') return page([], input.page);
            const entries = ({
                Songs: tracks, Liked: tracks.filter(track => track.liked), Playlists: activePlaylists(),
                Albums: [album],
                Artists: [artistEntry], LikedAlbums: [],
            })[input.category ?? 'Songs'];
            if (!Array.isArray(entries)) throw new Error('Unknown preview catalog category');
            const query = (input.search ?? '').toLocaleLowerCase();
            return page(entries.filter(entry => `${entry.title} ${entry.subtitle}`.toLocaleLowerCase().includes(query)), input.page);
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
            primaryAlbumId: null,
            members: [],
            suggestions: source === 'Local' && id === album.id ? [relatedAlbum] : [],
            loudnessRangeByAlbum: {},
        }),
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
        'library.playlistSummaries': ({ page = 1, pageSize = 50, search = '' }) => {
            const all = activePlaylists().filter(p => p.title.toLowerCase().includes(search.toLowerCase()))
                .map(({id, title, count}) => ({ id, title, description: '', itemCount: count, smart: false, sort: null }));
            const size = Math.max(1, Math.min(100, pageSize));
            return { ...pagedItems(all, page, size), total: all.length, pageSize: size };
        },
        'library.createPlaylist': ({ title, tracks: ids = [] }, send) => {
            title = title.trim();
            if (!title || [...title].length > 120) throw Error('Invalid playlist name.');
            const id = 'created-' + (createdPlaylists.length + 1);
            const rows = [];
            for (const track of ids.map(find)) appendRow(rows, id, track);
            playlistRows.set(id, rows);
            createdPlaylists.unshift({ ...playlist, id, title, subtitle: '', duration: 0 });
            libraryChanged(send);
            return { id };
        },
        'library.playPlaylist': ({ id, trackId }, send) => {
            const tracks = rowsFor(id).map(row => ({ kind: 'catalog', source: 'Local', id: row.id }));
            const index = trackId == null ? 0 : tracks.findIndex(t => t.id === trackId);
            return handlers['queue.submit']({ mode: 'play', tracks, index }, send);
        },
        'library.playlistTracks': ({ id, page: number }) => page((playlistRows.get(id) ?? []).map(track => find(track.id)), number),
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
            requirePlaylist(id);
            const selected = new Set(itemIds);
            const removed = playlistTracks.map((track, position) => ({ track, position }))
                .filter(({ track }) => selected.has(itemId(track)));
            if (!removed.length || removed.length !== itemIds.length) throw new Error('Invalid preview playlist items.');
            for (const { position } of removed.slice().reverse()) playlistTracks.splice(position, 1);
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
        'library.updatePlaylist': ({ id, title, description }, send) => {
            requirePlaylist(id);
            if (title === undefined && description === undefined) throw new Error('Specify a playlist title or description.');
            if (title !== undefined) playlist.title = title.trim();
            if (description !== undefined) playlist.subtitle = description.trim();
            return libraryChanged(send);
        },
        'library.movePlaylistTrack': ({ id, trackId, position }, send) => {
            requirePlaylist(id);
            const from = playlistTracks.findIndex(track => track.id === trackId);
            const target = Number.isInteger(position) ? position - 1 : -1;
            return movePlaylistItem(from, target, send);
        },
        'library.movePlaylistItem': ({ id, itemId: target, position }, send) => {
            requirePlaylist(id);
            return movePlaylistItem(playlistTracks.findIndex(track => itemId(track) === target), position, send);
        },
        'library.archivePlaylist': ({ id }, send) => {
            requirePlaylist(id);
            archived = true;
            return libraryChanged(send);
        },
        'library.playlistRecovery': ({ page: number = 1 } = {}) => {
            const entries = Array.from(removals, ([id, { id: source, removed, targetId }]) => ({
                id, kind: 'items', action: targetId ? 'move' : 'remove', title: source === playlist.id ? playlist.title : stagingPlaylist.title,
                count: removed.length, createdAt: '2026-01-01T00:00:00Z',
            }));
            if (archived) entries.unshift({
                id: playlist.id, kind: 'playlist', action: 'delete', title: playlist.title,
                count: playlistTracks.length, createdAt: '2026-01-01T00:00:00Z',
            });
            return page(entries, number);
        },
        'library.restorePlaylistRecovery': ({ id, kind }, send) => {
            if (kind === 'playlist') {
                requirePlaylist(id, true);
                archived = false;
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
        'playback.setRate': ({ rate: speed }, send) => {
            if (!Number.isFinite(speed) || speed < 0.5 || speed > 2) throw new Error('Playback rate must be 0.5–2.');
            playback.rate = Math.round(speed * 100) / 100;
            emit('playback.changed').forEach(send);
            return playback.rate;
        },
        'playback.control': (change, send) => {
            const statusBefore = playback.status;
            const { action, enabled, mode, seconds, volume } = change;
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
                playback.volume = volume;
            } else if (action === 'setMode' && ['Sequential', 'Shuffle', 'RepeatOne', 'RepeatAll'].includes(mode)) {
                playback.mode = mode;
            } else if (action === 'toggleShuffle' || (action === 'setShuffle' && typeof enabled === 'boolean')) {
                const shuffle = playback.mode === 'Shuffle';
                playback.mode = (action === 'toggleShuffle' ? !shuffle : enabled) ? 'Shuffle'
                    : shuffle ? 'Sequential' : playback.mode;
            } else if (action === 'setRepeat' && ['off', 'one', 'all'].includes(mode)) {
                playback.mode = { off: playback.mode === 'Shuffle' ? 'Shuffle' : 'Sequential', one: 'RepeatOne', all: 'RepeatAll' }[mode];
            } else if (action === 'cycleRepeat') {
                playback.mode = { RepeatAll: 'RepeatOne', RepeatOne: 'Sequential' }[playback.mode] ?? 'RepeatAll';
            } else {
                throw new Error(`Offline preview cannot apply playback action ${action}.`);
            }
            if (action === 'seek' || action === 'seekBy') clockGeneration++;
            emit('playback.changed', 'playback.clock', 'playback.transportChanged', ...(statusBefore !== playback.status ? ['audio.signalPathChanged'] : [])).forEach(send);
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
        'playback.bookmarks.list': ({ id, source = 'Local' }) => source === 'Local' && id === 'demo-1'
            ? [{ id: 'demo-bookmark', label: 'First verse', position: 12 }] : [],
        'playback.savedSegments.list': ({ page = 1, search = '' }) => {
            const item = { id: 'demo-segment', track: 'demo-1', name: 'First verse', title: tracks[0].title,
                artist, start: 12, end: 24, available: true };
            const found = [item.name, item.title, artist].some(value => value.toLowerCase().includes(search.toLowerCase()));
            return { items: found && page === 1 ? [item] : [], page, total: Number(found) };
        },
        'library.linkedTracks': () => [],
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
        'lyrics.readTrack': ({ trackId }) => {
            const track = enrichment.find(item => item.id === trackId);
            if (!track) return null;
            const { missingLyrics, canUpgradeWordTiming } = track;
            return { ...track, missingLyrics, canUpgradeWordTiming, kind: missingLyrics ? 'empty' : 'plain',
                provider: missingLyrics ? 'none' : 'local', lines: missingLyrics ? [] : [{text:'Preview',words:[]}] };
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
            const document = handlers['lyrics.getCurrent']().document;
            if (operation === 'offset' && Number.isFinite(offsetMs)) {
                lyricEdits.set(current.id, { ...document, offsetMs: Math.max(-10000, Math.min(10000, Math.round(offsetMs))) });
            } else if (operation === 'clear') lyricEdits.delete(current.id);
            else if (operation === 'instrumental') {
                lyricEdits.set(current.id, { ...document, kind: 'instrumental', lines: [], plainText: null, syncedText: null });
            } else throw new Error('invalid-payload');
            lyricRevision++;
            emit('lyrics.changed').forEach(send);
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
        'queue.get': ({ offset = 0, limit = 256, queueId } = {}) => {
            if (queueId !== undefined) requireQueue(queueId);
            if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isInteger(limit) || limit < 1 || limit > 256)
                throw new Error('Invalid queue page.');
            offset = Math.min(offset, queue.length);
            return { queueId: playback.queueId, position: playback.queuePosition, offset,
                total: queue.length, hasNext: offset + limit < queue.length,
                items: queue.slice(offset, offset + limit).map(track => ({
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
        'queue.saved.restore': ({ queueId, snapshotId }, send) => {
            requireQueue(queueId);
            const snapshot = savedQueues.get(snapshotId);
            if (!snapshot) throw new Error('Unknown queue snapshot.');
            queue = [...snapshot.items];
            playback.queueId++;
            const index = queue.indexOf(current);
            const keep = ['playing', 'paused'].includes(playback.status) && index >= 0;
            selectQueueTrack(keep ? index : snapshot.index, keep ? playback.status : 'stopped',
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
            const ids = { album: album.id, artist: artistEntry.id, genre: 'demo-genre' };
            if (source !== 'Local' || !['play', 'append'].includes(mode) || (collection.kind !== 'liked'
                && (!Object.hasOwn(ids, collection.kind) || ids[collection.kind] !== collection.id))) {
                throw new Error('Unknown preview collection or mode.');
            }
            const items = collection.kind === 'liked' ? tracks.filter(track => track.liked) : tracks;
            return handlers['queue.submit']({ mode, tracks: items.map(({ id }) => ({ kind: 'catalog', source, id })) }, send);
        },
        'queue.submit': ({ mode, tracks: items, index = 0 }, send) => {
            if (!['play', 'append', 'playNext'].includes(mode) || !Array.isArray(items)) {
                throw new Error('Offline queue preview accepts example catalog tracks.');
            }
            if (!items.length || items.length > queueSubmitLimit) {
                throw new Error(`Submit between 1 and ${queueSubmitLimit} tracks.`);
            }
            if (mode !== 'play' && queue.length + items.length > queueCapacity) {
                throw new Error(`The playback queue can hold up to ${queueCapacity} tracks.`);
            }
            const selected = items.map(item => {
                if (item.kind === 'catalog' && item.source === 'Local') return queueEntry(find(item.id));
                if (item.kind === 'source' && sourceList().some(s => s.plugin === item.source.plugin && s.provider === item.source.provider)
                    && item.track?.providerTrackId && item.track.title) {
                    return queueEntry({ ...item.track, album: item.track.album ?? '', artist: item.track.artist ?? '', source: item.source, id: item.track.providerTrackId, duration: item.track.duration ?? 0 });
                }
                throw new Error('Unknown queue item or source.');
            });
            if (mode === 'play') {
                if (!selected[index]) throw new Error('Preview queue index is out of range.');
                current = selected[index];
                sequence++;
                queue = selected;
                playback = {
                    ...playback, status: 'playing', title: current.title, artist: current.artist, duration: current.duration,
                    position: 0, queueId: playback.queueId + 1, queuePosition: index + 1, queueLength: queue.length,
                };
                emit('playback.changed', 'playback.trackChanged', 'playback.clock', 'playback.transportChanged', 'lyrics.changed', 'queue.changed', 'audio.signalPathChanged', 'artwork.paletteChanged', 'artwork.currentChanged').forEach(send);
            } else {
                queue.splice(mode === 'playNext' ? playback.queuePosition : queue.length, 0, ...selected);
                playback.queueId++;
                playback.queueLength = queue.length;
                emit('playback.changed', 'playback.transportChanged', 'queue.changed').forEach(send);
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
            return handlers[method](input, send);
        },
    };
}
