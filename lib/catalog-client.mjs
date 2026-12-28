export function catalogClient(invoke, desktop = false) {
    return {
        trackReviews: ids => invoke('library.trackReviews', { ids }),
        setTrackRatings: (ids, rating) => invoke('library.setTrackRatings', { ids, rating }),
        setTrackRating: (id, rating) => invoke('library.setTrackRatings', { ids: [id], rating }),
        setTrackNote: (id, { alias, note }) => invoke('library.setTrackNote', { id, alias, note }),
        inbox: (page = 1) => invoke('library.inbox', { page }),
        archiveInbox: ids => invoke('library.archiveInbox', { ids }),
        notes: (page = 1) => invoke('library.notes', { page }),
        changes: (page = 1) => invoke('library.changes', { page }),
        versionGroups: (page = 1) => invoke('library.versionGroups', { page }),
        playlistDuplicates: (id, page = 1) => invoke('library.playlistDuplicates', { id, page }),
        playlistRevisions: (id, page = 1) => invoke('library.playlistRevisions', { id, page }),
        comparePlaylists: (left, right, page = 1) => invoke('library.comparePlaylists', { left, right, page }),
        pinPlaylist: (id, pinned) => invoke('library.pinPlaylist', { id, pinned }),
        reorderPlaylistItems: (id, items, destination, before = true, source = 'Local') =>
            invoke('library.reorderPlaylistItems', { id, items, destination, before, source }),
        shufflePlaylist: (id, source = 'Local') => invoke('library.shufflePlaylist', { id, source }),
        collectionResume: (kind, id) => invoke('library.collectionResume', { kind, id }),
        folderSettings: (source = 'Local') => invoke('library.folderSettings', { source }),
        folderHealth: (options = {}) => invoke('library.folderHealth', options),
        lastScan: root => invoke('library.lastScan', { root }),
        getFolderWatch: (root, source = 'Local') => invoke('library.getFolderWatch', { root, source }),
        backupStatus: () => invoke('library.backupStatus'),
        playlistBackups: () => invoke('library.playlistBackups'),
        albumGrouping: () => invoke('library.albumGrouping'),
        artistCreditRules: (source = 'Local') => invoke('library.artistCreditRules', { source }),
        getScanLoudness: () => invoke('library.getScanLoudness'),
        issues: (options = {}) => invoke('library.issues', options),
        reviewIssue: ({ kind, id, state, revision }, next) =>
            invoke('library.reviewIssue', { issue: { kind, id, state, revision }, state: next }),
        ...(desktop && {
            deduplicatePlaylist: (id, itemIds) => invoke('library.deduplicatePlaylist', { id, itemIds }),
            restorePlaylistRevision: (id, revision, latest) => invoke('library.restorePlaylistRevision', { id, revision, latest }),
            backup: () => invoke('library.backup'),
            setAutomaticBackup: enabled => invoke('library.setAutomaticBackup', { enabled }),
            setPlaylistBackup: enabled => invoke('library.setPlaylistBackup', { enabled }),
            setFolderWatch: (root, enabled) => invoke('library.setFolderWatch', { root, enabled }),
            rescanFolder: root => invoke('library.rescanFolder', { root }),
            checkIssues: (full = false) => invoke('library.checkIssues', { full }),
            setScanLoudness: enabled => invoke('library.setScanLoudness', { enabled }),
        }),
        folderRoots: (source = 'Local') => invoke('library.folderRoots', { source }),
        folderChildren: (root, options = {}) => invoke('library.folderChildren', { ...options, root }),
        folderSummary: (root, options = {}) => invoke('library.folderSummary', { ...options, root }),
        folderTracks: (path, { recursive = false, ...page } = {}) => invoke('library.query', {
            ...page, category: 'Songs', options: { filters: [{ FolderPath: { path, recursive } }] },
        }),
        searchFolders: (query, source = 'Local') => invoke('library.searchFolders', { query, source }),
        searchNavigation: (query, source = 'Local') => invoke('library.searchNavigation', { query, source }),
        setAlbumRating: (id, rating) => invoke('library.setAlbumRating', { id, rating }),
        listeningMix: (recipe, exclude) => invoke('library.listeningMix', { recipe, exclude }),
        searchLyricLines: (query, after = 0) => invoke('library.searchLyricLines', { query, after }),
        enrichment: Object.freeze({
            scan: (after = null, { kinds, changesSince } = {}) => invoke('library.enrichment.scan', { after, ...(kinds?.length && { kinds }), ...(changesSince && { changesSince }) }),
            fillTags: (trackId, change) => invoke('library.enrichment.fillTags', { ...change, trackId }),
        }),
        query: (options = {}) => invoke('library.query', options),
        tracks: (options = {}) => invoke('library.query', { ...options, category: 'Songs' }),
        search: (query, options = {}) => invoke('library.search', { ...options, query }),
        randomTrack: ({ currentId, ...query } = {}) => invoke('library.randomTrack', { query, currentId }),
        songProfile: id => invoke('library.songProfile', { id }),
        hiddenContent: (kind = 'Tracks', offset = 0) => invoke('library.hiddenContent', { kind, offset }),
        setTracksHidden: (ids, hidden) => invoke('library.setTracksHidden', { ids, hidden }),
        setAlbumHidden: (id, hidden) => invoke('library.setAlbumHidden', { id, hidden }),
        setTracksVocal: (ids, verdict) => invoke('library.setTracksVocal', { ids, verdict }),
        playQuery: (query = {}, trackId) => invoke('library.playQuery', { ...query, trackId }),
        queueQuery: (query = {}) => invoke('library.queueQuery', query),
        track: (id, source = 'Local') => invoke('library.track', { id, source }),
        localAudioFile: (id, source = 'Local') => invoke('library.localAudioFile', { id, source }),
        summary: () => invoke('library.summary'),
        album: id => invoke('library.album', { id }),
        albumForTrack: id => invoke('library.albumForTrack', { id }),
        relatedAlbums: (id, source = 'Local') => invoke('library.relatedAlbums', { id, source }),
        albumVersions: (id, source = 'Local') => invoke('library.albumVersions', { id, source }),
        editAlbumVersions: (id, edit) => invoke('library.editAlbumVersions', { id, edit }),
        compareAlbums: (first, second, options = {}) => invoke('library.compareAlbums', { ...options, ids: [first, second] }),
        albumTags: (id, source = 'Local') => invoke('library.albumTags', { id, source }),
        editAlbumTag: (id, edit) => invoke('library.editAlbumTag', { id, edit }),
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
        getPlaybackBan: (id, source = 'Local') => invoke('library.getPlaybackBan', { id, source }),
        setPlaybackBan: (id, banned, source = 'Local') => invoke('library.setPlaybackBan', { id, banned, source }),
        trackVersions: (id, source = 'Local') => invoke('library.trackVersions', { id, source }),
        editTrackVersions: (id, revision, edit) => invoke('library.editTrackVersions', { id, revision, edit }),
        linkedTracks: (id, source = 'Local') => invoke('library.linkedTracks', { id, source }),
        editLinkedTracks: (previous, tracks, source = 'Local') =>
            invoke('library.editLinkedTracks', { previous, tracks, source }),
        albums: (options = {}) => invoke('library.query', { ...options, category: 'Albums' }),
        albumTracks: (id, options = {}) => invoke('library.albumTracks', { ...options, id }),
        artists: (options = {}) => invoke('library.query', { ...options, category: 'Artists' }),
        favoriteArtists: (options = {}) => invoke('library.query', { ...options, category: 'Artists', options: { filters: ['FavoriteArtists'] } }),
        albumArtists: (options = {}) => invoke('library.query', { ...options, category: 'Artists', options: { album_artists: true } }),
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
        inspectPlaylist: (id, cursor) => invoke('library.inspectPlaylist', { id, cursor }),
        matchPlaylist: id => invoke('library.matchPlaylist', { id }),
        repairPlaylist: (id, edit) => invoke('library.repairPlaylist', { id, edit }),
        setPlaylistSort: (id, sort) => invoke('library.setPlaylistSort', { id, sort }),
        migratePlaylist: id => invoke('library.migratePlaylist', { id }),
        previewTextPlaylist: text => invoke('library.previewTextPlaylist', { text }),
        textRecordings: (track, after) => invoke('library.textRecordings', { track, after }),
        createTextPlaylist: (title, tracks, groupId) => invoke('library.createTextPlaylist', { title, tracks, groupId }),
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
            colors: (page = 1) => invoke('library.tags.colors', { page }),
            setColor: (id, color) => invoke('library.tags.setColor', { id, color }),
            addTracks: (id, ids) => invoke('library.tags.addTracks', { id, ids }),
            ...(desktop && { merge: (id, targetName) => invoke('library.tags.merge', { id, targetName }) }),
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

export function sourceInfoClient(invoke) {
    return {
        detail: (source, kind, collectionId) => invoke('sources.detail', {source, kind, collectionId, section:'overview'}),
        artistAlbums: (source, collectionId, {page = 1, pageSize = 24} = {}) =>
            invoke('sources.detail', {source, kind:'artist', collectionId, section:'albums', page, pageSize}),
        albumShelf: (source, {artist, album = null, year = null}) =>
            invoke('sources.albumShelf', {source, query:{artist, album, year}}),
        getTrackLike: (source, providerTrackId) => invoke('sources.getTrackLike', {source, providerTrackId}),
    };
}

export function podcastClient(invoke) {
    return {
        directories: () => invoke('podcasts.directories'),
        search: ({plugin, provider}, query) => invoke('podcasts.search', { directory: {plugin, provider}, query }),
        list: () => invoke('podcasts.list'),
        get: id => invoke('podcasts.get', { id }),
        subscribe: url => invoke('podcasts.subscribe', { url }),
        refresh: id => invoke('podcasts.refresh', { id }),
        episodes: (feedId, options = {}) => invoke('podcasts.episodes', { ...options, feedId }),
        latest: (options = {}) => invoke('podcasts.latest', options),
        episode: id => invoke('podcasts.episode', { id }),
        next: id => invoke('podcasts.next', { id }),
        markPlayed: (id, played = true) => invoke('podcasts.markPlayed', { id, played }),
        play: (feedId, options = {}) => invoke('podcasts.play', { ...options, feedId }),
    };
}

export function radioClient(invoke) {
    return {
        list: (options = {}) => invoke('radio.list', options),
        get: id => invoke('radio.get', { id }),
        add: (url, {name = '', favorite = false} = {}) => invoke('radio.add', { url, name, favorite }),
        edit: (id, edit) => invoke('radio.edit', { id, edit }),
        play: (id, streamIndex) => invoke('radio.play', { id, streamIndex }),
        search: (options = {}) => invoke('radio.search', options),
        history: (options = {}) => invoke('radio.history', options),
    };
}

// Job IDs belong to this running desktop plugin. Waiting stops on abort without
// cancelling the job, so closing a panel doesn't interrupt a background export.
export function audioWorkbench(invoke, subscribe) {
    const get = id => invoke('audio.workbench.get', { id });
    const onChanged = listener => subscribe('audio.workbench.changed', listener);
    const active = job => job.state === 'running' || job.state === 'cancelling';
    async function wait(id, signal) {
        signal?.throwIfAborted();
        const current = await get(id);
        signal?.throwIfAborted();
        if (!active(current)) return current;
        return new Promise((resolve, reject) => {
            let closed = false, checking = false;
            let unsubscribe = () => {};
            const finish = (fn, value) => {
                if (closed) return;
                closed = true;
                unsubscribe();
                signal?.removeEventListener('abort', abort);
                fn(value);
            };
            const abort = () => finish(reject, signal.reason);
            const receive = job => {
                if (!active(job)) finish(resolve, job);
            };
            const refresh = () => {
                if (closed || checking) return;
                checking = true;
                Promise.resolve().then(() => get(id)).then(receive, error => finish(reject, error))
                    .finally(() => { checking = false; });
            };
            unsubscribe = onChanged(jobs => {
                const job = jobs.find(item => item.id === id);
                if (job) receive(job);
                else refresh();
            });
            if (closed) return unsubscribe();
            signal?.addEventListener('abort', abort, { once: true });
            if (signal?.aborted) abort();
            else refresh(); // Handle completion between the first read and subscription.
        });
    }
    return Object.freeze({
        formats: () => invoke('audio.workbench.formats'),
        analyze: (id, options = {}) => invoke('audio.workbench.analyze', { ...options, id }),
        inspect: scope => invoke('audio.workbench.inspect', scope),
        exportTracks: (clips, options) => invoke('audio.workbench.exportTracks', { ...options, clips }),
        openCue: () => invoke('audio.workbench.openCue'),
        splitCue: (id, format) => invoke('audio.workbench.splitCue', { id, format }),
        exportReport: id => invoke('audio.workbench.exportReport', { id }),
        list: () => invoke('audio.workbench.list'),
        get, wait, onChanged,
        read: (id, options = {}) => invoke('audio.workbench.read', { ...options, id }),
        cancel: id => invoke('audio.workbench.cancel', { id }),
        release: id => invoke('audio.workbench.release', { id }),
    });
}

export function audioTools(invoke) {
    return {
        getLevels: () => invoke('audio.getLevels'),
        getVocalSeparation: () => invoke('audio.getVocalSeparation'),
        stopVocalSeparation: () => invoke('audio.stopVocalSeparation'),
    };
}

export function dspTools(invoke) {
    return {
        getEqualizer: () => invoke('audio.dsp.getEqualizer'),
        editEqualizer: edit => invoke('audio.dsp.editEqualizer', edit),
        getControls: () => invoke('audio.dsp.getControls'),
        setControl: change => invoke('audio.dsp.setControl', change),
        scenes: () => invoke('audio.dsp.scenes'),
        applyScene: (id, bind = false) => invoke('audio.dsp.applyScene', { id, bind }),
        getDynamics: processor => invoke('audio.dsp.getDynamics', { processor }),
    };
}

export function outputPolicies(invoke) {
    return {
        getProcessing: () => invoke('audio.output.getProcessing'),
        setProcessing: change => invoke('audio.output.setProcessing', change),
        setSrcRate: rate => invoke('audio.output.setSrcRate', { rate }),
        history: () => invoke('audio.output.history'),
        getVolumePolicy: id => invoke('audio.output.getVolumePolicy', { id }),
        setVolumePolicy: (id, remember) => invoke('audio.output.setVolumePolicy', { id, remember }),
        setDefaultDeviceFallback: enabled => invoke('audio.output.setDefaultDeviceFallback', { enabled }),
    };
}

export function historyClient(invoke, replay = true) {
    return {
        search: (query, source = 'Local') => invoke('history.search', { query, source }),
        streak: () => invoke('history.streak'),
        clock: () => invoke('history.clock'),
        preferences: () => invoke('history.preferences'),
        tracks: (selection, query = {}, week) => invoke('history.tracks', { selection, query, week }),
        playSelection: (selection, query = {}, mode = 'play', week) =>
            invoke('history.playSelection', { selection, query, mode, week }),
        ...(replay && {
            replay: (id, query = {}, mode = 'play') => invoke('history.replay', { id, query, mode }),
        }),
        list: (options = {}) => invoke('history.list', options),
        review: (options = {}) => invoke('history.review', options),
        week: (week = 0, source = 'Local') => invoke('history.week', { week, source }),
        rank: (kind, options = {}) => invoke('history.rank', { ...options, kind }),
    };
}

export function tagClient(invoke, kind) {
    return {
        providers: () => invoke(kind + '.providers'),
        search: (provider, { id = '', title, artist = '', album = '', albumArtist = '', duration = 0 }) =>
            invoke(kind + '.search', { provider, track: { id, title, artist, album, albumArtist, duration } }),
        ...(kind === 'metadata' && {
            reload: (id, source = 'Local') => invoke('metadata.reload', { id, source }),
            read: id => invoke('metadata.read', { id }),
            pictures: (id, revision, index) => invoke('metadata.pictures', { id, revision, index }),
            preview: (id, revision, patch) => invoke('metadata.preview', { ...patch, id, revision }),
        }),
    };
}

export function transportShortcuts(invoke) {
    const control = (action, payload = {}) => invoke('playback.control', { action, ...payload });
    const track = (sequence, action) => invoke('playback.controlTrack', { sequence, action });
    return {
        pauseTrack: sequence => track(sequence, 'pause'),
        resumeTrack: sequence => track(sequence, 'resume'),
        restartTrack: sequence => track(sequence, 'restart'),
        toggleReverse: sequence => track(sequence, 'toggleReverse'),
        jumpHighlight: sequence => track(sequence, 'jumpHighlight'),
        adjustVolume: delta => invoke('playback.adjustVolume', { delta }),
        getStopPlan: () => invoke('playback.getStopPlan'),
        getPreferences: () => invoke('playback.getPreferences'),
        getBehavior: () => invoke('playback.getBehavior'),
        setBehavior: behavior => invoke('playback.setBehavior', behavior),
        getRhythm: () => invoke('playback.getRhythm'),
        setRhythm: (setting, value) => invoke('playback.setRhythm', { setting, value }),
        getVolume: () => invoke('playback.getVolume'),
        setSoftwareVolume: level => invoke('playback.setSoftwareVolume', level),
        setVolumePreference: (setting, value) => invoke('playback.setVolumePreference', { setting, value }),
        getTransition: () => invoke('playback.getTransition'),
        getHighlights: () => invoke('playback.getHighlights'),
        getSmartRadio: () => invoke('playback.getSmartRadio'),
        setRadioRules: rules => invoke('playback.setRadioRules', rules),
        radioFeedback: (candidate, keep) => invoke('playback.radioFeedback', { candidate, keep }),
        reduceRadioFrequency: (kind, value) => invoke('playback.reduceRadioFrequency', { kind, value }),
        setPreference: (setting, value) => invoke('playback.setPreference', { setting, value }),
        getPlaylistRule: (id, source = 'Local') => invoke('playback.getPlaylistRule', { id, source }),
        setPlaylistRule: (id, rule, source = 'Local') => invoke('playback.setPlaylistRule', { id, rule, source }),
        setStopPlan: plan => invoke('playback.setStopPlan', { plan }),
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
    const edit = (queueId, action, input) => invoke('queue.edit', { queueId, edit: { action, input } });
    return {
        getState: () => invoke('queue.getState'),
        getStats: () => invoke('queue.getStats'),
        replaceWithHistory: queueId => invoke('queue.replaceWithHistory', { queueId }),
        replaceWithSample: (queueId, source = 'Local') => invoke('queue.replaceWithSample', { queueId, source }),
        getLastEdit: () => invoke('queue.getLastEdit'),
        getUpcoming: (options = {}) => invoke('queue.getUpcoming', options),
        recommendationContext: () => invoke('queue.recommendationContext'),
        prepareNext: (identity, trackIds) => invoke('queue.prepareNext', { identity, trackIds }),
        cancelPrepared: (identity, queueIds) => invoke('queue.cancelPrepared', { identity, queueIds }),
        createPlaylist: (queueId, title, groupId) => invoke('queue.createPlaylist', { queueId, title, groupId }),
        playFrom: (tracks, seconds, index = 0) => invoke('queue.playFrom', { tracks, seconds, index }),
        playInterlude: (track, seconds = 0) => invoke('queue.playInterlude', { track, seconds }),
        insertAt: (queueId, offset, tracks) => invoke('queue.insertAt', { queueId, offset, tracks }),
        insertFirst: tracks => invoke('queue.insertFirst', { tracks }),
        playSelection: (queueId, indices) => invoke('queue.selection', { queueId, indices, mode: 'play' }),
        queueInterludes: (queueId, indices) => invoke('queue.selection', { queueId, indices, mode: 'playNext' }),
        toggleStop: (queueId, occurrenceId) => invoke('queue.toggleStop', { queueId, occurrenceId }),
        clear: queueId => edit(queueId, 'clear'),
        clearUpcoming: queueId => edit(queueId, 'clearUpcoming'),
        undo: queueId => edit(queueId, 'undo'),
        undoClear: queueId => edit(queueId, 'undoClear'),
        undoRemoval: (queueId, index) => edit(queueId, 'undoRemoval', { index }),
        cancelInsert: (queueId, index) => edit(queueId, 'cancelInsert', { index }),
        remove: (queueId, indices) => edit(queueId, 'remove', indices),
        move: (queueId, from, to) => edit(queueId, 'move', { from, to }),
        moveTo: (queueId, indices, offset) => edit(queueId, 'moveTo', { indices, offset }),
        moveAfterCurrent: (queueId, indices) => edit(queueId, 'moveAfterCurrent', indices),
        reorder: (queueId, indices) => edit(queueId, 'reorder', indices),
        setRemoveAfterPlay: (queueId, indices, enabled) => edit(queueId, 'setRemoveAfterPlay', { indices, enabled }),
        playTrack: (id, source) => submit('play', id, source),
        appendTrack: (id, source) => submit('append', id, source),
        playNextTrack: (id, source) => submit('playNext', id, source),
        playCollection: (collection, source = 'Local') => invoke('queue.collection', { mode: 'play', collection, source }),
        appendCollection: (collection, source = 'Local') => invoke('queue.collection', { mode: 'append', collection, source }),
    };
}
