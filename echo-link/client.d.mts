export interface PairingLink {
    origin: string;
    pairingId: string;
    secret: string;
}

export interface PairingGrant {
    origin: string;
    apiVersion: 2;
    clientId: string;
    accessToken: string;
    scopes: string[];
    apiBaseUrl: string;
}

export interface RequestOptions {
    signal?: AbortSignal;
}

export type PlaybackOrder = 'sequential' | 'shuffle' | 'repeat-one' | 'repeat-all'
    | 'shuffle-repeat-one' | 'shuffle-repeat-all' | 'smart-radio';

export type PlaybackAction =
    | { action: 'play' | 'stop' | 'previous' | 'next' }
    | { action: 'pause'; playbackId?: string }
    | { action: 'seek'; positionMs: number; playbackId?: string }
    | { action: 'setVolume'; volume: number }
    | { action: 'setPlaybackRate'; rate: number }
    | { action: 'setPlaybackOrder'; mode: PlaybackOrder }
    | { action: 'playQueueItem' | 'removeQueueItem'; queueId: string }
    | { action: 'moveQueueItem'; queueId: string; targetIndex: number };

export interface Device {
    id: string;
    name: string;
}

export interface Track {
    id: string;
    title: string;
    artist: string;
    album: string | null;
}

export interface PlaybackSnapshot {
    version: 1;
    epoch: string;
    revision: number;
    observedAt: string;
    state: 'idle' | 'loading' | 'playing' | 'paused' | 'stopped';
    track: Track | null;
    nextTrack: string | null;
    playbackId: string | null;
    positionMs: number;
    durationMs: number;
    playlistRevision: number;
    playbackOrder: PlaybackOrder | null;
    playbackRate: number;
    canPrevious: boolean;
    canNext: boolean;
    volume: number;
    volumeControlEnabled: boolean;
    volumeLockedReason: string | null;
    output: { mode: string; deviceName: string | null; errorCode: string | null };
    queue: { revision: number; currentQueueId: string | null; currentTrackId: string | null; total: number };
}

export interface Status {
    apiVersion: 2;
    device: Device;
    capabilities: Record<string, unknown> & { scopes: string[]; playbackActions: string[] };
    playback: PlaybackSnapshot;
}

export interface QueuePage {
    revision: number;
    currentQueueId: string | null;
    page: number;
    pageSize: number;
    total: number;
    epoch?: string;
    pageCount?: number;
    offset?: number;
    items: { queueId: string; trackId: string; title: string; artist: string; durationMs: number }[];
}

export interface PlaybackEvent {
    version: 1;
    id: string;
    type: string;
    occurredAt: string;
    snapshot: PlaybackSnapshot;
    playlistScope?: unknown;
}

export interface CatalogQuery {
    kind?: 'songs' | 'albums' | 'artists' | 'playlists' | 'liked' | 'folders' | 'genres';
    q?: string;
    page?: number;
    sort?: string;
    parentKind?: 'album' | 'artist' | 'playlist' | 'folder' | 'genre';
    parentId?: string;
}

export interface CatalogPage {
    device: Device;
    catalog: {
        entries: { id: string; kind: string; title: string; coverId?: string | null; canPlay?: boolean }[];
        total: number;
        page: number;
        pageSize: number;
        parent: { kind: string; id: string } | null;
        supportsScopedSearch: boolean;
        supportsSorting: boolean;
    };
}

export interface StreamGrant {
    streamUrl: string;
    expiresAtEpochMs: number;
    fileName: string | null;
    mimeType: string;
    track: Track & { durationMs: number };
    sourceRange?: { startSeconds: number; endSeconds: number };
}

export class EchoLinkError extends Error {
    constructor(status: number, code?: string | null, requestId?: string | null);
    readonly status: number;
    readonly code: string | null;
    readonly requestId: string | null;
}

export function parsePairingLink(link: string): PairingLink;
export function pairEchoLink(link: string, options: RequestOptions & { clientName: string; platform?: string }): Promise<PairingGrant>;

export interface EchoLinkClient {
    request<T = unknown>(path: string, options?: RequestOptions & {
        method?: string;
        query?: Record<string, string | number | boolean | null | undefined>;
        body?: unknown;
    }): Promise<T>;
    status(options?: RequestOptions): Promise<Status>;
    queue(options?: RequestOptions & { page?: number; clamp?: boolean; upcoming?: boolean }): Promise<QueuePage>;
    action(action: PlaybackAction, options?: RequestOptions & { requestId?: string }): Promise<{
        requestId: string; ok: true; completedAt: string;
    }>;
    catalog(query?: CatalogQuery, options?: RequestOptions): Promise<CatalogPage>;
    artwork(options?: RequestOptions): Promise<Response>;
    stream(trackId: string, options?: RequestOptions & {
        sourceRange?: boolean; acceptDsd?: boolean; acceptTta?: boolean;
    }): Promise<StreamGrant>;
    events(options?: RequestOptions): AsyncGenerator<PlaybackEvent>;
}

export function createEchoLinkClient(options: { origin: string } & (
    { accessToken: string; direct?: false } | { direct: true; accessToken?: never }
)): EchoLinkClient;
