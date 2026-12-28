import type { Json, SearchSource, WorkshopContext } from '../starter/echo-workshop.js';

export interface CoreSnapshot {
    target: { core: string; run: string; zone: number };
    boundary: {
        command_revision: number;
        playback: { zone: number; run: string; sequence: number } | null;
        queue: { zone: number; run: string; revision: number };
    };
    queue_position: number | null;
    track_id: string | null;
    playback: {
        state: 'idle' | 'loading' | 'playing' | 'paused' | 'stopped';
        track: { title: string; artist: string } | null;
        positionMs: number;
        durationMs: number;
        volume: number;
        volumeControlEnabled: boolean;
        error: string | null;
        queue: { revision: number };
    };
}
export interface CoreDescription {
    protocol: number;
    commands: string[];
    subscriptions: string[];
    /** Maximum number of tracks per queue.submit call. */
    maxQueueItems: number;
    queueCapacity: number;
    maxSourcePageSize: number;
}
export interface AppContributions {
    sources?: ({ id: string; title: string } & SearchSource)[];
    commands?: { id: string; title: string; run: Parameters<WorkshopContext['commands']['register']>[2] }[];
}
export interface AppRegistration {
    /** Rejects on an unexpected disconnect. The app can register again on the new Core. */
    closed: Promise<void>;
    close(): Promise<void>;
}
export interface DiscoverySnapshot {
    /** Only comparable within one running Core. */
    revision: number;
    sources: Awaited<ReturnType<WorkshopContext['sources']['list']>>;
    commands: Awaited<ReturnType<WorkshopContext['commands']['core']['list']>>;
}
export type CoreTarget = CoreSnapshot['target'];
export type CoreBoundary = CoreSnapshot['boundary'];

export type WorkspaceRequest = { request: string; [key: string]: Json };

export type OwnerRequest =
    | { type: 'describe' | 'status' | 'share_library' }
    | { type: 'workspace'; request: WorkspaceRequest; target?: CoreTarget }
    | { type: 'control'; id: string; target: CoreTarget; expected: CoreBoundary; control: Json }
    | { type: 'submit'; command: { id: string; target: CoreTarget; expected: CoreBoundary; action: Json } }
    | { type: 'history_export'; query: Json; labels: Json }
    | { type: 'shutdown'; target: CoreTarget };

export interface OwnerDescription {
    protocol: 1;
    workspace: { revision: number; [key: string]: number | boolean };
    target: CoreTarget;
    operations: OwnerRequest['type'][];
    streams: string[];
    binary: string[];
    maxRequestBytes: number;
}

export interface OwnerClient {
    describe(): Promise<OwnerDescription>;
    status(): Promise<CoreSnapshot>;
    request<T = Json>(input: OwnerRequest): Promise<T>;
    workspace<T = Json>(request: WorkspaceRequest, target?: CoreTarget): Promise<T>;
    watchWorkspace(options?: { signal?: AbortSignal }): AsyncIterableIterator<
        { type: 'snapshot'; value: Json } | { type: 'progress'; position_ms: number }
    >;
    watchSignalLevels(options?: { signal?: AbortSignal }): AsyncIterableIterator<[number, number] | null>;
    scan(task: Json, options?: { signal?: AbortSignal }): AsyncIterableIterator<Json>;
    albumLoudness(id: string, options?: { force?: boolean; signal?: AbortSignal }): AsyncIterableIterator<Json>;
    trackTags(payload: Uint8Array, options?: { signal?: AbortSignal }): Promise<Uint8Array>;
}

export interface CoreClient {
    readonly zone: 1 | 2;
    /** Connect another control session to a different playback zone of the same Core. */
    forZone(zone: 1 | 2): CoreClient;
    /** Yields the initial directory, then the latest directory when a registration changes. */
    watchDiscovery(options?: { signal?: AbortSignal; reconnect?: boolean }): AsyncIterableIterator<DiscoverySnapshot>;
    provide(contributions: AppContributions): Promise<AppRegistration>;
    describe(): Promise<CoreDescription>;
    environment: WorkshopContext['environment'];
    invoke(method: string, input?: Json): Promise<Json>;
    readonly owner: OwnerClient;
    watch(options?: { signal?: AbortSignal }): AsyncIterable<CoreSnapshot>;
    sources: Pick<WorkshopContext['sources'], 'list' | 'browse' | 'search' | 'detail' | 'artistAlbums' | 'albumShelf' | 'getTrackLike'>;
    queue: Omit<WorkshopContext['queue'], 'onChanged' | 'saved'> & {
        saved: Omit<WorkshopContext['queue']['saved'], 'onChanged'>;
    };
    playback: Omit<WorkshopContext['playback'], 'onChanged' | 'onTrackChanged' | 'onClock' | 'onTransportChanged'
        | 'onSpeedChanged' | 'onSegmentLoopChanged' | 'onStopPlanChanged' | 'onPreferencesChanged' | 'registerExternal'
        | 'onBehaviorChanged' | 'onRhythmChanged' | 'onVolumeChanged' | 'onHighlightsChanged' | 'onTransitionChanged' | 'onSmartRadioChanged'>;
    media: Omit<WorkshopContext['media'], 'onBroadcastChanged'>;
    podcasts: Omit<WorkshopContext['podcasts'], 'onChanged' | 'onDirectoriesChanged' | 'unsubscribe' | 'registerDirectory'>;
    radio: Omit<WorkshopContext['radio'], 'onChanged' | 'remove'>;
    home: WorkshopContext['home'];
    library: Omit<WorkshopContext['library'], 'onChanged' | 'onFavoritesChanged' | 'onPlaylistsChanged' | 'localAudioFile'
        | 'onWatchChanged' | 'deduplicatePlaylist' | 'restorePlaylistRevision' | 'backup' | 'setAutomaticBackup'
        | 'setPlaylistBackup' | 'setFolderWatch' | 'rescanFolder' | 'checkIssues' | 'setScanLoudness' | 'tags'> & {
        tags: Omit<WorkshopContext['library']['tags'], 'merge'>;
    };
    audio: Omit<WorkshopContext['audio'], 'onAnalysis' | 'onSignalPathChanged' | 'canvas' | 'dsp' | 'output' | 'onLevels' | 'startVocalSeparation' | 'workbench'> & {
        output: Omit<WorkshopContext['audio']['output'], 'resetEngine' | 'onProcessingChanged'>;
        dsp: Omit<WorkshopContext['audio']['dsp'], 'setModule' | 'saveScene' | 'deleteScene' | 'onChanged'> & {
            setModule(moduleId: 'channelMatrix', state: Record<string, Json>): Promise<Record<string, Json>>;
        };
        canvas: Omit<WorkshopContext['audio']['canvas'], 'registerCachedAsset' | 'analysisInput'>;
    };
    artwork: Pick<WorkshopContext['artwork'], 'track' | 'album' | 'artist' | 'playlist' | 'current' | 'getPalette' | 'paletteFor'>;
    metadata: Omit<WorkshopContext['metadata'], 'registerProvider' | 'onProvidersChanged' | 'write' | 'undo'>;
    covers: Omit<WorkshopContext['covers'], 'registerProvider' | 'onProvidersChanged'>;
    history: Omit<WorkshopContext['history'], 'onChanged' | 'maintain'>;
    lyrics: Omit<WorkshopContext['lyrics'], 'registerProvider' | 'onChanged' | 'onProvidersChanged' | 'stageRuns' | 'createTimeline'>;
    sleepTimer: Omit<WorkshopContext['sleepTimer'], 'onTick'>;
    commands: WorkshopContext['commands']['core'];
    close(): void;
}
export function createCoreClient(options: {
    database: string;
    appId: string;
    zone?: 1 | 2;
    /** Path to echo-corectl. Defaults to ECHO_CORECTL, the matching SDK binary, or PATH. */
    executable?: string;
}): CoreClient;
