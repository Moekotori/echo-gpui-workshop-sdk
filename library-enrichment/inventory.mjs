import { entries } from './providers.mjs';

export const PAGE_SIZE = 20;
/** Candidates at or above this score are written without review when auto-apply is on. */
export const AUTO_SCORE = 70;
export const TITLE = '元数据补全';
export const KINDS = ['tags', 'cover', 'lyrics'];
export const TAGS = {
    Title: '曲名', Artist: '艺人', Album: '专辑', AlbumArtist: '专辑艺人',
    Genre: '流派', Year: '年份', Track: '曲序', Disc: '碟号',
};
export const LABELS = {
    all: '全部缺项', tags: '元数据', cover: '封面', lyrics: '歌词',
    inaccessible: '文件不可用', readonly: '标签只读', ...TAGS,
};

export function reportKinds(track) {
    if (!track.accessible) return [];
    return KINDS.filter(kind => ({
        cover: track.missingCover,
        lyrics: track.missingLyrics,
        tags: track.missingTags.length > 0,
    })[kind]);
}

export function reportScopes(track) {
    if (!track.accessible) return ['inaccessible'];
    const kinds = reportKinds(track);
    if (!kinds.length) return [];
    const readonly = !track.fileTagsWritable && (track.missingCover || track.missingTags.length);
    return ['all', ...kinds, ...track.missingTags.filter(tag => Object.hasOwn(TAGS, tag)),
        ...(readonly ? ['readonly'] : [])];
}

export function fillKinds(track) {
    return reportKinds(track).filter(kind => kind === 'lyrics' ? !track.pendingLyrics : track.fileTagsWritable
        && (kind === 'cover' ? !track.pendingCover : track.missingTags.some(tag => !track.pendingTags?.includes(tag))));
}

export function lookupKinds(track, scope) {
    const kinds = fillKinds(track);
    if (scope === 'all') return kinds;
    if (Object.hasOwn(TAGS, scope)) {
        return track.missingTags.includes(scope) && !track.pendingTags?.includes(scope) && kinds.includes('tags') ? ['tags'] : [];
    }
    return kinds.filter(kind => kind === scope);
}

export function hasPendingWrite(track, scope) {
    if (scope === 'cover') return !!track.pendingCover;
    if (scope === 'lyrics') return !!track.pendingLyrics;
    if (scope === 'tags') return !!track.pendingTags?.length;
    if (scope === 'all') return !!track.pendingCover || !!track.pendingLyrics || !!track.pendingTags?.length;
    return !!track.pendingTags?.includes(scope);
}

export function defaultQuery(track) {
    return { title: track.title.trim().slice(0, 256),
        artist: /^unknown( artist)?$/i.test(track.artist.trim()) ? '' : track.artist.trim().slice(0, 256) };
}

// Older hosts check every kind; drop what this scan was not asked to look at.
export function maskTrack(track, kinds) {
    if (KINDS.every(kind => kinds.has(kind))) return track;
    return { ...track,
        missingTags: kinds.has('tags') ? track.missingTags : [],
        missingCover: kinds.has('cover') && track.missingCover,
        missingLyrics: kinds.has('lyrics') && track.missingLyrics };
}

export function wantedFields(track, scope) {
    return track.missingTags.filter(field => !track.pendingTags?.includes(field)
        && (!Object.hasOwn(TAGS, scope ?? '') || field === scope));
}

export function fieldsFor(track, candidate, scope) {
    return wantedFields(track, scope)
        .map(field => [field, entries(candidate.tags[field])
            .map(value => field === 'Track' || field === 'Disc' ? value.split('/')[0].trim() : value)
            .filter(value => {
            if (field === 'Artist' || field === 'AlbumArtist') return !/^unknown( artist)?$/i.test(value);
            if (field === 'Year') return /^[1-9][0-9]{3}$/.test(value);
            if (field === 'Track' || field === 'Disc') return /^[1-9]\d*$/.test(value) && Number(value) <= 0xffffffff;
            return true;
        })]).filter(([, values]) => values.length);
}

export const emptyResults = () => Object.fromEntries(KINDS.map(kind => [kind, { matches: [], failures: [] }]));

export function candidatesFor(track, kind, result, scope) {
    if (!fillKinds(track).includes(kind)) return [];
    return kind === 'tags' ? result.matches.filter(candidate => fieldsFor(track, candidate, scope).length) : result.matches;
}
