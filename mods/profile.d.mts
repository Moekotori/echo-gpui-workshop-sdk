import type { Json } from '../starter/echo-workshop.js';
import type { ModApi, ModEvent, Settings, ViewNode } from './session.mjs';

export type ModAction = { core: string; input?: Json } | { shortcut: string | Settings } | { settings: Settings };
export interface ModProfile {
    id: string;
    patches?: { view: string; tree: ViewNode }[];
    settings?: Settings;
    actions?: Record<string, ModAction>;
}

export function validateLayout(value: unknown): ViewNode;
export function validateProfile(value: unknown): Required<ModProfile>;
export function applyProfile(session: ModApi, profile: ModProfile): Promise<{
    views: string[];
    dispatch(event: ModEvent): Promise<unknown>;
    close(options?: { restoreSettings?: boolean }): Promise<void>;
}>;
