// @ts-check
/** @param {import('../starter/echo-workshop.js').WorkshopContext} context */
export function activate({ commands, describe, environment, library, queue, metadata, covers, history, playback, podcasts, radio, media, audio }) {
    commands.register('organize', { title: '曲库整理概览' }, async () => {
        const host = await describe();
        const missing = ['host.environment','library.inbox','library.issues','library.trackReviews','library.backupStatus']
            .filter(id => !host.commands.includes(id));
        if (missing.length) return '当前宿主缺少 ' + missing.join('、');
        if (!(await environment()).localReview) return '请在曲库主机上使用整理功能';
        const [inbox, issues, backups] = await Promise.all([library.inbox(), library.issues(), library.backupStatus()]);
        const ids = inbox.items.slice(0,5).map(item => item.id);
        const reviews = ids.length ? await library.trackReviews(ids) : [];
        return { pending:issues.initialized ? issues.counts.pending : null, automaticBackup:backups.automatic,
            samples: reviews.map(({id,rating,note}) => ({id,rating,hasNote:!!note})), hasMore:inbox.hasNext || inbox.items.length > 5 };
    });
    commands.register('listening', { title: '听歌习惯' }, async () => {
        const host = await describe();
        const missing = ['history.streak','history.clock','history.review'].filter(id => !host.commands.includes(id));
        if (missing.length) return '当前宿主缺少 ' + missing.join('、');
        const [streak, clock, stats] = await Promise.all([history.streak(), history.clock(), history.review({range:'Week'})]);
        const peak = Math.max(0,...clock.minutes);
        return { currentStreak:streak.current, longestStreak:streak.longest,
            busiestHour:peak > 0 ? clock.minutes.indexOf(peak) : null,
            weeklyPlays:stats.totals.plays, activeDays:stats.insights.activeDays,
            formats:stats.formats.map(({label,plays})=>({label,plays})) };
    });
    commands.register('sound', { title: '音频处理概览' }, async () => {
        const host = await describe();
        const missing = ['host.environment','audio.output.getProcessing','audio.output.history']
            .filter(id => !host.commands.includes(id));
        if (missing.length) return '当前宿主缺少 ' + missing.join('、');
        const [system, processing, log] = await Promise.all([environment(), audio.output.getProcessing(), audio.output.history()]);
        return { dsp:system.dsp, proDsp:system.proDsp, laboratory:system.laboratory, replayGain:processing.replayGain,
            targetLufs:processing.gainOptions.targetTenthsLufs / 10,
            src:processing.srcEnabled ? processing.srcRate : null, dither:processing.dither, deviceCount:log.devices.length };
    });
    commands.register('broadcasts', { title: '播客与电台速览' }, async () => {
        const host = await describe();
        const missing = ['podcasts.list','podcasts.latest','radio.list','media.getBroadcast'].filter(id => !host.commands.includes(id));
        if (missing.length) return '当前宿主缺少 ' + missing.join('、');
        const [feeds, unfinished, favorites, current] = await Promise.all([
            podcasts.list(), podcasts.latest({filter:'inProgress',limit:5}), radio.list({favoritesOnly:true}), media.getBroadcast(),
        ]);
        return {
            subscriptions: feeds.length,
            continueListening: unfinished.map(({id,feedId,title,resumePosition}) => ({id,feedId,title,resumePosition})),
            favorites: favorites.map(({id,name}) => ({id,name})),
            playing: current ? {title:current.title, kind:current.kind, nowPlaying:current.nowPlaying} : null,
        };
    });
    commands.register('upcoming', { title: '接下来播放' }, async () => {
        const host = await describe();
        const missing = ['queue.getStats','queue.getUpcoming','playback.getVolume','playback.getSmartRadio']
            .filter(id => !host.commands.includes(id));
        if (missing.length) return '当前宿主缺少 ' + missing.join('、');
        const {queueId, waitingDuration, waitingUnknownDuration} = await queue.getStats();
        const {items} = await queue.getUpcoming({queueId});
        const {db} = await playback.getVolume();
        const {candidate} = await playback.getSmartRadio();
        return {queueId, waitingDuration, waitingUnknownDuration, db, canRateNext: candidate !== null,
            next:items.map(({title,index}) => ({title,index}))};
    });
    commands.register('inspect', { title: '检查接口' }, async () => {
        const host = await describe();
        const state = await queue.getState();
        const stop = await playback.getStopPlan();
        const week = await history.week();
        return {
            commands: host.commands.length, events: host.events.length, queue: state.total,
            stopPlan: stop.plan, plays: week.totals.plays,
            metadata: (await metadata.providers()).length, covers: (await covers.providers()).length,
        };
    });
    commands.register('search', { title: '搜索曲库' }, async input => {
        if (typeof input !== 'string') throw Error('请输入搜索词');
        const groups = await library.search(input, { limit: 5 });
        return Object.fromEntries(Object.entries(groups).map(([key, group]) =>
            [key, group.entries.map(({ id, title }) => ({id, title}))]));
    });
    commands.register('match', { title: '匹配文本歌单' }, async input => {
        if (!input || typeof input !== 'object' || Array.isArray(input) || typeof input.text !== 'string')
            throw Error('请输入曲目清单');
        const rows = await library.previewTextPlaylist(input.text);
        const unmatched = rows.filter(row => row.candidates.length !== 1 || row.more);
        if (unmatched.length || typeof input.saveAs !== 'string') {
            return { count: rows.length, needsReview: unmatched.map(row => row.track.title) };
        }
        return library.createTextPlaylist(input.saveAs, rows.map(row => [row.track, row.candidates[0].identity]));
    });
    commands.register('save-queue', { title: '队列存为歌单' }, async title => {
        if (typeof title !== 'string' || !title.trim()) throw Error('请输入歌单名称');
        const { queueId, total } = await queue.getState();
        if (!total) return { count: 0 };
        return queue.createPlaylist(queueId, title);
    });
    commands.register('preview-genre', { title: '预览流派修改' }, async input => {
        if (!input || typeof input !== 'object' || Array.isArray(input) ||
            typeof input.id !== 'string' || typeof input.genre !== 'string') throw Error('请提供曲目 ID 和流派');
        const { id, revision } = await metadata.read(input.id);
        return metadata.preview(id, revision, { tags: [['Genre', [input.genre]]] });
    });
}
