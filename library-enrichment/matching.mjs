export function normalizedName(value) {
    return (typeof value === 'string' ? value : '').normalize('NFKC').toLowerCase()
        .replace(/[^\p{L}\p{N}\p{M}+#]+/gu, '');
}

function artistKey(value) {
    return value.split(/\s+(?:feat\.?|ft\.?|featuring|&|and)\s+|\s*[/、;；]\s*/iu)
        .map(normalizedName).filter(Boolean).sort().join('/');
}

const VERSION_TERMS = /\b(?:live|remix|remaster(?:ed)?|acoustic|instrumental|karaoke|demo|radio edit|extended|cover|sped up|slowed)\b|现场|演唱会|混音|重制|伴奏|翻唱|纯音乐|ライブ|アコースティック|リミックス/giu;
function versions(title) {
    return [...title.normalize('NFKC').toLowerCase().matchAll(VERSION_TERMS)]
        .map(match => match[0].replace('remastered', 'remaster')).sort().join('/');
}

function similarity(left, right) {
    if (!left || !right) return 0;
    if (left === right) return 1;
    const pairs = value => {
        const chars = Array.from(value.slice(0, 180));
        return new Set(chars.slice(1).map((char, index) => chars[index] + char));
    };
    const a = pairs(left);
    const b = pairs(right);
    if (!a.size || !b.size) return 0;
    return 2 * [...a].filter(pair => b.has(pair)).length / (a.size + b.size);
}

export function scoreCandidate(local, candidate) {
    const localTitle = normalizedName(local.title);
    const title = normalizedName(candidate.title);
    const exactTitle = !!localTitle && localTitle === title;
    const localArtist = artistKey(local.artist);
    const artist = artistKey(candidate.artist);
    const exactArtist = localArtist ? localArtist === artist : null;
    const titleSimilarity = similarity(localTitle, title);
    const artistSimilarity = similarity(normalizedName(localArtist), normalizedName(artist));

    const album = normalizedName(local.album);
    const candidateAlbum = normalizedName(candidate.album);
    const exactAlbum = !!album && album === candidateAlbum;
    const albumDiffers = !!album && !!candidateAlbum && !exactAlbum;
    const versionDiffers = versions(local.title) !== versions(candidate.title);
    const delta = local.duration > 0 && candidate.duration > 0 ? Math.abs(local.duration - candidate.duration) : null;
    const durationMatch = delta !== null && delta <= Math.min(3, Math.max(1.5, local.duration * 0.02));
    const durationScore = delta === null ? 5 : durationMatch ? 20 : delta <= 6 ? 12 : delta <= 12 ? 5 : 0;
    const score = Math.max(0, Math.min(100, Math.round(
        (exactTitle ? 45 : 36 * titleSimilarity)
        + (exactArtist ? 30 : localArtist ? 22 * artistSimilarity : 4)
        + durationScore + (exactAlbum ? 5 : albumDiffers ? 0 : 3)
        - (versionDiffers ? 24 : 0) - (albumDiffers ? 8 : 0),
    )));
    return { ...candidate, score, exactTitle, exactArtist, exactAlbum, albumDiffers, versionDiffers, delta };
}
