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

// Build once per document revision. Clock ticks and seeks need no host round trip.
export function createLyricsTimeline(document, { extraOffsetMs = 0 } = {}) {
    const total = (document?.offsetMs ?? 0) + extraOffsetMs;
    if (!Number.isSafeInteger(extraOffsetMs) || !Number.isSafeInteger(total)) {
        throw new TypeError('Lyrics offsets must be integer milliseconds');
    }
    const offsetMs = Math.max(-60_000, Math.min(60_000, total));
    // Plain documents can have placeholder zero timestamps.
    const lines = (document?.kind === 'synced' ? document.lines : [])
        .filter(line => Number.isFinite(line.timeMs) && line.text.trim())
        .sort((a, b) => a.timeMs - b.timeMs);
    Object.freeze(lines);
    function indexAt(positionSeconds) {
        if (!Number.isFinite(positionSeconds)) return -1;
        // Compare in seconds so a seek to a boundary lands on the same line.
        let first = 0, end = lines.length;
        while (first < end) {
            const middle = (first + end) >>> 1;
            if ((lines[middle].timeMs - offsetMs) / 1000 <= positionSeconds) first = middle + 1;
            else end = middle;
        }
        return first - 1;
    }
    return Object.freeze({
        lines, offsetMs, indexAt,
        // Only visit the requested rows, including overlapping vocal parts.
        windowAt(positionSeconds, { before = 2, after = 2 } = {}) {
            if (!Number.isFinite(positionSeconds) || ![before, after].every(n => Number.isInteger(n) && n >= 0 && n <= 32)) {
                throw new RangeError('Expected a finite time and 0–32 surrounding lines');
            }
            const index = indexAt(positionSeconds);
            const timeMs = positionSeconds * 1000 + offsetMs;
            const rows = [];
            for (let i = Math.max(0, index - before); i <= Math.min(lines.length - 1, index + after); i++) {
                const line = lines[i];
                const start = line.timeMs;
                // Equal starts without explicit ends form one active group.
                const end = line.endMs ?? (start === lines[index]?.timeMs
                    ? lines[index + 1]?.timeMs : lines[i + 1]?.timeMs) ?? Infinity;
                const active = i <= index && positionSeconds < (end - offsetMs) / 1000;
                const progress = i > index ? 0 : !active ? 1 : Math.max(0, Math.min(1, (timeMs - start) / (end - start)));
                let wordIndex = -1;
                let wordProgress = 0;
                if (active && line.words?.length) {
                    const words = line.words;
                    for (let j = 0; j < words.length; j++) {
                        const word = words[j];
                        const stop = word.endMs ?? words[j + 1]?.startMs ?? end;
                        if (positionSeconds >= (word.startMs - offsetMs) / 1000 && positionSeconds < (stop - offsetMs) / 1000) {
                            wordIndex = j;
                            wordProgress = Math.max(0, Math.min(1, (timeMs - word.startMs) / (stop - word.startMs)));
                            break;
                        }
                    }
                }
                rows.push({ line, index: i, distance: i - index, active, progress, wordIndex, wordProgress });
            }
            return { timeMs, index, rows, nextInMs: lines[index + 1] ? Math.max(0, lines[index + 1].timeMs - timeMs) : null };
        },
        // Coordinates stay relative to draw.y. Build only the visible neighbourhood.
        scrollFrames(index, { radius = 2, spacing = 0.14, durationMs = 420, inactiveScale = 0.88,
            inactiveOpacity = 0.45, blur = 1, easing = 'spring' } = {}) {
            if (!Number.isInteger(index) || !lines[index]) return [];
            if (![spacing, inactiveScale, inactiveOpacity, blur].every(Number.isFinite)
                || !Number.isInteger(radius) || radius < 1 || radius > 6
                || !(spacing > 0 && spacing * (radius + 1) <= 1)
                || !Number.isInteger(durationMs) || durationMs < 0 || durationMs > 5000
                || !(inactiveScale >= 0.25 && inactiveScale <= 3 && inactiveOpacity >= 0 && inactiveOpacity <= 1)
                || !(blur >= 0 && blur <= 4) || !['linear', 'easeInOut', 'easeOut', 'spring'].includes(easing)) {
                throw new RangeError('Invalid lyrics scroll options');
            }
            const frames = [];
            const put = (atMs, distance) => {
                if (frames.at(-1)?.atMs === atMs) frames.pop();
                frames.push({ atMs, y: spacing * distance, scale: distance ? inactiveScale : 1,
                    opacity: Math.abs(distance) > radius ? 0 : distance ? inactiveOpacity : 1,
                    blur: distance ? blur : 0, easing });
            };
            const time = i => Math.min(0xffffffff, Math.max(0, Math.round(lines[i]?.timeMs ?? 0xffffffff)));
            const end = Math.min(lines.length - 1, index + radius + 1);
            const first = Math.max(0, index - radius);
            let previous = first - 1;
            for (let i = first; i <= end; i++) {
                const at = time(i);
                const next = time(i + 1);
                if (at === next && i < end) continue;
                put(at, index - Math.max(0, previous));
                put(Math.min(at + durationMs, next), index - i);
                previous = i;
            }
            return frames;
        },
        seekSeconds(index) {
            const line = Number.isInteger(index) ? lines[index] : undefined;
            return line ? Math.max(0, (line.timeMs - offsetMs) / 1000) : null;
        },
    });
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

// Constructors return normal Workshop nodes, so all layout limits, accessibility
// and hit testing stay in the native renderer. Component functions are local.
export function createWorkshopUI() {
    const children = nodes => nodes.flat().filter(node => node != null && node !== false);
    const box = type => (style, ...nodes) => ({type, style, children:children(nodes)});
    const row = box('row'), column = box('column');
    const text = (value, role = 'body', options = {}) => ({...options,type:'text',text:String(value),role});
    const button = (label, method, input = null, options = {}) =>
        ({...options,type:'button',action:{label,method,input}});
    const panel = (page, left = false) => ({type:'panelMount',page,left});
    const link = (page,label,icon) => ({type:'pageLink',page,label,icon});
    const stat = (label, value) => column({grow:true,gap:3},text(label,'muted'),text(value,'heading'));
    const line = (title,detail,...actions) => row({gap:8,align:'center',minHeight:48,borderBottom:true},
        column({grow:true,gap:2},text(title,'heading',{truncate:true}),
            detail ? text(detail,'muted',{truncate:true}) : null), ...actions);
    return Object.freeze({
        row,column,text,button,panel,link,stat,line,
        app:(page,player=true)=>({type:'appMount',page,player}),
        toolbar:(...items)=>row({align:'center',gap:8,paddingY:8},...items),
        group:(title,...items)=>column({gap:6,paddingY:6},text(title,'heading'),...items),
        field:(id,options={})=>({...options,type:'field',id}),
        icon:(glyph,options={})=>({...options,type:'icon',glyph}),
        image:(image,height,options={})=>({...options,type:'image',image,height}),
        list:(items,render)=>({minItemWidth:1200,maxColumns:1,gap:0,items:items.map(render)}),
        page:(title,key,layout,fields=[])=>({title,fields,layout:{...layout,key}}),
        component(render) {
            if (typeof render !== 'function') throw TypeError('Expected component function');
            return (props,...nodes)=>render(props,children(nodes));
        },
    });
}

// Bind to enabled providers only. No automatic installation or authorization.
export function createWorkshopDependencies({pluginId, serviceId, api, assertOpen, trace, changed}) {
    const entries = new Map();
    let scan;
    function declare(id, {service,major,provider,optional=false}) {
        assertOpen();
        if (typeof id !== 'string' || !/^[a-z0-9_.-]{1,64}$/i.test(id) || entries.has(id) ||
            entries.size>=16 || (provider!==undefined && (typeof provider!=='string' || !provider || provider===pluginId)) ||
            typeof optional!=='boolean') throw TypeError('Invalid or duplicate dependency');
        const command = serviceId(service,major);
        entries.set(id,{id,service,major,provider,optional,command,status:'unknown',target:null});
    }
    function get(id) {
        const entry=entries.get(id);
        if (!entry) throw Error('Unknown dependency: '+id);
        return entry;
    }
    function list() {
        return Array.from(entries.values(), ({command,...entry})=>entry);
    }
    async function refresh() {
        if (!entries.size) return [];
        if (!scan) scan=api().commands.list().then(commands=>{
            for (const entry of entries.values()) {
                const matches=commands.filter(c=>c.commandId===entry.command && c.pluginId!==pluginId &&
                    (!entry.provider || entry.provider===c.pluginId));
                const status=matches.length===1?'ready':matches.length?'ambiguous':'missing';
                const target=status==='ready'?matches[0].pluginId:null;
                if (status!==entry.status || target!==entry.target) {
                    entry.status=status;
                    entry.target=target;
                    trace(status,entry.id);
                    changed();
                }
            }
            return list();
        }).finally(()=>{scan=null;});
        return scan;
    }
    async function resolve(ids) {
        if (ids.length) await refresh();
        return ids.filter(id=>!get(id).optional && !get(id).target);
    }
    async function call(id,input) {
        const entry=get(id);
        await refresh();
        if (!entry.target) {
            if (entry.optional) return null;
            throw Error('Dependency '+id+' is '+entry.status);
        }
        // Never replay a failed call against a second provider.
        return api().services.invoke(entry.target,entry.service,entry.major,input);
    }
    function topic(name) {
        if (typeof name!=='string' || !/^[a-z][a-z0-9.-]{0,73}$/.test(name)) throw TypeError('Invalid topic');
        return 'event.'+name;
    }
    const bus=Object.freeze({
        on(name,major,handler) {
            assertOpen();
            if (typeof handler!=='function') throw TypeError('Expected event handler');
            api().services.register(topic(name),major,{title:name},async (input,meta)=>{
                await handler(input,meta);
                return true;
            });
        },
        async publish(name,major,value) {
            const service=topic(name);
            const peers=await api().services.providers(service,major);
            if (peers.length>32) throw RangeError('Too many subscribers');
            const results=[];
            // The Bridge permits exactly one outstanding call per caller.
            for (const {pluginId} of peers) {
                try {
                    await api().services.invoke(pluginId,service,major,value);
                    results.push({pluginId,delivered:true});
                } catch (error) {
                    if (error?.name==='AbortError') throw error;
                    results.push({pluginId,delivered:false});
                }
            }
            trace('publish',name);
            return results;
        },
    });
    return {declare,list,refresh,resolve,call,bus,get};
}

// Calendar state belongs to one installed plugin. Only explicitly scheduled
// jobs touch this file. Ordinary intervals and host events stay in memory.
export function createWorkshopCalendar(storage) {
    const entries = new Map();
    let writer = Promise.resolve(), ready = false, queued = false;
    function save() {
        if (!ready) return Promise.resolve();
        if (queued) return writer;
        queued = true;
        // Coalesce writes while preserving a barrier for each awaited step.
        const write = writer.catch(() => {}).then(async () => {
            queued = false;
            const rows = Array.from(entries, ([id, plan]) => [id,plan.state]);
            await storage.set('entries', structuredClone(rows));
        });
        writer = write;
        return write;
    }
    function add(job, {at, daily, weekdays, revision=1, intervalMs, runOnStart}) {
        if ((at === undefined) === (daily === undefined) || intervalMs !== undefined || runOnStart !== undefined ||
            !Number.isSafeInteger(revision) || revision < 1) throw TypeError('Choose one calendar schedule');
        if (at !== undefined && (!Number.isSafeInteger(at) || at < 0 || at > 8640000000000000 || weekdays !== undefined))
            throw TypeError('Expected an epoch time in milliseconds');
        if (daily !== undefined && (typeof daily !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(daily)))
            throw TypeError('Expected local HH:mm');
        if (weekdays !== undefined && (!Array.isArray(weekdays) || !weekdays.length || weekdays.length>7 ||
            weekdays.some(d=>!Number.isInteger(d) || d<0 || d>6))) throw TypeError('Expected weekdays 0–6');
        const days = [...new Set(weekdays ?? [0,1,2,3,4,5,6])].sort();
        const key = JSON.stringify([revision,at,daily,days]);
        const [hour,minute] = daily?.split(':').map(Number) ?? [];
        function next(after) {
            if (at !== undefined) return null;
            const date = new Date(after);
            for (let i=0;i<=7;i++) {
                const local = new Date(date.getFullYear(),date.getMonth(),date.getDate()+i,hour,minute);
                if (local.getTime()>after && days.includes(local.getDay())) return local.getTime();
            }
            throw Error('Invalid local calendar');
        }
        const plan = {job, state:{key,nextAt:at ?? next(Date.now()),paused:false,failed:false,steps:[]}};
        entries.set(job.id,plan);
        return {
            get nextAt() { return plan.state.nextAt; },
            get failed() { return plan.state.failed; },
            describe() {
                const {nextAt,failed,steps} = plan.state;
                return {nextAt,failed,completedSteps:steps.map(([name])=>name)};
            },
            pause(value) {
                plan.state.paused=value;
                return save();
            },
            fail() {
                plan.state.failed=true;
                return save();
            },
            async advance() {
                const s = plan.state;
                const previous = {nextAt:s.nextAt,failed:s.failed,steps:s.steps};
                s.nextAt=next(Math.max(Date.now(),s.nextAt));
                s.failed=false;
                s.steps=[];
                try { await save(); }
                catch (error) {
                    Object.assign(s,previous);
                    throw error;
                }
            },
            // A manual run uses its own transient checkpoints. A retry of a
            // failed occurrence reuses that occurrence's durable checkpoints.
            context(trigger,signal) {
                const scheduledFor=trigger.scheduledFor;
                const steps=scheduledFor == null ? (trigger.steps ??= []) : plan.state.steps;
                let busy=false;
                const seen=new Set();
                async function step(name,run) {
                    signal.throwIfAborted();
                    if (busy || typeof name!=='string' || !/^[a-z0-9_.-]{1,64}$/i.test(name) ||
                        seen.has(name) || typeof run!=='function') throw Error('Expected a unique sequential step');
                    seen.add(name);
                    const prior=steps.find(([key])=>key===name);
                    if (prior) return structuredClone(prior[1]);
                    if (steps.length>=16) throw RangeError('Too many calendar steps');
                    busy=true;
                    try {
                        const result=await run();
                        signal.throwIfAborted();
                        const text=JSON.stringify([...steps,[name,result]]);
                        if (result===undefined || Buffer.byteLength(text)>12288) throw Error('Expected up to 12 KiB of JSON checkpoints');
                        const value=JSON.parse(text).at(-1);
                        steps.push(value);
                        if (scheduledFor!=null) {
                            try { await save(); }
                            catch (error) { steps.pop(); throw error; }
                        }
                        signal.throwIfAborted();
                        return structuredClone(value[1]);
                    } finally { busy=false; }
                }
                return {scheduledFor:scheduledFor ?? null,step};
            },
        };
    }
    async function restore() {
        if (!entries.size) return;
        const rows=await storage.get('entries') ?? [];
        if (!Array.isArray(rows) || rows.length>32) throw Error('Invalid calendar state');
        const previous=new Map(rows);
        let update=entries.size!==rows.length;
        for (const [id,plan] of entries) {
            const saved=previous.get(id);
            if (!saved || saved.key!==plan.state.key) { update=true; continue; }
            if ((saved.nextAt!==null && !Number.isSafeInteger(saved.nextAt)) || typeof saved.paused!=='boolean' ||
                typeof saved.failed!=='boolean' || !Array.isArray(saved.steps) || saved.steps.length>16 ||
                saved.steps.some(pair=>!Array.isArray(pair) || pair.length!==2 || typeof pair[0]!=='string'))
                throw Error('Invalid calendar state for '+id);
            plan.state=saved;
            plan.job.paused=saved.paused;
            if (saved.failed) plan.job.error='Previous run failed. Run to retry or cancel to skip.';
        }
        ready=true;
        if (update) await save();
    }
    return {add,restore,flush:()=>writer};
}

// Bounded work per native plugin. One live invocation and one latest pending
// trigger per job. A handler that ignores abort keeps its slot until it settles.
export function createWorkshopJobs({subscribe, resolve, changed, trace, assertOpen, runScoped, calendar}) {
    const jobs = new Map(), ready = new Set(), subscriptions = [];
    let started = false, closed = false, active = 0;
    const integer = (value, min, max) => {
        if (!Number.isInteger(value) || value < min || value > max) throw RangeError('Invalid task timing or retry count');
        return value;
    };
    function get(id) {
        const job = jobs.get(id);
        if (!job) throw Error('Unknown task: ' + id);
        return job;
    }
    function state(job) {
        const {id, paused, runs, failures, skipped, lastMs, reason, error, intervalMs, event} = job;
        const status = paused ? 'paused' : job.controller ? (job.controller.signal.aborted ? 'cancelling' : 'running')
            : job.waiting ? 'blocked' : job.next ? 'queued' : error ? 'failed' : 'idle';
        return {id, status, runs, failures, skipped, lastMs, reason, error, intervalMs, event, ...(job.calendar && {calendar:job.calendar.describe()}), ...(job.topic && {topic:job.topic}), needs:[...job.needs], pending:!!job.next};
    }
    function enqueue(job, trigger, wait = 0) {
        if (closed || job.paused) return;
        if (job.next) job.skipped++;
        job.next = trigger;
        if (job.waiting && trigger.reason !== 'manual') return;
        job.waiting = false;
        clearTimeout(job.timer);
        ready.delete(job);
        const release = () => {
            job.timer = null;
            if (!job.controller && job.next) ready.add(job);
            pump();
        };
        if (wait) job.timer = setTimeout(release, wait);
        else release();
    }
    function arm(job) {
        if (!job.calendar || !started || closed || job.paused || job.controller || job.next) return;
        clearTimeout(job.alarm);
        const due=job.calendar.nextAt;
        if (due===null || job.calendar.failed) return;
        // Recheck wall time after sleep and clock adjustments. Never replay
        // an entire backlog of missed days.
        const remaining=due-Date.now();
        if (remaining<=0) enqueue(job,{reason:'timer',scheduledFor:due,attempt:1});
        else job.alarm=setTimeout(()=>arm(job), Math.min(remaining,60000));
    }
    function persistControl(job,operation) {
        operation.catch(error=>{
            job.error=String(error?.message ?? error).slice(0,160);
            trace('storage-error',job.id);
            changed();
        });
    }
    function pump() {
        if (!started || closed) return;
        while (active < 2 && ready.size) {
            const job = ready.values().next().value;
            ready.delete(job);
            if (job.paused) { job.next=null; continue; }
            active++;
            void execute(job);
        }
    }
    async function execute(job) {
        const trigger = job.next;
        job.next = null;
        const controller = job.controller = new AbortController();
        const signal = controller.signal;
        const t = performance.now();
        let timedOut = false;
        const timeout = setTimeout(() => {
            timedOut = true;
            controller.abort();
            changed();
        }, job.timeoutMs);
        job.reason = trigger.reason;
        job.error = null;
        changed();
        try {
            const missing = await runScoped(signal, () => resolve(job.needs));
            signal.throwIfAborted();
            if (missing.length) {
                job.error = 'Missing: ' + missing.join(', ');
                job.waiting = true;
                job.next ??= trigger;
                clearTimeout(job.timer);
                job.timer = setTimeout(() => {
                    job.waiting = false;
                    job.timer = null;
                    if (job.next && !job.controller) ready.add(job);
                    pump();
                }, 5000);
                return;
            }
            job.runs++;
            await runScoped(signal, () => job.run({signal, event:trigger.event, value:trigger.value,
                reason:trigger.reason, attempt:trigger.attempt,
                ...(job.topic && {topic:job.topic,callerPluginId:trigger.callerPluginId}),
                ...job.calendar?.context(trigger,signal)}));
            signal.throwIfAborted();
            if (trigger.scheduledFor!=null) await job.calendar.advance();
            trace('done', job.id);
        } catch (error) {
            if (signal.aborted && !timedOut) {
                trace('cancel', job.id);
            } else {
                job.failures++;
                job.error = timedOut ? 'Timed out' : String(error?.message ?? error).slice(0,160);
                trace(timedOut ? 'timeout' : 'error', job.id);
                if (trigger.scheduledFor!=null && trigger.scheduledFor!==job.calendar.nextAt) return;
                if (!closed && !job.paused && !job.next && trigger.attempt <= job.retries)
                    enqueue(job, {...trigger, attempt:trigger.attempt+1}, 250 * 2 ** (trigger.attempt-1));
                else if (trigger.scheduledFor!=null && !closed && !job.paused)
                    persistControl(job,job.calendar.fail());
            }
        } finally {
            clearTimeout(timeout);
            job.lastMs = Math.round(performance.now()-t);
            job.controller = null;
            active--;
            arm(job);
            if (!job.timer && job.next && !job.paused) ready.add(job);
            changed();
            pump();
        }
    }
    function register(id, options, run, event) {
        assertOpen();
        if (typeof id !== 'string' || !/^[a-z0-9_.-]{1,64}$/i.test(id) || jobs.has(id) ||
            jobs.size >= 32 || typeof run !== 'function') throw TypeError('Invalid or duplicate task');
        const {intervalMs, runOnStart = false, needs = [], debounceMs = 0, retries = 0,
            timeoutMs = 15000, initial = false, when} = options;
        if (!Array.isArray(needs) || needs.length > 16 || needs.some(key => typeof key !== 'string') ||
            (when !== undefined && typeof when !== 'function')) throw TypeError('Invalid task options');
        const job = {id, run, event, intervalMs, runOnStart, needs:[...needs], runs:0, failures:0, skipped:0,
            paused:false, timeoutMs:integer(timeoutMs,100,120000), retries:integer(retries,0,4)};
        if (intervalMs !== undefined) integer(intervalMs,1000,86400000);
        integer(debounceMs,0,60000);
        jobs.set(id,job);
        if (event) {
            const seen = new Set();
            subscriptions.push(subscribe(event, value => {
                const key = event === 'library.changed' ? value.source : event;
                const first = !seen.has(key);
                seen.add(key);
                if (job.paused || (first && !initial)) return;
                if (when && !when(value)) return;
                enqueue(job, {reason:'event',event,value,attempt:1}, debounceMs);
            }));
        }
        return job;
    }
    function onMessage(bus,topic,major,id,options,run) {
        const {from,when,debounceMs=0}=options;
        if (typeof from!=='string' || !from.trim() || from.length>128 ||
            options.intervalMs!==undefined || options.runOnStart!==undefined)
            throw TypeError('Expected a sender plugin ID and an event-only task');
        const job=register(id,options,run);
        job.topic=topic;
        bus.on(topic,major,(value,{callerPluginId,signal})=>{
            signal.throwIfAborted();
            if (callerPluginId!==from) throw Error('Unexpected message sender');
            if (job.paused || closed || (when && !when(value))) return;
            enqueue(job,{reason:'event',value,callerPluginId,attempt:1},debounceMs);
        });
    }
    function cancel(job) {
        clearTimeout(job.alarm);
        clearTimeout(job.timer);
        ready.delete(job);
        job.next = job.timer = null;
        job.waiting = false;
        job.controller?.abort();
        changed();
    }
    function interval(job) {
        if (job.intervalMs && !closed && !job.paused)
            job.ticker = setInterval(() => {
                if (job.next || job.controller) { job.skipped++; return; }
                enqueue(job,{reason:'timer',attempt:1});
            }, job.intervalMs);
    }
    const tasks = Object.freeze({
        register(id,options,run) { register(id,options,run); },
        schedule(id,options,run) {
            const job=register(id,options,run);
            job.calendar=calendar.add(job,options);
        },
        flush:()=>calendar.flush(),
        list:() => Array.from(jobs.values(), state),
        run(id) {
            const job = get(id);
            if (job.paused || closed) throw Error('Task is paused or stopped');
            if (job.topic) throw Error('Authenticated messages cannot be run manually');
            if (job.calendar) {
                if (job.controller || job.next) throw Error('Calendar task is busy');
                clearTimeout(job.alarm);
                if (job.calendar.failed || (job.calendar.nextAt!==null && job.calendar.nextAt<=Date.now())) {
                    enqueue(job,{reason:'timer',attempt:1,scheduledFor:job.calendar.nextAt});
                    return;
                }
            }
            enqueue(job,{reason:'manual',attempt:1});
        },
        cancel(id) {
            const job=get(id);
            cancel(job);
            if (job.calendar && job.calendar.nextAt!==null && (job.calendar.failed || job.calendar.nextAt<=Date.now())) {
                job.error=null;
                persistControl(job,job.calendar.advance());
            }
            arm(job);
        },
        pause(id) {
            const job = get(id);
            job.paused = true;
            if (job.calendar) persistControl(job,job.calendar.pause(true));
            clearInterval(job.ticker);
            cancel(job);
        },
        resume(id) {
            const job = get(id);
            if (!job.paused || closed) return;
            job.paused = false;
            if (job.calendar) persistControl(job,job.calendar.pause(false));
            if (started) interval(job);
            arm(job);
            changed();
        },
    });
    return {
        tasks, register, onMessage,
        start() {
            if (closed || started) return;
            for (const job of jobs.values()) {
                interval(job);
                if (job.runOnStart && !job.next) enqueue(job,{reason:'start',attempt:1});
            }
            started = true;
            for (const job of jobs.values()) arm(job);
            pump();
        },
        wake() {
            for (const job of jobs.values()) {
                if (!job.waiting) continue;
                const next = job.next;
                job.waiting = false;
                job.next = null;
                enqueue(job,next);
            }
        },
        stop() {
            closed = true;
            for (const off of subscriptions.splice(0)) off();
            for (const job of jobs.values()) { clearInterval(job.ticker); cancel(job); }
        },
    };
}

// One scheduler, dependency resolver and optional inspector per native plugin process.
export function createWorkshopAutomation({pluginId, api, serviceId, subscribe, assertOpen, runScoped, stats, storage}) {
    const ui=createWorkshopUI();
    const events=new Set(['playback.changed','playback.trackChanged','queue.changed','library.changed',
        'audio.analysis','library.likedChanged','sleepTimer.tick','queue.saved.changed','artwork.artistChanged',
        'audio.signalPathChanged','lyrics.changed','playback.clock','artwork.paletteChanged',
        'playback.transportChanged','artwork.currentChanged','library.playlistsChanged',
        'playback.speedChanged','playback.segmentLoopChanged','playback.stopPlanChanged','playback.preferencesChanged',
        'podcasts.changed','podcasts.directoriesChanged','radio.changed','media.broadcastChanged',
        'playback.behaviorChanged','playback.rhythmChanged','playback.volumeChanged','playback.highlightsChanged','playback.transitionChanged','playback.smartRadioChanged',
        'host.policyChanged','history.changed','library.watchChanged','audio.levels','audio.dsp.changed','audio.output.processingChanged',
        'audio.workbench.changed',
        'lyrics.providersChanged','metadata.providersChanged','covers.providersChanged','sources.changed','commands.changed']);
    const records=[], listeners=new Set();
    let inspector, timer, stopped=false;
    const trace=(kind,id)=>{
        if (records.length===64) records.shift();
        records.push({at:Date.now(),kind,id});
    };
    function changed() {
        if ((inspector || listeners.size) && !timer && !stopped) timer=setTimeout(()=>{
            timer=null;
            if (inspector) api().pages.invalidate(inspector);
            for (const listener of listeners) listener.deliver('tasks',jobs.tasks.list());
        },200);
    }
    const deps=createWorkshopDependencies({pluginId,api,serviceId,assertOpen,trace,changed});
    const calendar=createWorkshopCalendar(storage);
    const jobs=createWorkshopJobs({calendar,subscribe,resolve:deps.resolve,changed,trace,assertOpen,runScoped});
    function snapshot() {
        return {pluginId,...stats(),tasks:jobs.tasks.list(),dependencies:deps.list(),
            trace:records.map(record=>({...record}))};
    }
    async function refresh() {
        const list=await deps.refresh();
        jobs.wake();
        return list;
    }
    function register(id='inspector') {
        assertOpen();
        if (inspector) throw Error('Inspector already registered');
        const {pages}=api();
        const method=pages.registerAction(id,async ({data})=>{
            if (data.op==='refresh') await refresh();
            else if (['run','pause','resume','cancel'].includes(data.op)) jobs.tasks[data.op](data.id);
            else throw Error('Unknown task control');
            await calendar.flush();
            return render();
        });
        const control=(label,op,id)=>ui.button(label,method,{op,id},{appearance:'quiet',size:'small'});
        const labels={idle:'空闲',running:'运行中',queued:'等待',cancelling:'取消中',blocked:'缺少依赖',failed:'失败',paused:'暂停'};
        function render() {
            const report=snapshot();
            const subscriptions=[...report.events,...report.tasks.filter(t=>t.topic).map(t=>'bus.'+t.topic)];
            const items=report.tasks.map(t=>ui.column({gap:3},
                ui.line(t.id,labels[t.status]+' · '+t.runs+' 次 · '+(t.lastMs??0)+' ms',
                    t.status==='paused'?control('恢复','resume',t.id):[
                        ['queued','blocked','running','cancelling'].includes(t.status)?control('取消','cancel',t.id):!t.topic&&control('运行','run',t.id),
                        control('暂停','pause',t.id)]),
                t.calendar && ui.text((t.calendar.nextAt==null?'已完成':'计划时间  '+new Date(t.calendar.nextAt).toLocaleString('zh-CN',{hour12:false,month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}))+
                    ' · 已保存 '+t.calendar.completedSteps.length+' 步','muted'),
                t.topic && ui.text('消息  '+t.topic,'muted'),
                t.error && ui.text(t.error,'muted')));
            return ui.page('运行时调试',id,{
                header:ui.column({gap:10,paddingY:10},
                    ui.toolbar(ui.stat('任务',report.tasks.length),ui.stat('事件订阅',subscriptions.length),
                        ui.stat('宿主请求',report.pending),control('刷新','refresh')),
                    ui.text(pluginId,'muted')),
                body:ui.column({gap:14},
                    ui.group('后台任务',items.length?items:ui.text('暂无任务','muted')),
                    ui.group('服务依赖',report.dependencies.length?report.dependencies.map(d=>
                        ui.line(d.service+' v'+d.major, d.target??d.status)):ui.text('无需其他插件','muted')),
                    ui.group('已订阅事件',ui.text(subscriptions.join(' · ')||'无','muted',{lines:5})),
                    ui.group('最近活动',report.trace.slice(-10).reverse().map(r=>
                        ui.text(new Date(r.at).toTimeString().slice(0,8)+'    '+r.kind+'    '+r.id,'muted')))),
            });
        }
        pages.register(id,{title:'运行时调试',sidebar:false},async ()=>{
            await deps.refresh();
            return render();
        });
        inspector=id;
    }
    return {
        context:{
            ui,tasks:Object.freeze({...jobs.tasks,
                onChanged(callback) {
                    if (typeof callback!=='function' || listeners.size>=16 || stopped) throw Error('Invalid task listener');
                    const listener=coalescedEvents((_,list)=>callback(list));
                    listeners.add(listener);
                    return ()=>{ listener.close(); listeners.delete(listener); };
                },
            }),
            automation:Object.freeze({
                onMessage(topic,major,id,options,run) {
                    jobs.onMessage(deps.bus,topic,major,id,options,run);
                },
                on(event,id,options,run) {
                    if (!events.has(event)) throw TypeError('Unknown host event: '+event);
                    jobs.register(id,options,run,event);
                },
            }),
            dependencies:Object.freeze({declare:deps.declare,refresh,list:deps.list,call:deps.call}),
            bus:deps.bus,
            inspector:Object.freeze({snapshot,register}),
        },
        validate() {
            for (const job of jobs.tasks.list()) {
                for (const id of job.needs) deps.get(id);
            }
        },
        restore:calendar.restore, flush:calendar.flush,
        start:jobs.start,
        stop() {
            stopped=true;
            clearTimeout(timer);
            for (const listener of listeners) listener.close();
            listeners.clear();
            jobs.stop();
        },
        async inspect(task) {
            if (task) jobs.tasks.run(task);
            await deps.refresh();
            const end=performance.now()+3000;
            while (performance.now()<end && jobs.tasks.list().some(j=>['queued','running','cancelling'].includes(j.status)))
                await new Promise(resolve=>setTimeout(resolve,15));
            await calendar.flush();
            return snapshot();
        },
    };
}

// Workspace registrations are static for the lifetime of the plugin. The host
// owns placement, route selection, and user consent to redirect a sidebar item.
export function createWorkshopWorkbench({assertOpen, pages}) {
    const routes = new Set(['home','history','library','folders','bands','genres','mv','queue',
        'dsp','listen','online','workshop','settings','other']);
    const targets = new Set(['home','history','songs','albums','artists','playlists','folders','bands','genres','queue']);
    const shortcuts = new Set(["key.queue", "key.home", "key.library", "key.albums", "key.artists", "key.playlists", "key.folders", "key.history", "key.genres", "key.search", "key.liked", "key.online", "key.radio", "key.locate", "key.filter", "key.sort"]);
    const components = Object.freeze(["artist.hero", "artist.tabs", "album.hero", "album.toolbar", "playlist.hero", "playlist.toolbar", "track.hero", "genre.hero", "folder.hero", "folder.toolbar", "library.header", "library.results", "home", "history", "queue", "folders", "genres", "bands", "library", "listen", "mv", "online", "home.hero", "home.overview", "home.recent", "home.discovery", "home.insights", "home.progress", "home.explore", "history.header", "history.stats", "history.ranks", "artist.intro", "artist.listening", "artist.relationships", "artist.collaborations", "artist.tracks", "artist.concerts", "album.actions", "genre.details", "track.details", "track", "radio.history"]);
    const componentKeys = new Set(components);
    const shortcutKeys = Object.freeze([...shortcuts]);
    function decorationFor(target, input) {
        if (!input || typeof input!=='object' || Array.isArray(input) ||
            Object.keys(input).some(key=>!['hidden','padding','radius','border','background'].includes(key)))
            throw TypeError('Invalid component decoration');
        const {hidden=false,padding=0,radius=0,border,background}=input;
        const valid=(n,max)=>Number.isInteger(n) && n>=0 && n<=max;
        const styled=padding>0 || radius>0 || border!==undefined || background!==undefined;
        if (typeof hidden!=='boolean' || hidden===styled || !valid(padding,24) || !valid(radius,32) ||
            [border,background].some(n=>n!==undefined && !valid(n,0xffffff)) ||
            (hidden && (!target.includes('.') || ['radio.history','library.results'].includes(target))))
            throw TypeError('Invalid component decoration');
        return Object.freeze({hidden,padding,radius,border,background});
    }
    const tools = new Map(), listeners = new Set();
    let current = null;
    const workspace = Object.freeze({
        components: () => components,
        shortcuts: () => shortcutKeys,
        register(id, options, action) {
            assertOpen();
            const {title, mode, page, target, routes: visible = [], left = false, height, edge} = options;
            if (tools.size >= 12 || typeof id !== 'string' || !/^[a-z0-9_.-]{1,64}$/i.test(id) || tools.has(id)
                || typeof title !== 'string' || !title.trim() || [...title].length>32 || /[\x00-\x1f]/.test(title)
                || !['panel','page','app','replace','action','header','footer','shortcut','handler','component','decorate'].includes(mode) || typeof left !== 'boolean'
                || (left && mode!=='panel') || !Array.isArray(visible) || visible.length>routes.size
                || visible.some(name=>!routes.has(name))) throw TypeError('Invalid or duplicate workspace tool');
            const callback=mode==='action'||mode==='handler';
            if (callback ? typeof action!=='function' || page!==undefined :
                action!==undefined || (mode==='decorate' ? page!==undefined : typeof page!=='string'))
                throw TypeError('Expected a workspace action or a registered page');
            const keys = mode==='replace' ? targets : (mode==='shortcut'||mode==='handler') ? shortcuts : (mode==='component'||mode==='decorate') ? componentKeys : null;
            if (keys ? !keys.has(target) || visible.length : target!==undefined)
                throw TypeError('Invalid sidebar or shortcut replacement');
            if (mode==='component' ? !['before','after','replace','overlay'].includes(edge) : edge!==undefined)
                throw TypeError('Invalid component edge');
            if (height!==undefined && (!['header','footer','component'].includes(mode) || !Number.isInteger(height)
                || height<64 || height>200)) throw TypeError('Invalid workspace slot height');
            if (mode!=='decorate' && options.decoration!==undefined) throw TypeError('Unexpected decoration');
            const decoration=mode==='decorate'?decorationFor(target,options.decoration):undefined;
            tools.set(id,{id,title,mode,page,target,routes:[...new Set(visible)],left,action,height,edge,decoration});
        },
        onNavigate(callback) {
            assertOpen();
            if (typeof callback!=='function' || listeners.size>=16) throw TypeError('Invalid navigation listener');
            const listener=coalescedEvents((_,event)=>callback(event));
            listeners.add(listener);
            return ()=>{listener.close(); listeners.delete(listener);};
        },
        current:()=>current,
    });
    function describe() {
        return {observe:listeners.size>0, tools:Array.from(tools.values(),({action,...tool})=>{
            if (tool.mode!=='action' && tool.mode!=='handler' && tool.mode!=='decorate') {
                const page=pages.get(tool.page);
                if (!page || page.placement || page.window) throw Error('Expected a normal workspace page: '+tool.page);
            }
            return tool;
        })};
    }
    function navigate(event) {
        if (!routes.has(event.route)) throw Error('Unknown workspace route');
        current=Object.freeze({route:event.route,reason:event.reason,target:event.target??null});
        for (const listener of listeners) void listener.deliver('workspace',current);
        return null;
    }
    async function run({id,route},signal) {
        const tool=tools.get(id);
        if (!tool?.action || !routes.has(route) || (tool.routes.length && !tool.routes.includes(route)))
            throw Error('Workspace action unavailable');
        signal.throwIfAborted();
        const result=await tool.action(tool.mode==='handler' ? {route,signal,target:tool.target} : {route,signal});
        if (result==null) return null;
        if (typeof result!=='string'||result.length>160) throw TypeError('Return a short workspace notice');
        return result;
    }
    function stop() {
        for (const listener of listeners) listener.close();
        listeners.clear();
    }
    return {workspace,describe,navigate,run,stop};
}

// Per-process middleware. Only the payload is replaceable. Method, authenticated
// caller, window and cancellation signal always come from the outer invocation.
export function createWorkshopHooks({assertOpen,scope,stopping,api,pluginId,serviceId}) {
    const chains=new Map();
    let count=0;
    function use(kind,name,handler) {
        assertOpen();
        const key=kind+':'+name;
        const chain=chains.get(key)??[];
        if (!['host','command','action','filter'].includes(kind) || typeof name!=='string' ||
            !/^[a-z0-9_.-]{1,160}$/i.test(name) || typeof handler!=='function' ||
            chain.length>=8 || count>=32) throw TypeError('Invalid hook or too many hooks');
        count++;
        chain.push(handler);
        chains.set(key,chain);
    }
    function invoke(kind,name,input,signal,done,callerPluginId) {
        if (!chains.size) return done(input);
        const key=kind+':'+name, chain=chains.get(key);
        if (!chain) return done(input);
        const parent=scope.getStore()??[];
        if (parent.includes(key)) return Promise.reject(Error('Recursive plugin hook: '+key));
        return scope.run([...parent,key],async ()=>{
            async function dispatch(index,value) {
                signal?.throwIfAborted();
                if (stopping()) throw Error('Plugin is stopping');
                if (index===chain.length) return done(value);
                let open=true;
                const next=(replacement=value)=>{
                    if (!open) throw Error('Hook next() may only be called once and before return');
                    open=false;
                    return dispatch(index+1,replacement);
                };
                try {
                    return await chain[index](Object.freeze({kind,name,input:value,signal,callerPluginId}),next);
                } finally {open=false;}
            }
            return dispatch(0,input);
        });
    }
    // Shared hooks are addressed by exact plugin id, service name and major version.
    // No discovery or broadcast. Only the explicitly chosen input crosses processes.
    let provided=0;
    function endpoint(name,major,peer) {
        if (typeof name!=='string' || !/^[a-z][a-z0-9.-]{0,74}$/.test(name) ||
            typeof peer!=='string' || !peer.trim() || peer===pluginId || peer.length>128)
            throw TypeError('Invalid shared hook endpoint');
        const service='hook.'+name;
        serviceId(service,major);
        return service;
    }
    function validate(decision) {
        if (decision?.op==='pass') return {op:'pass'};
        if ((decision?.op==='replace' || decision?.op==='return') && decision.value!==undefined)
            return {op:decision.op,value:decision.value};
        throw TypeError('Invalid shared hook decision');
    }
    function provide(name,major,{from},handler) {
        assertOpen();
        const service=endpoint(name,major,from);
        if (provided>=16 || typeof handler!=='function') throw TypeError('Invalid or too many shared hooks');
        api().services.register(service,major,{title:name},async (input,meta)=>{
            if (meta.callerPluginId!==from) throw Error('Shared hook caller denied');
            meta.signal?.throwIfAborted();
            return validate(await handler(input,meta));
        });
        provided++;
    }
    function connect(kind,name,{provider,hook,major}) {
        assertOpen();
        const service=endpoint(hook,major,provider);
        if (kind==='host' && name==='commands.invoke') throw TypeError('Cannot intercept shared hook transport');
        use(kind,name,async ({input,signal},next)=>{
            const result=await api().services.invoke(provider,service,major,input??null);
            signal?.throwIfAborted();
            const decision=validate(result);
            if (decision.op==='return') return decision.value;
            return decision.op==='replace' ? next(decision.value) : next();
        });
    }
    function filter(name,input,signal) {
        signal?.throwIfAborted();
        return Promise.resolve(invoke('filter',name,input,signal,value=>value));
    }
    return {api:Object.freeze({use,provide,connect,filter}),invoke,list:()=>Array.from(chains,([name,chain])=>({name,count:chain.length}))};
}

// The native plugin owns the media reader. Only its opaque URL crosses the command channel.
import { createServer as sourceHttpServer } from 'node:http';
import { randomUUID as sourceUUID } from 'node:crypto';
import { once as sourceOnce } from 'node:events';

function sourceRange(header, size) {
    if (header === undefined || size === undefined) return [0, size];
    const match = /^bytes=([0-9]*)-([0-9]*)$/i.exec(header);
    if (!match || (!match[1] && !match[2])) return null;
    const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
    const end = match[1] && match[2] ? Math.min(size, Number(match[2]) + 1) : size;
    return start < end ? [start, end] : null;
}

export function createSourceStreams() {
    const leases = new Map();
    let server, listening, stopped = false, readers = 0;

    function expire(lease) {
        // Fallback for cancellation between publishing a stream and receiving its handle.
        clearTimeout(lease.timer);
        lease.timer = setTimeout(() => release(lease.id), 120_000).unref();
    }

    async function release(id, provider) {
        const lease = leases.get(id);
        if (!lease || (provider !== undefined && lease.provider !== provider)) return;
        leases.delete(id);
        clearTimeout(lease.timer);
        lease.controller.abort();
        try { await lease.stream.close?.(); } catch { console.error('Source stream close failed'); }
    }

    async function serve(req, res) {
        const fail = status => res.writeHead(status, { 'Content-Length': 0 }).end();
        if (req.method !== 'GET' && req.method !== 'HEAD') return fail(405);
        const lease = leases.get(req.url.slice(1));
        if (!lease || req.headers.host !== server.address()?.address + ':' + server.address()?.port) return fail(404);
        const { size, mime } = lease.stream;
        const range = sourceRange(req.headers.range, size);
        if (!range) {
            res.setHeader('Content-Range', 'bytes */' + size);
            return fail(416);
        }
        if (readers >= 8) return fail(503);
        const [start, end] = range;
        const partial = size !== undefined && req.headers.range !== undefined;
        res.setHeader('Content-Type', mime);
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Accept-Ranges', size === undefined ? 'none' : 'bytes');
        if (partial) res.setHeader('Content-Range', 'bytes ' + start + '-' + (end - 1) + '/' + size);
        if (size !== undefined) res.setHeader('Content-Length', end - start);
        res.statusCode = partial ? 206 : 200;
        if (req.method === 'HEAD') return res.end();

        const request = new AbortController();
        const signal = AbortSignal.any([request.signal, lease.controller.signal]);
        const abort = () => res.destroy();
        signal.addEventListener('abort', abort, { once: true });
        res.once('close', () => request.abort());
        res.setTimeout(15_000, abort);
        clearTimeout(lease.timer);
        readers++;
        try {
            let offset = start;
            while (end === undefined || offset < end) {
                const length = Math.min(256 * 1024, end === undefined ? Infinity : end - offset);
                const chunk = await lease.stream.read({ offset, length, signal });
                signal.throwIfAborted();
                if (chunk === null && end === undefined) break;
                if (!(chunk instanceof Uint8Array) || !chunk.length || chunk.length > length)
                    throw Error('Invalid source chunk');
                offset += chunk.length;
                if (!res.write(chunk)) await sourceOnce(res, 'drain', { signal });
            }
            res.end();
        } catch {
            if (!res.headersSent && !res.destroyed) {
                res.removeHeader('Content-Range');
                fail(502);
            } else res.destroy();
        } finally {
            signal.removeEventListener('abort', abort);
            readers--;
        }
    }

    async function publish(provider, result, signal) {
        const stream = result?.stream;
        try {
            signal.throwIfAborted();
            if (!stream || typeof stream.read !== 'function' || (stream.close !== undefined && typeof stream.close !== 'function')
                || typeof stream.mime !== 'string' || !/^(audio|video|application)\/[a-z0-9.+-]{1,64}$/i.test(stream.mime)
                || (stream.size !== undefined && (!Number.isSafeInteger(stream.size) || stream.size <= 0))
                || result.url !== undefined || result.bearer !== undefined || typeof result.title !== 'string' || !result.title.trim())
                throw TypeError('Invalid source stream');
            if (stopped) throw Error('Source streams stopped');
            if (!server) {
                server = sourceHttpServer({ maxHeaderSize: 8192 }, (req, res) => void serve(req, res).catch(() => res.destroy()));
                server.maxConnections = 16;
                server.maxRequestsPerSocket = 1;
                listening = sourceOnce(server.listen(0, '127.0.0.1'), 'listening');
                server.unref();
            }
            await listening;
            signal.throwIfAborted();
            if (stopped || leases.size >= 16) throw Error('Source stream capacity exceeded');
            const id = sourceUUID();
            const url = 'http://127.0.0.1:' + server.address().port + '/' + id;
            const { title, artist, album, duration, cover, lyrics, lyricsProvider, followStreamRate,
                spokenWord, fallbackCover, presenceCoverUrl } = result;
            const lease = { provider, id, stream, controller: new AbortController() };
            leases.set(id, lease);
            expire(lease);
            const localCoverTrackId = result.localCoverTrackId;
            return { title, artist, album, duration, cover, lyrics, lyricsProvider, followStreamRate,
                ...(result.localChart && { localChart: result.localChart }),
                ...(typeof localCoverTrackId === 'string' && localCoverTrackId.length <= 4096 && { localCoverTrackId }),
                spokenWord, fallbackCover, presenceCoverUrl, url, sourceStream: id };
        } catch (error) {
            try { await stream?.close?.(); } catch {}
            throw error;
        }
    }
    async function clear(provider) {
        const tasks = [];
        for (const lease of leases.values()) {
            if (provider === undefined || provider === lease.provider) tasks.push(release(lease.id));
        }
        await Promise.all(tasks);
    }
    return { publish, release, clear, async stop() {
        stopped = true;
        server?.close();
        server?.closeAllConnections();
        await clear();
    } };
}

// Account snapshots are private to the registering plugin. Discovery only receives booleans.
export function createSourceSessions(streams) {
    const states = new Map();
    const valid = id => typeof id === 'string' && /^[a-z0-9_.-]{1,128}$/i.test(id);

    function snapshot(value) {
        if (!['guest', 'signedOut', 'signedIn', 'pending'].includes(value?.state))
            throw TypeError('Invalid source session state');
        const offers = value.qualities ?? [];
        if (!Array.isArray(offers) || offers.length > 32) throw TypeError('Invalid source qualities');
        const seen = new Set();
        const qualities = offers.map(({ id, title }) => {
            if (!valid(id) || seen.has(id) || typeof title !== 'string' || !title.trim() || title.length > 160)
                throw TypeError('Invalid source quality');
            seen.add(id);
            return Object.freeze({ id, title });
        });
        if (value.quality !== undefined && !seen.has(value.quality)) throw TypeError('Unknown source quality');
        if (value.accountId !== undefined && (typeof value.accountId !== 'string' || !value.accountId.trim() || value.accountId.length > 256))
            throw TypeError('Invalid source account');
        return Object.freeze({ state: value.state, accountId: value.accountId,
            qualities: Object.freeze(qualities), quality: value.quality });
    }

    async function session(id, action = { type: 'status' }, signal = new AbortController().signal) {
        const state = states.get(id);
        if (!state?.handler || state.busy) throw Error('Source session unavailable or busy');
        const { type, quality } = action;
        if (!['status', 'restore', 'signIn', 'signOut', 'refresh', 'selectQuality'].includes(type))
            throw TypeError('Unknown source session action');
        if (type === 'selectQuality' && !state.current?.qualities.some(item => item.id === quality))
            throw TypeError('Unknown source quality');
        signal.throwIfAborted();
        state.busy = true;
        try {
            const next = snapshot(await state.handler({ type, quality, signal }));
            signal.throwIfAborted();
            const previous = state.current;
            if (type === 'status' && previous && JSON.stringify(previous) === JSON.stringify(next)) return previous;
            state.current = next;
            if (type === 'signOut' || previous?.accountId !== next.accountId || previous?.state !== next.state)
                await streams.clear(id);
            return next;
        } finally { state.busy = false; }
    }

    function register(id, options, handlers, callbacks) {
        const stream = options?.stream === true;
        if (handlers?.session !== undefined && typeof handlers.session !== 'function') throw TypeError('Invalid source session');
        if (!handlers?.session && !stream) return;
        const state = { handler: handlers.session };
        for (const [name, fn] of Object.entries(callbacks)) {
            if (typeof fn !== 'function') throw TypeError('Invalid source handler');
            callbacks[name] = async request => {
                const { signal } = request;
                signal?.throwIfAborted();
                if (state.handler && !state.current) await session(id, { type: 'restore' }, signal);
                if (state.busy) throw Error('Source session busy');
                const current = state.current;
                const result = await fn({ ...request, session: current, quality: current?.quality });
                if (signal?.aborted || state.current !== current || state.busy) {
                    if (name === 'resolve') await result?.stream?.close?.();
                    signal?.throwIfAborted();
                    throw Error('Source session changed');
                }
                if (name !== 'resolve' || result?.stream === undefined) return result;
                if (!stream) {
                    await result.stream?.close?.();
                    throw Error('Source has not declared stream support');
                }
                const published = await streams.publish(id, result, signal);
                if (signal.aborted || state.current !== current || state.busy) {
                    await streams.release(published.sourceStream, id);
                    signal.throwIfAborted();
                    throw Error('Source session changed');
                }
                return published;
            };
        }
        return { state, capabilities: { session: !!state.handler, stream, detail: !!callbacks.detail,
            albumShelf: !!callbacks.albumShelf, trackLike: !!callbacks.trackLike } };
    }
    return { session, register, attach(id, registration) { states.set(id, registration.state); } };
}

import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';
import { Console } from 'node:console';
import { AsyncLocalStorage } from 'node:async_hooks';
import { createConnection } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
const sourceScope = new AsyncLocalStorage();
const jobScope = new AsyncLocalStorage();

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
const mvListeners = new Set();
let mvPlayback = null;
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
const pluginHooks=createWorkshopHooks({api:()=>context,pluginId,serviceId,assertOpen:()=>{
    if (!registrationOpen || stopping) throw Error('Register hooks during activation');
},scope:new AsyncLocalStorage(),stopping:()=>stopping});
const hostInvoke = (method,input) => pluginHooks.invoke('host',method,input,jobScope.getStore()??sourceScope.getStore(),
    value=>sendHostRequest(method,value));
const sendHostRequest = (method, input) => {
    const job = jobScope.getStore();
    if (job?.aborted) return Promise.reject(job.reason);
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
            if ((input.kind !== undefined && input.kind !== kind) ||
                (input.providerId !== undefined && input.providerId !== id)) return [];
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
let externalPlayerControl;
const commands = new Map();
const serviceCommands = new Map();
let localMatch;
const playerBarActions = new Map();
const playerBarLayouts = new Map();
const lyricsBarLayouts = new Map();
const lyricsBackdrops = new Set([
    'current', 'theme', 'coverMonet', 'coverTint', 'coverGlass', 'coverLineArt',
    'coverGlyph', 'coverPond', 'coverFlow', 'coverMesh', 'coverLatent', 'coverDither',
    'flowingLight', 'geometricAmbience', 'geometricPolygons', 'geometricCode', 'liquidLight', 'pulseRidge',
    'halftone', 'contour', 'sakura', 'bfs', 'coverLiquid', 'coverPrism',
    'coverFrost', 'coverHolo', 'coverVinyl', 'coverNeon', 'coverTiltShift', 'coverParticles',
    'particleSea', 'coverRidges', 'coverPixelCrt', 'coverPixelWarp', 'coverPixelTiles', 'coverPixelShuffle',
    'coverPixelRain', 'coverPixelSkyline',
]);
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
const sourceStreams = createSourceStreams();
const sourceSessions = createSourceSessions(sourceStreams);
const podcastDirectories = new Map();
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
    if (registry === pages) {
        const path = options?.sidebarIconPath;
        if (typeof path === 'string' && path.length <= 1024) pages.get(id).sidebarIconPath = path;
    }
}

// Shared capabilities travel through the existing command router. Callers
// choose an explicit provider and major version, even with multiple matches.
function serviceId(name, major) {
    if (typeof name !== 'string' || !/^[a-z][a-z0-9.-]{0,79}$/.test(name) ||
        !Number.isSafeInteger(major) || major<1 || major>65535) throw TypeError('Invalid service name or version');
    return 'service.' + name + '.v' + major;
}

// Background jobs can overlap, but the command router allows a single outgoing
// call. Keep command handlers outside this queue so the router can detect cycles.
let lastJobCall = Promise.resolve(), queuedJobCalls = 0;
async function invokeService(pluginId, name, major, input) {
    const commandId = serviceId(name, major);
    const signal = jobScope.getStore();
    const call = () => hostInvoke('commands.invoke', {pluginId, commandId, input});
    if (!signal) return call();
    signal.throwIfAborted();
    if (queuedJobCalls >= 32) throw Error('Too many queued service calls');
    queuedJobCalls++;
    const result = lastJobCall.then(call);
    lastJobCall = result.then(() => {}, () => {});
    try { return await result; }
    finally { queuedJobCalls--; }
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

function mvSnapshot(value) {
    return value && Object.freeze({ ...value, viewport: value.viewport && Object.freeze(value.viewport) });
}

// Keep the binding from before an asynchronous open or action. Data returned
// for a different video can never become the current overlay by arriving late.
function bindMvOverlay(result, playback) {
    if (result?.overlay?.mode !== 'transparent') return result;
    return { ...result, overlay: { ...result.overlay,
        sourceId: result.overlay.sourceId ?? playback?.sourceId ?? '' } };
}

async function invokeContribution(method, input, signal, handle, progress) {
    switch (method) {
        case 'playback.externalControl':
            if (!externalPlayerControl) throw Error('External player is not registered');
            return externalPlayerControl({ ...input, signal });
        case 'workspace.navigate': return workbench.navigate(input);
        case 'workspace.action': return workbench.run(input,signal);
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
        case 'contribution.stageEvent': {
            const page = pages.get(input.id);
            await page?.onStageEvent?.({ ...input.event, surfaceId: input.surfaceId, signal });
            return null;
        }
        case 'contribution.page': {
            const page = pages.get(input.id);
            if (!page) throw new Error('Plugin page does not exist');
            const overlay = page.placement === 'mv-overlay';
            const controls = page.placement === 'mv-controls';
            const playback = overlay || controls ? mvSnapshot(input.mvPlayback ?? mvPlayback) : null;
            const result = await page.open({ signal, windowId: page.window ? input.id : null,
                ...((overlay || controls) && { mvPlayback: playback }),
                ...(input.mounting === true && { mounting: true }),
                ...(typeof input.retainedLayoutKey === 'string' && { retainedLayoutKey: input.retainedLayoutKey }),
                lyricsView: page.placement ? input.lyricsView ?? null : null });
            if (controls && result?.overlay?.mode === 'transparent') throw Error('MV controls require a card');
            if (!overlay) return result;
            page.transparent = result?.overlay?.mode === 'transparent';
            if (!page.transparent) return result;
            if (playback?.sourceId !== mvPlayback?.sourceId) context.pages.invalidate(input.id);
            return bindMvOverlay(result, playback);
        }
        case 'contribution.releaseStream': {
            void sourceStreams.release(input.stream, input.id);
            return null;
        }
        case 'contribution.trackLike': return sourceTrackLike(input.id, {
            providerTrackId: input.providerTrackId, liked: input.liked, signal,
        });
        case 'contribution.podcasts': {
            const directory = podcastDirectories.get(input.id);
            if (!directory) throw new Error('Unknown podcast directory');
            const results = await directory.search({ query: input.query, limit: input.limit, signal });
            signal.throwIfAborted();
            if (!Array.isArray(results)) throw new TypeError('Expected podcast feeds');
            return results.slice(0, input.limit);
        }
        case 'contribution.localMatch': {
            if (!localMatch) throw new Error('Missing local track matcher');
            // Catalog reads may outlive playback. Acknowledge cancellation promptly.
            let cancel;
            const aborted = new Promise(resolve => { cancel = () => resolve(null); });
            signal.addEventListener('abort', cancel, { once: true });
            try {
                const result = await Promise.race([localMatch({ track: input, signal }), aborted]);
                signal.throwIfAborted();
                return Array.isArray(result) ? result.slice(0, 3) : null;
            } finally {
                signal.removeEventListener('abort', cancel);
            }
        }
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
            return pluginHooks.invoke('command',input.id,input.input,signal,
                value=>command.run(value,{callerPluginId:input.callerPluginId,signal}),input.callerPluginId);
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
            if (!provider.matching) throw new Error('lyrics-provider-unavailable');
            return lookupLyricsCandidates(provider, input.track, input.automatic, signal, input.threshold, progress);
        }
        default:
            if (method.startsWith('page.action.')) {
                const action = pageActions.get(method.slice('page.action.'.length));
                if (action) {
                    const playback = mvPlayback;
                    const result = await pluginHooks.invoke('action',method.slice('page.action.'.length),input?.data??null,signal,
                        data=>action.run({fields:input?.fields??{},data,windowId:input?.windowId??null,lyricsView:input?.lyricsView??null,signal}));
                    return bindMvOverlay(result, playback);
                }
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

const workbench = createWorkshopWorkbench({pages,assertOpen:()=>{
    if (!registrationOpen || stopping) throw Error('Register workspace tools during activation');
}});
const automationHost = createWorkshopAutomation({
    pluginId, api:()=>context, serviceId, subscribe,
    storage:pluginStorage(true,pluginDataRoot,'runtime-calendar-v1.json'),
    assertOpen:()=>{ if (!registrationOpen || stopping) throw Error('Register during activate'); },
    runScoped:(signal,run)=>jobScope.run(signal,run),
    stats:()=>({hooks:pluginHooks.list(),events:[...subscriptions.keys()], pending:pending.size, pages:[...pages.keys()],
        commands:[...commands.keys()], activeInvocations:invocations.size}),
});
const context = Object.freeze({
    ...automationHost.context,
    workspace: Object.freeze({
        ...workbench.workspace,
        navigate: target => hostInvoke('workspace.navigate', typeof target === 'string' ? { kind: target } : target),
    }),
    hooks:pluginHooks.api,
    compute: Object.freeze({ getCudaStatus, runCuda, convertAudio }),
    contentRoot: process.cwd(),
    dataRoot: pluginDataRoot ?? process.cwd(),
    pluginId,
    hostInvoke,
    describe: () => hostInvoke('host.describe'),
    environment: () => hostInvoke('host.environment'),
    onPolicyChanged: listener => subscribe('host.policyChanged', listener),
    ui: Object.freeze({
        ...automationHost.context.ui,
        openSourceLink: url => hostInvoke('ui.openSourceLink', url),
        copyText: text => hostInvoke('ui.copyText', text),
        notify: message => hostInvoke('ui.notify', message),
        confirm: message => hostInvoke('ui.confirm', message),
    }),
    files: Object.freeze({
        pickPath: kind => hostInvoke('files.pickPath', { kind }),
        importAudio: () => hostInvoke('files.importAudio'),
        importFolder: () => hostInvoke('files.importFolder'),
        exportHistory: (query = {}, view = 'Records', week) => hostInvoke('files.exportHistory', { query, view, week }),
        exportFolderLyrics: (root, {translation = true, romanization = true} = {}) =>
            hostInvoke('files.exportFolderLyrics', {root, translation, romanization}),
        exportPortablePlaylist: (id, {source = 'Local', format = 'Original', naming = 'ArtistTitle', cover = true} = {}) =>
            hostInvoke('files.exportPortablePlaylist', {id, source, options:{format, naming, cover}}),
        importPlaylist: () => hostInvoke('files.importPlaylist'),
        exportPlaylist: (id, suggestedName, source = 'Local') => hostInvoke('files.exportPlaylist', { id, suggestedName, source }),
        exportLikedTracks: (suggestedName, source = 'Local') => hostInvoke('files.exportLikedTracks', { suggestedName, source }),
        importStations: () => hostInvoke('files.importStations'),
        exportStations: (suggestedName = 'Stations.m3u8') => hostInvoke('files.exportStations', { suggestedName }),
        addPlaylistAudio: id => hostInvoke('files.addPlaylistAudio', { id }),
        setPlaylistCover: id => hostInvoke('files.setPlaylistCover', { id }),
        clearPlaylistCover: id => hostInvoke('files.setPlaylistCover', { id, remove: true }),
        importJson: () => hostInvoke('files.importJson'),
        exportJson: (suggestedName, data) => hostInvoke('files.exportJson', { suggestedName, data }),
        importText: () => hostInvoke('files.importText'),
        exportText: (suggestedName, text) => hostInvoke('files.exportText', { suggestedName, text }),
        exportCsv: (suggestedName, temporary) => hostInvoke('files.exportCsv', { suggestedName, temporary }),
    }),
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
    podcasts: Object.freeze({
        ...podcastClient(hostInvoke),
        unsubscribe: id => hostInvoke('podcasts.unsubscribe', { id }),
        onChanged: listener => subscribe('podcasts.changed', listener),
        onDirectoriesChanged: listener => subscribe('podcasts.directoriesChanged', listener),
        registerDirectory(id, options, search) {
            register(podcastDirectories, id, options, { search });
        },
    }),
    radio: Object.freeze({
        ...radioClient(hostInvoke),
        remove: id => hostInvoke('radio.remove', { id }),
        onChanged: listener => subscribe('radio.changed', listener),
    }),
    lyrics: Object.freeze({
        onProvidersChanged: listener => subscribe('lyrics.providersChanged', listener),
        providers: () => hostInvoke('lyrics.providers'),
        search: (track, source) => hostInvoke('lyrics.search', { track, source }),
        applyProvider: (target, lyrics) => hostInvoke('lyrics.applyProvider', { ...target, lyrics }),
        editCurrent: (expectedSequence, edit) => hostInvoke('lyrics.editCurrent', { ...edit, expectedSequence }),
        stageRuns,
        createTimeline: createLyricsTimeline,
        registerProvider(id, options, handler) {
            if (typeof handler !== 'function') throw new TypeError('Expected a lyrics lookup callback');
            register(lyricsProviders, id, options, {
                async lookup(track, signal, lookup, preview) {
                    const rows = await handler({ track, signal, automatic: !lookup.collectAllCandidates, exact: lookup.exact === true, threshold: lookup.threshold, preview });
                    signal.throwIfAborted();
                    return normalizeProviderLyrics(rows, options?.title ?? id, pluginId + ':' + id);
                },
            });
            lyricsProviders.get(id).matching = options?.matching;
            lyricsProviders.get(id).ranked = options?.ranked === true;
        },
        get: trackId => hostInvoke('lyrics.readTrack', { trackId }),
        getCurrent: (expected = {}) => hostInvoke('lyrics.getCurrent', expected),
        matchCurrent: (sequence, source) => hostInvoke('lyrics.matchCurrent', { sequence, source }),
        onChanged: listener => subscribe('lyrics.changed', listener),
        fillMissing: (trackId, lyrics) => hostInvoke('lyrics.fillMissing', { trackId, lyrics }),
        upgradeWordTiming: (trackId, lyrics) => hostInvoke('lyrics.upgradeWordTiming', { trackId, lyrics }),
        revise: request => hostInvoke('lyrics.revise', request),
        inspectCompletion: (trackId, upgrade = false) => hostInvoke('lyrics.inspectCompletion', { trackId, upgrade }),
        applyCustom: (trackId, text, format = 'lrc') => hostInvoke('lyrics.applyCustom', { trackId, text, format }),
        setOffset: (trackId, offsetMs) => hostInvoke('lyrics.setOffset', { trackId, offsetMs }),
        setCurrentOffset: offsetMs => hostInvoke('lyrics.setCurrentOffset', { offsetMs }),
        markInstrumental: trackId => hostInvoke('lyrics.markInstrumental', { trackId }),
        clearOverride: trackId => hostInvoke('lyrics.clearOverride', { trackId }),
    }),
    sleepTimer: Object.freeze({
        getStatus: () => hostInvoke('sleepTimer.getStatus'),
        start: input => hostInvoke('sleepTimer.start', input),
        afterTrack: (sequence, action = 'pause', fadeOut = false) => hostInvoke('sleepTimer.afterTrack', { sequence, action, fadeOut }),
        cancel: () => hostInvoke('sleepTimer.cancel'),
        onTick: listener => subscribe('sleepTimer.tick', listener),
    }),
    media: Object.freeze({
        current: () => hostInvoke('media.current'),
        getBroadcast: () => hostInvoke('media.getBroadcast'),
        onBroadcastChanged: listener => subscribe('media.broadcastChanged', listener),
    }),
    home: Object.freeze({
        resume: (id, seconds) => hostInvoke('home.resume', { id, seconds }),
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
        ...catalogClient(hostInvoke, true),
        onWatchChanged: listener => subscribe('library.watchChanged', listener),
        onChanged: listener => subscribe('library.changed', listener),
        onFavoritesChanged: listener => subscribe('library.likedChanged', listener),
        onPlaylistsChanged: listener => subscribe('library.playlistsChanged', listener),
    }),
    artwork: Object.freeze({
        previewUrl: url => hostInvoke('artwork.previewUrl', { url }),
        track: (id, source = 'Local') => hostInvoke('artwork.track', { id, source }),
        album: (id, source = 'Local') => hostInvoke('artwork.album', { id, source }),
        playlist: (id, source = 'Local') => hostInvoke('artwork.playlist', { id, source }),
        paletteFor: (kind, id, source = 'Local') => hostInvoke('artwork.paletteFor', { kind, id, source }),
        artist: (id, source = 'Local') => hostInvoke('artwork.artist', { id, source }),
        onArtistChanged: listener => subscribe('artwork.artistChanged', listener),
        registerArtistProvider: (id, options, lookup) => register(artistArtworkProviders, id, options, { lookup }),
        current: sequence => hostInvoke('artwork.current', { sequence }),
        getPalette: sequence => hostInvoke('artwork.getPalette', { sequence }),
        onPaletteChanged: listener => subscribe('artwork.paletteChanged', listener),
        onCurrentChanged: listener => subscribe('artwork.currentChanged', listener),
    }),
    history: Object.freeze({
        ...historyClient(hostInvoke),
        onChanged: listener => subscribe('history.changed', listener),
        maintain: (action, source = 'Local') => hostInvoke('history.maintain', { action, source }),
    }),
    playback: Object.freeze({
        registerExternal(control) {
            if (!registrationOpen || externalPlayerControl || typeof control !== 'function')
                throw TypeError('Register one external player during activate');
            externalPlayerControl = control;
            return state => hostInvoke('playback.publishExternal', state);
        },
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
        onSpeedChanged: listener => subscribe('playback.speedChanged', listener),
        onSegmentLoopChanged: listener => subscribe('playback.segmentLoopChanged', listener),
        onStopPlanChanged: listener => subscribe('playback.stopPlanChanged', listener),
        onPreferencesChanged: listener => subscribe('playback.preferencesChanged', listener),
        onBehaviorChanged: listener => subscribe('playback.behaviorChanged', listener),
        onRhythmChanged: listener => subscribe('playback.rhythmChanged', listener),
        onVolumeChanged: listener => subscribe('playback.volumeChanged', listener),
        onHighlightsChanged: listener => subscribe('playback.highlightsChanged', listener),
        onTransitionChanged: listener => subscribe('playback.transitionChanged', listener),
        onSmartRadioChanged: listener => subscribe('playback.smartRadioChanged', listener),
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
        ...audioTools(hostInvoke),
        workbench: audioWorkbench(hostInvoke, subscribe),
        startVocalSeparation: sequence => hostInvoke('audio.startVocalSeparation', { sequence }),
        onLevels: listener => subscribe('audio.levels', listener),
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
            ...dspTools(hostInvoke),
            saveScene: (name, id) => hostInvoke('audio.dsp.saveScene', { name, id }),
            deleteScene: id => hostInvoke('audio.dsp.deleteScene', { id }),
            onChanged: listener => subscribe('audio.dsp.changed', listener),
            listModules: () => hostInvoke('audio.dsp.listModules'),
            getModule: moduleId => hostInvoke('audio.dsp.getModule', { moduleId }),
            setModule: (moduleId, state) => hostInvoke('audio.dsp.setModule', { moduleId, state }),
            getGraph: () => hostInvoke('audio.dsp.getGraph'),
            applyGraph: graph => hostInvoke('audio.dsp.applyGraph', graph),
            getRackOrder: () => hostInvoke('audio.dsp.getRackOrder'),
            setRackOrder: order => hostInvoke('audio.dsp.setRackOrder', { order }),
        }),
        output: Object.freeze({
            ...outputPolicies(hostInvoke),
            resetEngine: () => hostInvoke('audio.output.resetEngine'),
            onProcessingChanged: listener => subscribe('audio.output.processingChanged', listener),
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
            resume: (queueId, snapshotId) => hostInvoke('queue.saved.resume', { queueId, snapshotId }),
            remove: snapshotId => hostInvoke('queue.saved.remove', { snapshotId }),
            undoRemove: snapshotId => hostInvoke('queue.saved.undoRemove', { snapshotId }),
        }),
        playItem: (queueId, occurrenceId) => hostInvoke('queue.playItem', { queueId, occurrenceId }),
        edit: (queueId, edit) => hostInvoke('queue.edit', { queueId, edit }),
        editItem: (queueId, occurrenceId, edit) => hostInvoke('queue.editItem', { queueId, occurrenceId, edit }),
        ...queueShortcuts(hostInvoke),
        submit: request => hostInvoke('queue.submit', request),
    }),
    services: Object.freeze({
        register(name, major, options, run) {
            register(commands, serviceId(name,major), options, {run});
        },
        async providers(name, major) {
            const id = serviceId(name,major);
            return (await hostInvoke('commands.list')).filter(c => c.commandId === id && c.pluginId !== pluginId)
                .map(({pluginId,title}) => ({pluginId,title}));
        },
        invoke:invokeService,
    }),
    commands: Object.freeze({
        onChanged: listener => subscribe('commands.changed', listener),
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
            if (presentation !== undefined && (!['lyrics-view','desktop-lyrics','companion-lyrics','lyrics-settings','mv-overlay','mv-controls'].includes(presentation) || options.window !== undefined)) {
                throw new TypeError('Lyrics pages cannot open in an independent window');
            }
            if (['mv-overlay','mv-controls'].includes(presentation) && (Array.from(pages.values()).some(page => page.placement === presentation)
                || ['permissions', 'transparent', 'fullBleed', 'lyricsStyle', 'lyricsStylePreview', 'settingsPage', 'renderFrames', 'lyricsPreset']
                    .some(key => options[key] !== undefined))) {
                throw new TypeError('Register one MV overlay and at most one controls page without lyrics options');
            }
            const fullBleed = options?.fullBleed;
            const { onStageEvent, lyricsControls, lyricsBackdrop } = options ?? {};
            if (lyricsBackdrop !== undefined && (presentation !== 'lyrics-view'
                || !lyricsBackdrops.has(lyricsBackdrop))) {
                throw new TypeError('Unknown main lyrics backdrop');
            }
            if (onStageEvent !== undefined && (typeof onStageEvent !== 'function'
                || !['lyrics-view', 'desktop-lyrics'].includes(presentation))) {
                throw new TypeError('Stage events require a main or desktop lyrics page');
            }
            if (lyricsControls !== undefined && (presentation !== 'lyrics-view' || fullBleed?.ownsTransport
                || typeof lyricsControls !== 'string' || !lyricsControls)) {
                throw new TypeError('lyricsControls requires a main page with a host transport');
            }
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
            if (fullBleed !== undefined && (presentation !== 'lyrics-view'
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
            if (onStageEvent) pages.get(id).onStageEvent = onStageEvent;
            if (lyricsControls) pages.get(id).lyricsControls = lyricsControls;
            if (lyricsBackdrop) pages.get(id).lyricsBackdrop = lyricsBackdrop;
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
                    lyrics_permissions: [...new Set(permissions)], lyrics_transparent: !!lyricsBackdrop || options.transparent === true,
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
        getPlayback: () => hostInvoke('mv.getPlayback', {}),
        setOverlayData(update) {
            if (!update || typeof update.sourceId !== 'string' || !update.sourceId || update.data === undefined) {
                throw TypeError('setOverlayData requires sourceId and data');
            }
            if (Buffer.byteLength(JSON.stringify(update.data)) > 256 * 1024) {
                throw RangeError('MV overlay data exceeds 256 KiB');
            }
            return hostInvoke('mv.setOverlayData', update);
        },
        onPlayback(listener) {
            if (typeof listener !== 'function') throw new TypeError('Expected an MV playback callback');
            mvListeners.add(listener);
            return () => mvListeners.delete(listener);
        },
        registerSessionProvider: registerMvSession,
        registerProvider(id, descriptor, handlers) {
            if (mvProviders.size >= 16) throw new Error('Too many MV providers');
            const callbacks = { search: handlers?.search, resolve: handlers?.resolve };
            if (handlers?.match !== undefined) callbacks.match = handlers.match;
            register(mvProviders, id, descriptor, callbacks);
        },
    }),
    sources: Object.freeze({
        onChanged: listener => subscribe('sources.changed', listener),
        ...sourceCollectionActions(),
        ...sourceInfoClient(hostInvoke),
        registerLocalMatch(handler) {
            if (!registrationOpen || localMatch || typeof handler !== 'function') throw new Error('Invalid local track matcher');
            localMatch = handler;
        },
        session: (id, action, signal = sourceScope.getStore()) => sourceSessions.session(id, action, signal),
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
            const registration = sourceSessions.register(id, options, handlers, callbacks);
            register(sources, id, options, callbacks);
            if (registration) {
                sourceSessions.attach(id, registration);
                sources.get(id).capabilities = registration.capabilities;
            }
            sources.get(id).albumShelfTitle = callbacks.albumShelf
                ? String(options?.albumShelfTitle ?? sources.get(id).title).trim().slice(0, 160) : undefined;
            sources.get(id).placement = options?.placement === 'playlists' ? 'playlists' : undefined;
        },
    }),
    metadata: Object.freeze({
        ...tagProviderApi('metadata'), ...tagClient(hostInvoke, 'metadata'),
        onProvidersChanged: listener => subscribe('metadata.providersChanged', listener),
        write: (id, revision, patch) => hostInvoke('metadata.write', { ...patch, id, revision }),
        undo: batch => hostInvoke('metadata.undo', { batch }),
    }),
    covers: Object.freeze({ ...tagProviderApi('covers'), ...tagClient(hostInvoke, 'covers'),
        onProvidersChanged: listener => subscribe('covers.providersChanged', listener) }),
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
    const placements = new Set(Array.from(pages.values(), page => page.placement));
    if (placements.has('mv-controls') && !placements.has('mv-overlay')) {
        throw TypeError('MV controls need an MV overlay in the same plugin');
    }
    registrationOpen = false;
    automationHost.validate();
    await automationHost.restore();
    for (const { lyricsControls } of pages.values()) {
        if (lyricsControls && !lyricsBarLayouts.has(lyricsControls)) {
            throw new TypeError('Unknown native lyrics bar: ' + lyricsControls);
        }
    }
    for (const { items, groups } of [...playerBarLayouts.values(), ...lyricsBarLayouts.values()]) {
        for (const item of groups ? Object.values(groups).flat() : items) {
            if (item.type !== 'action') continue;
            const action = playerBarActions.get(item.id);
            if (!action || action.localOnly) throw new TypeError('Unknown player bar action: ' + item.id);
        }
    }
    return { handle, dispose: module.dispose, native:true, workspace:workbench.describe() };
});
runtime.then(({ player_bar_actions, track_context_menus, native, workspace }) => {
    if (native) setImmediate(automationHost.start);
    send({
        type: 'ready',
        contributions: {
            workspace,
            playerBarActions: player_bar_actions ?? surfaceDescriptors(playerBarActions),
            playerBarLayouts: [...playerBarLayouts, ...lyricsBarLayouts].map(([id, layout]) => ({ id, ...layout })),
            trackContextMenus: track_context_menus ?? surfaceDescriptors(trackMenuActions),
            pages: Array.from(pages, ([id, { title, window, placement, sidebar, lyrics_permissions, lyrics_transparent, lyrics_full_bleed, lyrics_style, lyrics_style_preview, lyrics_settings }]) =>
                ({ id, title, window, placement, sidebar, lyrics_permissions, lyrics_transparent, lyrics_full_bleed, lyrics_style, lyrics_style_preview, lyrics_settings,
                    sidebar_icon_path: pages.get(id).sidebarIconPath,
                    lyrics_controls: pages.get(id).lyricsControls,
                    lyrics_backdrop: pages.get(id).lyricsBackdrop,
                    lyrics_stage_events: !!pages.get(id).onStageEvent,
                    lyrics_frames: !!pages.get(id).renderFrames })),
            commands: descriptors(commands),
            serviceCommands: descriptors(serviceCommands),
            localMatch: !!localMatch,
            sources: Array.from(sources, ([id, provider]) => ({ id, title: provider.title, browse: !!provider.browse, detail: !!provider.detail, album_shelf_title: provider.albumShelfTitle, track_like: !!provider.trackLike, placement: provider.placement, source_capabilities: provider.capabilities })),
            podcasts: descriptors(podcastDirectories),
            // Resolve the default after activation so source registration order is irrelevant.
            lyrics: Array.from(lyricsProviders, ([id, provider]) => {
                provider.matching = provider.matching === undefined ? sources.size === 0 : provider.matching === true;
                return { id, title: provider.title, exact_only: !provider.matching, lyrics_default: provider.preferred === true,
                    manual_match_only: provider.preferred === true && !provider.ranked };
            }),
            artistArtwork: descriptors(artistArtworkProviders),
            mv: Array.from(mvProviders, ([id, p]) => ({id, title:p.title, session:p.session === true})),
            metadata: descriptors(tagProviders.metadata),
            covers: descriptors(tagProviders.covers),
        },
    });
}, error => {
    automationHost.stop();
    console.error(error);
    send({ type: 'failed', error: errorText(error) });
});

lines.on('line', async (line) => {
    const frame = JSON.parse(line);
    if (frame.type === 'source-release') return sourceStreams.release(frame.id, frame.provider);
    if (frame.type === 'shutdown') {
        if (stopping) return;
        stopping = true;
        automationHost.stop();
        workbench.stop();
        resetMvSession();
        for (const p of mvProviders.values()) p.closeStream?.();
        events.clear();
        mvListeners.clear();
        mvPlayback = null;
        subscriptions.clear();
        latestEvents.clear();
        for (const controller of invocations.values()) controller.abort();
        for (const callback of pending.values()) callback.reject(new Error('Plugin is stopping'));
        pending.clear();
        try {
            const { dispose } = await runtime;
            await sourceStreams.stop();
            await dispose?.(context);
            await automationHost.flush();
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
    if (frame.type === 'mv-playback') {
        mvPlayback = mvSnapshot(frame.value);
        for (const type of frame.events) {
            const playback = type === 'seeking' && !mvPlayback?.seeking
                ? Object.freeze({ ...mvPlayback, seeking: true, playing: false }) : mvPlayback;
            const event = Object.freeze({ type, playback });
            for (const listener of mvListeners) {
                Promise.resolve().then(() => listener(event)).catch(error => console.error(error));
            }
        }
        if (frame.events.includes('sourceChanged')) {
            for (const [id, page] of pages) {
                if (page.transparent || page.placement === 'mv-controls') context.pages.invalidate(id);
            }
        }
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
    if (frame.type === 'inspect') {
        try {
            await runtime;
            await new Promise(resolve=>setImmediate(resolve));
            const value=await automationHost.inspect(frame.task);
            send({type:'result',id:frame.id,value:{...value,workspace:workbench.describe(),navigation:workbench.workspace.current()}});
        } catch (error) { send({type:'rejected',id:frame.id,error:errorText(error)}); }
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
async function searchLyricsSource(provider, track, collectAllCandidates, parent, threshold, progress) {
    parent.throwIfAborted();
    const timeoutMs = provider.ranked ? 11000 : 2800;
    const timeout = new AbortController();
    const signal = AbortSignal.any([parent, timeout.signal]);
    let finish;
    const cancelled = new Promise(resolve => { finish = () => resolve(null); });
    signal.addEventListener('abort', finish, { once: true });
    const timer = setTimeout(() => timeout.abort(), timeoutMs);
    try {
        const result = await Promise.race([provider.lookup(track, signal, { timeoutMs, collectAllCandidates, exact: false, threshold }, collectAllCandidates ? undefined : progress), cancelled]);
        parent.throwIfAborted();
        return result;
    } finally {
        clearTimeout(timer);
        signal.removeEventListener('abort', finish);
    }
}

// The picker searches with the original tags. Give automatic matching that
// same chance before a title-only search whose results require confirmation.
// Three bounded passes fit within the 12-second request, including a slow first pass.
export async function lookupLyricsCandidates(provider, track, automatic, signal, threshold, progress) {
    // Ranked plugins already handle retries, scoring and preview within their own deadline.
    if (provider.ranked) {
        const rows = await searchLyricsSource(provider, track, !automatic, signal, threshold, progress);
        if (rows === null) throw new Error('lyrics-sources-unavailable');
        return rows;
    }
    let rows = await searchLyricsSource(provider, track, !automatic, signal, threshold, progress);
    if (automatic && !rows?.length) {
        rows = await searchLyricsSource(provider, track, true, signal, threshold);
    }
    if (rows === null) throw new Error('lyrics-sources-unavailable');
    if (rows.length) return rows;
    const title = track.osuIdentity?.title || track.title;
    if (typeof title !== 'string' || !title.trim()) return [];
    const base = title.normalize('NFKC').replace(/\s*[(\[【][^()\[\]【】]+[)\]】]\s*$/u, '').trim();
    const relaxed = { ...track, title: base || title, artist: '', album: null, durationSeconds: null };
    const similar = await searchLyricsSource(provider, relaxed, true, signal, threshold);
    if (similar === null) throw new Error('lyrics-sources-unavailable');
    return similar.map(row => ({ ...row, ...(row.recommended ? { recommended: false } : {}), similarSearch: true }));
}

function normalizeProviderLyrics(rows, provider, sourceId) {
    if (!Array.isArray(rows)) throw new TypeError('Expected an array of lyrics candidates');
    const candidates = [];
    let budget = 768 * 1024;
    for (const row of rows.slice(0, 24)) {
        if (typeof row?.title !== 'string' || row.title.length > 512 || !row.title.trim()
            || (row.artist != null && (typeof row.artist !== 'string' || row.artist.length > 512))) continue;
        const candidate = {
            ...lyricsRecommendation(row), provider, sourceId, title: row.title.trim(), artist: row.artist?.trim() || '',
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

// The plugin owns ranking. Only pass bounded review data over the worker protocol.
function lyricsRecommendation(row) {
    const review = row.review;
    if (!review || !Number.isFinite(review.score) || review.score < 0 || review.score > 1) return {};
    const reasons = ['similarSearch', 'incompleteTags', 'ambiguous', 'versionConflict', 'durationMismatch'];
    const reason = review.reason == null || reasons.includes(review.reason) ? review.reason : 'ambiguous';
    return {
        recommended: row.recommended === true,
        review: {
            index: 0, score: review.score, reason,
            previewLines: Array.isArray(review.previewLines)
                ? review.previewLines.slice(0, 3).map(line => String(line).slice(0, 240)) : [],
            durationDeltaSeconds: Number.isFinite(review.durationDeltaSeconds) ? review.durationDeltaSeconds : null,
            titleScore: Number(review.titleScore) || 0, artistScore: Number(review.artistScore) || 0,
            versionScore: Number(review.versionScore) || 0, hasWordTiming: review.hasWordTiming === true,
        },
    };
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
