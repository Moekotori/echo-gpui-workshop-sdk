import { readFile } from 'node:fs/promises';

export async function capabilities() {
    try {
        return JSON.parse(await readFile(new URL('../capabilities.json', import.meta.url), 'utf8'));
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
    }
    const { readCapabilities } = await import('../../../scripts/workshop-capabilities.mjs');
    return readCapabilities();
}

export function checkRequirements(requires, host) {
    if (!requires || typeof requires !== 'object' || Array.isArray(requires)) {
        throw new Error('gpui.requires must be an object.');
    }
    for (const [kind, required] of Object.entries(requires)) {
        if (!['commands','events','features'].includes(kind)) throw new Error(`Unknown gpui.requires field: ${kind}`);
        if (!Array.isArray(required) || required.some(name => typeof name !== 'string')) {
            throw new Error(`gpui.requires.${kind} must be an array of names.`);
        }
        const missing = required.filter(name => !host[kind]?.includes(name));
        if (missing.length) throw new Error(`SDK host is missing required ${kind}: ${missing.join(', ')}`);
    }
}

export function compareOriginal(catalog, host) {
    if (catalog?.apiVersion !== 2 || !catalog.actions || typeof catalog.actions !== 'object'
        || Array.isArray(catalog.actions)) {
        throw new Error('Expected the original SDK API 2 capability-catalog.json.');
    }
    const actions = Object.keys(catalog.actions).sort();
    const dispatch = new Set(host.original.hostActions);
    const matchedActions = actions.filter(action => dispatch.has(action));
    const outsideHostDispatch = actions.filter(action => !dispatch.has(action));
    const eventIds = Object.keys(catalog.events ?? {}).sort();
    const supported = new Set(host.original.events ?? []);
    const local = new Set(host.original.runnerActions ?? []);
    return { catalogActions: actions.length, matchedActions, outsideHostDispatch,
        matchedRunnerActions: outsideHostDispatch.filter(action => local.has(action)),
        unmappedActions: outsideHostDispatch.filter(action => !local.has(action)),
        unmappedEvents: eventIds.filter(event => !supported.has(event)),
        catalogEvents: eventIds.length, matchedEvents: eventIds.filter(event => supported.has(event)) };
}

// Compare public names, not behavior, permissions granted to a particular
// package, or the availability of hardware on the running system.
export function compareBaseline(previous, host) {
    if (!Number.isInteger(previous?.protocol)) throw Error('Expected a GPUI SDK capabilities.json');
    function diff(before, after) {
        if (!Array.isArray(before) || before.some(id=>typeof id!=='string') || !Array.isArray(after))
            throw Error('Invalid GPUI capability list');
        const old=new Set(before), current=new Set(after);
        return {
            previous:old.size, current:current.size,
            removed:[...old].filter(id=>!current.has(id)).sort(),
            added:[...current].filter(id=>!old.has(id)).sort(),
        };
    }
    const groups={};
    for (const key of ['features','commands','events']) groups[key]=diff(previous[key],host[key]);
    if (previous.original) {
        const actions=o=>[...(o.hostActions??[]),...(o.runnerActions??[])];
        groups['original.actions']=diff(actions(previous.original),actions(host.original));
        for (const key of ['events','pageFeatures','acceptedPermissions']) {
            if (previous.original[key]!==undefined)
                groups['original.'+key]=diff(previous.original[key],host.original[key]);
        }
    }
    const retained=previous.protocol===host.protocol && Object.values(groups).every(group=>!group.removed.length);
    return {retained,previousProtocol:previous.protocol,currentProtocol:host.protocol,groups};
}
