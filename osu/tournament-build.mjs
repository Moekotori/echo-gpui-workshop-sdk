import { readFile } from 'node:fs/promises';
import { deflateRawSync } from 'node:zlib';

// The exported SDK carries a generated snapshot. Inside GPUI always rebuild from rhythm's own catalogue.
export async function tournamentArchive() {
    const root = new URL('../../../extensions/cloud-music/arcade-rhythm/osu/', import.meta.url);
    let notice;
    try {
        notice = await readFile(new URL('TOURNAMENTS.txt', root), 'utf8');
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        return JSON.parse(await readFile(new URL('./tournament-data.json', import.meta.url), 'utf8'));
    }
    const { cupCatalog } = await import(new URL('catalog.mjs', root));
    const { cups, cupModes, slots, slotColors } = await import(new URL('game.mjs', root));
    const { songs, snapshot } = cupCatalog(() => null);
    const byEvent = new Map();
    for (const { event, cup, year, round } of snapshot.brackets) {
        if (!byEvent.has(event)) byEvent.set(event, { cup, year, event, rounds: new Map() });
        byEvent.get(event).rounds.set(round, []);
    }
    for (const song of songs) {
        const edition = byEvent.get(song.event);
        const [chart] = song[edition.cup];
        const { set, beatmap } = song.pickMap ?? {};
        edition.rounds.get(song.category).push([song.id, chart.level, slots[chart.difficulty],
            set, beatmap, song.artist, song.title, chart.designer, song.cupRate]);
    }
    const editions = [...byEvent.values()].sort((a, b) => b.year - a.year).map(({ cup, event, year, rounds }) => ({
        cup, event, year, data: deflateRawSync(JSON.stringify([...rounds])).toString('base64'),
    }));
    return { notice, cups, cupModes, slotColors, editions, count: songs.length };
}
