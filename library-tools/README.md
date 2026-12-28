# 曲库工具与播放控制

这个示例提供十个命令。先在 SDK 根目录运行下面的命令。离线预览使用两首示例曲目、一个播客和一个网络电台，所有改动只在本次预览中生效。

```sh
node sdk.mjs check library-tools
node sdk.mjs preview library-tools --command inspect
node sdk.mjs preview library-tools --command organize
node sdk.mjs preview library-tools --command listening
node sdk.mjs preview library-tools --command sound
node sdk.mjs preview library-tools --command broadcasts
node sdk.mjs preview library-tools --command upcoming
node sdk.mjs preview library-tools --command search --input '"Light"'
node sdk.mjs preview library-tools --command match --input '{"text":"First Light - Echo Workshop"}'
node sdk.mjs preview library-tools --command save-queue --input '"My queue"'
node sdk.mjs preview library-tools --command preview-genre --input '{"id":"demo-1","genre":"Jazz"}'
```

以上 JSON 引号适用于 Bash 和 PowerShell 7.3 及以上。用 `node sdk.mjs init my-tools --template library-tools` 建立可编辑工程。新工程的入口和类型声明在 `content/` 下。把上面示例命令的 `library-tools` 路径换成 `my-tools` 就能检查生成的项目。

在已安装的桌面版上执行 `echo-gpui --workshop check my-tools` 和 `echo-gpui --workshop test my-tools inspect`。`inspect` 只读取当前宿主的能力和状态。输入实际曲库 ID 后，`preview-genre` 只返回差异。`match` 只有在传入 `saveAs` 且每行都唯一命中时才会创建歌单。`save-queue` 会创建新歌单。

## 先检查能力

导出包中的 `API-INDEX.md` 标明每个命令适用的环境。离线预览支持歌词偏移、逐行 LRC 和纯文本编辑、书签与片段操作、歌单编辑与恢复，以及模拟输出设备切换。TTML、逐字解析、音频渲染和真实文件操作需使用桌面宿主。文件选择与原生确认在预览中按用户取消处理。

`node sdk.mjs capabilities` 显示 SDK 支持的名称。`await context.describe()` 返回所连接宿主实际支持的命令、事件和上限。将必需项放进清单的 `gpui.requires.commands` 或 `gpui.requires.events`。可选功能在运行时检查。`context` 是传给 `activate` 的对象，下文例子从它取出相应模块。

```js
const { library, playback, queue } = context
const host = await context.describe()
if (host.commands.includes('library.search')) {
    const hits = await library.search('夜', { limit: 5 })
    const first = hits.tracks.entries.find(track => track.playable)
    if (first) await queue.playNextTrack(first.id)
}
```

## 评分、备注与歌单整理

`organize` 只读本机收件箱、待复核问题数和备份状态。示例只显示有没有备注，不输出备注正文。`environment()` 返回当前系统、网络与隐私策略、独立 Core 连接状态和功能开关。先检查 `localReview` 再使用本机整理接口。运行中的策略变化可用 `onPolicyChanged` 订阅。

```js
const {library} = context
const {items} = await library.inbox()
const ids = items.map(item => item.id)
const reviews = ids.length ? await library.trackReviews(ids) : []
// 用户提交备注时带回原别名，避免把它清空。
async function saveNote(review, note) {
    await library.setTrackNote(review.id, {alias: review.alias, note})
}
```

- `trackReviews`、`setTrackRatings`、`archiveInbox` 和 `tags.addTracks` 每批 1–256 个本机曲目 ID。读取按输入顺序返回，跳过不存在的曲目。评分为 1–5 星，传 `null` 清除。别名最多 120 字，备注最多 512 字。两项均为空时删除备注。归档只移出收件箱。
- `inbox`、`notes`、`changes`、`versionGroups`、`tags.colors` 从第 1 页开始，每页最多 40 项，按 `hasNext` 翻页。变动详情可能含本机路径。`tags.setColor(id, 0x4477aa)` 设置颜色，传 0 清除。标签合并需在页面动作内调用 `tags.merge(id, targetName)`。
- 曲目链接按播放顺序保存。新建时用 `editLinkedTracks([], ids)`，2–100 首不同的可播放曲目。编辑前从 `linkedTracks(id)` 读取原顺序，将原 ID 数组传作第一个参数。第二个参数传空数组解除链接。
- `comparePlaylists(left, right)` 返回每首曲目的归属。重复项用 `playlistDuplicates(id)` 的条目 ID 区分。调用 `reorderPlaylistItems(id, selected, destination, before)` 排序时，从 `playlistItems` 取条目 ID，最多选择 50 项。`pinPlaylist` 设置置顶，`shufflePlaylist` 开始随机播放，歌单顺序保留。
- 页面动作可提交 `deduplicatePlaylist(id, itemIds)`，每首歌保留首次出现的条目。恢复前读取 `playlistRevisions(id)`，把目标版本和最新版本的 ID 传给 `restorePlaylistRevision(id, revision, latest)`。从目标版本起撤销，列表已变化时重新读取。

## 听歌统计与续播

`listening` 使用 `history.streak()`、`clock()` 和 `review({range:'Week'})` 统计连续收听天数、最活跃小时与本周播放。时钟的 24 个数值是每个小时内的收听分钟数。`history.search` 查找听过的内容，`preferences` 读取筛选偏好。`history.onChanged` 发出修订号，收到后再更新可见页。

```js
const {history} = context
const query = {range:'Week', allSources:true}
const review = await history.review(query)
const selected = {kind:'topTracks'}
const filter = {...query, snapshot:review.snapshot}
const {tracks} = await history.tracks(selected, filter)
// 用户选择追加到队列时执行。
if (tracks.length) await history.playSelection(selected, filter, 'append')
```

选区还支持 `activity`、`format`、`quality`。把日期或统计项的 `label` 放在 `value` 中。播放方式有 `play`、`append` 和 `playNext`。重播单条记录时将原筛选、页码和快照传给 `history.replay(row.id, query)`。找不到该行时刷新历史。专辑和歌单用 `library.collectionResume(kind, id)` 查最近的曲目及条目标识。`home.resume(id, seconds)` 恢复首页续播队列。`queue.replaceWithHistory(queueId)` 和 `replaceWithSample(queueId)` 替换队列，先取最新 `queueId`。

## 曲库检查、备份与导出

`folderSettings()` 列出文件夹和监控状态。用 `folderHealth({root, filter:'Lyrics'})` 查看缺词歌曲，后续页传回 `cursor`。筛选也支持 `All`、`Metadata`、`Bpm`。首次查询默认计算数量。根据需要读取 `lastScan`、`getFolderWatch`、`getScanLoudness`、`albumGrouping`、`artistCreditRules` 或订阅 `onWatchChanged`。文件标签被外部工具修改后用 `metadata.reload(id)` 重新读取。

`issues({state:'pending'})` 返回待处理条目和三种状态的数量。下一页传 `after:{kind, id}`。将原条目传给 `reviewIssue(issue, 'ignored')` 或 `'done'`，也可恢复为 `'pending'`。证据或状态过期时重新读取。未检查过的曲库会返回 `initialized:false`。在页面动作中调用 `checkIssues()` 执行首次检查或增量检查，`checkIssues(true)` 强制完整检查。

下列操作由用户在插件页面发起。文件选择或确认被取消时保留原状态。离线预览模拟取消，不接触真实文件。

| 场景 | 方法与返回值 |
| --- | --- |
| 文件夹与扫描 | `files.importFolder()` 和 `library.rescanFolder(root)` 返回扫描摘要或 `null`。仅接受已登记的扫描根目录。`setFolderWatch` 和 `setScanLoudness` 返回是否确认 |
| 备份 | 先读 `library.backupStatus()`、`playlistBackups()`。用 `backup()` 立即备份，`setAutomaticBackup` 和 `setPlaylistBackup` 设置自动备份 |
| 批量导出 | `files.exportFolderLyrics(root, {translation:true, romanization:true})` 导出歌词。`files.exportPortablePlaylist(id, {format:'Original', cover:true})` 在所选目录新建文件夹，包含 M3U8 和音频。还支持 Mp3、Flac、Wav 和 Ogg。返回成功、跳过和失败数量，取消返回 `null` |
| 历史记录 | `files.exportHistory(query, 'Review')` 导出 Markdown，检查 `saved`。`history.maintain('prune')` 清理失效记录，`'clear'` 会删除所选曲库的全部历史，确认后无法撤销 |

## 音频处理与电平

`sound` 只读取处理参数和设备数量。使用 `audio.output.getProcessing()` 查看响度、重采样和抖动，`audio.output.history()` 读取设备统计和输出事件。按字段更新避免覆盖其他选项。目标响度使用十分之一 LUFS，例如 −18 LUFS 传 `-180`。用 `setSrcRate('family4x')` 启用相应档位，传 `null` 关闭重采样。

```js
const {audio} = context
const stop = audio.output.onProcessingChanged(settings => {
    console.log(settings.gainOptions.targetTenthsLufs / 10)
})
// 在本次页面或组件结束时调用 stop()。
```

`audio.dsp.getEqualizer()` 和 `editEqualizer` 管理预设、前级和频段，频段从 0 计数。`getControls` 和 `setControl` 管理余量、限幅、声道和旁路。用 `scenes()` 查看听音方案，`applyScene(id, false)` 临时切换，第二个参数为 `true` 时绑定设备。保存或删除方案、重启音频引擎及启动人声分离均需页面确认。启动前检查 `audio.getVocalSeparation()` 和当前曲目的 `sequence`，需要下载模型时另有提示。

查看 `environment()` 的 `dsp`、`proDsp` 和 `laboratory` 标志。实验室单独检查授权。人声分离状态中的 `supported` 表示平台支持，`authorized` 表示已授权，`available` 表示当前曲目也满足条件。未授权时不会检查曲目和本地模型，界面只需显示授权状态。宿主在确认后再次检查曲目、模型和网络策略。

`audio.getLevels()`、`audio.dsp.getDynamics(processor)` 在没有可用采样时可能返回 `null`。`audio.onLevels` 和 `audio.dsp.onChanged` 用于更新电平或刷新设置，卸载时调用订阅返回的函数。离线预览只模拟控制值。

## 播客与网络电台

`broadcasts` 可查看订阅数、最近未听完的单集、收藏电台和当前节目。它只读取本机已有信息。使用真实目录时，先让用户选择搜索结果，再订阅或保存。

```js
const { podcasts, radio, media } = context
const [directory] = await podcasts.directories()
const results = directory ? await podcasts.search(directory, 'Studio') : []
const stations = await radio.search({ tag: 'jazz', page: 1, order: 'played' })

// 用户选中节目后调用。省略 episodeId 时优先续播未听完的单集。
async function listen(hit) {
    const feed = await podcasts.subscribe(hit.feedUrl)
    const episode = await podcasts.next(feed.id)
    if (episode) await podcasts.play(feed.id, { episodeId: episode.id })
}

async function tune(hit) {
    const station = await radio.add(hit.url, { name: hit.name })
    await radio.edit(station.id, { action: 'favorite', favorite: true })
    await radio.play(station.id)
}

const stop = media.onBroadcastChanged(info => {
    const label = info?.nowPlaying ?? info?.title ?? ''
    // 将 label 写入插件页面的显示状态。
})
// 页面关闭或插件停用时调用 stop()
```

- `podcasts.directories()` 只列出其他已启用插件提供的目录。没有目录时仍可按用户提供的 RSS 地址订阅。搜索词最多 128 个字符，结果最多 12 条。目录搜索、订阅、刷新和电台目录查询遵守宿主的离线与隐私设置。
- `podcasts.list()` 列出订阅，`get(feedId)` 读取简介，`refresh(feedId)` 刷新。用 `episodes(feedId, { page: 1, search: '', filter: 'inProgress' })` 按标题、进度翻页，每页 40 条。筛选还可选 `all`、`played`、`unplayed`。`latest({filter,limit})` 可跨节目获取 1–40 条。单集详情用 `episode(id)`。时长和进度单位为秒，未知时长为 `null`。`markPlayed(id, false)` 重置已播标记和进度。`play(feedId, {restart:true})` 从头播放。
- `radio.search` 可按名称、国家代码、语言、标签组合搜索。页码从 1 开始，排序支持 `played`、`loved`、`rising` 和 `live`。用 `radio.list({favoritesOnly:true,search:'Jazz'})` 过滤已保存电台。重复保存相同地址会返回原条目。重命名用 `radio.edit(id, {action:'rename',name:'Morning'})`。根据 `radio.get(id).streams` 返回的备选线路索引调用 `radio.play(id, index)`，或用 `radio.edit(id, {action:'defaultStream',index})` 修改默认线路，传 `null` 恢复主线路。
- `radio.history({stationId,limit:20})` 最多取 100 条，`playedAt` 是 Unix 秒，未收到曲名时 `title` 可为 `null`。`media.getBroadcast()` 返回当前节目和实时曲名，普通音乐返回 `null`。用 `media.onBroadcastChanged`、`radio.onChanged`、`podcasts.onChanged` 和 `podcasts.onDirectoriesChanged` 订阅变化。首帧给出当前值，后续事件可以合并。
- 已保存的节目和电台通过 ID 操作。目录结果可提供公开地址。原生页面动作中可调用 `podcasts.unsubscribe(feedId)` 或 `radio.remove(id)`，取消确认返回 `false`。取消订阅会删除对应单集和进度。`files.importStations()` 读取用户选择的文件，合并后返回 `{total}`，取消返回 `null`。`files.exportStations('Stations.m3u8')` 支持 M3U 和 M3U8，取消时 `saved` 为 `false`。导出文件包含实际播放地址，分享前请检查私有链接。

## 播放设置与智能电台

`upcoming` 用队列版本读取接下来最多三首歌，显示待播时长、音量和下一首是否可反馈。智能电台从曲库推荐歌曲，网络电台通过 `radio` 管理直播流。

```js
const { playback, queue } = context
const stats = await queue.getStats()
const next = await queue.getUpcoming({ queueId: stats.queueId })
const radio = await playback.getSmartRadio()

// 用户点按后，传回展示该候选时拿到的两个字符串标识。
async function rate(keep) {
    if (radio.candidate) await playback.radioFeedback(radio.candidate, keep)
}

async function changeFade(fadeMs) {
    const settings = await playback.getBehavior()
    await playback.setBehavior({ ...settings, fadeEnabled: true, fadeMs })
}
```

- `queue.getStats()` 只统计当前队列。已知时长 `duration` 和 `waitingDuration` 为秒，未知时长条数单列在 `unknownDuration` 和 `waitingUnknownDuration`。后续分页看 `hasMore`。队列项带从 0 开始的 `index`、`inserted`、`banned`、`linked` 和 `played`。旧 Core 可能无法提供后两项。`queue.getLastEdit()` 读取最近一次编辑结果或 `null`，最多返回 256 个行号。`getUpcoming({queueId,sequence})` 遇到换歌或队列变化时应重新读取。
- `playback.getSmartRadio()` 返回规则、补歌状态和候选。没有可反馈歌曲时 `candidate` 为 `null`。候选过期后刷新页面，让用户重新选择。`setRadioRules({...radio.rules,mode:'Night'})` 完整替换规则，曲目、艺人、专辑间隔分别用 `track`、`artist`、`album` 的 `enabled` 和 `window` 表示，窗口范围为 1–100 首。切换规则会重新生成待播推荐。`reduceRadioFrequency('Artist', name)` 降低匹配频率，也支持 `Album`、`Genre`。单曲屏蔽使用 `library.getPlaybackBan(id)` 和 `library.setPlaybackBan(id, true)`。
- `setBehavior` 传完整设置，淡入淡出时间为 1–5000 毫秒。`getRhythm()` 读取当前生效的节奏选项。修改需要 ECHO Pro，先检查 `available`。启用击打音后用 `setRhythm('volume', 30)` 调整音量，范围为 1–100。`getHighlights()` 返回高光秒数，`getTransition()` 返回过渡状态、限制和计划，计划使用毫秒。
- `playback.getVolume()` 返回软件增益、百分比、分贝和音量限制。`setSoftwareVolume({gain:0.1})` 与 `setSoftwareVolume({db:-20})` 等价，按现有音量限制生效。增益范围 0–1，分贝范围 −120–0，静音时读取的 `db` 为 `null`。`setVolumePreference('keyboardStep', 3)` 设置 1–10 的键盘步长。用 `audio.output.getVolumePolicy(id)` 和 `setVolumePolicy(id, null)` 读取或清除设备音量记忆覆盖，`setDefaultDeviceFallback(true)` 允许设备不可用时回退。
- `playback` 提供 `onBehaviorChanged`、`onRhythmChanged`、`onVolumeChanged`、`onTransitionChanged`、`onHighlightsChanged`、`onSmartRadioChanged`。每个回调与对应的查询返回同样的结构。独立 Core 支持上述查询和控制，原生对话框与这些事件订阅由桌面插件使用。

## 曲库与历史

| 目标 | 方法与注意事项 |
| --- | --- |
| 综合搜索 | `library.search(query, {source, limit})` 按歌曲、专辑、艺人、歌单返回 `entries` 和 `hasNext`。每组默认 6 条，范围 1–16，查询词最多 1024 个 UTF-8 字节。继续浏览用 `tracks`、`albums`、`artists`、`playlists` 分页 |
| 文件夹 | `searchNavigation`、`searchFolders` 获取目录，`folderRoots`、`folderChildren`、`folderSummary` 读取树和统计。`folderTracks(path, {recursive:true})` 递归浏览 |
| 按查询播放 | `library.randomTrack({search,currentId})` 随机选曲，空结果为 `null`。`playQuery(query, trackId?)` 从匹配项播放，指定曲目必须在结果内。`queueQuery(query)` 追加，支持 `Songs` 和 `Liked` |
| 歌曲资料 | `songProfile`、`trackSkipStats`、`trackVersions`、`linkedTracks` 返回署名、收听和录音信息 |
| 整理 | `hiddenContent`、`setTracksHidden`、`setAlbumHidden` 管理隐藏内容。`setTracksVocal(ids, verdict)` 接受 `Vocal`、`Instrumental` 或 `null`。批量曲目 ID 最多 256 个 |
| 专辑 | `compareAlbums(first, second, {page})` 对比版本。`editAlbumVersions` 支持加入、移除、分组和主版本选择。`albumTags`、`editAlbumTag` 管理个人标签 |
| 历史 | `history.week()`、`history.rank('tracks')`、`history.rank('artists')`、`history.rank('albums')`。翻页时传回上一页的 `snapshot` |

`editAlbumTag` 中的 `tag` 和 `old` 都是标签名。重命名或删除标签会影响所有已分配该标签的条目。只想从当前专辑移除标签时用 `{action:'assign', tag:name, assigned:false}`。

## 歌单与队列

- 先调用 `library.previewTextPlaylist(text)`。保留每行的 `track` 和候选的 `identity`。有更多候选时调用 `library.textRecordings(row.track, last.id)`。用 `createTextPlaylist(title, [[track, identity]], groupId?)` 提交选择。示例会把有歧义的曲目交还用户选择。
- `library.inspectPlaylist(id, cursor)` 分页列出未匹配、丢失、重复和可升级项。把返回的 `next` 传给下一次调用，直到它为 `null`。`matchPlaylist` 尝试自动匹配，`repairPlaylist` 按检查结果中的条目标识替换、移除或升级。恢复用 `playlistRecovery` 和 `restorePlaylistRecovery`。`setPlaylistSort(id, null)` 清除自定义排序，`migratePlaylist` 将旧库歌单导入本机。
- `queue.getState()` 返回 `queueId`、位置、总数及可否撤销。`queue.get({queueId,offset,limit})` 每次最多读 256 条。`position` 从 1 开始，0 表示没有当前项。`offset`、`index` 和 `indices` 从 0 开始。同一首歌多次出现时用 `occurrenceId` 区分。队列已变化时重新读取，避免对新队列重放旧索引。
- `queue.insertAt` 指定插入点，`insertFirst` 优先插入，`playFrom` 和 `playInterlude` 接受起播秒数。`playSelection` 和 `queueInterludes` 的索引必须严格递增且无重复。`setRemoveAfterPlay` 的结果可以从队列项的 `removeAfterPlay` 读回。`moveTo`、`moveAfterCurrent`、`remove`、`reorder`、`clearUpcoming`、`undo` 均通过宿主编辑。
- `queue.saved.restore` 恢复快照，`queue.saved.resume` 恢复并播放。`queue.createPlaylist(queueId, title)` 保存当前队列。`recommendationContext`、`prepareNext`、`cancelPrepared` 用于本机推荐预排，每次 1–3 首。提交前重新检查身份和返回的 `committed`，尊重用户手动排入的歌曲。

## 播放控制与订阅

```js
const { playback } = context
const state = await playback.getPreferences()
await playback.setPreference('avoidInstrumental', true)
const previous = await playback.getPlaylistRule(playlistId)
await playback.setPlaylistRule(playlistId, { ...previous, transition: 'Gapless' })
// 恢复原来的完整规则，null 表示继承全局设置
await playback.setPlaylistRule(playlistId, previous)
await playback.setPreference('avoidInstrumental', state.avoidInstrumental)
```

`setPreference` 每次改一项。`avoidRecent` 为 0–100，`shuffleRule` 支持 `Complete`、`AllowRepeats`、`AvoidRecent`、`AvoidRecent100`。切换 `gapless` 会关闭自动混音。`automixVersion` 为 `classic` 或 `alpha`，`automixStatus` 只读。歌单规则整体替换，省略项恢复继承。

通过 `playback.getCurrentTrack()` 获取 `sequence`，再调用 `pauseTrack`、`resumeTrack`、`restartTrack`、`seekTrackBy`、`jumpHighlight` 或 `toggleReverse`。换曲后收到 `track-changed` 就结束本次操作。`adjustVolume(delta)` 接受 -100 到 100 的整数。`getStopPlan`、`setStopPlan`、`queue.toggleStop` 控制停止位置。停止计划使用 `null` 清除，曲终定时使用 `sleepTimer.afterTrack`。

```js
const loop = await context.playback.getSegmentLoop()
if (loop.available && loop.trackInstance) {
    const apply = edit => context.playback.editSegmentLoop(loop.trackInstance, edit)
    await apply({ action: 'move', point: 'Start', seconds: 10 })
    await apply({ action: 'move', point: 'End', seconds: 18 })
    await apply({ action: 'saveSkip' })
}
```

循环标记和 `saveIntro` 使用秒，`skips` 中的 `start_ms` 和 `end_ms` 使用毫秒。仅本机录音可以保存跳过段，每首最多 16 段，每段至少 0.5 秒且不能重叠。`toggleSkips` 临时切换，`removeSkip` 需要完整的 `span`。上述示例会保存跳过段，适合由用户主动触发。

`playback.onSpeedChanged`、`onSegmentLoopChanged`、`onStopPlanChanged`、`onPreferencesChanged`、`library.onPlaylistsChanged` 提供初始快照和后续更新。`lyrics`、`metadata`、`covers` 的 `onProvidersChanged` 以及 `sources.onChanged`、`commands.onChanged` 提供 `revision`，收到时重新读取列表。每次订阅都返回取消函数，页面退出或插件停止时调用。

## 文件、标签与原生操作

```js
context.pages.registerAction('edit-genre', async ({ fields }) => {
    const { metadata, ui } = context
    const current = await metadata.read(fields.trackId)
    const patch = { tags: [['Genre', [fields.genre]]] }
    const diff = await metadata.preview(current.id, current.revision, patch)
    if (!diff.fields.length) return
    const saved = await metadata.write(current.id, current.revision, patch)
    if (saved) await ui.notify(saved.queued ? '已排队写入' : '标签已更新')
})
```

`metadata.read` 按本机歌曲 ID 读标签，`pictures` 列出内嵌图片并可按索引取缩略图。写入展示原生确认框。取消时返回 `null`。收到 `tags-changed` 后重新读取并让用户核对差异。用 `metadata.undo(saved.batch)` 请求撤销最近一批修改。`artwork.playlist` 读取歌单封面，`artwork.paletteFor` 从指定对象取色。

在用户触发的原生页面动作里调用下列接口。普通后台命令不会弹出对话框。

| 接口 | 约束 |
| --- | --- |
| `files.importText`、`exportText` | UTF-8，最多 256 KiB。支持 txt、csv、lrc、ttml、srt、vtt、m3u、m3u8、pls。导入取消返回 `null`，导出取消返回 `{saved:false}` |
| `files.importPlaylist`、`exportPlaylist`、`exportLikedTracks` | 本机曲库。导出可选 JSON、文本、Markdown、M3U、M3U8、CSV、PLS、XSPF、WPL，保存位置由用户选择 |
| `files.addPlaylistAudio`、`setPlaylistCover`、`clearPlaylistCover` | 本机曲库。追加音频限手动歌单，清除自定义封面需要确认 |
| `ui.copyText`、`ui.notify`、`ui.confirm`、`ui.openSourceLink` | 写剪贴板、通知、确认和在系统浏览器中打开 HTTP(S) 链接 |
| `workspace.navigate` | 跳转到原生页面。例如 `{kind:'library', category:'Albums', search:'Jazz'}`、`{kind:'track', id}`、`'queue'` |

## 插件协作和运行环境

```js
const { sources, metadata } = context
const provider = (await sources.list()).find(item => item.capabilities?.detail)
if (provider) {
    const items = await sources.browse(provider)
    const album = items.collections.find(item => item.kind === 'album')
    if (album) {
        const detail = await sources.detail(provider, 'album', album.id)
        const artist = detail.artists?.[0]
        if (artist) await sources.artistAlbums(provider, artist.id, { page: 1, pageSize: 12 })
    }
}
const [tags] = await metadata.providers()
if (tags) await metadata.search(tags, { title: 'First Light', artist: 'Echo Workshop' })
```

- `sources.detail`、`artistAlbums`、`albumShelf` 和 `getTrackLike` 通过提供方的公开接口查询。检查 `source.capabilities`，跨插件只能读取收藏状态。歌单分页上限读取 `maxSourcePageSize` 与 `maxCollectionPlaybackPages`。账号与解析留在提供方。
- `metadata.providers/search` 和 `covers.providers/search` 选择其他已启用插件的候选。提供方可能在查询中途停用，失败后重新读取列表。避免让多个插件互相等待。
- `audio.dsp.listModules`、`getModule`、`setModule` 受 Pro 权限限制。写入支持 `channelMatrix` 和 `workshopAudioEffect`，后者随插件停止释放。独立控制器仅可写声道矩阵。实际处理状态可查询 `audio.getSignalPath()`。
- 离线预览使用内存数据，文件选择和确认模拟取消。跨进程、真实标签写入、音频及设备状态请在目标宿主检查。独立应用使用 `client.describe()` 检查支持项，订阅目录使用 `watchDiscovery()`，系统对话框需在桌面插件中调用。
