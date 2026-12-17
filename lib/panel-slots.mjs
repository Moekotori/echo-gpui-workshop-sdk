// Shared between independent Workshop projects. Never run provider-supplied actions
// with the consumer's permissions. The page owner supplies the button handlers.
function descriptor(panel) {
    if (!panel || typeof panel.title !== 'string' || !panel.title.trim() || panel.title.length > 80
        || !Array.isArray(panel.rows) || panel.rows.length > 8) throw TypeError('Invalid panel');
    const rows = panel.rows.map(({label, value}) => {
        if (typeof label !== 'string' || !label.trim() || label.length > 80
            || typeof value !== 'string' || value.length > 240) throw TypeError('Invalid panel row');
        return {label, value};
    });
    return {title: panel.title, rows};
}

export function offerPanel({services}, {slot, major, consumer, title}, render) {
    if (!consumer || typeof render !== 'function') throw TypeError('Expected a consumer and renderer');
    services.register('panel.' + slot, major, {title}, async (input, meta) => {
        if (meta.callerPluginId !== consumer) throw Error('Unexpected panel consumer');
        meta.signal.throwIfAborted();
        return descriptor(await render(input, meta.signal));
    });
}

export function panelProviders({services}, slot, major) {
    return services.providers('panel.' + slot, major);
}

export async function readPanel({services, ui}, {slot, major, provider}, input = null, signal) {
    signal?.throwIfAborted();
    if (!provider) throw TypeError('Select a panel provider');
    try {
        const result = await services.invoke(provider, 'panel.' + slot, major, input);
        signal?.throwIfAborted();
        const {title, rows} = descriptor(result);
        return ui.group(title, ...rows.map(({label, value}) => ui.line(label, value)));
    } catch (error) {
        signal?.throwIfAborted();
        // A stopped or incompatible optional provider must not take down the page.
        return null;
    }
}
