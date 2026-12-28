# 原版 ECHO API 2 在 GPUI 中的扩展

[TypeScript 接口](echo-workshop.d.ts)覆盖原版包接入 GPUI 原生面板、网页登录和谱面下载时使用的能力。通过 `echo.host.getCapabilities()` 检查当前宿主和已授权能力。权限、下载目录选择与文件保存继续沿用工坊授权流程。

| 接口 | 清单授权 |
| --- | --- |
| `echo.host.environment`、`onPolicyChanged`、`echo.audio.getVocalSeparation` | `playback:read`。停用人声分离需 `playback:control` |
| `echo.library.trackReviews`、`notes`、`inbox`、`tags.colors`、`versionGroups`、`playlistDuplicates`、`playlistRevisions`、`comparePlaylists`、`issues`、`onWatchChanged` | `library:read`。读取 `changes`、`folderSettings`、`lastScan`、`getFolderWatch` 和 `folderHealth` 还需 `library:path` |
| `echo.library.setTrackRatings`、`setTrackNote`、`tags.addTracks`、`tags.setColor`、`archiveInbox`、`reviewIssue` | `library:personal-write` |
| `echo.library.editLinkedTracks`、`pinPlaylist`、`reorderPlaylistItems`、`echo.metadata.reload` | `library:control` |
| `echo.history.search`、`streak`、`clock`、`preferences`、`onChanged` | `home:read`。读取 `tracks` 与 `echo.library.collectionResume` 还需 `library:read` |
| `echo.history.playSelection`、`echo.home.resume`、`echo.queue.replaceWithHistory` | `home:read`、`library:read` 和 `queue:control`。随机播放歌单与样本队列只需后两项 |
| `echo.audio.getLevels` 和 `onLevels` | `audio:spectrum` |
| `echo.audio.output.getProcessing`、`history`、`onProcessingChanged` | `audio:output-read`。使用 `setProcessing` 和 `setSrcRate` 还需 `audio:output-write` |
| `echo.audio.dsp.getEqualizer`、`getControls`、`getDynamics`、`scenes`、`onChanged` | `audio:dsp-read`。使用 `editEqualizer`、`setControl` 和 `applyScene` 还需 `audio:dsp-write`，宿主继续检查功能授权 |
| `echo.network.request`、`cancel` | `network:request` + 外层清单 `networkHosts`，支持 GET、HEAD、POST，使用 Range 或图片 Accept 请求二进制 |
| 可信入口 `context.hostInvoke("web.*")`、`"mediaImport.*"` | `system:full`、`fs:plugin`、`network:request`；下载端口由可信入口声明 |
| `echo.storage.isSecure/get/set/remove` | `fs:plugin`；`remoteModels.credentialKeys`、资料提供器的 `activationStorageKey` 和可信入口的 `credentials.keys` 交给系统凭据存储 |
| `echo.files.export` | `fs:export`；PNG 和 JSON 上限 32 MiB，由用户在系统对话框选择保存位置 |
| `scanInputExtensions` 与可信入口 `prepareScanInputs` | `library:scan-preprocess`、`system:full` 和 `background:run`；为 ECHO 本地目录扫描准备受支持的输入文件 |
| `echo.presence.steam` | `presence:control` 和用户的 Steam 状态设置；停用插件清除它持有的状态 |
| `echo.events.on("playback:status")`、播放与队列操作 | `playback:read`、`playback:control`、`queue:control` 分别授权 |
| `echo.media.getBroadcast`、`echo.playback.getBehavior/getVolume/getRhythm/getHighlights/getTransition/getSmartRadio` 和对应变更事件 | `playback:read` |
| `echo.playback.setSoftwareVolume` | `playback:control` |
| `echo.playback.setBehavior/setRhythm/setVolumePreference/setRadioRules/radioFeedback/reduceRadioFrequency` | `playback:control` 和 `library:personal-write` |
| `echo.podcasts.list/get/episodes/latest/episode/next`、`echo.radio.list/get/history`、两者的 `onChanged` 和 `echo.library.getPlaybackBan` | `library:read`。使用已保存的广播目录，地址由宿主管理 |
| `echo.podcasts.markPlayed`、`echo.library.setPlaybackBan` | `library:personal-write` |
| `echo.queue.getStats/getUpcoming/getLastEdit` | `queue:read` |
| `echo.playback.getPreferences`、`getPlaylistRule`、`onPreferencesChanged`、`onSpeedChanged`、`onSegmentLoopChanged`、`onStopPlanChanged` | `playback:read` |
| `echo.playback.setPreference`、`setPlaylistRule`、`editSegmentLoop` 的 `saveSkip`、`saveIntro` 和 `removeSkip` | `playback:control` 和 `library:personal-write`。持久化跳过操作可检查 `playback:editSkips` |
| `echo.library.search`、`previewTextPlaylist`、`inspectPlaylist`、`onPlaylistsChanged` | `library:read`。目录与导航搜索还需 `library:path` |
| `echo.library.playQuery(query, trackId?)` | `library:read` 和 `queue:control`。使用 `getTracks` 的筛选与排序，忽略传入的页码。按需分页，随机排序和结果之外的指定曲目会报错 |
| `echo.library.createTextPlaylist`、`matchPlaylist`、`repairPlaylist`、`setPlaylistSort`、`migratePlaylist`、`editAlbumVersions` | `library:control` |
| `echo.library.setTracksHidden`、`setAlbumHidden`、`setTracksVocal`、`editAlbumTag` | `library:personal-write` |
| `echo.history.week`、`echo.history.rank` | `home:read`。`echo.library.songProfile` 还需要 `library:read` |
| `echo.lyrics.providers.list`、`echo.metadata.providers.list`、`echo.covers.providers.list` 及对应的 `onChanged` | 分别需要 `lyrics:read`、`metadata:read`、`covers:read` |
| `echo.audio.output.getSignalPath()` 和 `onSignalPathChanged()` | `audio:output-read` |
| `echo.library.getArtistArtwork()`、`getTrackVersions()`、`getLinkedTracks()` | `library:read`；读取本机曲库 |
| 本地中继音频和封面 | `sources:relay`、`sources:direct`、`sources:provide` 和 `system:full` |
| 播放插件自己的歌单 | `sources:provide`、`playback:control` |
| 离线脚本求值 | `system:full`、`network:request`，脚本来源域名列入 `networkHosts` |
| 插件后台运行 | `background:run` 加可信入口，或声明 `agent:runtime` 和 `contributes.agents`；启用插件后随应用恢复 |
| `echo.home.getHistory/getStats` | `home:read`；本机听歌历史和有界统计，返回展示字段 |
| `echo.queue.recommendationContext/prepareNext/cancelPrepared` | `queue:read`；准备和取消另需 `queue:control`，每次最多 3 首 |
| 歌曲菜单和底栏 | `contributes.trackContextMenus` 和 `contributes.playerBarActions` 引用已注册的命令，歌曲菜单支持单曲选择 |

## 本地扫描预处理

在内层 API 2 清单的 `scanInputExtensions` 声明 1–8 个小写扩展名，格式如 `["ncm"]`。可信入口导出 `prepareScanInputs({ paths }, signal)`。ECHO 在添加本地音乐文件夹、重新扫描及目录变更扫描时，按批传入符合扩展名和扫描忽略规则的普通文件路径。插件可在源文件旁生成 ECHO 可识别的音频，并返回 `{ outputs, failed }`。`outputs` 填写成功生成的绝对路径，`failed` 是当前批次的失败数。插件按 `signal` 停止写入。宿主随后沿用普通音频索引流程。相同扩展名由一个已启用插件处理。

## 信号路径和本机曲库详情

这组接口是 GPUI 的 API 2 兼容扩展。通过 `echo.host.getCapabilities()` 确认可用性。信号路径和订阅分别对应 `audio:output:getSignalPath`、`audio:signal-path:changed`，返回同一份 [AudioSignalPath](../starter/echo-workshop.d.ts) 快照。`library:getArtistArtwork` 返回头像缩略图或 `null`，`library:getTrackVersions` 返回曲目版本组，`library:getLinkedTracks` 返回连播顺序。

## 跨插件命令

拥有 `system:full` 的可信入口可在 `activate(context)` 中使用 `context.commands`。
`register(id, {title}, run)` 显式发布命令，`list()` 和 `invoke(pluginId, id, input)` 与 [GPUI SDK](../README.md#跨插件命令) 共用注册表。原版 `echo.commands.register` 登记的菜单和面板命令仍只供该插件自己的入口调用。兼容其他宿主时，可用 `context.commands?.register(...)` 检查此扩展。

网络歌单提供 `echo.playlist-directory` 的 `music.netease.session.v1`。以 `{operation: 'status'}` 获取 `{connected}`，以 `{operation, providerTrackId}` 调用 `details`、`lyrics` 或 `resolve`。提供方使用自己已登录的账号执行这些歌曲操作，只返回曲目信息、歌词或临时音频地址。使用方无需读取凭据。停用提供方后命令从注册表移除。

## GPUI 原生面板

在内层 `.echo` 清单的 `gpuiPageEntry` 声明包内 `.mjs`。该入口获得与可信入口相同的授权，导出 `activate(echo)`，返回 `open(panelId, signal)` 和 `action({ data, fields }, signal)`。返回值使用 [WorkshopPage](../starter/echo-workshop.d.ts) 声明。面板 ID 来自 `contributes.panels`，动作的方法使用 `original.panel`。原版 ECHO 仍使用清单中的 HTML 面板。GPUI 使用原生控件渲染。

经典脚本插件可声明 `gpuiSandboxPageEntry`，由 API 2 脚本运行时加载包内 `.js`，入口通过 `globalThis.echoNativePage` 提供同一 `activate(echo)` 接口。两种 GPUI 面板入口只能选一种。面板动作可使用 `echo.ui.openSourceLink(url)` 打开 HTTP(S) 来源链接。

原生页面可用 `layout.footer` 固定底部操作区，`layout.popover` 显示对齐内容区边缘的浮层，`layout.backgroundImage` 引用 `layout.images` 中的背景图。输入节点的 `inline` 去掉外层边框，开关的 `inline` 让开关与标签相邻。按钮用 `pill` 指定全圆角，可按状态用 `disabled` 禁用。

`echo.agents.register` 注册清单中的代理，`echo.agents.run` 仅调用本插件自己的代理。`echo.metadata.registerProvider` 注册声明的艺人或专辑资料回调，原生插件面板通过 `echo.metadata.lookup` 按声明的资料类型调用。`echo.storage.files` 提供应用管理的值、记录和缓存。声明的凭据键通过普通存储和文件存储入口访问时都由系统凭据存储处理。

声明 `remoteModels` 时，HTTPS 请求可向外层 `networkHosts` 中的模型端点发送 `Authorization` 或 `X-Api-Key`，跨来源跳转会被拒绝。`approveHost` 只检查该地址是否已在清单授权范围内。播放队列的下一首准备在播放会话中核对当前项和队列版本，保留手动安排的下一首。取消操作只处理调用插件准备且仍处于待播状态的项。

布局切换 `layout.key` 时，宿主让正文淡入上移、网格逐行进入；同一视图里网格条目整体替换（如骨架屏换成结果）时只重播网格行，后到的图片在占位底色上淡入，均遵循系统的减少动态效果设置。`layout.accentImage` 指定 `images` 中的一张图后，宿主从图中提取页面强调色。节点还支持文字的 `weight`、`lines`、`align`，图标 `color`，大号按钮 `size: "large"`，可按压区域的 `hover: "fade"`，盒子的 `opacity`、`skeleton`、`accentGradient`、`shadow`，图片 `shadow`，以及 `spinner` 加载节点。从侧栏打开的页面可设 `hideHeader` 隐藏宿主标题栏；隐藏后 Esc 不再退回插件列表。页面自绘的详情可用 `escape` 声明 Esc 和返回键执行的动作。长列表可给 `layout.grid.more` 一个动作，列表接近末尾时宿主调用一次，插件返回追加了条目的页面；同时设 `layout.retainImages`，宿主在同一 `key` 内保留已收到的图片，插件只需发送新增的图片。宿主会为运行中的插件缓存最近离开的内嵌页面图片，切回同一页面和 `key` 时可继续使用。网格最多 2000 项，整页最多 24000 个节点。`layout.header` 是固定在列表上方的顶栏，`layout.scrolledHeader` 在 `body` 滚出视野后接替顶栏，列表从新顶栏下方开始。`hoverSwap` 节点在所属可按压区域悬停时显示 `hover` 内容，例如把曲目序号换成播放图标；图标设 `accent` 时跟随页面强调色。曲目行的可按压区域设 `activation: "track"` 后遵循用户的单击/双击播放设置，未触发播放的单击只选中该行；`playingIndicator` 节点显示曲库同款的正在播放跳动条。`overlay` 在节点上叠加一层，`hoverAction` 是放在可按压区域内、悬停时出现的圆形次级按钮，点击不会触发外层动作，可用于在封面上直接播放。网格条目用 `fullRow` 包裹时独占一整行，可用作分组之间的小节标题。文本字段设 `live: true` 时在输入停顿后自动提交，刷新期间保留输入框和焦点。`playback.getStatus()` 与 `playback:status` 事件附带当前曲目的 `title`、`artist`，曲目来自本插件来源时还有 `sourceTrack`（`provider`、`providerTrackId`）。

异步内容更新后，可用 `echo.ui.invalidatePage(panelId)` 通知当前面板重新加载。只可刷新本插件声明的原生面板。文本字段可使用 `placeholder` 和 `submit` 指定提示与回车动作。声明 `rhythmStage` 节点可在自定义布局内放置下文的音符轨道。

当 `echo.ui.gridWindow` 可用时，单列列表可通过 `grid.window` 只发送一段定高行。`offset` 是 `items` 第一项的零基序号，`total` 是当前可滚动的行数，`itemHeight` 不含 `grid.gap`。将 `request.input` 设为对象，宿主接近已发送范围的边缘时会附上目标行号 `index`。受数据大小限制时，仍须让返回片段覆盖目标行。可继续使用 `grid.more` 请求远端下一批数据。留出视口两侧的预读行，同一列表续页或更新图片时沿用 `layout.key`，让宿主保留滚动位置。

支持 `echo.ui['gridWindow.columns']` 时，`maxColumns` 可大于 1。多列网格按单个条目计算 `offset`、`total` 和 `index`。支持 `echo.ui.retainOnReturn` 时，`open(panelId, signal, options)` 的第三个参数会标明 `mounting` 和可复用的 `retainedLayoutKey`。刚进入页面时，仅在布局键匹配时省略旧图片。

当 `echo.ui.rowContextMenu === true` 时，布局行可声明 [`contextMenu`](../README.md#行右键菜单)。菜单动作和该页按钮共用同一个处理器。

通过 `echo.ui.liveFields` 查询即时提交能力，通过 `echo.ui.searchField` 查询原生搜索框能力。页面可将一个非密文文本字段设为 `search: true, live: true` 并提供 `submit`。主窗口的插件页支持 Ctrl+F（macOS 为 ⌘F）聚焦，以及用 Esc 或输入框内的清除按钮提交空查询。字段的 `value` 应返回当前已应用的查询。`echo.ui.sharedHeaderFields === true` 时，布局的 `header` 和 `scrolledHeader` 可以各放置同一字段一次，两个顶栏共用输入和焦点。

使用原生面板时，可通过 `echo.ui.gridWindow === true` 等布尔值判断宿主是否支持某个交互。每个共享能力也可用完整名称查询，例如 `await echo.host.getFeatureAvailability('pages.choiceCommit')`。SDK 的 `node sdk.mjs capabilities` 在 `original.pageFeatures` 列出完整名称。交互字段和回调约定见[原生页面开发指南](../README.md)。

登录窗口通过临时 Chromium 配置目录打开，支持 Chrome、Edge、Chromium 或 Brave。插件的可信入口可读取授权域名的页面和 JSON，宿主只向登录站点发送该站点的 Cookie。会话由系统凭据存储保存。镜像下载传 `credentials: "omit"`，下载的 OSZ 和导入回执保存在用户选定的目录。回执记录曲库曲目 ID、音频路径及其关联谱面路径。

`WorkshopPage.rhythmPreview` 可显示与播放位置同步的音符轨道。传入本地曲目 ID、1–18 轨、200–5000 毫秒提前量及 Base64 编码的音符。每条音符由三个字段连续组成，分别为相对上一条音符的开始时间差（无符号 LEB128，起点为 0）、从零计数的轨道（单字节），以及持续时间（无符号 LEB128，点按为 0）。时间单位是毫秒，最多 120000 条，编码长度上限 850000 字符。原版包声明 `playback:read` 后使用宿主播放时钟。

## 来源歌单

在 `contributes.sourceProviders` 的来源条目声明 `placement: "playlists"`，并用同一个 ID 注册 `browse` 和 `listCollection`。前者返回歌单记录，后者按歌单 ID 分页返回曲目。歌单记录使用 `kind: "collection"`，`providerTrackId` 保存稳定的歌单 ID。宿主在「收藏与歌单 → 来源歌单」展示这些记录，并通过音源解析接口提交播放。插件可通过原生面板自行呈现歌单墙和账号状态。

### 原生艺人与专辑详情

为同一个来源注册可选的 `detail(request)`。原生面板可在 `echo.sources.detailAvailable === true` 时使用动作 `method: "sources.openDetail"`，并在 `input` 填写 `{providerId, kind, id, title}`。 `kind` 取 `"artist"` 或 `"album"`，`id` 使用该来源的稳定唯一标识。动作只能打开当前插件注册的来源。

宿主调用 `detail({kind, collectionId, section: "overview", signal})` 读取标题、封面及简介等资料。专辑可返回 `artists: [{id, title}]`，艺人可返回 `trackCount` 和 `albumCount`。艺人的专辑列表用 `section: "albums"`，按传入的 `page` 与 `pageSize` 返回 `{albums: [{id, title, coverUrl, year, trackCount}], hasMore}`。宿主使用同一个 `collectionId` 调用 `listCollection` 分页加载和播放曲目，曲目可以提供 `trackNumber` 和 `discNumber`，也可用 `artistLinks: [{id, title}]` 和 `albumLink: {id, title}` 指向可由 `detail` 打开的艺人和专辑，播放栏据此跳转到来源详情；宿主忽略无效链接，不提供时显示纯文本。这些字段使用 [Workshop 类型](../starter/echo-workshop.d.ts)中的数据形状。原生插件的 `sources.registerProvider` 也可注册 `detail`，曲目由其 `browse` 回调提供，并可在清单要求 `sources.detail`。

### 在本地详情显示在线专辑

注册了艺人与专辑详情的来源可以另外提供 `albumShelf({query, limit, signal})`，并用 `albumShelfTitle` 指定栏目标题。宿主在本地艺人的专辑页及本地专辑曲目下方调用，`query` 包含艺人名以及可选的专辑名、年份，`limit` 是允许返回的专辑数。插件负责匹配，未匹配时返回 `{albums: []}`。专辑使用 `detail` 接口接受的 ID。结果可带 `artist: {id, title}`，供「查看全部」打开在线艺人的专辑页。GPUI 原生插件可在清单要求 `sources.albumShelf`。

来源可以提供 `trackLike({providerTrackId, liked, signal})` 接管该来源曲目在播放栏和歌词页的爱心。省略 `liked` 时读取服务端状态。传入布尔值时将状态写入来源账号，确认后返回 `{liked}`。不支持点赞的曲目返回 `null`。宿主根据队列中记录的插件、来源和曲目 ID 调用。GPUI 原生插件可在清单要求 `sources.trackLike`。

来源可在 `resolve` 或可信 `sources:resolve` 的结果中附加 `presenceCoverUrl`，供宿主的 Discord 状态卡显示封面。该地址必须是无需登录、无查询参数的公开 HTTPS 封面。播放仍使用普通封面字段，状态是否发布由宿主的现有设置决定。

### 从插件页面播放

`echo.sources.playCollection(providerId, collectionId, { startTrackId })` 接收当前插件注册的来源和稳定的歌单 ID。指定 `startTrackId` 可以从所选曲目起播。`queueCollectionTrack(providerId, collectionId, trackId, mode)` 使用 `playNext` 或 `append` 把单曲插入当前队列，成功后状态为 `queued`。返回 `preparing` 后应让当前面板动作结束，宿主才会回调来源分页。播放器负责按需续页，`listCollection` 可返回 `playable: false` 保留分页位置，由宿主跳过不可播条目。可通过 `collectionStatus()` 查询准备结果，通过 `cancelCollection()` 取消此插件尚在准备的请求。原生面板的取消按钮可直接使用 `method: "sources.cancelCollection"`，即使正在等待歌单分页，也会立即通知宿主取消。

可信解析入口 `sources:resolve` 返回 `url` 和可选的 `coverUrl`、`lyrics`、`lyricsProvider`、`followStreamRate`。播客、有声书等非音乐音频可返回 `spokenWord: true`，按队列正常接续并跳过 AutoMix。只有 `needArtwork` 为真时需要补查封面。返回 `lyricsProvider` 时使用本插件已注册的歌词 ID，宿主会把稳定的音源和曲目 ID 传给该来源做精确查找。启用 `sources:relay` 后，可返回 `http://127.0.0.1:<port>/<tokenized-path>` 的音频及封面地址。插件创建、鉴权和释放自己的中继，宿主按返回的本机地址读取，播放时保留 Range。面板图片继续用 `WorkshopPage.layout.images` 的 PNG 或 JPEG data URL，适用于扫码和封面预览。

音源插件注册的歌词默认只用于随歌精确查找。若某个来源也支持按曲名和艺人搜索，在清单的 `contributes.lyricsProviders` 对应条目中声明 `"automaticPriority": "highest"`，即可加入「网络匹配」来源列表。

### 离线脚本求值

可信入口可调用 `context.hostInvoke("sandbox.evaluate", { origin, code })`。填入外层清单声明的 HTTPS 来源，代码在隔离、离线的浏览器页面执行，返回 JSON 值。可用 `sandbox.destroy` 释放会话。登录使用独立的 `web.*` 会话，保存凭据通过清单声明的 `credentials.keys`。

网页登录可用 `web.open({ deferSessionSave: true })` 暂存登录窗口的 Cookie。通过 `web.fetchText` 或 `web.fetchJson` 确认用户身份后再调用 `web.close({ saveSession: true })`，普通关闭会丢弃待确认的会话。`web.state({ checkSaved: true })` 返回 `hasSession` 表示本机有未过期的 Cookie，实际登录状态仍需由网站确认。凭据暂不可用时检查 `credentialsError` 并稍后重试。公开请求可传 `credentials: 'omit'`。

## osu! 1.12.0

输入可用原版 1.8.0、1.8.1 或已发布并通过文件校验的 GPUI 1.11.0 包。输出目录可在「插件 → 从文件安装」选择。新版使用曲库读取、谱面路径、歌单写入、队列读取与控制、在线音源和本机音频转发权限。

```sh
node examples/workshop/osu/adapt.mjs /path/to/echo/workshop/osu/content/echo.workshop.json /path/to/osu-gpui
```

保留原版账号、下载源和段位算法。适配器校验输入及插入点，生成新的原生页面、可信入口和文件校验值。可用 `node --test examples/workshop/osu/page.test.mjs` 快速验证页面逻辑。

未选玩家时，首页提供玩家查询、谱面搜索和四种模式的比赛图池入口。玩家资料展示官网横幅、等级和最多 90 天的全球排名走势，窄窗口优先保留关键数据。游客可搜索谱面，查看公开玩家的 BP、近期成绩、收藏、最多游玩和发布谱面，播放可用音频并使用镜像下载。网页登录后可查找好友，查看好友的近期成绩、BP 或最多游玩，直接播放对应曲目。官网下载需要网页登录。网页会话与可选的 API 登录分别从系统凭据存储恢复，官网撤销授权或会话到期后需要重新登录。

- 列表和封面墙滚动到末尾附近会自动加载，下载队列和本地谱面选择也可直接滚动。宿主支持 `pages.gridWindow.columns` 时，封面墙会按窗口宽度排成 1 至 4 列。支持 `pages.retainOnReturn` 时，返回普通浏览页可直接恢复上次可见内容。
- 封面优先从内存读取，列表、封面墙和比赛图池共用缓存。压缩图片内存上限 20 MiB，磁盘缓存上限 64 MiB 或 4096 张，封面有效期 30 天，头像为 12 小时。游客查看的公开 BP 首批结果另存 5 分钟，刷新可立即更新。
- 「关注」把玩家存到本机。查询后可看近期成绩和已浏览过的 BP 排名、PP 变化。单击曲名、封面或列表行直接播放，暂停的歌曲会从原位置继续。通过右键或「…」中的「查看详情」切换难度，播放和下载操作固定在弹窗底部。筛选会随滚动继续匹配后续结果，缺少筛选字段的谱面不参与匹配。歌单同步和下载全部 BP 在逐页读取时复用筛选。
- 单击曲目从当前位置起播，播放中再点可暂停。右键可只播一首、插播、追加、打开官网和重下。顺序播放接近队尾时按原筛选条件自动续页并提前读取下一首的音源信息。手动改变队列时停止续页。自动续页需要队列读取和混合队列接口。
- 播放优先使用匹配难度的本地歌曲。未匹配时先核对官网的下载状态，再读取完整谱面音频。小夜直链不可用时，依次尝试无视频谱面包、Nerinyan 和 Mino。备用包仅在内存中按谱面集与难度编号解析音频，支持拖动进度，单包上限 96 MiB、单曲上限 48 MiB。音频长度取决于谱面使用的版本。未指定难度且包含多首歌曲时需要先选难度，关闭下载的谱面只能使用本地音频。
- 「更多 → 多选歌曲」支持跨页选择、加入队列和存入 osu! 收藏。收藏到 ECHO 和添加到本地歌单只处理已入库的歌曲，其余仍保留选择。下载时按谱面集去重，失败可在封面墙重试，成功替换的旧包在原位置留有 `.previous-*` 备份。
- 顶部时钟入口提供最近 60 首在线播放记录、断点续听、插件收藏、最近搜索和访问的玩家。记录保存在本机，可清空。筛选面板最多保存 12 组常用条件。
- 「同步到歌单」按玩家、列表和模式分开管理，仅追加匹配的本机歌曲，保留歌单中原有项。导入新谱面后再次同步即可补齐。账号 BP 可设置固定、定时轮播、切歌轮播和跟随播放的 Steam 状态。海报包含已加载的前 100 条 BP 筛选结果与可用曲绘。
- 本地歌曲的详情可应用成绩 Mod 倍速或自定速度，设置 A/B 点并记住。mania 预览可按曲名、曲师、难度或编号查找已扫描的本机谱面。没有索引搜索接口时，仍可使用下载目录与编号查询。支持切换难度、下落流速和 .osk 皮肤。进入预览时恢复选择，不自动播放。

「比赛」无需登录即可浏览。按模式、赛事、届次、轮次和选曲位筛选，点选曲位标签可快速筛选或取消。按 Ctrl+F 搜索本届的曲名、曲师、谱师、轮次或谱面编号。Esc 依次关闭弹层、清空搜索、退出比赛。

单击曲名、封面或行空白处从该曲开始连播。通过右键或「…」中的「查看选曲详情」查看谱面，已导入的 mania 谱面可以直接预览。缺少链接的选曲可搜曲名、输入谱面集编号或粘贴官网链接，核对难度后保存关联，也可取消关联。未关联时连播跳过该项。默认跟随图池标注的倍速，离开对应选曲时恢复原设置，保留用户中途手动调整的速度。可在插件设置中关闭跟随。右上角可查看下载队列，关闭后回到原图池。

构建时直接读取 `arcade-rhythm/osu` 的比赛目录，导出的独立 SDK 使用同一目录生成的 `osu/tournament-data.json`。插件包的 `TOURNAMENTS.txt` 保留来源和许可信息。用 `node --test examples/workshop/osu/tournaments.test.mjs` 验证图池。

### 原生面板扩展

在包清单的 `contributes.panels[]` 中为每个原生面板设置可选的 `sidebarIconPath`。例如，下面的路径会在侧栏绘制五条声波线。

```json
{
  "id": "meter",
  "title": "电平表",
  "sidebarIconPath": "M3 10V14M7.5 6V18M12 3V21M16.5 8V16M21 10V14"
}
```

保留面板原有的入口字段。只传 SVG 路径数据，最多 1024 字节。坐标范围为 24 × 24，宿主使用宽 1.9 的圆头描边，无填充。可用 `echo.ui.sidebarIconPath` 检查 GPUI 支持情况。旧版 GPUI 沿用默认图标。

- 可选的 `library.searchCharts({format: 'osu', mode: 3, query, cursor})` 需要 `library:read`，按模式在本地扫描索引内查询可播放的谱面，每批最多 32 条。返回 `items` 和下一批使用的 `cursor`，结束时游标为 `null`。只向有 `library:path` 的插件返回路径。独立 Core 不提供这项本机查询。

在清单 `contributes.panels[]` 声明 `hideHeader: true`，可在首帧就隐藏标题和返回按钮。页面也应返回 `hideHeader: true`。面板名称仍用于导航。

- `library.lookupCharts` 需要 `library:read`。按请求顺序返回本机扫描索引的精确匹配，格式目前为 `osu`。每批最多 100 个编号。批量查询每个谱面集最多返回两个不同的音频标识，多个结果需选难度。`detailed: true` 每次限一个查询，最多返回 128 个难度，只有 `library:path` 可获得文件路径。
- `library.playlists.appendNew` 需要 `library:control`，按歌单已有项去重。`queue.submitTracks` 需要 `queue:control`，接受本地曲目 ID 或本插件音源引用，后者另需 `sources:provide` 和 `playback:control`。`playback.getSegmentLoop` 和 `editSegmentLoop` 沿用播放实例标识，避免误改下一首。
- `files.exportPoster` 需要 `fs:export`，使用本地字体、最多 100 项和可选的 PNG/JPEG 数据生成 PNG，用户取消保存时返回 `saved: false`。`ui.chooseRhythmSkin` 从用户选择的 .osk 导入独立皮肤，使用 `rhythmPreview.skinRevision` 通知页面重新读取。媒体导入请求可传 `redownload: true` 重新下载，只有新包导入成功才替换。

## DeepSeek 音乐资料 2.3.4

安装原版 ECHO 根目录的构建依赖和 `workshop/deepseek-details` 的插件依赖后，从 GPUI 仓库执行以下命令。在 GPUI 的「插件 → 从文件安装」选择输出目录中的 `echo.workshop.json`，启用插件后从侧栏打开 DeepSeek。

```sh
npm ci --prefix examples/workshop/deepseek-details
node examples/workshop/deepseek-details/adapt.mjs /path/to/echo /path/to/deepseek-gpui
echo-gpui --workshop check /path/to/deepseek-gpui
echo-gpui --workshop test /path/to/deepseek-gpui configure-deepseek
```

适配器保留原包的后台入口，用原版源码打包原生面板。模型、检索、记忆、曲库选曲和推荐逻辑继续由插件提供。GPUI 版使用应用管理的数据目录。本机曲目的右键菜单可直接查询歌曲、艺人和专辑资料。音乐检索页匹配专辑时可指定艺人和发行年份，以区分同名专辑。

在「DeepSeek → 偏好与数据 → 播放与歌单权限」打开音乐操作后，当前聊天里的明确指令可以播放曲目、追加或安排下一首、移动或移除待播项，以及新建手动歌单或向现有歌单添加歌曲。单首播放保留现有队列。待播移动和移除使用本轮队列引用，队列改变后需要重新读取，当前播放项由会话保留。已有优先待播时，安排下一首会返回该状态。成功的写入会在聊天中显示执行回执。

同一授权还支持暂停、续播、停止、上一首、下一首、进度跳转、音量、随机播放、单曲或列表循环，以及播放整张专辑、歌单或艺人全部作品。跳转和音量取用户原文中的数值。同名专辑需用艺人或年份区分。

API Key 使用按插件 ID 划分的系统凭据存储。同一系统帐号和 ECHO 资料库内，重启、换用新版 ECHO 或更新同一插件后可直接读取已保存的凭据。打开 API Key 面板并保留空白输入时可以验证并复用原值。凭据暂时读不到时显示重试，用户主动清除才结束原有配置。

原生面板沿用原版的四项导航、右上角 API Key 浮层和底部聊天输入区。鲸鱼头像从原版包生成 PNG；`assets/ocean.png` 取自原版 `src/backdrop.css` 与同版面板的减少动态效果状态。

回复、展开的思考过程和检索正文支持 Markdown 标题、列表、表格、引用与代码块，支持 `$…$`、`$$…$$`、`\(…\)` 和 `\[…\]` 公式。HTML 结构使用同一套原生节点呈现，HTTP(S) 链接与编号来源可点开。脚本、事件、嵌入页面和自动网络加载在转换时过滤。
