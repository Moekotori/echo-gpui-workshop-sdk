import { candidatesFor, fieldsFor, hasPendingWrite, lookupKinds } from './inventory.mjs';

export function batchDisposition(item, scope) {
    if (!lookupKinds(item.track, scope).length) return hasPendingWrite(item.track, scope) ? 'queued' : 'resolved';
    return item.kinds.some(kind => candidatesFor(item.track, kind, item.results[kind], scope).length)
        ? 'matched' : 'unmatched';
}

// Retain source order even when the candidate list is sorted by score for review.
export function quickPlan(item, track, scope, embeddedLyrics) {
    if (!track.fileTagsWritable || hasPendingWrite(track, 'all')) return {};
    const plan = {};
    for (const kind of lookupKinds(track, scope)) {
        const matches = [...candidatesFor(track, kind, item.results[kind], scope)].sort((a, b) =>
            a.sourceOrder - b.sourceOrder || a.resultOrder - b.resultOrder);
        if (!matches.length) continue;
        if (kind === 'cover') plan.coverUrl = matches[0].cover;
        else if (kind === 'lyrics' && embeddedLyrics) plan.lyrics = matches;
        else if (kind === 'tags') {
            const fields = new Map();
            for (const candidate of matches) {
                for (const [field, values] of fieldsFor(track, candidate, scope)) {
                    if (!fields.has(field)) fields.set(field, values);
                }
            }
            if (fields.size) plan.tags = [...fields];
        }
    }
    return plan;
}
