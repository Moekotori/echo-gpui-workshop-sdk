// Deterministic local catalog used by the offline SDK preview.
export function previewHomeCommands(tracks, album) {
    const excluded = new Set();
    const local = ({ source = 'Local' } = {}) => {
        if (source !== 'Local') throw new Error('Offline preview provides the Local catalog.');
    };
    const daily = () => tracks.filter(t => !excluded.has(t.id)).map(entry => ({
        entry, reason: entry.liked ? 'Liked' : 'Unplayed',
    }));
    const activity = { days: [], week_plays: 0, week_seconds: 0 };
    return {
        'home.overview': input => {
            local(input);
            return { tracks: tracks.length, albums: 1, artists: 1, folders: 1, recent_added: tracks,
                recent_played: [], played_albums: [], played_album_dates: [], recommended: [album],
                featured: tracks[0], featured_album: album, resume_seconds: null, activity };
        },
        'home.activity': input => { local(input); return activity; },
        'home.daily': input => { local(input); return daily(); },
        'home.sample': input => { local(input); return tracks; },
        'home.recommendations': input => { local(input); return [album]; },
        'home.year': input => { local(input); return input.year === 2024 ? [album] : []; },
        'home.sections': input => {
            local(input);
            const year = input?.year ?? 2024;
            return { tracks: [], artists: [], albums: [], quality: [], repeat_rate: 0, average_seconds: 0,
                current_streak: 0, longest_streak: 0, daily: daily(), unplayed: tracks, featured: album,
                year, year_albums: year === 2024 ? [album] : [], shortcuts: [] };
        },
        'home.excludeTrack': input => {
            local(input);
            if (!tracks.some(track => track.id === input.id)) throw new Error('Unknown preview track.');
            excluded.add(input.id);
            return null;
        },
        'library.listeningMix': ({ recipe, exclude }) => {
            if (!['Balanced', 'Favorites', 'Discovery'].includes(recipe)) throw new Error('Invalid mix recipe.');
            return tracks.filter(t => t.id !== exclude);
        },
        'library.searchLyricLines': ({ query, after = 0 }) => {
            const lines = ['First light', 'Miles ahead'];
            const line = lines.find(text => query.trim() && text.toLowerCase().includes(query.trim().toLowerCase()));
            return { hits: line && !after ? [{ entry: tracks[0], line,
                timeMs: line === lines[0] ? 0 : 15000, trackOffsetMs: 0 }] : [], next: null };
        },
    };
}
