import type { ChildProcess } from 'node:child_process';
import type { Json } from '../starter/echo-workshop.js';

export interface ModHost {
    runtime: 'gpui';
    protocol: 1;
    edition: string;
    hostMarker: 'ECHO_GPUI_SHINAWASE_API_V1';
    version: string;
    nativeBuild: string;
}

export interface ViewNode {
    type: 'original' | 'row' | 'column' | 'text' | 'button';
    text?: string;
    children?: ViewNode[];
    onClick?: string;
    color?: number;
    background?: number;
    padding?: number;
    gap?: number;
    size?: number;
    width?: number;
    height?: number;
    fill?: boolean;
}

export type Settings = Record<string, Json>;
export interface ModEvent { owner: string; action: string }
export interface ModBinding {
    patch(view: string, tree: ViewNode): Promise<null>;
    remove(view?: string): Promise<null>;
    nativeLoad(path: string, input?: Json): Promise<null>;
    nativeInvoke(input?: Json): Promise<null>;
    dispose(): Promise<null>;
}

export interface ModApi {
    call<T = Json>(method: string, params?: Json, options?: { timeout?: number }): Promise<T>;
    core<T = Json>(method: string, input?: Json, options?: { timeout?: number }): Promise<T>;
    describe(): Promise<{ protocol: 1; runtime: 'gpui'; methods: string[]; nativeAbi: number; nativeBuild: string }>;
    views(): Promise<string[]>;
    settings(): Promise<Settings>;
    setSettings(patch: Settings): Promise<null>;
    events(): Promise<ModEvent[]>;
    action(command: Json): Promise<null>;
    forMod(id: string): ModBinding;
}

export interface ModSession extends ModApi {
    readonly pid: number;
    readonly process: ChildProcess;
    readonly host: ModHost;
    readonly closed: Promise<void>;
    close(): void;
}

export function bindSession(request: ModApi['call']): ModApi;
export function probe(executable: string): Promise<ModHost>;
export function launch(options: {
    executable: string;
    args?: string[];
    env?: Record<string, string | undefined>;
    startupTimeout?: number;
}): Promise<ModSession>;
