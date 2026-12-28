import { identity, lookup, play } from './library.mjs';
import { compact } from './listening.mjs';
import { readFilters } from './scores.mjs';

const key = 'osu.shortcuts';
const savedKey = 'osu.saved-tracks';
const add = (list, item, equal) => [item, ...list.filter(old => !equal(old))].slice(0, 12);

export async function createShelf(echo, state, listening, startOver) {
    state.shortcuts = { searches: [], players: [], filters: [], ...await echo.storage.get(key) };
    state.saved = await echo.storage.get(savedKey) ?? [];
    const shortcuts = state.shortcuts;
    async function saveVisit() {
        const { data, filters } = state;
        if (filters.view === 'search' && filters.query?.trim()) {
            const q = filters.query.trim().slice(0, 200);
            shortcuts.searches = add(shortcuts.searches, q, item => q === item);
        } else if (data?.userId && data.profile?.username && !data.isOwnProfile) {
            const player = { id: data.userId, name: data.profile.username.slice(0, 64), mode: filters.mode };
            shortcuts.players = add(shortcuts.players, player, user => user.id === player.id);
        } else return;
        await echo.storage.set(key, shortcuts);
    }
    async function lookupRows(rows) {
        const result = new Map();
        for (let i = 0; i < rows.length; i += 100) {
            const hits = await lookup(echo, rows.slice(i, i + 100), state.queue?.directory);
            for (const [key, id] of hits.result) result.set(key, id);
        }
        return result;
    }
    async function batch(task, id, name) {
        const rows = [...state.highlighted.values()];
        if (!rows.length) throw new Error('请先选择歌曲');
        const tracks = task === 'save' ? new Map() : await lookupRows(rows);
        const local = [...new Set(tracks.values())];
        if (task === 'append' || task === 'playNext' || task === 'play') {
            const n = await play(echo, rows, tracks, task);
            state.notice = (task === 'play' ? '连续播放 ' : '已加入队列 ') + n + ' 首';
        } else if (task === 'save') {
            const byId = new Map([...rows, ...state.saved].map(item => [identity(item), compact(item)]));
            if (byId.size > 500) throw new Error('插件收藏最多保留 500 首，请先整理收藏');
            await echo.storage.set(savedKey, [...byId.values()]);
            state.saved = [...byId.values()];
            state.notice = '已存入 osu! 收藏';
        } else {
            if (!local.length) throw new Error('请先下载并导入，在线歌曲也可以直接存入 osu! 收藏');
            const extra = rows.length - tracks.size;
            if (task === 'like') {
                const fav = echo.library?.favorites;
                if (!fav?.setTrack) throw new Error('请更新 ECHO 以使用曲库收藏');
                for (const track of local) await fav.setTrack(track, true);
                state.notice = '已收藏 ' + local.length + ' 首本地歌曲';
            } else if (task === 'playlist') {
                const api = echo.library?.playlists;
                if (!api?.appendNew) throw new Error('请更新 ECHO 以添加到歌单');
                if (name) id = (await api.create({ name: name.trim().slice(0, 120) })).id;
                else if (!state.playlists?.some(list => list.id === id)) throw new Error('请选择目标歌单');
                let added = 0;
                for (let i = 0; i < local.length; i += 100)
                    added += (await api.appendNew(id, local.slice(i, i + 100))).added;
                state.notice = '歌单新增 ' + added + ' 首';
            } else throw new Error('无效的批量操作');
            if (extra) state.notice += ' · ' + extra + ' 首未入库，仍保留选择';
            if (extra) {
                for (const [key, row] of state.highlighted) if (tracks.has(identity(row))) state.highlighted.delete(key);
                state.shelf = null;
                return;
            }
        }
        state.highlighted.clear();
        state.selecting = false;
        state.shelf = null;
    }
    async function action(input, fields) {
        const { task, index, id } = input;
        if (task === 'close') { state.shelf = null; return; }
        if (task === 'lists') {
            const api = echo.library?.playlists;
            if (!api?.list) throw new Error('请更新 ECHO 以选择歌单');
            const query = (fields['list-query'] ?? '').trim().slice(0, 100);
            const result = await api.list({ page: 1, pageSize: 60, search: query });
            state.playlists = result.items.filter(list => list.kind === 'manual');
            state.playlistSearch = query;
            state.shelf = 'lists';
            return;
        }
        if (['history', 'saved', 'shortcuts', 'batch'].includes(task)) { state.shelf = task; state.shelfIndex = 0; return; }
        if (task === 'scroll') {
            if (input.tab === state.shelf && Number.isSafeInteger(index)) state.shelfIndex = Math.max(0, index);
            return;
        }
        if (task === 'clear') {
            if (state.shelf === 'history') await listening.clear();
            else if (state.shelf === 'shortcuts') {
                shortcuts.searches = []; shortcuts.players = [];
                await echo.storage.set(key, shortcuts);
            }
            return;
        }
        if (task === 'preset') {
            const match = readFilters(fields);
            if (!Object.values(match).some(Boolean)) throw new Error('请先填写筛选条件');
            shortcuts.filters = add(shortcuts.filters, match, entry => JSON.stringify(entry) === JSON.stringify(match));
            await echo.storage.set(key, shortcuts);
            state.notice = '已保存常用筛选';
            return;
        }
        if (task === 'forgetPreset') {
            shortcuts.filters.splice(index, 1);
            await echo.storage.set(key, shortcuts);
            return;
        }
        if (task === 'apply') {
            const match = shortcuts.filters[index];
            if (!match) return;
            await startOver({ match });
            state.showFilters = false;
        } else if (task === 'player') {
            const user = shortcuts.players.find(entry => entry.id === id);
            if (!user) return;
            await startOver({ userTarget: id, userMode: user.mode, view: 'bp', match: {} });
            state.draft.user = user.name;
        } else if (task === 'search') {
            const query = shortcuts.searches[index];
            if (!query) return;
            await startOver({ view: 'search', query, match: {} });
            state.draft.query = query;
        } else if (['listen', 'resume', 'remove'].includes(task)) {
            const rows = state.shelf === 'saved' ? state.saved : state.history;
            const row = rows.find(item => identity(item) === id);
            if (!row) return;
            if (task === 'remove') {
                const updated = state.saved.filter(item => identity(item) !== id);
                await echo.storage.set(savedKey, updated);
                state.saved = updated;
                return;
            }
            const selected = rows.slice(rows.indexOf(row));
            const tracks = await lookupRows(selected);
            await play(echo, selected, tracks, 'play', row, { resume: task === 'resume' ? row.seconds : 0 });
        } else if (task === 'create') {
            const name = (fields['new-list'] ?? '').trim();
            if (!name) throw new Error('请输入歌单名称');
            return batch('playlist', null, name);
        } else return batch(task, id);
        state.shelf = null;
    }
    return { action, saveVisit };
}
