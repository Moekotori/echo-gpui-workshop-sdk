import { isDeepStrictEqual } from 'node:util';

const idPattern = /^[A-Za-z0-9._-]{1,80}$/;
const kinds = new Set(['original', 'row', 'column', 'text', 'button']);
const dimensions = ['padding', 'gap', 'size', 'width', 'height'];
const colors = ['color', 'background'];
const nodeKeys = new Set(['type', 'text', 'children', 'onClick', 'fill', ...dimensions, ...colors]);
const profileKeys = new Set(['id', 'settings', 'patches', 'actions']);

function object(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function validateLayout(root) {
    let count = 0;
    let original = false;
    function visit(node, depth) {
        if (++count > 1024 || depth > 16) throw new RangeError('Native view tree exceeds the layout limit.');
        if (!object(node) || !kinds.has(node.type) || Object.keys(node).some(key => !nodeKeys.has(key))) {
            throw new TypeError('Unknown native layout node or property.');
        }
        if (node.type === 'original') {
            if (original) throw new TypeError('A native patch can include the original view only once.');
            original = true;
        }
        for (const [key, limit] of [['text', 65536], ['onClick', 256]]) {
            if (node[key] !== undefined && (typeof node[key] !== 'string' || Buffer.byteLength(node[key]) > limit)) {
                throw new TypeError(`Invalid native view ${key}.`);
            }
        }
        for (const key of dimensions) {
            const value = node[key];
            if (value !== undefined && (!Number.isFinite(value) || value < 0 || value > 8192)) {
                throw new RangeError(`Invalid native view ${key}.`);
            }
        }
        for (const key of colors) {
            const value = node[key];
            if (value !== undefined && (!Number.isInteger(value) || value < 0 || value > 0xffffff)) {
                throw new RangeError(`Use a 24-bit RGB integer for ${key}.`);
            }
        }
        if (node.fill !== undefined && typeof node.fill !== 'boolean') throw new TypeError('View fill must be boolean.');
        if (node.children !== undefined && !Array.isArray(node.children)) throw new TypeError('Expected native child nodes.');
        for (const child of node.children ?? []) visit(child, depth + 1);
    }
    visit(root, 0);
    return root;
}

export function validateProfile(profile) {
    if (!object(profile) || typeof profile.id !== 'string' || !idPattern.test(profile.id)
        || Object.keys(profile).some(key => !profileKeys.has(key))) {
        throw new TypeError('Expected a mod profile with a valid ID.');
    }
    const { settings = {}, patches = [], actions = {} } = profile;
    if (!object(settings) || !object(actions) || !Array.isArray(patches) || patches.length > 256) {
        throw new TypeError('Invalid mod settings, patches or actions.');
    }
    const views = new Set();
    for (const patch of patches) {
        if (!object(patch) || typeof patch.view !== 'string' || !patch.view.trim() || Buffer.byteLength(patch.view) > 256
            || Object.keys(patch).some(key => key !== 'view' && key !== 'tree') || views.has(patch.view)) {
            throw new TypeError('Invalid or duplicate mod view target.');
        }
        views.add(patch.view);
        validateLayout(patch.tree);
    }
    for (const [id, action] of Object.entries(actions)) {
        if (!id || Buffer.byteLength(id) > 256 || !object(action)) throw new TypeError('Invalid mod action.');
        const keys = Object.keys(action);
        if (typeof action.core === 'string' && action.core && keys.every(key => key === 'core' || key === 'input')) continue;
        if (keys.length === 1 && (typeof action.shortcut === 'string' || object(action.shortcut) || object(action.settings))) continue;
        throw new TypeError(`Invalid action ${id}. Use core, shortcut or settings.`);
    }
    return { id: profile.id, settings, patches, actions };
}

function selectView(target, views) {
    if (target.includes('::') || views.includes(target)) return target;
    const matches = views.filter(view => view.endsWith(`::${target}`));
    if (matches.length !== 1) throw new Error(`View ${target} is unavailable or ambiguous. Inspect ECHO for its full view ID.`);
    return matches[0];
}

export async function applyProfile(session, document) {
    const profile = validateProfile(document);
    const bindings = session.forMod(profile.id);
    const views = profile.patches.length ? await session.views() : [];
    const patches = profile.patches.map(({ view, tree }) => ({ view: selectView(view, views), tree }));
    if (new Set(patches.map(patch => patch.view)).size !== patches.length) throw new TypeError('Duplicate resolved mod view.');
    const keys = Object.keys(profile.settings);
    const before = keys.length ? await session.settings() : {};
    const missing = keys.filter(key => !Object.hasOwn(before, key));
    if (missing.length) throw new Error(`Unknown ECHO settings: ${missing.join(', ')}`);

    try {
        for (const { view, tree } of patches) await bindings.patch(view, tree);
        if (keys.length) await session.setSettings(profile.settings);
    } catch (error) {
        await bindings.dispose().catch(() => {});
        throw error;
    }

    return {
        views: patches.map(patch => patch.view),
        async dispatch(event) {
            if (event.owner !== profile.id || !Object.hasOwn(profile.actions, event.action)) return;
            const action = profile.actions[event.action];
            if (action.core) return session.core(action.core, action.input);
            if (Object.hasOwn(action, 'shortcut')) return session.action(action.shortcut);
            return session.setSettings(action.settings);
        },
        async close({ restoreSettings = false } = {}) {
            await bindings.dispose();
            if (!restoreSettings || !keys.length) return;
            const current = await session.settings();
            const unchanged = keys.filter(key => isDeepStrictEqual(current[key], profile.settings[key]));
            if (unchanged.length) {
                await session.setSettings(Object.fromEntries(unchanged.map(key => [key, before[key]])));
            }
        },
    };
}
