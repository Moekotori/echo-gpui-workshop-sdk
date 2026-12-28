// Build-time hooks for the 1.8.0/1.8.1 trusted bundle. Abort if upstream changes a hook.
function replaceOnce(source, token, patch) {
    if (source.split(token).length !== 2) throw new Error('Unsupported osu! bundle at ' + token.slice(0, 60));
    return source.replace(token, () => patch);
}

export function upgradeTrusted(source, helpers) {
    const extend = (token, code) => { source = replaceOnce(source, token, token + code); };
    extend('function activate(context) {', '\n  extraHost = context.hostInvoke;');
    extend('function dispose() {', '\n  audioPlayer.close();');
    const entry = 'async function handle({ method, input }, context, options) {';
    source = replaceOnce(source, 'async function handle({ method, input }) {', entry);
    extend(entry, [
        '', '  if (method === "sources:resolve") return audioPlayer.resolve(input, options?.signal);',
        '', '  if (method === "osu:details") return setDetails(input);',
        '  if (method === "osu:friends") { await provider.sessionState(); return readFriends(extraHost); }',
        '  if (method === "osu:webLogout") { pageSession.clear(); await provider.sessionState(); return provider.logout(); }',
        '  if (method === "osu:load" && input.view === "recent") return recentPage(input);',
        '  if (method === "osu:retry") return queue.retry(input);',
    ].join('\n'));
    // Fetch public pages without touching the browser's cookies or probing the signed-in user.
    source = replaceOnce(source, 'const lists = createUserBeatmapLists(host);', [
        'const publicRead = (method, input) => host(method, { ...input, credentials: "omit" });',
        '  const lists = createUserBeatmapLists(publicRead);',
    ].join('\n'));
    source = replaceOnce(source, 'await searchBeatmapsets(host, input)', 'await searchBeatmapsets(publicRead, input)');
    source = replaceOnce(source, 'input.beatmapId, requestGroup: task.group', 'input.beatmapId, credentials: "omit", requestGroup: task.group');
    source = replaceOnce(source, 'if (!accountKnown && !target && !apiUserId || input.refresh && !apiUserId || view === "search" && !input.cursor) await identify();',
        'if (view !== "search" && !target && !apiUserId && !accountKnown) await identify();');
    source = replaceOnce(source, 'canBrowse: view === "search" ? Boolean(account) : Boolean(userId)',
        'canBrowse: view === "search" || Boolean(userId)');
    source = replaceOnce(source, 'const userId = target ?? account?.id ?? apiUserId;',
        'const userId = view === "search" ? null : target ?? account?.id ?? apiUserId;');
    for (const token of [
        'host("web.fetchText", { url: `${origin2}/users/${requireId(userId)}`',
        'host("web.fetchText", { url: `${origin2}/users/${userId}/${profileMode}`',
        'host("web.fetchJson", { url: `${origin2}/users/${userId}/extra-pages/top_ranks',
        'host("web.fetchJson", { url: `${origin2}/users/${userId}/scores/best',
    ]) source = replaceOnce(source, token, token.replace('host(', 'publicRead('));
    // A rejection of an anonymous request says nothing about the user's session.
    source = replaceOnce(source, [
        '        if (error.message === "web-http-401" && account) {',
        '          account = null;',
        '          profileCache = null;',
        '          lists.clear();',
        '          throw new Error("osu-session-expired");',
        '        }', '',
    ].join('\n'), '');
    source = replaceOnce(source, 'await host("web.open");', 'generation++;\n      await host("web.open", { deferSessionSave: true });');
    source = replaceOnce(source, 'async sessionState() {', 'async sessionState(options) {');
    source = replaceOnce(source, 'return host("web.state");', 'return host("web.state", { checkSaved: options?.checkSaved === true });');
    source = replaceOnce(source, 'return provider.sessionState();', 'return provider.sessionState(input);');
    source = replaceOnce(source, 'async function identify() {', 'async function identify() {\n    const serial = generation;');
    source = replaceOnce(source, 'const next = currentAccount(await host("web.fetchText", { url: origin2 + "/" }));', [
        'if (serial !== generation) throw new Error("web-session-cancelled");',
        '    const next = currentAccount(await host("web.fetchText", { url: origin2 + "/" }));',
        '    if (!next && (await host("web.state")).credentialsError) throw new Error("web-credentials-unavailable");',
        '    if (serial !== generation) throw new Error("web-session-cancelled");',
    ].join('\n'));
    source = replaceOnce(source, 'username: account.username } : null;', 'username: account.username, mode: account.playmode } : null;');
    source = replaceOnce(source, [
        '      const mode = user ? await preferredMode(user.id) : null;',
        '      if (user) await host("web.close");',
        '      return { ...await host("web.state"), connected: Boolean(user), mode };',
    ].join('\n'), [
        '      if (user && (await host("web.state")).loginOpen) await host("web.close", { saveSession: true });',
        '      const mode = modes.includes(user?.mode) ? user.mode : user ? await preferredMode(user.id).catch(() => null) : null;',
        '      return { ...await host("web.state"), connected: Boolean(user), userId: user?.id, mode };',
    ].join('\n'));
    extend('avatarUrl: user.avatar_url,', '\n    ...profileFacts(user),');
    extend('beatmapsetId: requireId(set.id),', '\n    ...chartFacts(set, map, score),');
    extend('beatmapsetId: apiId(map.beatmapset_id),', '\n    ...chartFacts(map, map, score, mode),');
    extend('beatmapId: String(map.id),\n    title: set.title,', '\n    ...chartFacts(set, map),');
    extend('difficultyCount: ratings.length,', '\n    ...setFacts(set),');
    source = replaceOnce(source, 'downloadable: !set.download_disabled', 'downloadable: !(set.availability?.download_disabled ?? set.download_disabled)');
    source = replaceOnce(source, 'isOwnProfile: Boolean(account) && result.userId === account.id',
        'isOwnProfile: result.userId === api2.state().userId');
    extend('const request = downloadRequest(input.source ?? "official", setId);', '\n      request.redownload = input.redownload === true;');
    extend('const items = validate(input.items, input.source);', '\n      if (input.redownload) for (const item of items) item.redownload = true;');
    // Keeping completed siblings is important when retrying several failures one at a time.
    extend('function createDownloadQueue(provider2, { bpPageSize = () => 100 } = {}) {', '\n  let completion = 0;');
    extend('if (job.phase === "done") job.importedCount = hostState.importedCount;', '\n          if (job.phase === "done") completion++;');
    extend('total: jobs.size,', '\n      completion,');
    source = replaceOnce(source, 'entries: rows.slice(offset, offset + 20)',
        'entries: rows.slice(offset, offset + (input.window === true ? 60 : 20))');
    source = replaceOnce(source, '    enqueue(input) {', [
        '    retry({ id, source }) {',
        '      downloadRequest(source, "1");',
        '      const job = jobs.get(requireId(id));',
        '      if (!job || !["error", "cancelled"].includes(job.phase)) throw new Error("该任务已更新，请刷新队列");',
        '      jobs.set(job.beatmapsetId, { beatmapsetId: job.beatmapsetId, title: job.title,',
        '        source, redownload: true, phase: "pending" });',
        '      collectionError = null;',
        '      void drain();',
        '      return snapshot();',
        '    },',
        '    enqueue(input) {',
    ].join('\n'));
    return source + '\n' + helpers + '\n';
}

export function upgradeBackground(source) {
    // Native pages record the resolved local identity of each score, including multi-audio sets.
    const from = source.indexOf('          const sets = ');
    const to = source.indexOf('          key = nextKey;', from);
    if (from < 0 || to < 0) throw new Error('Unknown osu! playback matching implementation');
    return source.slice(0, from) + [
        '          for (const row of snapshot.rows) {',
        '            if (row.trackId && !tracks.has(row.trackId)) tracks.set(row.trackId, row.text);',
        '          }', '',
    ].join('\n') + source.slice(to);
}
