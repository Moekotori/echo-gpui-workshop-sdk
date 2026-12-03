import type { Json } from '../starter/echo-workshop.js';
import type { CoreSnapshot, OwnerDescription, OwnerRequest } from '../standalone/core.mjs';

type Options = { signal?: AbortSignal };
type Stream = 'playback' | 'discovery' | 'levels' | 'workspace';

export class GatewayError extends Error {
    constructor(status: number, code?: string | null);
    readonly status: number;
    readonly code: string | null;
}

export interface RemoteClient {
    forZone(zone: 1 | 2): RemoteClient;
    capabilities(options?: Options): Promise<{
        protocol: 1;
        access: 'read' | 'control' | 'owner';
        zone: 1 | 2;
        appId?: string;
        expiresAt?: string | null;
        commands: string[];
        events: Stream[];
        owner?: OwnerDescription;
    }>;
    snapshot(options?: Options): Promise<CoreSnapshot>;
    call<T = Json>(method: string, input?: Json, options?: Options): Promise<T>;
    owner<T = Json>(input: OwnerRequest, options?: Options): Promise<T>;
    events<T = Json>(name: Stream, options?: Options): AsyncGenerator<T>;
    scan(task: Json, options?: Options): AsyncGenerator<Json>;
    albumLoudness(id: string, options?: Options & { force?: boolean }): AsyncGenerator<Json>;
    trackTags(payload: Uint8Array, options?: Options): Promise<Uint8Array>;
}

export function createRemoteClient(options: { origin: string; token: string; zone?: 1 | 2 }): RemoteClient;
