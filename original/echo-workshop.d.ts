import type { AudioSignalPath, Json, SourceCollectionPlayback, StreamTrack, TrackVersions, VersionTrack, WorkshopArtwork, WorkshopContext, WorkshopPage } from '../starter/echo-workshop';

type Awaitable<T> = T | Promise<T>;

export interface WebRequest {
    url: string;
    referer?: string;
    requestGroup?: string;
    credentials?: 'omit';
}

export interface ArchiveRequest {
    format: 'osu';
    filename: string;
    /** Fetch and ingest a replacement before promoting it. Retain any previous archive. */
    redownload?: boolean;
    url: string;
    referer?: string;
    credentials?: 'omit';
}

export interface MediaImportState {
    phase: 'idle' | 'choosing' | 'downloading' | 'importing' | 'done' | 'cancelled' | 'error';
    directory: string | null;
    filename?: string;
    receivedBytes?: number;
    totalBytes?: number | null;
    importedCount?: number;
    error?: string | null;
}

interface TrustedMethods {
    'credentials.get': [{ key: string }, string | null];
    'credentials.set': [{ key: string; value: string }, null];
    'credentials.remove': [{ key: string }, null];
    'sandbox.evaluate': [{ origin: string; code: string }, Json];
    'sandbox.destroy': [void, null];
    'web.configure': [{ loginUrl: string; title?: string; downloadPorts?: number[] }, { ready: true; version: 1 }];
    'web.open': [void | { deferSessionSave?: boolean }, { loginOpen: boolean }];
    'web.close': [void | { saveSession?: boolean }, null];
    'web.state': [void | { checkSaved?: boolean }, { loginOpen: boolean; credentialsError: string | null; hasSession?: boolean }];
    'web.fetchText': [WebRequest, string];
    'web.fetchJson': [WebRequest, Json];
    'web.cancelRequests': [{ requestGroup?: string }, null];
    'web.logout': [void, null];
    'mediaImport.state': [void, MediaImportState];
    'mediaImport.chooseDirectory': [void, MediaImportState];
    'mediaImport.lookup': [{ filenames: string[]; includeDownloaded?: boolean }, { filename: string; trackId: string | null }[]];
    'mediaImport.start': [ArchiveRequest, MediaImportState];
    'mediaImport.cancel': [void, MediaImportState];
}

/** Trusted export for packages declaring scanInputExtensions and library:scan-preprocess. */
export type OriginalScanInputPreprocessor = (
    input: { paths: readonly string[] },
    signal: AbortSignal,
) => Awaitable<{ outputs: string[]; failed: number }>;

export interface OriginalTrustedContext {
    pluginId: string;
    pluginName: string;
    contentRoot: string;
    revision: string;
    /** Public commands on the current GPUI host. Available during trusted activation. */
    commands?: Pick<WorkshopContext['commands'], 'register' | 'list' | 'invoke'>;
    hostInvoke<K extends keyof TrustedMethods>(method: K, ...args: TrustedMethods[K][0] extends void ? []
        : void extends TrustedMethods[K][0] ? [TrustedMethods[K][0]?] : [TrustedMethods[K][0]]): Promise<TrustedMethods[K][1]>;
}

export interface OriginalPlaybackStatus {
    sourceTrack?: { provider: string; providerTrackId: string } | null;
    state: 'idle' | 'loading' | 'playing' | 'paused' | 'stopped' | 'ended';
    currentTrackId: string | null;
    positionSeconds: number;
    durationSeconds: number;
    volume: number;
    playbackRate: number;
    shuffleEnabled: boolean;
    repeatMode: 'off' | 'one' | 'all';
}

export interface OriginalNetworkResponse {
    status: number;
    ok: boolean;
    url: string;
    headers: Record<string, string>;
    body?: string;
    bodyBase64?: string;
}

export interface OriginalTrackContext {
    id: string;
    title: string;
    artist?: string;
    album?: string | null;
    durationSeconds: number;
}

export interface OriginalHistoryQuery {
    from?: string;
    to?: string;
    search?: string;
    completedOnly?: boolean;
}

export interface OriginalHistoryRow {
    title: string;
    artist: string;
    album: string;
    startedAt: string;
    endedAt: string | null;
    playedSeconds: number;
    durationSeconds: number;
    completed: boolean;
}

interface OriginalHistoryCounts {
    playCount: number;
    completedCount: number;
    playedSeconds: number;
}

export interface OriginalQueueIdentity {
    sessionId: string;
    revision: number;
    currentQueueId: string | null;
}

interface OriginalQueueItem {
    queueId: string;
    track: OriginalTrackContext & { mediaType?: 'local' | null };
}

interface OriginalQueueCommit {
    committed: boolean;
    reason?: 'stale' | 'repeat-one' | 'next-up-exists';
    items: OriginalQueueItem[];
}

interface OriginalFileStorage {
    get(key: string): Promise<Json | null>;
    set(key: string, value: Json): Promise<void>;
    remove(key: string): Promise<void>;
    records: {
        get(bucket: string, key: string): Promise<{ value: Json; revision: number } | null>;
        list(bucket: string, query: { limit: number; before?: number }): Promise<{
            items: { key: string; summary: Json; revision: number }[]; nextCursor: number | null;
        }>;
        set(bucket: string, key: string, value: Json, summary: Json, limits: { maxEntries: number; maxBytes: number }, expectedRevision?: number | null): Promise<{ revision: number }>;
        remove(bucket: string, key: string, expectedRevision?: number | null): Promise<void>;
    };
    cache: {
        get(bucket: string, key: string): Promise<Json | null>;
        set(bucket: string, key: string, value: Json, limits: { maxEntries: number; maxBytes: number; expiresAt: number; ifAbsent?: boolean }): Promise<void>;
        remove(bucket: string, key: string): Promise<void>;
    };
}

export interface OriginalSourceTrack {
    providerTrackId: string;
    title: string;
    artist?: string;
    album?: string;
    durationSeconds?: number;
    coverUrl?: string | null;
    kind?: 'track' | 'collection';
    playable?: boolean;
    itemCount?: number;
}

export type OriginalResolvedSource = Omit<StreamTrack, 'title' | 'duration' | 'cover'> & {
    title?: string;
    durationSeconds?: number;
    coverUrl?: string | null;
};

export interface OriginalSourcePage {
    tracks: OriginalSourceTrack[];
    hasMore?: boolean;
    total?: number;
}

type SourceRequest = { page: number; pageSize: number; signal: AbortSignal };
type OriginalSourceHandlers = {
    search(request: SourceRequest & { query: string }): Awaitable<OriginalSourcePage>;
    browse?(request: SourceRequest & { query: string }): Awaitable<OriginalSourcePage>;
    listCollection?(request: SourceRequest & { collectionId: string }): Awaitable<OriginalSourcePage>;
    resolve?(request: { providerTrackId: string; needArtwork?: boolean; signal: AbortSignal }): Awaitable<OriginalResolvedSource>;
};

export interface OriginalProviders<K extends 'lyrics' | 'metadata' | 'covers'> {
    list(): Promise<{ key: string; kind: K; title: string; origin: 'workshop'; ready: boolean }[]>;
    onChanged(handler: (change: null) => Awaitable<void>): () => void;
}
export interface OriginalPalette { trackId: string | null; colors: string[] }
export interface OriginalLyricsChange {
    trackId: string | null;
    revision: number;
    lyrics: Awaited<ReturnType<WorkshopContext['lyrics']['getCurrent']>>['document'];
}

export interface OriginalEcho {
    settings: {
        get(): Promise<Record<string, boolean>>;
        get(id: string): Promise<boolean | null>;
        set(id: string, value: boolean): Promise<void>;
        onChanged(handler: (values: Record<string, boolean>) => Awaitable<void>): () => void;
    };
    history: Omit<WorkshopContext['history'], 'maintain' | 'replay'>;
    sleepTimer: WorkshopContext['sleepTimer'];
    artwork: Pick<WorkshopContext['artwork'], 'track' | 'album' | 'playlist' | 'artist' | 'current' | 'paletteFor'> & {
        getPalette(): Promise<OriginalPalette>;
        onPaletteChanged(handler: (palette: OriginalPalette) => Awaitable<void>): Promise<() => void>;
    };
    host: {
        environment: WorkshopContext['environment'];
        onPolicyChanged: WorkshopContext['onPolicyChanged'];
        getCapabilities(): Promise<{ apiVersion: 2; features: Record<string, FeatureAvailability>; events: string[] }>;
        getFeatureAvailability(id: string): Promise<FeatureAvailability>;
    };
    commands: {
        register(id: string, descriptor: { title: string }, handler: (track?: OriginalTrackContext) => Awaitable<Json | void>): void;
    };
    sources: {
        registerProvider(id: string, descriptor: { title: string }, handlers: OriginalSourceHandlers): void;
        playCollection(providerId: string, collectionId: string, options?: { startTrackId?: string }): Promise<SourceCollectionPlayback>;
        queueCollectionTrack(providerId: string, collectionId: string, trackId: string, mode: 'playNext' | 'append'): Promise<SourceCollectionPlayback>;
        cancelCollection(): Promise<SourceCollectionPlayback>;
        collectionStatus(): Promise<SourceCollectionPlayback>;
    };
    lyrics: Pick<WorkshopContext['lyrics'], 'getCurrent' | 'search' | 'applyProvider' | 'editCurrent' | 'get' | 'applyCustom' | 'setOffset' | 'setCurrentOffset' | 'markInstrumental' | 'inspectCompletion' | 'fillMissing' | 'upgradeWordTiming'> & {
        providers: WorkshopContext['lyrics']['providers'] & OriginalProviders<'lyrics'>;
        listProviders(): Promise<{ key: string; id: string; title: string; pluginId: string; pluginName: string; ready: boolean }[]>;
        onChanged(handler: (event: OriginalLyricsChange) => Awaitable<void>): () => void;
        clearCache: WorkshopContext['lyrics']['clearOverride'];
        registerProvider(id: string, descriptor: { title: string; ranked?: boolean }, handler: (
            input: { track: OriginalTrackContext & { source?: string; sourceId?: string }; lookup: { exact?: boolean; timeoutMs?: number; threshold?: number; collectAllCandidates?: boolean } },
            context: { providerId: string; signal: AbortSignal; preview?: (lines: Json[]) => void },
        ) => Awaitable<{ candidates: Json[] }>): void;
    };
    trusted: {
        invoke(method: string, input?: Json): Promise<Json>;
    };
    storage: {
        isSecure(key: string): Promise<boolean>;
        get(key: string): Promise<Json | undefined>;
        set(key: string, value: Json): Promise<void>;
        remove(key: string): Promise<void>;
        files: OriginalFileStorage;
        records: OriginalFileStorage['records'];
        cache: OriginalFileStorage['cache'];
    };
    agents: {
        register(id: string, descriptor: { title: string }, handler: (input: Json, context: { signal?: AbortSignal }) => Awaitable<Json | void>): void;
        run(id: string, input: Json, options?: { signal?: AbortSignal }): Promise<Json | void>;
    };
    covers: { providers: OriginalProviders<'covers'> };
    metadata: {
        reload: WorkshopContext['metadata']['reload'];
        providers: OriginalProviders<'metadata'>;
        registerProvider(id: string, descriptor: { title: string }, lookup: (request: { entity: 'artist' | 'album'; name: string; artist?: string; year?: number; force?: boolean }, context: { signal: AbortSignal }) => Awaitable<Json>): void;
        lookup(id: string, request: { entity: 'artist' | 'album'; name: string; artist?: string; year?: number; force?: boolean }, options?: { signal?: AbortSignal }): Promise<Json>;
    };
    media: WorkshopContext['media'];
    podcasts: Pick<WorkshopContext['podcasts'], 'list' | 'get' | 'episodes' | 'episode' | 'latest' | 'next' | 'markPlayed' | 'onChanged'>;
    radio: Pick<WorkshopContext['radio'], 'list' | 'get' | 'history' | 'onChanged'>;
    home: WorkshopContext['home'] & {
        getHistorySummary(query?: OriginalHistoryQuery): Promise<{
            todayCount: number; todayPlayedSeconds: number; totalCount: number; latestPlayedAt: string | null;
            rangeCount: number; rangeTrackCount: number; rangePlayedSeconds: number; rangeLatestPlayedAt: string | null;
        }>;
        getHistory(query?: OriginalHistoryQuery & { page?: number; pageSize?: number }): Promise<{ page: number; pageSize: number; total: number; items: OriginalHistoryRow[] }>;
        getStats(query?: OriginalHistoryQuery): Promise<{
            generatedAt: string;
            totals: OriginalHistoryCounts & { uniqueTracks: number; uniqueArtists: number };
            topTracks: (OriginalHistoryCounts & { title: string; artist: string; album: string; lastPlayedAt: string })[];
            topArtists: (OriginalHistoryCounts & { artist: string })[];
        }>;
    };
    network: {
        get(url: string): Promise<OriginalNetworkResponse>;
        request(options: {
            url: string;
            requestId?: string;
            method?: 'GET' | 'HEAD' | 'POST';
            headers?: Record<string, string>;
            body?: string;
        }): Promise<OriginalNetworkResponse>;
        cancel(requestId: string): Promise<void>;
        request(options: { url: string; approveHost: true }): Promise<null>;
    };
    ui: {
        /** Whether native grid layouts can send a fixed-height slice of a long list. */
        readonly gridWindow?: true;
        /** Fixed-height grids may have multiple columns. Indexes always count items. */
        readonly 'gridWindow.columns'?: true;
        readonly 'gridWindow.scrollKey'?: true;
        readonly 'gridWindow.animateChanges'?: true;
        readonly backdrop?: true;
        readonly minLayoutWidth?: true;
        readonly hoverLift?: true;
        readonly retainOnReturn?: true;
        /** Whether secondary row actions support icon and labelled button appearances. */
        readonly hoverActionAppearance?: true;
        /** Whether a native row can declare a contextMenu. */
        readonly rowContextMenu?: true;
        /** The host reads sidebarIconPath from each contributes.panels[] entry. */
        readonly sidebarIconPath?: true;
        readonly liveFields?: true;
        readonly searchField?: true;
        readonly sharedHeaderFields?: true;
        readonly fieldSubmit?: true;
        readonly fieldControls?: true;
        readonly choiceCommit?: true;
        readonly escape?: true;
        readonly scrolledHeader?: true;
        readonly footer?: true;
        readonly popover?: true;
        readonly menuPopover?: true;
        readonly popoverDismiss?: true;
        readonly popoverDialog?: true;
        readonly popoverAnchor?: true;
        readonly disclosure?: true;
        readonly rowContextMenuButton?: true;
        readonly rowPrimaryOnClick?: true;
        readonly gridMore?: true;
        readonly fullRow?: true;
        readonly pageLink?: true;
        readonly trackActivation?: true;
        readonly overlay?: true;
        readonly hoverSwap?: true;
        readonly playingIndicator?: true;
        readonly retainImages?: true;
        readonly rangeRail?: true;
        readonly 'rangeRail.playbackSequence'?: true;
        readonly 'lyricsStage.followLayer'?: true;
        readonly 'glyph.repeatOne'?: true;
        readonly rangeKeyboardStep?: true;
        readonly keyedTransition?: true;
        readonly enterTransition?: true;
        readonly 'enterTransition.revision'?: true;
        readonly animatedTransform?: true;
        readonly progress?: true;
        readonly progressStyles?: true;
        readonly canvas?: true;
        /** Request a refresh of an active declared native panel. */
        invalidatePage(id: string): void;
        openPanel(id: string): Promise<void>;
        openSourceLink(url: string): Promise<void>;
        chooseRhythmSkin(): Promise<{name: string} | null>;
        notify(message: string): Promise<void>;
        onDispose(listener: () => Awaitable<void>): () => void;
    };
    playback: Pick<WorkshopContext['playback'], 'getTransport' | 'getClock' | 'getSpeed' | 'setSpeed' | 'seekTrack' | 'seekTrackBy'
        | 'toggle' | 'pauseTrack' | 'resumeTrack' | 'restartTrack' | 'jumpHighlight' | 'toggleReverse' | 'getStopPlan' | 'setStopPlan'
        | 'onSpeedChanged' | 'onSegmentLoopChanged' | 'onStopPlanChanged' | 'stop' | 'previous' | 'next'
        | 'getPreferences' | 'setPreference' | 'getPlaylistRule' | 'setPlaylistRule' | 'onPreferencesChanged'
        | 'getBehavior' | 'setBehavior' | 'getRhythm' | 'setRhythm' | 'getVolume' | 'setSoftwareVolume' | 'setVolumePreference'
        | 'getHighlights' | 'getTransition' | 'getSmartRadio' | 'setRadioRules' | 'radioFeedback' | 'reduceRadioFrequency'
        | 'onBehaviorChanged' | 'onRhythmChanged' | 'onVolumeChanged' | 'onHighlightsChanged' | 'onTransitionChanged' | 'onSmartRadioChanged'
        | 'setShuffle' | 'toggleShuffle' | 'setRepeat' | 'cycleRepeat'> & {
        /** Original API 2 volume is normalized to 0–1. */
        setVolume(volume: number): Promise<null>;
        getStatus(): Promise<OriginalPlaybackStatus>;
        getRate(): Promise<number>;
        setRate(rate: number): Promise<number>;
        getSegmentLoop: WorkshopContext['playback']['getSegmentLoop'];
        editSegmentLoop: WorkshopContext['playback']['editSegmentLoop'];
        play(): Promise<unknown>;
        pause(): Promise<unknown>;
        seek(positionSeconds: number): Promise<unknown>;
    };
    /** GPUI compatibility extensions. Discover availability via host.getCapabilities(). */
    library: Pick<WorkshopContext['library'], 'listeningMix' | 'searchLyricLines' | 'folderRoots' | 'folderChildren' | 'setAlbumRating'
        | 'onWatchChanged'
        | 'trackReviews' | 'inbox' | 'notes' | 'changes' | 'editLinkedTracks' | 'versionGroups' | 'playlistDuplicates'
        | 'playlistRevisions' | 'comparePlaylists' | 'albumGrouping' | 'artistCreditRules' | 'issues'
        | 'getScanLoudness' | 'playlistBackups' | 'backupStatus' | 'setTrackRatings' | 'setTrackNote'
        | 'archiveInbox' | 'reviewIssue' | 'pinPlaylist' | 'reorderPlaylistItems' | 'shufflePlaylist'
        | 'folderSettings' | 'folderHealth' | 'lastScan' | 'getFolderWatch' | 'collectionResume'
        | 'setTrackRating'
        | 'folderSummary' | 'searchFolders' | 'searchNavigation' | 'search' | 'albumDetails' | 'albumTags' | 'compareAlbums'
        | 'trackSkipStats' | 'trackFavoriteStates' | 'playlistSummary' | 'playlistSummaries' | 'findTrackInPlaylists'
        | 'getPlaybackBan' | 'setPlaybackBan'
        | 'hiddenContent' | 'setTracksHidden' | 'setAlbumHidden' | 'setTracksVocal' | 'editAlbumTag'
        | 'editAlbumVersions' | 'inspectPlaylist' | 'repairPlaylist' | 'migratePlaylist'
        | 'previewTextPlaylist' | 'textRecordings' | 'createTextPlaylist' | 'setPlaylistSort' | 'matchPlaylist' | 'songProfile' | 'onPlaylistsChanged'> & {
        playQuery(query: { search?: string; sort?: string; sorts?: string[]; page?: number; pageSize?: number;
            hideDuplicates?: boolean; showDuplicatesOnly?: boolean; showOsuOnly?: boolean; excludeOsuAlbums?: boolean;
            artistGrouping?: 'split' | 'albumArtist'; sourceProvider?: 'local'; audioFormatFilter?: string;
            fileFormatFilter?: string; lyricsFilter?: string; vocalFilter?: string; personalTagId?: string;
            playlistId?: string; discNo?: number }, trackId?: string): Promise<{track: OriginalTrackContext; count: number | null}>;
        tags: Pick<WorkshopContext['library']['tags'], 'colors' | 'setColor' | 'addTracks'>;
        getArtistArtwork(id: string): Promise<WorkshopArtwork | null>;
        getTrackVersions(id: string): Promise<TrackVersions>;
        getLinkedTracks(id: string): Promise<VersionTrack[]>;
        searchCharts?(input: {format: 'osu'; mode: number; query?: string; cursor?: string | null}):
            Promise<{items: {setId: string | null; chartId: string | null; trackId: string; mode: number;
                keys: number; difficulty: string; path?: string; title: string; artist: string}[]; cursor: string | null}>;
        lookupCharts(input: {
            format: 'osu';
            queries: { setId: string; chartId?: string | null }[];
            detailed?: boolean;
        }): Promise<{
            setId: string | null; chartId: string | null; trackId: string; mode: number; keys: number;
            title?: string; artist?: string; difficulty?: string; path?: string;
        }[][]>;
        playlists: {
            create(input: {name: string; description?: string}): Promise<{id: string; name: string; kind: string}>;
            get(playlistId: string): Promise<{id: string; name: string; kind: string}>;
            appendNew(playlistId: string, trackIds: string[]): Promise<{kind: 'appended'; added: number}>;
        };
    };
    audio: Pick<WorkshopContext['audio'], 'onLevels' | 'getLevels' | 'getVocalSeparation' | 'stopVocalSeparation'> & {
        dsp: Omit<WorkshopContext['audio']['dsp'], 'saveScene' | 'deleteScene'>;
        output: Pick<WorkshopContext['audio']['output'], 'getProcessing' | 'setProcessing' | 'setSrcRate' | 'history' | 'onProcessingChanged'> & {
            getSignalPath(): Promise<AudioSignalPath>;
            setComputeBackend: WorkshopContext['audio']['output']['setComputeBackend'];
            onSignalPathChanged(listener: (path: AudioSignalPath) => Awaitable<void>): () => void;
        };
    };
    queue: Pick<WorkshopContext['queue'], 'getState' | 'getStats' | 'getLastEdit' | 'getUpcoming' | 'search' | 'playSelection' | 'queueInterludes' | 'replaceWithHistory' | 'replaceWithSample'> & {
        playTrack(trackId: string, queueTrackIds?: string[]): Promise<unknown>;
        enqueueTrack(trackId: string, mode?: 'append' | 'playNext'): Promise<unknown>;
        submitTracks(tracks: (string | { provider: string; track: {
            providerTrackId: string; title: string; artist?: string; album?: string; duration?: number; coverUrl?: string;
        } })[], mode?: 'play' | 'playNext' | 'append', index?: number): Promise<void>;
        recommendationContext(): Promise<OriginalQueueIdentity & {
            currentTrack: OriginalQueueItem['track'] | null;
            upcoming: (OriginalQueueItem & { queuedNext: boolean })[];
            repeatMode: OriginalPlaybackStatus['repeatMode'];
            shuffleEnabled: boolean;
        }>;
        prepareNext(input: { identity: OriginalQueueIdentity; trackIds: string[] }): Promise<OriginalQueueCommit>;
        cancelPrepared(input: { identity: OriginalQueueIdentity; queueIds: string[] }): Promise<OriginalQueueCommit>;
    };
    events: {
        on(event: 'artwork:palette-changed', listener: (palette: OriginalPalette) => Awaitable<void>): () => void;
        on(event: 'lyrics:changed', listener: (value: OriginalLyricsChange) => Awaitable<void>): () => void;
        on(event: 'settings:changed', listener: (value: Record<string, boolean>) => Awaitable<void>): () => void;
        on(event: 'metadata:providers-changed' | 'covers:providers-changed' | 'lyrics:providers-changed', listener: (value: null) => Awaitable<void>): () => void;
        on(event: 'playback:speed-changed', listener: Parameters<WorkshopContext['playback']['onSpeedChanged']>[0]): () => void;
        on(event: 'playback:segment-loop-changed', listener: Parameters<WorkshopContext['playback']['onSegmentLoopChanged']>[0]): () => void;
        on(event: 'playback:stop-plan-changed', listener: Parameters<WorkshopContext['playback']['onStopPlanChanged']>[0]): () => void;
        on(event: 'playback:preferences-changed', listener: Parameters<WorkshopContext['playback']['onPreferencesChanged']>[0]): () => void;
        on(event: 'playback:behavior-changed', listener: Parameters<WorkshopContext['playback']['onBehaviorChanged']>[0]): () => void;
        on(event: 'playback:rhythm-changed', listener: Parameters<WorkshopContext['playback']['onRhythmChanged']>[0]): () => void;
        on(event: 'playback:volume-changed', listener: Parameters<WorkshopContext['playback']['onVolumeChanged']>[0]): () => void;
        on(event: 'playback:highlights-changed', listener: Parameters<WorkshopContext['playback']['onHighlightsChanged']>[0]): () => void;
        on(event: 'playback:transition-changed', listener: Parameters<WorkshopContext['playback']['onTransitionChanged']>[0]): () => void;
        on(event: 'playback:smart-radio-changed', listener: Parameters<WorkshopContext['playback']['onSmartRadioChanged']>[0]): () => void;
        on(event: 'media:broadcast-changed', listener: Parameters<WorkshopContext['media']['onBroadcastChanged']>[0]): () => void;
        on(event: 'podcasts:changed' | 'radio:changed', listener: Parameters<WorkshopContext['radio']['onChanged']>[0]): () => void;
        on(event: 'library:playlists-changed', listener: Parameters<WorkshopContext['library']['onPlaylistsChanged']>[0]): () => void;
        on(event: 'history:changed', listener: Parameters<WorkshopContext['history']['onChanged']>[0]): () => void;
        on(event: 'host:policy-changed', listener: Parameters<WorkshopContext['onPolicyChanged']>[0]): () => void;
        on(event: 'library:watch-changed', listener: Parameters<WorkshopContext['library']['onWatchChanged']>[0]): () => void;
        on(event: 'audio:levels', listener: Parameters<WorkshopContext['audio']['onLevels']>[0]): () => void;
        on(event: 'audio:dsp:changed', listener: Parameters<WorkshopContext['audio']['dsp']['onChanged']>[0]): () => void;
        on(event: 'audio:output:processing-changed', listener: Parameters<WorkshopContext['audio']['output']['onProcessingChanged']>[0]): () => void;
        on(event: 'playback:status', listener: (status: OriginalPlaybackStatus) => void): () => void;
        on(event: 'audio:signal-path:changed', listener: (path: AudioSignalPath) => Awaitable<void>): () => void;
    };
    files: {
        exportPoster(input: {
            suggestedName: string; heading: string; subtitle: string;
            items: { label: string; title: string; detail: string; metric: string; image?: string | null }[];
        }): Promise<{saved: boolean}>;
        export(input: { suggestedName: string; mimeType: 'image/png' | 'application/json'; dataBase64: string }): Promise<{ saved: boolean }>;
    };
    presence: {
        steam: {
            getStatus(): Promise<{ available: boolean; allowed: boolean; mode: 'off' | 'basic' | 'detailed' | 'stalker' }>;
            setTemporaryStatus(status: { text: string; includeTrack: boolean; expiresAt: number | null }): Promise<void>;
            clearTemporaryStatus(): Promise<void>;
        };
    };
}

export interface FeatureAvailability {
    supported: boolean;
    granted: boolean;
    available: boolean;
    reason: string | null;
}

export interface OriginalNativePages {
    open(panelId: string, signal: AbortSignal, options?: { mounting?: boolean; retainedLayoutKey?: string }): Awaitable<WorkshopPage>;
    action(input: { data: Json; fields: Record<string, string> }, signal: AbortSignal): Awaitable<WorkshopPage>;
    close?(panelId: string): Awaitable<void>;
    dispose?(): Awaitable<void>;
}

export type ActivateOriginalNativePages = (api: OriginalEcho) => Awaitable<OriginalNativePages>;
