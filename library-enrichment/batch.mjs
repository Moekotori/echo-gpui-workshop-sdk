import { candidatesFor, fieldsFor, hasPendingWrite, lookupKinds } from './inventory.mjs';

const byScore = (a, b) => b.score - a.score || a.sourceOrder - b.sourceOrder || a.resultOrder - b.resultOrder;

export function batchDisposition(item, scope) {
    if (!lookupKinds(item.track, scope).length) return hasPendingWrite(item.track, scope) ? 'queued' : 'resolved';
    if (item.quickResult?.status === 'failed') return 'failed';
    return item.kinds.some(kind => candidatesFor(item.track, kind, item.results[kind], scope).length)
        ? 'matched' : 'unmatched';
}

function confident(track, kind, result, scope, threshold) {
    return candidatesFor(track, kind, result, scope).filter(candidate => candidate.score >= threshold).sort(byScore);
}

function tagFields(track, matches, scope) {
    const fields = new Map();
    for (const candidate of matches) {
        for (const [field, values] of fieldsFor(track, candidate, scope)) {
            if (!fields.has(field)) fields.set(field, values);
        }
    }
    return fields;
}

function planFor(item, track, scope, matchesFor, includeLyrics) {
    if (hasPendingWrite(track, 'all')) return {};
    const plan = {};
    for (const kind of lookupKinds(track, scope)) {
        if (kind === 'lyrics' && !includeLyrics) continue;
        const matches = matchesFor(kind, item.results[kind]);
        if (!matches.length) continue;
        if (kind === 'cover') plan.coverUrl = matches[0].cover;
        else if (kind === 'lyrics') plan.lyrics = matches;
        else {
            const fields = tagFields(track, matches, scope);
            if (fields.size) plan.tags = [...fields];
        }
    }
    return plan;
}

/** High-confidence writes merge fields from the highest-scoring candidates first. */
export function quickPlan(item, track, scope, threshold) {
    return planFor(item, track, scope, (kind, result) => confident(track, kind, result, scope, threshold), true);
}

// The manual file write follows source order regardless of the displayed score.
export function sourceOrderPlan(item, track, scope, embeddedLyrics) {
    if (!track.fileTagsWritable) return {};
    return planFor(item, track, scope, (kind, result) => [...candidatesFor(track, kind, result, scope)].sort((a, b) =>
        a.sourceOrder - b.sourceOrder || a.resultOrder - b.resultOrder), embeddedLyrics);
}

export function bestScore(item, scope) {
    let best = null;
    for (const kind of item.kinds) {
        const top = candidatesFor(item.track, kind, item.results[kind], scope)[0];
        if (top && (best === null || top.score > best)) best = top.score;
    }
    return best;
}
