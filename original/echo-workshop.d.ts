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
    'web.open': [void, { loginOpen: boolean }];
    'web.close': [void, null];
    'web.state': [void, { loginOpen: boolean; credentialsError: string | null }];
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
    hostInvoke<K extends keyof TrustedMethods>(method: K, ...args: TrustedMethods[K][0] extends void ? [] : [TrustedMethods[K][0]]): Promise<TrustedMethods[K][1]>;
}

export interface OriginalPlaybackStatus {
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

export interface OriginalEcho {
    host: {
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
    lyrics: Pick<WorkshopContext['lyrics'], 'providers' | 'search' | 'applyProvider' | 'editCurrent' | 'get' | 'applyCustom' | 'setOffset' | 'setCurrentOffset' | 'markInstrumental'> & {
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
    metadata: {
        registerProvider(id: string, descriptor: { title: string }, lookup: (request: { entity: 'artist' | 'album'; name: string; artist?: string; year?: number; force?: boolean }, context: { signal: AbortSignal }) => Awaitable<Json>): void;
        lookup(id: string, request: { entity: 'artist' | 'album'; name: string; artist?: string; year?: number; force?: boolean }, options?: { signal?: AbortSignal }): Promise<Json>;
    };
    media: WorkshopContext['media'];
    home: WorkshopContext['home'] & {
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
        /** Whether secondary row actions support icon and labelled button appearances. */
        readonly hoverActionAppearance?: true;
        /** Whether a native row can declare a contextMenu. */
        readonly rowContextMenu?: true;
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
        readonly gridMore?: true;
        readonly fullRow?: true;
        readonly pageLink?: true;
        readonly trackActivation?: true;
        readonly overlay?: true;
        readonly hoverSwap?: true;
        readonly playingIndicator?: true;
        readonly retainImages?: true;
        readonly rangeRail?: true;
        readonly rangeKeyboardStep?: true;
        readonly keyedTransition?: true;
        readonly enterTransition?: true;
        readonly animatedTransform?: true;
        readonly progress?: true;
        readonly progressStyles?: true;
        readonly canvas?: true;
        /** Request a refresh of an active declared native panel. */
        invalidatePage(id: string): void;
        openPanel(id: string): Promise<void>;
        openSourceLink(url: string): Promise<void>;
        notify(message: string): Promise<void>;
        onDispose(listener: () => Awaitable<void>): () => void;
    };
    playback: {
        getStatus(): Promise<OriginalPlaybackStatus>;
        play(): Promise<unknown>;
        pause(): Promise<unknown>;
        seek(positionSeconds: number): Promise<unknown>;
    };
    /** GPUI compatibility extensions. Discover availability via host.getCapabilities(). */
    library: Pick<WorkshopContext['library'], 'listeningMix' | 'searchLyricLines' | 'folderRoots' | 'folderChildren' | 'setAlbumRating'> & {
        getArtistArtwork(id: string): Promise<WorkshopArtwork | null>;
        getTrackVersions(id: string): Promise<TrackVersions>;
        getLinkedTracks(id: string): Promise<VersionTrack[]>;
    };
    audio: {
        output: {
            getSignalPath(): Promise<AudioSignalPath>;
            setComputeBackend: WorkshopContext['audio']['output']['setComputeBackend'];
            onSignalPathChanged(listener: (path: AudioSignalPath) => Awaitable<void>): () => void;
        };
    };
    queue: {
        playTrack(trackId: string, queueTrackIds?: string[]): Promise<unknown>;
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
        on(event: 'playback:status', listener: (status: OriginalPlaybackStatus) => void): () => void;
        on(event: 'audio:signal-path:changed', listener: (path: AudioSignalPath) => Awaitable<void>): () => void;
    };
    files: {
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
    open(panelId: string, signal: AbortSignal): Awaitable<WorkshopPage>;
    action(input: { data: Json; fields: Record<string, string> }, signal: AbortSignal): Awaitable<WorkshopPage>;
    close?(panelId: string): Awaitable<void>;
    dispose?(): Awaitable<void>;
}

export type ActivateOriginalNativePages = (api: OriginalEcho) => Awaitable<OriginalNativePages>;
