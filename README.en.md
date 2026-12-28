# ECHO GPUI Workshop SDK

Create an [audio workbench](audio-workbench/README.md) with `node sdk.mjs init my-studio --template audio-workbench`. Analyze local songs, cut highlights, export a batch, split a CUE image or inspect the library. Desktop plugins use `audio.workbench` to watch progress, cancel work and page through reports. Analysis requires `audio:canvas`. File operations require a native page action.

[All developer SDKs](SDK.en.md) · [中文开发指南](README.md) · [Download](https://github.com/Moekotori/echo-gpui-workshop-sdk/releases/latest)

## Library and playback tools

Try the read-only commands in the `library-tools` template. Run `node sdk.mjs preview library-tools --command organize` to inspect the sample inbox, issue counts and backup setting. Use `--command listening` for listening habits or `--command sound` for gain, sample rate conversion and output history.

Check `await context.describe()` before calling optional commands. If it lists `host.environment`, call `await context.environment()` to check local review, privacy, network and audio support. Standalone apps use the target Core's command list. Dialogs, file pickers and page listeners require the desktop runtime.

Laboratory access is separate from DSP access. Check `(await context.environment()).laboratory`. For vocal separation, `await context.audio.getVocalSeparation()` reports platform support, authorization and availability for the current track separately. When the feature is unavailable or unauthorized, ignore the model and progress fields. Starting requires a desktop confirmation and may also require a model download.

| Task | Working with the SDK |
| --- | --- |
| Rate and annotate music | `library.trackReviews(ids)` reads 1–256 local IDs in order, skipping missing tracks. Use `setTrackRatings(ids, stars)` with 1–5 stars or null. Pass both fields to `setTrackNote(id, {alias, note})`. The limits are 120 and 512 characters. Empty strings remove the note. |
| Organize playlists | Page through `inbox`, `changes`, `notes`, `versionGroups`, `playlistDuplicates`, `playlistRevisions` and `comparePlaylists` from page 1. Reorder at most 50 item IDs with `reorderPlaylistItems`. Use `editLinkedTracks(previous, tracks)` to link 2–100 tracks, preserving the previous ID order from `linkedTracks`. An empty second list unlinks them. |
| Review and replay | Use `history.streak()`, `clock()`, `review()` and `tracks({kind:'topTracks'}, query)`. Carry the returned snapshot into `playSelection`. For one record use `history.replay(row.id, {...query, page, snapshot})`. Pass a fresh queue ID to `queue.replaceWithHistory` or `replaceWithSample`. |
| Check library health | Read `library.folderSettings()` and `folderHealth({root, filter:'Lyrics'})`. Follow the cursor. Page through `issues({state:'pending'})` with the last item's kind and ID. Pass the original issue to `reviewIssue(issue, 'done')` so the host can reject stale decisions. Use `metadata.reload(id)` after editing tags externally. |
| Set sound controls | Read `audio.output.getProcessing()` and update one field with `setProcessing({setting:'targetTenthsLufs', value:-180})`. The unit is 0.1 LUFS. `setSrcRate(null)` disables SRC. Use `audio.dsp.getEqualizer()`, `editEqualizer`, `getControls`, `setControl` and `scenes` where available. The host enforces audio entitlements. Meter readings may be null. |

Call `library.checkIssues()`, backup and scan operations, `files.exportHistory`, `files.exportFolderLyrics` and `files.exportPortablePlaylist` in a desktop page action. The last command copies audio and a playlist into a new folder. Check for cancellation and partial failures. Offline previews simulate cancellation and keep edits in memory. Use the unsubscribe functions returned by `onPolicyChanged`, `history.onChanged`, `library.onWatchChanged`, `audio.onLevels`, `audio.output.onProcessingChanged` and `audio.dsp.onChanged` when leaving a page.

Run `node sdk.mjs init my-tools --template library-tools` and `node sdk.mjs preview my-tools --command inspect`. The [sample](library-tools/plugin.mjs) searches the library, matches a text playlist, saves the queue and previews file tag changes. Check the [type declarations](starter/echo-workshop.d.ts) for arguments and return values. The [Chinese guide](library-tools/README.md) includes worked examples.

Try `node sdk.mjs preview my-tools --command broadcasts` for podcast resume points and favorite stations. Use `--command upcoming` for the planned queue, known waiting time and software volume. Both commands check host support before reading data. Offline preview uses fixtures and keeps changes in memory.

Use `podcasts.directories()` and `podcasts.search(directory, query)` to find public feeds from another enabled provider. To resume the next episode, call `podcasts.play(feedId)`. Use `radio.search({tag:'jazz'})`, `radio.add(url, {name})` and `radio.play(station.id)` for internet radio. Saved entries expose IDs and display metadata. Only public directory hits expose URLs. Page actions can request confirmation for `podcasts.unsubscribe` and `radio.remove`, or open the native picker with `files.importStations` and `files.exportStations`. An exported M3U contains the stream addresses. Subscribe to `media.onBroadcastChanged` for station titles and changes between music and broadcasts.

`playback.getSmartRadio()` describes recommendations from the music library. Send its current candidate unchanged to `playback.radioFeedback(candidate, keep)`. On a stale candidate, fetch a new snapshot before asking the listener again. `queue.getUpcoming({queueId})` returns up to three planned successors. `queue.getStats()` reports known seconds and separate unknown-duration counts. `playback.setSoftwareVolume` takes either linear gain (0–1) or dB (−120–0). A muted volume has `db: null`. The standalone client supports these commands without native dialogs or plugin event listeners.

Use `context.describe()` to detect optional commands and events. Fetch a fresh `queueId` before an edit and use `occurrenceId` to distinguish repeated tracks. Pass a track ID as the second argument to `library.playQuery` to start at a matching song while keeping the search filter. Use `playback.getPreferences` for the effective settings and `setPlaylistRule(id, null)` to clear overrides. Saved skip offsets are in milliseconds. Loop points and seek positions are in seconds.

Only a user-triggered page action can request native file dialogs, navigation or confirmation. File tag writes require the revision from `metadata.read` and user confirmation. Cancellation returns `null`. A `tags-changed` error requires a fresh preview. Offline preview simulates cancellation and never edits a recording.

Read `sources.list()` and check each provider's capabilities before using `detail`, `artistAlbums`, `albumShelf` or `getTrackLike`. A caller can read a different provider's like state. Only the owning plugin can change it. Use `onProvidersChanged` on lyrics, metadata and cover providers, and `onChanged` on sources and commands, to refresh cached lists. Standalone controllers can use `watchDiscovery()` for sources and commands.

## Native page slots and shared hooks

See [Markers](markers/plugin.mjs) and its [formatter](marker-format/plugin.mjs). Declare `workspace.slots` for header and footer pages. Each location accepts one user-selected page, 64–200 logical pixels high, with optional route filters. Use `workspace.shortcuts` to redirect an existing navigation command with the user's consent. This is independent of sidebar overrides and is cleared on reload. The plugin receives no raw keys.

With `runtime.sharedHooks`, register a filter using `hooks.provide` and an allowed caller. Use `hooks.connect` with an explicit provider and major version. Call `hooks.filter` to share only selected fields. A provider can pass, replace the input or return early. Errors stop the chain. Validate received data before saving. Test with `node sdk.mjs inspect markers --with marker-format --route queue --tool save`.

## Workspace tools and hooks

Register up to 12 tools during activation with `workspace.register`. The modes are page, app, panel, action, replace, shortcut, header and footer. Use `routes` to limit visibility. A replace tool remains visible so the user can undo it. Only a user click can redirect a supported sidebar item to a plugin page for this session. Reloading or stopping the plugin clears that selection. Settings and plugin management remain under host control. Up to six panels can share a window, with tabs on each side or one group in a narrow window.

The [native decoration sample](native-decoration/plugin.mjs) uses `workspace.decorations`. Register `mode:'decorate'` with a target and a decoration. Use padding (0–24), radius (0–32), border and background (24-bit RGB integers), or `{hidden:true}` alone for sections. Full pages and library results stay visible. Click the selected tool to restore the default appearance.

Declare `workspace.components.v2` for the expanded home, history, artist and detail sections. Run `node sdk.mjs handlers` to list named shortcuts. With `workspace.handlers`, `node sdk.mjs handlers key.locate` generates an action handler. A user must select the tool before it takes over the named shortcut. The handler receives the target, route and cancellation signal. Repeat presses are ignored during the call. Failure or timeout restores the native command for the next invocation. Reloading or disabling the plugin clears the binding.

Run `node sdk.mjs components` to list native targets or `node sdk.mjs components artist.hero after` to generate a registration for the starter's home page. Declare `workspace.components` or check `workspace.components?.()` at runtime. Users can toggle a component from the tool strip. Up to three tabs share each target and placement (`before`, `after`, `overlay`, `replace`), with 16 mounts per window. Closing a tab restores the most recently selected remaining panel. Use Plugins → Create → Pick a component to select a label on the target page, preview the current track or try transport controls on the local playback session. Compare against the original view without losing your choices. Heights range from 64 to 200 logical pixels, subject to available space. Full page replacements use the whole content area. Copy the entry source, create a project or export a new installable ZIP. Run `echo-gpui --workshop component my-panel queue before controls 104` for a project or give the output a `.zip` extension for a standalone package. Omit the last two arguments for `track` at 88 logical pixels. Independent exports get unique IDs. Pack an existing project to preserve its ID. Test the project root and install the `my-panel/content` directory. The host reserves the settings and workshop management pages.

Declare the capabilities you use in gpui.requires.features. Use `workspace.tools` for tools, `workspace.navigation` for navigation and redirects, `workspace.panels` when you require multiple panels, and `runtime.hooks` for local middleware. Expanded panels reserve catalog space on wide windows. Below 1204 logical pixels of available content width the two sides share one tab group. Below 842 the group floats over the catalog. A listener registered with `workspace.onNavigate` receives the latest route without paths or search strings. The [queue example](dock/plugin.mjs) intercepts its own queue.get request with `hooks.use`. The host, command and action chains operate inside one plugin. Call next at most once. The host retains the original sender and cancellation signal. The CLI runs trusted local code with test data and cannot validate window layout.

## Compare GPUI SDK versions

Run `node sdk.mjs capabilities --baseline ../old-sdk/capabilities.json` to compare public names. A protocol change or a removed name sets exit status 1. This static comparison does not verify behavior or permissions. For the original ECHO API 2, add `--original-catalog /path/to/capability-catalog.json`. The unmapped lists exclude actions handled inside the runner and indicate missing names, not necessarily missing functionality.

## Calendar and message triggers

Declare `runtime.calendar` for `tasks.schedule` and `runtime.messages` for `automation.onMessage` in `gpui.requires.features`. Existing protocol 1 plugins can keep their current manifest. The [journal example](chronicle/plugin.mjs) saves up to seven queue summaries. Use an epoch timestamp in milliseconds for `at`, or local HH:mm for `daily` plus optional `weekdays` (Sunday is 0). A missed schedule catches up once on activation. Serial steps persist up to 16 JSON results totaling 12 KiB per occurrence. Use idempotent writes and increment `revision` when changing step semantics. ECHO does not wake the system. Messages are live and filtered by the host-provided sender ID.

Run `node sdk.mjs inspect runtime --with chronicle --run notify --restart` to see both processes and their restarted state. Only execute trusted projects. The second pass reuses temporary plugin storage and does not repeat the manual trigger.

## Runtime examples

Create a [cross-page playback assistant](runtime/README.md) with `node sdk.mjs init pulse --template runtime`. Run `node sdk.mjs inspect pulse --with runtime-monitor --run notify` to debug the assistant alongside its independent event counter. The CLI executes trusted local code in separate Node processes with fixture data. The report includes task status, service bindings and recent command timings. In ECHO, enable both packages, open Pulse, pin the panel and switch library pages. Use the inspector to run, pause, resume or cancel a job. Jobs run only while the plugin process is alive.

Create a visual layer editor with `node sdk.mjs init my-studio --template studio`. [Studio](studio/plugin.mjs) combines WGSL, keyboard, gamepad and touch input, a player bar and an overlay. Enable the [palette service](palette-service/plugin.mjs) to try sharing a capability between plugins.

Create an interactive scene with `node sdk.mjs init my-orbit --template scene`. The [Orbital example](scene/plugin.mjs) registers a native page and a lyrics style. It requires `pages.scene`. Run `echo-gpui --workshop test my-orbit` to execute the first frame. The [types](starter/echo-workshop.d.ts) describe the drawing API, groups, pointer input and playback clock.

To build a player, playlist tool or music provider, start with the [standalone SDK](#standalone-applications), [provider example](#provide-music-and-commands-from-a-standalone-app) and [live discovery](#watch-available-sources-and-service-commands).

Build plugins for ECHO GPUI with JavaScript and an installed copy of the app. Plugins can add native pages,
search providers, track metadata and cover suggestions, and commands other plugins can call. Use or adapt the
SDK files under the [MIT license](LICENSE).

## Build your own native page

Run `node sdk.mjs init my-shelf community.my-shelf --template cover-browser`. Open its manifest from Plugins → Create → Run development package. The [example](cover-browser/plugin.mjs) reads local playlists, filters them, renders bundled sleeve artwork, opens track details, and plays the selected track. For a fixture-backed check, run `node sdk.mjs preview my-shelf --action page.action.open`.

Declare `pages.layout` in `gpui.requires.features`. Return a `WorkshopPage` with a `layout.body` node and an optional virtualized `layout.grid`. Compose rows, columns, styled text, images, fields, buttons, pressable groups, dividers and links to registered pages. Put field definitions in `fields` and reference each rendered field by ID. Change `layout.key` when navigating to a new view to reset scrolling. Omitting `layout` uses the existing form renderer.

Discover the search and header features with `host.describe` or declare them in `gpui.requires.features`.

- `pages.liveFields` submits a `live: true` text field through its `submit` action after committed input pauses. The editor keeps its text and focus during refreshes.
- `pages.searchField` gives one non-secret live text field per page a native search appearance and a clear button. In main-window plugin pages, Ctrl+F (⌘F on macOS) focuses the field and Escape clears it. Return the applied query in the field's `value`.
- `pages.sharedHeaderFields` allows one placement of a field in each of `layout.header` and `layout.scrolledHeader`. Both placements share the same editor and focus.

Both package formats can discover field submission and controls, Escape, compact headers, footers, popovers, page links, grid pagination and windowing, track activation, hover actions, row menus and visual feedback. Run `node sdk.mjs capabilities` and read `original.pageFeatures` for the full list of shared IDs. Native packages can require these IDs. Original GPUI panels can also test the corresponding flag, for example `echo.ui.gridWindow === true`.

With `pages.choiceCommit`, set `control: { kind: 'choice', options, commit: { method: 'page.action.sort' } }` to submit on a selection change. The action receives the updated form in `fields` and its declared input in `data`. Omit `commit` for a form with a separate Apply button. Offline preview can invoke these commits, nested buttons, row-menu commands and grid requests. A grid window request uses its current offset as the default index. Pass a complete payload with `--input` to target another index.

For a separate desktop window, declare `pages.window` and register a page with `{ title: 'Queue', window: { width: 560, height: 460 } }`. Link to it with a `pageLink` using its registered ID. Opening the same page again focuses its window. Each window owns its fields and scroll position and shares the authorized plugin process. Open and action callbacks receive the page ID as `windowId`, or `null` for main-window pages. Use `pages.invalidate(id)` to refresh a single page. Disabling the plugin closes its windows. The cover browser includes a queue window. Try `node sdk.mjs preview my-shelf --page queue --action page.action.toggle` with the offline fixture.


The [public types](starter/echo-workshop.d.ts) describe style and action options. Supply PNG or JPEG thumbnails as named data URLs in `layout.images`. A page accepts 256 grid items, 2048 nodes, 12 levels, and up to 64 images with a combined 8,388,608 pixels. Each image must fit within 2048 × 2048 and the whole response within 1 MiB. Fetch one page of data at a time.

## Music video providers

Create a plugin with `node sdk.mjs init my-videos community.yourname.videos --template mv-source`. Enable it in Plugins and choose **Settings → Lyrics → Music video source**. With the lyrics MV stage open, track changes query the selected provider. The MV drawer also offers manual search and candidate selection. Local videos take priority. Approved installed providers resume on restart.

Use `ctx.mv.registerProvider(id, { title }, { search, resolve, match? })` during activation. Both plugin and provider IDs identify the source. The track includes its ID, title, artist and duration in seconds. Pass the supplied abort signal to I/O.

- `search({ track, query, automatic, signal })` returns up to 24 candidates with a stable ID, title and optional artist and duration in seconds.
- Optional `match({ track, signal })` returns a confident candidate or null. Without it the host automatically selects only a unique exact title and nonempty artist match.
- `resolve({ track, candidate, signal })` returns a final HTTPS media URL with optional `startSeconds`, `quality`, and per-stream `headers` (Authorization, Referer, User-Agent). The server must support byte ranges and HTTP 206 responses. Manual searches keep the current video until selection.

The [video catalog example](mv-source/plugin.mjs) accepts a configurable HTTPS JSON array of `{ id, title, artist, url, durationSeconds? }`. Its default catalog contains the MDN Flower clip and the Blender Foundation Sintel trailer. Use the public CLI to exercise both paths:

```sh
node sdk.mjs preview mv-source --mv catalog --track '{"title":"Flower","artist":"MDN"}'
node sdk.mjs preview mv-source --mv catalog --track '{"title":"Flower","artist":"MDN"}' --query sintel --candidate sintel
```

### Transparent MV overlays

Add `pages.mvOverlay.transparent` to `gpui.requires.features`. In the plugin that supplies the selected MV, register one page with `presentation: 'mv-overlay'`. Reuse that registration if the plugin already has a card. Return `overlay: { mode: 'transparent' }` with one drawing scene as `layout.body`. This removes the host background, corners, border, shadow, title bar, buttons and auto-hide behavior. Omitting `mode` keeps the existing card.

The [offline example](mv-overlay/plugin.mjs) provides a self-contained painter and a `registerOverlay(ctx)` function. Copy both into your provider and await the function during activation. Include the three additional feature names from the sample manifest when using the full example. The example has no video provider or network access. The plugin owns comment retrieval, caching and lane layout.

- Use `await ctx.mv.getPlayback()` for a one-off snapshot. The page receives `mvPlayback` on open. Both are null outside this provider's MV stage. The snapshot can have a null `sourceId` while waiting for a video. `currentTime` is video time in seconds with rate, start, alignment and manual offsets already applied. `paused` reflects the transport and `playing` tells you whether the picture is advancing.
- Subscribe with `const off = ctx.mv.onPlayback(({type, playback}) => { … })`. Call `off()` to unsubscribe. Events include `stageEnter`, `sourceChanged`, `play`, `pause`, `seeking`, `seeked`, `seekCancelled`, `timeChanged`, `rateChanged`, `viewportChanged`, `visibilityChanged` and `stageExit` (null playback). Synchronous seeks deliver both edges in order.
- The host refreshes transparent pages when the video changes. It binds page and action results to the video at invocation and hides mismatched data. For background work, capture `sourceId` before loading, discard late results for old IDs, set `overlay.sourceId` to the captured ID and use `ctx.mv.setOverlayData` for data updates or `ctx.pages.invalidate(id)` for layout changes. Use your own recording and episode keys for durable caches.
- Keep `timingSourceLabel` (defaults to `sourceLabel`) and `page` stable across quality changes. Keep the same scene key and script to retain its closure. Use `scene.onData` to receive updated data. Seeking, fullscreen changes and lyric toggles retain the scene.
- `scene.onFrame` runs before the required `scene.onUpdate` only while visible and advancing. Draw from `frame.mv.currentTime` in `onUpdate` so a paused seek, resize or data change can paint one still. There is no need for timers or polling. Default cap is 60 fps. Set `maxFps: 0` to follow the display. Use a single scene without audio, GPU shaders, keyboard, wheel or fullscreen capture.
- `overlay.rect` defaults to the visible video excluding letterboxes. For example, `{x:.05, y:.12, w:.9, h:.46, unit:'fraction'}` uses 0–1 fractions of each axis. The default unit is logical `px`. Sizes must be positive and the host keeps the rectangle inside the picture. User changes are saved as proportions per plugin, page and `placementKey`, overriding initial bounds on restart, resize and fullscreen changes. Use a new key to start a different layout.
- Drag the top-center grip (100 × 22 logical pixels, 44 down from the top, smaller when needed) to move. Drag edges and corners to resize. Set up to 32 overlay-local `regions` with `{ action, rect }` and `move/n/s/e/w/ne/nw/se/sw`, or set `[]` for no host gestures. Only these regions and explicit `draw.hit` or `draw.slider` targets receive input. Transport controls and the MV settings drawer take priority.
- In the example, turn on “显示调节手柄” in the settings card to highlight the four corners and move grip. This draws hints without adding hit regions. Locking the overlay hides them. Reset or reload the plugin to turn them off.
- Use `frame.width/height` as the actual canvas size. `frame.mv` includes `x/y`, `videoWidth/videoHeight`, `fullscreen` and `scaleFactor`. The host applies DPI scaling. Positions and fonts use logical pixels. Colors are unsigned, straight-alpha `0xRRGGBBAA`, from `00` transparent to `ff` opaque. `overlay.opacity` and nested `draw.layer(alpha, paint)` multiply opacity in 0–1. Invisible overlays and zero overlay opacity disable painting and input.
- `draw.clip(x,y,w,h,paint)` clips drawing and hit areas. `draw.measureText(text,size,bold)` returns the same single-line advance and line height used by `draw.text`, excluding effects. The text anchor is vertically centered. Stroke width is 0–4, shadow offsets are ±32 per axis. Cache measurements for busy scenes. Each frame allows 256 measurements totaling 16 KiB with a 1024-byte limit per call.

Run `node mv-overlay/check.mjs` to check data windows, paused seeks, source changes, settings and grips offline. Run `node sdk.mjs preview mv-overlay --page comments --scene-width 1280 --scene-frames 6` from the SDK directory for drawing statistics. Headless preview simulates the clock and estimates widths. Check native typography and interaction in the desktop host. See the [type declarations](starter/echo-workshop.d.ts) for the complete API.

**Updating long timelines**

Declare `pages.mvOverlay.data` and send a complete, rolling JSON window of up to 256 KiB with `await ctx.mv.setOverlayData({sourceId, seekRevision, data, requestAt})`. The host retains only the latest window, replaces scene data through `onData` and repaints even when paused. The script closure and settings stay mounted. Use IDs captured before loading. A stale source, closed stage or expired seek revision returns `false`. Omit the revision to keep data across seeks. With a revision guard the scene falls back to the initial page data after a seek, so start asynchronous scenes with an empty window.

Set `requestAt` to an absolute video time. The host emits one `overlayDataNeeded` event when visible and advancing at or beyond that time, at least 0.25 video seconds after the update. Each update replaces the reminder. Omit the time to cancel. A seek, source change or exit clears it. Refill on `sourceChanged`, `seeked`, `timeChanged` and `overlayDataNeeded`. Keep still-visible items in the new window and prepare extra data ahead of the reminder. See the [working example](mv-overlay/plugin.mjs).

With `pages.mvOverlay.controls`, register one extra page with `presentation: 'mv-controls'` for native settings. It opens from the overlay row in MV settings, independently of the transparent drawing. A new nonempty `overlay.revision` can also open it. The host remembers visibility and geometry lock. Locking leaves custom actions available. Reset restores the initial rectangle. Use `viewport.enabled` and `viewport.locked` for user preferences and `playback.visible` for actual visibility.

With `pages.mvOverlay.avoid`, `playback.viewport.avoid` and `frame.mv.avoid` expose nullable `playerBar`, `caption`, `hologram` and `transport` boxes as `[x,y,w,h]`. Subtract `frame.mv.x/y` to convert from video coordinates to overlay coordinates. The caption uses measured bounds. Control areas reserve space through fades. Only geometry is exposed, and the plugin chooses how to lay out the content.

### Stateful MV providers

Declare `gpui.requires.features: ["mv.session"]` and use `ctx.mv.registerSessionProvider(id, descriptor, handlers)` for providers that manage authentication, background matching, or stream renewal. The host calls `observe` and polls `status` while the MV stage is active. Implement search and selection in the plugin, respect the request signal, and use `ctx.credentials` for session storage. Publish a final HTTPS stream with the returned `streams.publish({trackId, url, headers?})`, then return that relay URL in the video status for the same track. Expose QR sign-in controls by providing login, closeLogin and logout callbacks. Additional capabilities include link loading, external search, quality selection, exclusions and recovery. Hosts with `mv.alignment` line the video up with the song by sound: pass the same video's HTTPS audio track as `audio` to `publish` and the host reads its opening to find the start; it is never played. Each song and video is aligned once, and a video the user offset by hand or that has a non-zero `startSeconds` is left as it is. With a `prepare` callback the host asks the source to match the next song while the current one ends, so it is aligned before it plays. Requests to a plugin run one at a time, so `prepare` answers at once: `{pending: true}` while matching runs in the background, then `{sourceLabel, page, audio}`, or `null` when there is nothing to align. `sourceLabel` and `page` must match what `publish` reports once the song plays. Older hosts ignore both. See the [public types](starter/echo-workshop.d.ts).

Set `descriptor.rememberSelection: true` when `select` saves the user’s preferred result for the current track. Return its identifier in `automatic.preferredCandidateId`. The host exposes the preference action for every result, including the one already playing. The provider restores the saved result and preserves it when refreshing matches.

## Automatic LRC providers

Create a project with `node sdk.mjs init my-lyrics community.yourname.lyrics --template lrc-source`, or use the [LRCLIB example](lrc-source/plugin.mjs). Approve and run the plugin in Plugins. The **Match online** tab appears in lyrics settings when at least one running plugin registers a lyrics provider that supports matching. In that tab, select your provider under **Automatic lyrics source** to enable automatic matching. Disabling the last provider plugin hides the matching controls. Only enabled plugins resume on restart. Start development sessions again after a restart.

Plugins that register audio sources default to exact track ID lookup. Pass `{ title, matching: true }` for a lyrics provider that also supports title and artist searches. Standalone lyrics providers support matching by default and can opt out with `matching: false`.

During activation call `context.lyrics.registerProvider(id, { title }, async ({ track, signal }) => candidates)`. Keep both plugin and provider IDs stable. Pass the abort signal to your request. Return up to 24 candidates with the catalog record’s title, artist and one of `syncedLyrics`, `karaokeLyrics`, or `plainLyrics`. Optional fields include `translationLyrics`, `romanizationLyrics`, album and duration in seconds. Instrumental records may return `instrumental: true`. The callback also receives `automatic` for automatic versus manual lookups. Return an empty array for a miss. The plugin orders its results and may return one candidate with `recommended: true` and a `review.score` from 0 to 1. Automatic use requires complete track metadata and a recommendation that meets the listener’s `threshold` without a conflict. Unranked results remain available for manual selection. Register with `ranked: true` for longer multi-source lookups. Each lyric text field is limited to 512 KiB and the candidate list to 768 KiB.

## Artist portraits

Declare `"artwork.artistProvider"` in `gpui.requires.features`. During activation call
`context.artwork.registerArtistProvider(id, { title }, async ({ artist, signal }) => candidate)`.
`artist` contains `{ id, name, source }`, with `source` set to `Local` or `Legacy`.
Return the source's `artistName` with either a public HTTPS `imageUrl` or a PNG/JPEG `dataUrl`
carrying up to 256 KiB of image bytes. Return `null` if the identity is uncertain.
The host compares the trimmed names case-insensitively.

After the user runs and approves the plugin, ECHO requests missing portraits in the background as the user browses the artist wall or opens an artist. It preserves existing portraits and caches successful downloads. Stopping the plugin stops lookups and preserves cached images. Each plugin can register up to four providers, and each artist lookup tries up to four active providers.

Use `artwork.artist(id, source?)` to read the saved portrait as `{ width, height, dataUrl }`, or `null` when missing. The read method does not start a lookup. Plugins that only read portraits can declare `"artwork.artist"` in `gpui.requires.commands`.

Subscribe with `artwork.onArtistChanged(listener)` to invalidate visible thumbnails after a manual change or an automatic download. The `artwork.artistChanged` event carries a string `revision` and coalesces changes.

## Customize playback and track menus

Declare `"actions.native"` in `gpui.requires.features`. During activation use `actions.registerPlayerBar(id, { title }, run)` and `actions.registerTrackMenu(id, { title, localOnly? }, run)`. A player bar callback receives the current `track` or `null`. A track menu callback receives the selected catalog track with its ID and source. Both callbacks receive `signal` and can return `{ notice, page }` to display a message or open a page registered by the same plugin. Run `node sdk.mjs preview my-plugin --player-action my-id` or `--track-action my-id` with fixture data.

[ChroMAI](chromai/README.md) uses `library.localAudioFile(track.id, track.source)` from a single-track action. Declare `library.localAudioFile` under `gpui.requires.commands`. Native plugins receive the indexed absolute path or `null` for missing entries, CUE tracks and offline fixtures. Non-local sources and independent Core sessions reject the request. Check the file is still readable before use.

Declare `pages.scene.maxFps` to set a scene node’s `maxFps` to 0 for display refresh or 1–240 for a sampling cap. Omitting it preserves the existing cadence.

Declare `pages.scene.viewport` to use a scene with `viewport: true` directly as a standalone page’s `layout.body`. Set `hideHeader: true` and supply an `escape` action to hide the sidebar and player. Set `fullscreenAction` to the index of an action whose hit target toggles native fullscreen on click. The script limit is 192 KiB for viewport scenes and 96 KiB otherwise.

With `pages.workspaceLayout`, a standalone layout with a header can set `immersive` to fill the workspace and retain host back navigation. Enable `darkSurface` for a local dark palette including text editors. The optional `navigation` array accepts up to 16 button nodes. They move from the left column to the top in narrow windows.

With `pages.windowShortcuts`, a standalone window or a full-viewport scene with a hidden header, an escape action and no editable fields can map up to eight lowercase letters plus `space` to actions through `layout.windowShortcuts`. Only unmodified, non-repeating key presses outside text editors and context menus are handled. The page can supply an `escape` action to return from details.

### Custom main player bars

Add `"playerBar.layout"` to `gpui.requires.features` and call `playerBar.registerLayout(id, { title, items })` during activation. After enabling the plugin, users can choose its layout under **Settings → Appearance → Player bar layout**. The selected layout uses the host's appearance, progress style and playback state.

Items appear left to right. Use objects such as `{ type: 'track' }` for `track`, `previous`, `playPause`, `next`, `seek`, `like`, `lyrics`, `queue`, `volume`, `connect` or `spacer`. Include `playPause` and place each control or action at most once. Each plugin can register up to 4 layouts of 12 items each. For top-edge progress styles, `seek` places the time readout and keeps the slider along the top of the bar.

- **Flexible spacers.** Declare `playerBar.layout.multipleSpacers` to place multiple `{ type: 'spacer' }` items in `items`. The spacers have equal widths and each counts toward the 12-item limit.
- **Independent groups.** Declare `playerBar.layout.groups` and pass `groups: { left, center, right }` in place of `items`. Equal side regions keep the middle group centered in the available bar. The 12-item limit covers all three groups. When supporting older hosts, check `features` from `host.describe` before registering these layouts.

Use `{ type: 'action', id: 'my-action' }` to place a player-bar action registered by the same plugin. Its optional `icon` can be `listMusic`, `bookmark`, `heart`, `radio`, `clock` or `star`. Set `layoutOnly: true` to show it only in layouts that reference it. The host restores the selected layout from an approved installed plugin at startup and falls back to the built-in layout when space is limited or the plugin is unavailable. Lyrics, mini players and big-screen modes have their own bars.

Import the [Studio example](player-bar/plugin.mjs), or run `node sdk.mjs preview player-bar --player-layout studio` to inspect the original layout. Use `--player-layout spaced` for two spacers, `--player-layout centered` for the independent groups, or `--player-action now-playing` to try the callback.

### Custom lyrics player bars

Declare `playerBar.lyricsLayout` in `gpui.requires.features` and call `playerBar.registerLyricsLayout(id, { title, items, appearance })` during activation. Enable the plugin and choose its card under **Lyrics Settings → Player bar** on the lyrics page. The lyrics style gallery's **Player bar** tab and **Settings → Appearance → Lyrics player bar layout** share the selection. ECHO renders the lyrics, cover and settings panel alongside the plugin bar. The main player bar returns when leaving the lyrics page. Selecting a built-in style or disabling the plugin restores the native lyrics bar. Lyrics styles with their own stage transport keep those controls.

**Host version.** ECHO GPUI 26.12.03 introduced `playerBar.lyricsLayout.multipleSpacers` and `playerBar.lyricsLayout.groups`. Declare the features your layout requires in `gpui.requires.features`. If your plugin supports older hosts, call `await ctx.hostInvoke('host.describe')` and check `features` before registering the layout.

- Register up to four lyrics layouts with up to twelve items each. Include one `playPause` and one `seek`. The full-width seek rail sits at the top edge of the moving bar. Other items appear in order: `track`, `previous`, `next`, `like`, `playbackMode`, `volumeSlider`, `queue`, `desktopLyrics`, `lyricsSettings`, `spacer`, and registered `action` items.
- **Flexible spacers.** Hosts advertising `playerBar.lyricsLayout.multipleSpacers` accept repeated `{ type: 'spacer' }` items. Each counts toward the twelve-item limit. Place one between the left and middle groups and another between the middle and right groups. Both share the available space equally, so different outer group widths will offset the middle group from the window center. Declare the feature in `gpui.requires.features` when the plugin needs multiple spacers.
- **Independent groups.** With `playerBar.lyricsLayout.groups`, use `groups: { left, center, right }` in place of `items`. The side regions have equal width and the center group aligns with the window center. Include one `playPause` and one `seek` across the three groups and keep the combined limit of twelve items. The seek rail always spans the top edge.
- **Time.** Add `{ type: 'time' }` for elapsed and total time that follows playback, scrubbing, and track changes. Requires `playerBar.lyricsLayout.time`.
- **Volume behavior.** With `appearance.volumeBehavior: 'hoverFocus'`, the volume icon opens the slider on hover or keyboard focus and toggles mute and restore on activation. The slider stays open while hovered or dragged. Mouse release returns drag focus to the workspace and leaving closes the slider. Tab and arrow keys remain available. The default `'inline'` shows the slider directly. Requires `playerBar.lyricsLayout.expandableVolume`.
- **Live cover colors.** Use `appearance.colorSource: 'cover'` to bind the background, buttons, time, and both sliders to the current cover, with a host fallback for missing art. Slider sizes still apply. The default `'fixed'` uses the static appearance fields. Requires `playerBar.lyricsLayout.coverPalette`.
- `appearance.height`, `durationMs`, `hideDelayMs`, and `approach` set expanded height, slide duration, hide delay and bottom approach distance. Seek and volume drags keep the bar open. The lyrics settings panel reserves space above it. The collapsed seek rail remains interactive.
- `background` uses `0xRRGGBBAA`. `foreground`, `shadow` and slider colors use `0xRRGGBB`. Configure each slider with `thickness`, `thumbSize`, `track`, `fill`, and `thumb`. GPUI handles hover and drag. The playback-mode button follows the current mode, and the queue and desktop-lyrics buttons open ECHO controls.

Import the [Lyrics Player Bar example](lyrics-player-bar/echo.workshop.json). The `edge` layout uses two spacers between the favorite button, the playback controls and time, and the queue, desktop lyrics, and volume controls. The `centered` layout aligns the same controls in three independent groups and demonstrates expandable volume and cover colors. Run `node sdk.mjs preview lyrics-player-bar --player-layout edge` to inspect the spacers, or use `centered` to inspect the groups. See the [TypeScript declarations](starter/echo-workshop.d.ts) for ranges and defaults. Use `host.describe().features` to check host compatibility.

On Windows, run `npm run ui:inspect -- --lyrics-bar-test --screenshot` to send pointer and keyboard input to an isolated preview window and capture PNGs and `lyrics-bar-results.json`. Use `--lyrics-style <id>` for a style that uses the host bar, or `--exe <path>` to reuse a `ui-preview` build. Screenshots use FFmpeg with `gfxcapture` and require a logged-in Windows desktop.

| API | Customize |
| --- | --- |
| `playback.bookmarks` | List, add, jump to, rename and remove track bookmarks. Use the current track's `sequence` for `add` and `jump`. |
| `playback.savedSegments` | List, save, rename, relink, remove and play saved segments for local tracks. |
| `library.trackVersions` / `library.editTrackVersions` | Read members, suggestions and recording families. Use the original string `revision` for local version edits. |
| `library.linkedTracks` | Read tracks in their linked playback order. |

## Audio signal path

Use `audio.getSignalPath()` to display the current input format, output, DSP state, ReplayGain, resampling, buffering and underruns. Unavailable measurements are `null`. `trackSequence` identifies the same playback item as `playback.getCurrentTrack().sequence`. `audio.onSignalPathChanged(listener)` emits the initial snapshot and subsequent changes. Discover the command `audio.getSignalPath` and event `audio.signalPathChanged` in the host capabilities.

## Custom pages and actions

Call `context.pages.register(id, { title }, open)` during activation to add a sidebar page. Selecting it opens the returned native UI in the main content area. Register each page with its own ID so users can switch between pages and revisit them with Back and Forward.

Set `sidebarIconPath` per page in the second argument to `context.pages.register` or in an original ECHO manifest's `contributes.panels[]` entry. See the [starter](starter/plugin.mjs). Supply up to 1024 bytes of SVG path data (`d`) in a 24 × 24 viewBox. ECHO draws a 1.9-unit stroke in the sidebar color with round caps and joins and no fill. The icon follows theme and selection changes and leaves sidebar visibility unchanged.

Check support with `(await context.describe()).features.includes('pages.sidebarIconPath')`. You can skip this check if the default icon is acceptable. Older hosts, missing paths and malformed paths use the default plugin icon.

With `pages.sidebarVisibility`, set `sidebar: false` for a page opened from plugin management or through a `pageLink`. Main lyrics, desktop lyrics, companion lyrics, and lyrics settings pages stay off the sidebar by default. Set `sidebar: true` to give one of these pages a sidebar shortcut.

Call `context.pages.registerAction(id, ({ fields, data, signal }) => ...)` during activation. Use the returned method on header buttons (`headerActions`), page buttons, row actions or a field commit. Fields are submitted as strings. Return a new page to update the view. Persist changes with `context.storage`. Existing `handle` methods keep working.

Set `field.control.kind` to `choice` (1–16 labeled options), `toggle` (string value `true` or `false`) or `range` (min, max, step, optional unit). Toggle and range controls accept an optional `commit: { method, input? }`. Mark fields `advanced: true` and set the page's `advancedFieldsLabel` to group them under a disclosure. See the [LRCLIB settings page](lrc-source/plugin.mjs) and [public types](starter/echo-workshop.d.ts).

Run a settings action and query the provider in the same temporary session. This example contacts LRCLIB; omit `--automatic` for a manual lookup.

```sh
node sdk.mjs preview lrc-source --action page.action.save --fields '{"limit":"2","format":"fallback","instrumental":"false"}' --lyrics synced --automatic --track '{"title":"Space Oddity","artist":"David Bowie","durationSeconds":315}'
```

## Run your first plugin

1. Copy [starter](starter) from the SDK, or open **Plugins → Create → Create plugin example** in ECHO GPUI.
2. In **Plugins → Create → Run development package**, select the example's `echo.workshop.json`.
   In an app-generated project, find it in `content/`.
3. Approve the development session and open the example page. Edit `plugin.mjs` beside the manifest and save.
   ECHO reloads the example. Open the session log to see console output and startup errors.

Each development session runs trusted Node.js code with your OS account permissions. Its temporary plugin storage
survives reloads and is discarded when the session stops. A desktop session can access your current ECHO library and
playback state. CLI `test` and `dev` use a temporary library.

| Example | What to try |
| --- | --- |
| [Starter](starter) | Native page actions and private JSON storage |
| [Live library](live-library) | Library, playback and queue events that refresh a page |
| [My streams](stream-library) | Save HTTP(S) audio URLs, browse groups, and play tracks from other enabled plugins. |
| [Stream source](stream-source/plugin.mjs) | Use the stream-source template for an offline seekable test tone. Declare sources.session for plugin-owned sign-in, restore and quality selection. Declare sources.stream and set stream to true on the provider for bounded encoded byte reads. See the [types](starter/echo-workshop.d.ts). |
| [Navidrome](navidrome) | OpenSubsonic login, search, pagination and stream resolution. Use your own server to try login and playback. |

## Share a music source with other plugins

Declare `"sources.catalog"` in `gpui.requires.features`. Register a provider with `sources.registerProvider(id, {title}, {search, resolve, browse})`. The optional `browse({collectionId, page, pageSize, signal})` receives `null` for the root or a previously returned collection ID. Return `{tracks, collections, hasMore}`. Each collection has a stable ID, title and kind (`album`, `playlist` or `folder`). Return at most the requested number of entries in total. Pages start at 1 and hold up to 24 entries.

Use `await sources.list()` to discover enabled providers. Each descriptor contains `plugin`, `provider`, `title` and a `browse` flag. Pass a descriptor to `sources.search(source, query, {page, pageSize})` or `sources.browse(source, collectionId)`. Search-only providers remain discoverable. To queue a result, call `queue.submit({mode: 'append', tracks: [{kind: 'source', source, track}]})`. Use `play` or `playNext` for immediate or next playback.

The player resolves the stream when it needs to play. Use a stable `providerTrackId` and return playable URLs and credentials only from `resolve`. Queue snapshots persist the reference and display metadata. Restored entries need the provider enabled and signed in when applicable. When connected to a matching local Core, an enabled desktop provider shares its catalog and live login session with other controllers. Queue commands target the controller’s selected zone. Stopping the provider withdraws it. Restarting it with the same IDs makes queued references playable again.

For playback with the desktop closed, run `echo-server --local-core --database /path/to/library.sqlite --workshop-source community.stream-library`. Repeat the flag for additional providers. Install and approve the exact package in the workshop store beside the Core database, then stop its desktop instance before starting the Core. The Core opens the installed revision and its plugin data. Providers that need a login must restore their credentials when starting headless.

## Match a local track before playback

Declare `sources.localMatch` and call `sources.registerLocalMatch(async ({ track, signal }) => [])` once during activation. The host calls the first enabled matcher in plugin ID order while preparing a local lossy track. See [LocalMatchTrack and LocalMatchCandidate](starter/echo-workshop.d.ts). Return up to three ranked `{ source, track, lyricsProvider? }` references from registered providers. Include a stable track ID and positive duration in seconds. The optional lyrics provider belongs to the source plugin. Keep URLs and credentials in the provider and leave the queue untouched.

Stop work on cancellation. Matching, source resolution and FLAC verification share a 2.25 second deadline. The player keeps the original audio on timeout and can use an exact lyrics reference even if the stream fails verification. Privacy mode and disabled networking skip matching.

## Native lyrics pages

Declare `pages.lyricsView` in `gpui.requires.features` and register a page with `pages.register(id, { title, presentation: 'lyrics-view' }, open)`. Open it from Plugins to mount a `WorkshopPage` or declarative `layout` in the lyrics stage. The host keeps its transport and back button. Escape returns to the previous workspace page, and F5 toggles fullscreen. The `lyricsView` callback argument describes the usable content size, reserved insets, fullscreen and focus state, and the page invalidation interval.

When the host advertises `pages.lyricsFullBleed`, a main lyrics page can register `fullBleed: { background: '#f2efe7', ownsTransport: true }`. The background color or `layout.backgroundImage` fills the window, and layout insets are removed. The close button and window controls remain available. Set `ownsTransport` to `true` when the page provides its own playback controls. To support older hosts, check `host.describe` before passing `fullBleed`.

Main lyrics pages can read `lyricsView.safeArea` with `pages.lyricsView.safeArea`. Its `top` and `bottom` are logical pixels reserved from the full window edges. A regular page already excludes the insets, so extra top padding is `Math.max(0, (lyricsView.safeArea?.top ?? 0) - lyricsView.insetTop)`. In `renderFrames` use both distances directly. Older hosts and other targets may omit this field.

The `backButton`, `cornerControls` and `dragRegion` rectangles use `[x, y, width, height]` in logical pixels from the top left of the window. Hidden controls retain their slots. ECHO handles dragging on blank space within the strip, respecting buttons, explicit hotspots and resize edges. In fullscreen `dragRegion` is `null`.

Register `lyricsStyle: true` on a main lyrics page with `pages.lyricsStyles` to make it selectable in the gallery. A full-bleed page with its own transport is included by default. Use `lyricsStyle: false` to opt out. ECHO remembers the selection and restores an approved plugin when the lyrics page reopens. Picking a built-in style, applying an appearance preset with a built-in style, or disabling the selected plugin clears the Workshop choice.

For a custom renderer, declare `pages.lyricsFrames` and provide `renderFrames({ lyricsView, signal, publish })` on a main, desktop, or companion lyrics page. Return `{ type: 'lyricsFrames' }` as the layout body. Await each `publish(width, height, bgra)` before reusing its tightly packed top-down BGRA bytes with straight alpha by default. The maximum is 3840 pixels on either side and 3840 × 2160 total pixels. The callback receives the full drawing area plus the reserved control insets. ECHO aborts the old callback when the page closes, becomes hidden, or the viewport changes. The SDK preview and `--workshop test` both check the first frame.

For a transparent main lyrics frame over the selected ECHO lyrics background, declare `pages.lyricsFrameBackdrop` and set `hostBackdrop: true` on the frame node. The frame callback receives `lyricsView.hostBackdrop` and `appearance.lyricsInk`. `artwork.onCurrentChanged` reports source changes while playing or paused, and `artwork.current(sequence)` reads the corresponding cover. For offline analysis of the current track, declare `audio:analysis-input` and `audio.canvas.analysisInput`. The command returns an authorized local or cached file, its decoder and source range, or `null` when the source is unavailable.

- Subscribe to `lyrics.onChanged` for a current lyrics revision and subsequent changes. Pass the revision and, when available, the sequence to `lyrics.getCurrent` to fetch the matching document. When the library has no lyrics, this call can return an unsaved match from the current playback. `lyrics-changed` indicates that a track or revision changed during the request.
- Use `playback.getClock()` for a timestamped position and `playback.onClock()` for changed clock samples at up to 20 Hz. Reset interpolation when playback pauses or the track sequence or seek generation changes. Invalidate the page only when its visible content changes.
- `artwork.getPalette(sequence)` returns the current cover's average RGB. `artwork.current(sequence)` and `artwork.track(id, source)` return thumbnails. The normal queue, history, library, signal path, and private storage APIs are available to native plugins.
- A native lyrics page action can use `{ label: 'Copy lyrics', method: 'lyricsView.copyText', input: text }` to copy up to 32 KiB of plain text when activated by the user.
- `pages.animatedTransform` enables an `animatedTransform` node with a stable `id`, horizontal offset `x`, `opacity`, `durationMs`, and a child `node`. The host interpolates on its frame clock, retargets from the current position, and snaps to the destination with reduced motion.
- Hosts with `pages.lyricsView.surfaceId` provide an opaque mount ID in `lyricsView.surfaceId`. It survives refreshes and resizes and changes when the page reopens. Use it to reset transient menus and scroll transitions.
- Buttons can use `lyricsView.setFullscreen` with a boolean `input`, `lyricsView.back` to return to the previous workspace page, or to the styles list from inline settings, and `lyricsView.openDsp` to open the host DSP workbench. On hosts with `pages.lyricsStyles.open`, a main lyrics page can use `lyricsView.openStyles` to open the host style gallery.

Declare the permissions you use in `gpui.lyricsViewPermissions` and include the desktop permissions in the page descriptor. `clipboard:write`, `window:fullscreen`, `audio:dsp-ui` and `lyrics:import` enable the corresponding buttons. The `lyricsView.importLyrics` action opens a host file picker for the current track. `ui:system-fonts` adds font family names to the layout callback. Layout also includes lyrics preferences, theme colors and visibility. Set `transparent: true` to layer the page over the host lyrics background or MV.

List up to four package-relative TTF, OTF, WOFF or WOFF2 resources in `gpui.lyricsViewFonts`. The host validates each asset up to 8 MiB after decompression and reports the usable families in `lyricsView.bundledFonts`. Set `fontFamily` on a text node to select a family.

- With `lyrics:match`, `lyrics.matchCurrent(sequence, source)` applies a timed recommendation from an enabled provider returned by `lyrics.providers()` to the current track while preserving existing lyrics. `playback.getMusicMetadata(sequence)` reports available BPM, beat offset and genre.
- With `audio:canvas`, `audio.canvas.start({ sequence, buckets: 4096, spectrogram: true })` starts analysis of the current accessible local audio file. Poll `status(id)` and call `release(id)` to cancel or discard the job. Results contain stereo envelope, peak and RMS data and an optional stereo spectrogram stored in column-major bytes.
- With `audio:stereo-telemetry`, use `audio.visualization.open(options)` and poll `read(id)` at the negotiated interval. Call `close(id)` when done. The Audio Host provides bounded waveform and spectrum frames with channel balance and phase correlation. Choose `{ measurements: true, loudness: true }` for channel meters and available loudness measurements. Reopen after a track or output replacement or an expired subscription.

Run `node sdk.mjs preview lyrics-view` to try the example with offline data.

### Custom transport in lyrics styles

- On hosts with `pages.enterTransition`, wrap the transport in `{ type: 'enterTransition', node, enter }` for a one-time fade and vertical offset. Refreshes at the same layout position carry on the current animation. With Reduce Motion enabled, the host shows the controls immediately.
- `playback.getTransport()` captures `{ state, clock }` together. Use `canToggle`, `showPause`, `canPrevious`, `canNext`, and `canSeek` to render controls for the current source. `playback.onTransportChanged()` supplies the initial state and changes to playback, seeks, or the queue. Use `playback.onClock()` for animated timing.
- Pass the rendered `clock.trackSequence` to `playback.seekTrack(sequence, seconds)` or `seekTrackBy(sequence, deltaSeconds)`. The host rejects a seek when the song has changed. A lyric line's target is `Math.max(0, (line.timeMs - document.offsetMs) / 1000)`.
- `queue.getWindow({ queueId: state.queueId, sequence, before: 2, after: 5 })` loads up to 16 rows on either side of the current item. `currentIndex`, `previousIndex`, and `nextIndex` are zero-based queue indices. In shuffle mode, the next index can be outside the window. Fetch it with `queue.get` using the same queue ID. Refresh after a track or queue change.
- `queue.editItem(queueId, occurrenceId, { action: 'playNext' | 'remove' })` waits for the host and targets one occurrence, even for repeated tracks. Use `queue.playItem(queueId, occurrenceId)` to play it.

The main lyrics example combines transport buttons, a seek slider, line jumps, and queue actions. Preview it with `node sdk.mjs preview lyrics-view --page current-lyrics`. Standalone clients can use the same read and write methods on `core.playback` and `core.queue`.

### Authoring a custom lyric stage

With `lyrics.timeline`, build `const timeline = lyrics.createTimeline(document, { extraOffsetMs: 0 })` once per track, revision or offset change. Use `const index = timeline.indexAt(clock.positionSeconds)` on each tick. The last line starting at or before that position wins ties. Before the first line or without synced lyrics the index is -1. The time-ordered `timeline.lines` skips blank lines and preserves original line objects. Use `timeline.seekSeconds(index)` with the original track sequence for clicks. It returns null for invalid indices. Pass `timeline.offsetMs` to the stage. It combines the document offset and integer millisecond adjustment, capped at ±60 seconds. Require `lyrics.timeline` or check for `lyrics.createTimeline` on older hosts.

Declare `pages.lyricsStage` and place a `lyricsStage` layout node in a native main or desktop lyrics page. Bind `sequence` to the current track. Pass the lyric document's `offsetMs` to offset the shared stage clock. The stage stops drawing if the sequence changes.

- Layers are painted in array order. Text layers support normalized position, alignment, size, font family, base ink, and highlight ink. `lyrics.stageRuns(line)` preserves spacing and punctuation when converting lyric words to runs. You can author runs directly. A start and end time sweep through the run. A start time alone applies a discrete highlight. The host shapes the entire line together.
- Shape layers draw the existing canvas rectangles and polylines. Ordered keyframes animate relative X/Y offsets and opacity, with linear, ease-in-out, or ease-out interpolation. Pause holds the pose and seeking recomputes it. Reduced motion uses discrete keyframes and highlight updates.
- Hotspots take a normalized rectangle and a `pages.registerAction` callback. The optional `click` action handles the rest of the stage. Callback `data` contains `{ sequence, hotspot, x, y, input }`. Keyboard activation uses the center of the focused region.

Each stage accepts 32–1200 logical pixels of height, 64 layers, 32 keyframes per layer, and 32 hotspots. GPUI paints word progress and layer animation. Invalidate the page when the visible lines or scene change. Run `node sdk.mjs preview lyrics-view --page designer-stage` to see the example definition.

### Use the built-in lyric list

Run `node sdk.mjs preview lyrics-view --page turntable` to inspect the [Turntable example](lyrics-view/turntable.mjs). Install it in ECHO to see the native list, rotating album sleeve and spectrum. Drag the record to move the window. Click the title to open the queue. Add `--action lyricsView.openQueue` to the preview command to inspect the method and input in `nativeAction`. The desktop app checks permissions and runs the action.

With `pages.lyricsReader`, add `lyricsReader: { rect: [0.12, 0.14, 0.76, 0.68], align: 'left', size: 32, rowHeight: 86, ink: '#FFF3D9', contextOpacity: 0.46 }` to the main page's **layout**. The host draws the native list above your other layers and handles following playback, word highlighting, secondary lines, backing vocals and seeking without a plugin clock listener. Its rectangle uses fractions of the whole window, including the insets. Choose left, center or right alignment, a base size of 10–128, minimum row height of 24–420 logical pixels and context opacity of 0–1. Overrides only apply while mounted.

### Stage media and native actions

With `pages.lyricsStage.media`, use these drawings in `layers[].draw`. Their rectangles are normalized to the stage. Only the main window supplies the current artwork and extra window drag regions.

- `cover` reuses the current texture with optional corner radius. With `circle: true`, set `rpm` from −120 to 120 and `hole` from 0 to 0.49 of the diameter. Missing artwork draws nothing.
- `gradient` takes `from`, `to`, optional endpoint opacities `fromOpacity/toOpacity`, angle in degrees (±360), and radius (0–1024).
- `spectrum` uses 2–128 bars, up to 512 per stage, `ink`, optional `endInk`, `mirror`, `gain` (0–12) and `floor` (0–1).
- `progress` uses playback time independent of the lyric offset. Supply `endMs`, `ink`, `track`, optional `startMs` and a thumb diameter (0–64). Use a hotspot to seek.
- `pages.lyricsStage.effects` adds layer `clip` and `loopMs` (16–3600000 ms, at least two keys within the period), plus text `wordLift` (±64 pixels) and `wordGlow` (0–1). Reduced motion disables loops, rotation and word emphasis.
- `pages.lyricsStage.dragRegions` allows up to eight stage-relative window drag rectangles. Hotspots take priority. Fullscreen and native title bars ignore the extra regions.
- `pages.lyricsStage.actions` permits gesture-only hotspots without click actions. A click can call a host action such as `lyricsView.openQueue` directly, with its original input and the usual permission checks.
- `lyrics.timeline.window` adds `timeline.windowAt(seconds, { before: 2, after: 2 })`. It returns adjusted time, index, milliseconds to the next line and up to 32 surrounding rows per side. Each row exposes its original line, distance, active state, line progress, word index (−1 in gaps) and word progress. Multiple voices may be active together. Unknown final durations stay at zero progress.

### Native layout, motion and input

Run `node sdk.mjs preview lyrics-view --page studio` to inspect the [Studio example](lyrics-view/studio.mjs). Install it in ECHO, play a track and select 浮光 · Studio in the gallery for native measurement, input and audio response. Drag or scroll to browse lines, click to seek and hold to return to the current line. Move to the bottom edge for the transport.

Give each stage a unique `id` and register `onStageEvent(event)` on the main or desktop page for measurements and gestures. Declare the features you use or check `host.describe` on older hosts. See [the SDK types](starter/echo-workshop.d.ts).

- **Layout** (`pages.lyricsStage.layout`). Text accepts `maxWidth` (0.01–1 of stage width), `maxLines` (1–12), `minSize` (8 through the original size), `lineHeight` (0.8–3 times the font size) and a unique `measure` ID. Overflow after fitting is clipped. Initial or changed layout produces a `measure` event with stage width and height and a `text` array of `{ id, width, height, fontSize, lines, clipped }` in logical pixels before animation. Avoid invalidating on every measurement.
- **Motion** (`pages.lyricsStage.motion`). Give visible rows a shared `draw.y`, use `lyrics.stageRuns(line)` and set `keyframes: timeline.scrollFrames(i, { spacing: 0.14, radius: 2 })`. Radius ranges from 1 to 6, spacing times (radius + 1) must fit within 1, and duration is 0–5000 ms. Custom frames accept `scale` (0.25–3), `blur` (0–4 logical pixels of multi-sample soft focus) and `easing: 'spring'`.
- **Input** (`pages.lyricsStage.events`). Add `gestures: { hover: true, wheel: true, drag: true, longPress: true }` alongside the hotspot action. Events carry `stageId, surfaceId, sequence, signal`. Pointer events add `hotspot, x, y, dx, dy` for enter, leave, wheel, dragStart, drag, dragEnd and longPress. Positions are normalized. Drag distances from the press and wheel deltas are logical pixels. Dragging 4 pixels or holding 480 ms suppresses the click. Wheel and drag traffic is throttled and a full queue can drop events. Stage `contextMenu` takes 1–8 row menu items and supports right click and keyboard access.
- **Audio** (`pages.lyricsStage.audio`). Layer `audio` selects a spectrum `band` from low to high (0–1), with optional `scale` (−0.75 to 1), `lift` (−0.5 to 0.5 stage heights) and `opacity` (−1 to 1) adjustments. The host uses the base pose when paused, with reduced motion or without spectrum data.

Main pages may combine `fullBleed` with `lyricsBackdrop` (`pages.lyricsView.backdrop`). Use `'current'` for user preferences or request a native background such as `'flowingLight'` or `'coverMesh'`. Host availability and entitlement checks still apply. Adapt to `lyricsView.appearance?.lyricsInk` and `artwork.getPalette(sequence)`.

Bind `lyricsControls` (`pages.lyricsView.controls`) to a `playerBar.registerLyricsLayout` ID in this plugin. Include playPause and seek, then add volumeSlider, queue or lyricsSettings. Leave `ownsTransport` false. Buttons and menus may call `lyricsView.openQueue` or `lyricsView.openSettings`. These choices leave saved background and bar preferences intact.

Register `desktop-lyrics`, `companion-lyrics`, and `lyrics-settings` with `pages.lyricsTargets`. Open a desktop or companion contribution from Plugins to mount it in the corresponding native window. The companion requires a connected external player and provides its current playback and lyric line in `lyricsView.externalPlayback`. A `settingsPage` links to a `lyrics-settings` page in the same plugin. The main lyrics style card opens its settings within the style gallery. Desktop and companion settings have their own entry points. Use private `storage` to persist values. With `audio:dsp-ui`, `lyricsView.openVst3Manager` opens an inventory of installed VST3 plug-ins with file reveal.

With `pages.lyricsStyles.preview`, set `lyricsStylePreview` to a package-relative PNG. The default path is `previews/<page ID>.png`. Style cards use a 16:9 preview and accept images up to 1920 × 1080 and 1 MiB. A 640 × 360 screenshot works well at card size. Declare `pages.lyricsSettingsGallery` to require inline settings. Inside the gallery, `lyricsView.inStyleGallery` is true and its dimensions describe the content area. Main lyrics frames receive the selected host transport inset and can use `frameIntervalMs` to pace rendering.

With `pages.lyricsFrames.alphaModes`, choose `alphaMode: 'premultiplied'` to submit premultiplied BGRA. With `pages.lyricsFrames.liveViewport`, set `liveViewport: true` on the frame body and subscribe via `onViewportChanged`. `scaleFactor`, `pixelWidth`, and `pixelHeight` describe pixel density and the drawable size. Older frames restart when the viewport changes. Native input, focus and accessibility come from `layout.frameOverlay`, `header` and `footer` with `pages.lyricsFrames.controls`.

`pages.lyricsGpu` accepts a root body `{ type: 'lyricsGpu', wgsl, playbackClock: true }`. Supply a bounded `echoColor(uv, time) -> vec3<f32>` shader. ECHO renders directly to its native GPU surface. The playback clock uses seconds. Use the frame API for renderers that produce BGRA outside the host.

Hosts advertising `pages.lyricsGpu.animationClock` accept `animationClock: true` for ambient animation. Elapsed seconds continue across pauses, seeks and track changes. Choose only one clock. The host stops requesting animation frames when hidden or when reduced motion is enabled. Omit this field on older hosts.

Check `host.describe` before using these optional features. Omit unsupported fields.

- `pages.lyricsGpu.lightBackground` enables `lyricsGpu.lightBackground: true` for dark controls on a light stage.
- `pages.lyricsStage.followLayer` lets a hotspot follow the keyframed translation of a zero-based `followLayer` index. The rectangle ignores scale and audio response. Fully transparent layers release their hotspots.
- `pages.rangeRail.playbackSequence` lets a lyrics range control set `rail.playbackSequence` to the current track instance. The host displays playback seconds until a drag starts. The normal commit action handles release.
- `pages.glyph.repeatOne` adds the `repeatOne` icon.

With `pages.lyricsStyles.presets`, a main lyrics style can offer `lyricsPreset: { capture, apply }` to save and restore up to 16 KiB of portable parameters. `pages.lyricsStyles.accessories` enables selectable desktop and companion lyrics styles, with independent saved selections and the same preview and settings linkage.
Declare `files.importJson` and call `hostInvoke('files.importJson')` from a page action to import track settings or other JSON data. The native picker reads one user-selected JSON object up to 2 MiB. The host returns the parsed object, or `null` on cancel.

- A `canvas` layout node draws `rect` and `polyline` commands in GPUI. Coordinates range from 0 to 1. Stroke widths are in logical pixels. Each canvas accepts up to 256 commands and each page up to 16,384 points.
- `artwork.getPalette(sequence)` includes the average and up to four `#RRGGBB` swatches. `artwork.onPaletteChanged` observes palette changes for the current track sequence.
- The current online source provider can register a complete cached FLAC, WAV, MP3, Ogg, or Opus file with `audio.canvas.registerCachedAsset(sequence, relativePath)`. The path is relative to the provider's private data directory. Use the existing `start`, `status`, and `release` methods to analyze it.

Try `--page desktop-lyrics`, `--page companion-lyrics`, and `--page lyrics-settings` with the example.

### Custom WGSL

Check `host.describe` for `pages.wgsl`. Windows, macOS and Linux render a `shader` layout node through the native GPU path. On macOS, the host translates the validated source to MSL and hands a Metal-rendered Core Video surface to GPUI. One node per page may define `fn echoColor(uv: vec2<f32>, time: f32) -> vec3<f32>` in up to 8 KiB of WGSL. The host supplies normalized coordinates and the node's optional `time`. Heights are 16–720 logical pixels. The function can use math and branches under the host's limits for resources, loops, and entry points. See `--page shader` for the example. Run the host's `--workshop test` to validate shader compilation.

### VST3 effects and vendor editors

With `audio:dsp-ui`, a host button can open the VST3 manager using `lyricsView.openVst3Manager`. Users can also open it from DSP → Advanced → Processing order. During local ECHO Pro mono or stereo PCM playback, users can choose effect classes from installed modules and run up to eight instances in series, with independent ordering, bypass, removal, and vendor editors. Compatible PCM format changes reconfigure the same instances. Effect order and plug-in state are restored on restart. After an unclean Audio Host exit, restored effects start bypassed. Editors use HWND on Windows, AppKit on macOS, and X11 or XWayland on Linux. The read-only `audio.vst3.getStatus()` method lists instances with processing status and latency. The original status fields describe the final instance in the chain.

## Native theme extension

A theme package's `theme.json` carries colors that original ECHO also reads. To switch on signature decor in GPUI, put `gpui-theme.json` beside it and list it in the manifest's `files`. Original ECHO ignores the file, so one package works in both. Hosts whose `features` include `themes.native` support it. See the [schema](schemas/gpui-theme.schema.json) and the [The Dark Side of the Moon](extensions/dark-side-of-the-moon/README.md) package.

- `light` and `dark` each set the decor colors: a three-stop `titlebar` wash, two `selected` sidebar colors, two `progress` colors, the `like` heart and the tab `mark`. `wash` and `washAngle` lay a three-color gradient under the whole window. `spectrum` lists six bands from low to high for the spectrum parts; without it the host splits the progress colors into six.
- `mark` picks the active tab mark: `zigzag`, `meter`, `wave`, `cursor`, `dimension`, `seal` or `prism`.
- `parts` switches on signature parts. Each one only changes how its component draws. Unknown parts or values draw the standard way, so a newer theme still applies on an older host.

| Part | Value | Effect |
| --- | --- | --- |
| `progress` | `beam` | The main progress bar plays as a thin ray up to a small prism at the playhead, trailing a short spectrum. |
| `playButton` | `prism` | The play button is a prism; while playing, light enters on the left and the spectrum breathes on the right. |
| `nowPlaying` | `spectrum` | Now-playing markers become six spectrum bars. |
| `selection` | `refraction` | The selected sidebar row sends a ray through a small prism at its end. |
| `entrance` | `sweep` | When the theme is applied or the window opens, the spectrum sweeps once along the title bar. |
| `backdrop` | `glow`, `stars`, `band` | Window layers: a light source at the top left, stars on dark sides, and a spectrum band across the page. Needs `wash`. |

Imported or subscribed themes appear under the **Workshop** tab of **Settings → Appearance → Theme presets**, where users switch to them. When an item updates, the new version is imported the next time subscriptions sync on the plugin pages. Publishing checks `gpui-theme.json` and refuses a malformed file. Motion follows the system's reduced-motion setting. Backdrop layers are static shapes drawn from the window size; they read no files and do not keep repainting.

## Build and verify

The [SDK ZIP](https://github.com/Moekotori/echo-gpui-workshop-sdk/releases/latest) includes an offline tool.
Run these commands from the extracted SDK with Node.js 18.17 or later. No npm install is needed.

```sh
node sdk.mjs templates
node sdk.mjs init my-plugin community.yourname.my-plugin
node sdk.mjs check my-plugin
node sdk.mjs capabilities
```

Use `--template stream-library`, `--template live-library` or `--template navidrome` to choose another starter. The offline check reads the
native GPUI manifest, validates the entry path, and checks entry syntax without running the plugin.
Use `--workshop test` in ECHO GPUI to validate the runtime and `--workshop pack` to create the install ZIP.

### Home discovery, current media and lyrics

Native plugins and standalone Core clients share the same library methods. Use `library.folderRoots()` to find indexed music folders and `library.folderChildren(root, { parent, after, includeSummary })` to browse up to 24 children at a time. Pass the returned `next` as `after` for the next page. Set a local album's rating with `library.setAlbumRating(id, stars)` (1–5), or pass `null` to clear it. API 2 plugins need both `library:read` and `library:path` to read folders, and `library:personal-write` to change a rating.

Use `queue.playTrack(id)`, `playNextTrack(id)`, or `appendTrack(id)` for individual tracks. To play or append an album, artist, genre, or liked tracks, pass a collection such as `{ kind: 'album', id }` or `{ kind: 'liked' }` to `queue.playCollection` or `queue.appendCollection`. Playback controls include `pause()`, `resume()`, `toggle()`, `stop()`, `previous()`, `next()`, `seek(seconds)` and `setVolume(0..100)`.

Native plugins and standalone Core clients expose `overview`, `activity`, `sections`, `daily`, `year`, `sample`, `recommendations` and `excludeTrack` under `home`. Use `library.listeningMix(recipe, exclude?)` to build a mix and `library.searchLyricLines(query, after?)` to page through matching local lyrics. Pass the returned `next` cursor until it is null.

Use `media.current()` for the playback sequence and MV identity, and `lyrics.providers()` for the active provider directory. Declare `lyrics:match` in `gpui.lyricsViewPermissions` to call `lyrics.search({title, artist}, {plugin, provider})`. After the listener selects a candidate, call `lyrics.applyProvider({expectedSequence}, candidate)`. A local track can also be addressed with `{trackId}`. Use `lyrics.editCurrent(expectedSequence, edit)` to adjust the offset, mark an instrumental or clear an override.

API 2 plugins use the same JavaScript methods under `echo`. Check colon-separated action IDs and permissions with `echo.host.getFeatureAvailability`. Native manifests may require every command in `host.describe`, including collection playback, status and cancellation.

### Discover and require host APIs

`node sdk.mjs capabilities` prints the SDK snapshot. `echo-gpui --workshop capabilities` prints the installed
build's native API, matching its `host.describe` response. In a native manifest, set
`gpui.requires` to `{ "commands": ["library.playlistItems"], "events": ["library.changed"] }`
when those APIs are required for startup. New hosts check this declaration when opening the package.
Older builds may ignore it. Use `host.describe` for features that have a fallback.
Device availability and permission checks still apply when a command runs.

`node sdk.mjs capabilities --original-catalog path/to/capability-catalog.json` compares original API 2
action names against the GPUI legacy Bridge dispatcher. The comparison covers direct dispatch.
Runner-local, network-routed, and theme actions are outside its scope. The snapshot lists registered
runner-local actions under `original.runnerActions`.

Original API 2 plugins can call `echo.host.getCapabilities()` and `echo.host.getFeatureAvailability(actionId)`
for support, permission and availability in their current session. Check `available` before enabling a control.
Legacy event handlers can subscribe with `echo.events.on(name, handler)`. The runtime `getCapabilities().events` lists subscribed-eligible events for the current permissions.
Native plugins can use `library.onFavoritesChanged(handler)` when only local favorite changes matter.

### Check an original ECHO plugin before migrating

The [original API 2 extensions and osu! example](original/README.md) cover trusted web sessions, beatmap imports,
Steam presence, PNG export, secure storage, native pages, and player and track menu actions.

```sh
node sdk.mjs check-original ./my-original-plugin --action library:getTracks --event playback:status
node sdk.mjs check-original ./my-original-plugin/content/community.echo --json
```

Pass an original project directory, its `echo.workshop.json`, an inner API 2 manifest, or a `.echo` package.
When you pass the outer Workshop manifest, the check verifies its embedded package size and SHA-256.
Use repeatable `--action` and `--event` flags to check permissions for the calls you plan to retain.
An unlisted name gets a warning. Errors return exit status 1, and `--json` exposes structured issues for CI.
The checker reads package metadata without executing the entry. Run GPUI's `--workshop test` for runtime validation.

### Local catalog lookup and rule search

Use `context.library.summary()`, `album(id)`, `albumForTrack(trackId)`, and `artist(id)`
to read local catalog data by ID. `albumFavoriteStates(ids)` accepts up to 200 album IDs
and returns a Boolean for each ID. Missing albums return `false`.

`context.library.searchTracks(rules, { page, pageSize })` searches matching tracks by
smart-playlist rules and returns `{ items, page, pageSize, total, hasMore }`. Pages start at
1 and hold up to 100 tracks. Search covers every matching candidate independently of the
saved playlist limit. Use the installed host to test rule queries with your library.

### Related albums, editions, and similar tracks

- `library.relatedAlbums(id, source?)` returns up to 12 other albums by the album artist.
- `library.albumVersions(id, source?)` returns the primary edition ID, linked editions, suggested editions, and measured loudness ranges in LU by album ID. Both album queries default to `Local` and accept `Legacy`.
- `library.similarLocalTracks(id)` returns up to 24 similar tracks from the local catalog. Matching uses catalog data such as artist, genre, tempo, and release year and runs locally.

Declare each command your plugin needs in `gpui.requires.commands`, for example `library.albumVersions`. Standalone apps can check support with `core.describe()` and call the same methods on `core.library`.

### Artist and music credits

- `library.artistByName(name, source?)` resolves a catalog artist using the host's name and alias rules. It returns `null` when no artist matches.
- `library.artistCredits(name, source?)` looks up roles such as composer, conductor, and performer by credited name and returns how many tracks are associated with each role.
- `library.albumCredits(id, source?)` reads people, works, and movement relations, plus named credits where legacy credit data is available.
- `library.trackArtistCredits(id)` reads the local track's original artist credit, resolved names, suggested split, and manual override status.

The first three methods default to `Local` and accept `Legacy`. Plugins and standalone clients can check for the corresponding host commands by name.

### Organizing local playlists

- `library.findTrackInPlaylists(trackId, { page, groupId })` finds stored occurrences in manual playlists. Each occurrence has its own `itemId`, even when a track appears multiple times in the same playlist. Pages start at 1 and contain up to four occurrences.
- `library.appendPlaylistTracks(id, trackIds, policy)` appends in input order. With the default `ask` policy, a duplicate returns `newCount` and `duplicateCount` before any tracks are written. Use `onlyNew` to skip duplicates or `keepAll` to preserve them.
- `library.transferPlaylistItems(id, targetId, itemIds, mode)` copies or moves the selected IDs from `playlistItems` or a reverse lookup. Existing occurrences in the destination count toward the selected quantity. A move returns a `recoveryId` for `library.restorePlaylistRecovery({ kind: 'items', id: recoveryId })`.
- `library.playlistGroups({ page, playlistId })` lists groups and marks the group containing the supplied playlist as `assigned`. `library.playlistsInGroup(groupId, { page, search })` browses group contents. Pass `null` for ungrouped playlists.
- `library.editPlaylistGroup(change)` accepts `create`, `rename`, and `assign`. Include `playlistId` to assign a playlist as part of group creation. Assign a `null` group ID to remove a playlist from its group.

Standalone clients expose the same methods on `core.library`. Each append or transfer accepts up to 1,000 entries. Transfers require matched playlist entries.

### Original API 2 catalog lookup

API 2 plugins use `echo.library.getSummary()`, `getAlbum(id)`, `getAlbumForTrack(trackId)`,
`getArtist(id)`, `favorites.getAlbumStates(ids)`, and `searchTracks({ rules }, { page, pageSize })`
with `library:read`. Searching by file path or folder requires `library:path`.
The search response omits local file paths.

### Favorites

`context.library.toggleTrackLiked(id)` and `toggleAlbumLiked(id)` return the committed `liked` state.
Use `setTracksLiked(ids, liked)` to update up to 256 tracks together and `trackFavoriteStates(ids)`
to read up to 200 states. `setArtistFavorite(id, favorite)` sets the local artist's favorite state.
Use a track ID and a zero-based position with `moveLikedTrack(id, position)`.

Original API 2 plugins use `echo.library.toggleTrackLiked` and `toggleAlbumLiked` or
`echo.library.favorites.moveTrack(itemId, position)` with `library:control`.
For `moveTrack`, pass the list item ID from `favorites.getTracks()`.

### Edit local track lyrics

Read the current track or a local track with `context.lyrics.get(trackId?)`. Apply an LRC, TTML, or
plain-text document with `applyCustom(trackId, text, format)`. Use `setOffset(trackId, offsetMs)`
or `setCurrentOffset(offsetMs)` for track timing. The host clamps the stored offset to ±10 seconds
and returns it separately from the lyric timestamps. `markInstrumental(trackId)` suppresses lyrics.

`clearOverride(trackId)` restores the normal lyric source lookup and preserves the saved offset.
These edits update the GPUI library override and retain the original media file tags.
Original API 2 plugins use the same operations through `echo.lyrics`, with `clearCache(trackId)`
for reset. A plugin declares `lyrics:read` for reads and `lyrics:write` for edits.
Use the installed host to test edits with a local track.

### Private records and cache

Use `context.storage.records` for durable JSON records. `set(bucket, key, value, summary, budget, expectedRevision?)`
returns the new revision. Pass `null` to create only, the current revision for a conditional update, or omit it
to write unconditionally. Conditional writes and deletes can return `record-conflict`. Each budget has
`maxEntries` and `maxBytes`. `list(bucket, { limit, before })` returns at most 50 summaries per page.
Pass the prior `nextCursor` as `before`. Summaries accept up to 2 KiB.

Use `context.storage.cache` for reusable results. `cache.set(bucket, key, value, { maxEntries, maxBytes, expiresAt })`
takes an absolute Unix timestamp in milliseconds. Adding a value removes expired entries and evicts least recently
used entries to meet both budgets. Add `ifAbsent: true` to preserve an existing unexpired value.

Original API 2 plugins use `echo.storage.records` and `echo.storage.cache` with `fs:plugin`. The
`echo.storage.files` namespace also provides private get, set, remove, records and cache within the
GPUI-managed plugin directory. Existing GPUI key-value entries keep their previous storage.
For secrets, use `context.credentials`. Verify persistence across restarts in the installed host.

### Playback controls and DSP

Use `await context.audio.output.setComputeBackend('pcm', 'cuda')` or pass `'sdm'` to select the FIR backend for that playback stage. Read `pcmFirBackend`, `sdmFirBackend` and `sdmTerminalBackend` from the local playback or ECHO-rendered network DSF signal path's `processing` object. Inactive stages return `null`. The GPU must pass precision and timing checks. The terminal SDM stage runs on the CPU. API 2 plugins can call the same setter on `echo.audio.output` with `audio:output-write`.

Native Workshop plugins can process their own interleaved mono or stereo Float32 buffers with `context.compute.convertAudio({format: 'pcm', sourceRate: 44100, factor: 8, channels: 1}, samples)`. The result contains `data`, the actual `firBackend`, and a nullable `fallbackReason`. PCM supports input rates from 8 to 384 kHz and factors 2, 4 and 8. Use `format: 'dsf'` with ECHO Pro for a complete DSF byte array. For 44.1 or 48 kHz input, FIR factors 4, 8, 16 and 32 produce DSD64 through DSD512.

Call `await context.compute.getCudaStatus()` to probe the device visible to the Workshop worker. It returns `available`, `deviceName` and a reason when unavailable. Use `firBackend` on each conversion result to see whether that workload ran on CUDA.

Run an authored kernel with `await context.compute.runCuda(ptx, samples)`. Export the CUDA C entry `extern "C" __global__ void echo_process(float* data, unsigned count)` as PTX and bounds-check each thread index. The worker uses blocks of 128 threads. Both APIs accept a final `{ signal }` and one batch of up to 1,048,576 elements per plugin at a time. PTX is limited to 256 KiB. Windows releases include the worker. Users need a compatible NVIDIA GPU and driver. See the [runnable example](cuda/plugin.mjs) and run `echo-gpui --workshop test cuda half-gain`, `pcm`, or `dsf`.

`context.playback.getSpeed()` and `setSpeed(rate, mode)` read and update the speed and mode
together. Rates are 0.5–2 and modes are `Speed`, `Nightcore`, and `Daycore`.
`getSegmentLoop()` returns the available A/B marks and the current `trackInstance`.
Pass that ID to `editSegmentLoop(trackInstance, edit)` to mark, move, toggle, jump to A, or clear.
Stale track instances are rejected. Looping is available on suitable seekable playback routes.

`context.audio.getAnalysis()` reads the current output spectrum and available peak/RMS levels.
It returns `null` when no fresh frame is available. Use `onAnalysis` for continuous updates.
Original API 2 plugins can read the spectrum with `echo.audio.getSpectrum()` and `audio:spectrum`.

With ECHO Pro DSP, native and original plugins can use `audio.dsp.getGraph()`, `applyGraph(graph)`,
`getRackOrder()`, and `setRackOrder(order)`. Read the graph revision, edit that snapshot, and
submit it with the same revision. On `dsp-graph-conflict`, fetch the current graph before retrying.
Rack orders preserve filter instances. Importing or editing convolution bank references uses the app.
API 2 uses `audio:dsp-read` for reads, `audio:dsp-read` and `audio:dsp-graph-write` for graph updates,
and `audio:dsp-write` for order changes. `listModules()` lists built-in modules this host can read.

### Sleep timer and tags

Native plugins can call `context.sleepTimer.getStatus()`, `start({ durationMinutes, action, fadeOut })`,
`cancel()`, and `onTick(({ remainingMs }) => ...)`. The timer is shared with the player. Start accepts
1–720 whole minutes and `pause`, `stop`, or `quit`. Call the unsubscribe function returned by `onTick`
when the listener is no longer needed. API 2 plugins use `echo.sleepTimer` with `sleep-timer:control`.
Offline preview updates its timer fixture on start and cancel. Verify the countdown in the app.

`context.library.tags.mixedItems(tagId, page)` returns a 30-item page across albums, artists, and tracks.
API 2 plugins can use `echo.library.tags.list(target?)`, `getItems(tagId, page?)`, and `change(edit)`.
Reads require `library:read` and changes require `library:personal-write`.

### Preview with example data

```sh
node sdk.mjs preview starter --action demo.remember
node sdk.mjs preview starter --command now-playing
node sdk.mjs preview live-library --action play --input '"demo-2"'
```

The SDK runs the plugin with the GPUI JavaScript runner and prints contributions and the page or command result as JSON.
Pass `--page` to select a page, `--action` to invoke a button, or `--command` to run a registered command.
`--input` supplies JSON action or command data. `--fields` takes a JSON object of string form values.
Each run starts with a temporary data directory and example library and queue. Preview only trusted code, since the
plugin runs with your OS account permissions. Use ECHO GPUI for real library, device, and layout checks.

### Verify in ECHO GPUI

In the commands below, replace `echo-gpui` with the executable from your ECHO GPUI installation.
For a standalone Windows build use `echo-gpui.exe`. If you installed GPUI through Steam, choose
**Manage → Browse local files** from your Steam Library and use `EchoZankyo.exe` in the install folder.
On macOS look in the app bundle's `Contents/MacOS` folder.

```sh
echo-gpui --workshop doctor
echo-gpui --workshop templates
echo-gpui --workshop init my-plugin community.yourname.my-plugin
cd my-plugin
echo-gpui --workshop check
echo-gpui --workshop test
echo-gpui --workshop test . now-playing
echo-gpui --workshop pack my-plugin-0.1.0.zip
echo-gpui --workshop test my-plugin-0.1.0.zip
```

The starter registers `now-playing`. Passing its ID to `test` prints the command's JSON result.
Native commands can also take a JSON argument after the command ID.

Use [the manifest schema](schemas/manifest.schema.json) for editor validation and
[`echo-workshop.d.ts`](starter/echo-workshop.d.ts) for API signatures. A GPUI plugin sets `gpui.protocol`
to `1` and points `gpui.entry` to a package-relative `.mjs` file. Register contributions in `activate(context)`,
handle custom page actions in `handle(request, context)`, and release resources in `dispose(context)`.
Use `await context.hostInvoke('host.describe')` to discover the running host's commands and events.

The [API reference and recipes](README.md#调用-echo) cover library paging, playback, queue edits, plugin storage,
credentials and events. Test on the ECHO GPUI build your users will run. The [original ECHO SDK](https://github.com/Moekotori/echo-workshop-sdk)
uses plugin API 2. For an existing original ECHO plugin, see the [GPUI migration notes](README.md#从原版-echo-迁移).
GPUI supports the original `echo.audio.output` status and device-list calls with `audio:output-read`.
With `audio:output-write`, `setOutput(settings)` can change automatic output, the selected device,
available modes and latency profiles. Pass the index and name from the latest device list when selecting a device.

### Playlist editing and recovery

Original API 2 plugins with `library:read` can browse tracks, albums, artists, genres, their related collections,
and favorites in the local index. Common search, sort, and format filters are supported. Unmapped filters and
remote-provider queries report an error. Use `library:control` to set track or album favorites.

Use `library.playlistSummaries({ search, page, pageSize })` and `library.playlistSummary(id)` to read local playlist metadata.
`library.createPlaylistWithDetails({ title, description })` saves both fields together.
`library.prependPlaylistTracks(id, trackIds)` inserts new tracks at the beginning and returns the added entries.
Original API 2 aliases also support listing, reading, creating, editing, and adding tracks to local manual playlists.

`library.updatePlaylist(id, { title, description })` accepts either field. An empty description clears it.
`library.movePlaylistTrack(id, trackId, position)` uses a one-based destination in a manually ordered local playlist.
Use `library.playlistItems(id, { page, pageSize })` to get playlist entry IDs, including unmatched entries.
`library.movePlaylistItem(id, itemId, position)` moves an entry to a zero-based position in a manually ordered playlist.
Original API 2 plugins can use `echo.library.playlists.moveItem` with the same position convention.
`library.removePlaylistItems(id, itemIds)` removes up to 200 entries atomically and returns a recovery ID.
Restore the batch with `library.restorePlaylistRecovery({ kind: 'items', id: recoveryId })`.
Use `library.archivePlaylist(id)` for recoverable removal. Page through `library.playlistRecovery(page)`
and pass the selected record to `library.restorePlaylistRecovery(record)`. See the [playlist guide](README.md#编辑与恢复歌单)
for the scope of offline fixtures and the live host.

`library.smart.previewSummary(rules)` returns candidate and included counts with up to 100 preview tracks.
Pass `{ title }` to `library.smart.freeze(id, options)` to name the resulting manual playlist.
Original API 2 plugins can also read, preview, create, update, and freeze smart playlists.
Path and folder predicates require `library:path`. Local skip predicates use queue changes recorded by the newer host.
`library.trackSkipStats(id)` returns the recorded count and latest skip time.

### Playback and output

Use `library.tracksByIds(ids)` to look up a batch of local tracks. To play a particular queue occurrence,
pass its `occurrenceId` and the page's `queueId` to `queue.playItem`.
`queue.submit` accepts up to 1,000 tracks per call on the current host, subject to message size limits. Read `maxQueueItems` from `host.describe` for compatibility with older hosts.
Read thumbnails with `artwork.track(id, source?)`, `artwork.album(id, source?)`, or `artwork.current(sequence?)`. Each resolves to `{width, height, dataUrl}` or `null`. Assign `dataUrl` to a key in `layout.images`. Passing the current track sequence rejects a late image after a track change.

Use `queue.get({offset, limit, queueId})` to read 1–256 entries on the local or independent Core. Search with `queue.search(query, {source?, remoteId?})` and pass a hit’s queue ID and zero-based index to `queue.playAt(queueId, index)`. `queue.saved.list()` returns saved queue summaries with string IDs. Save, restore or remove using `queue.saved.save(queueId)`, `queue.saved.restore(queueId, snapshotId)` and `queue.saved.remove(snapshotId)`. Call `list()` on first open and subscribe with `queue.saved.onChanged(listener)` for later changes. The event supplies `snapshots` and `undoRemoveId`. Pass that ID to `queue.saved.undoRemove(id)` to undo the last deletion. For a runnable example, preview the live-library template with `--command inspect-session --input '{"query":"first"}'`.

Original API 2 queue reads use `queue:read`; editing, enqueueing and playing use `queue:control`.
Reuse the latest page's `sessionId` and `revision` to detect changes across pages.

`playback.getRate()` and `setRate(rate)` read and change speed from 0.5× to 2× in hundredth steps.
Use `seekBy(seconds)` for signed offsets. Shuffle and repeat commands select GPUI's active playback mode.
See the [playback guide](README.md#播放输出) for the mode and output behavior.

Use `playback.getCurrentTrack()` to read the current track and its catalog ID, and `playback.onChanged(listener)`
to receive playback snapshots. The subscription returns a function that stops delivery.
`audio.output.getStatus()` reports the selected route, configured local output, and the active local Audio Host format,
when available. Use `audio.output.listDevices()` when opening or refreshing a local device list.
Use `audio.output.setOutput({ target: { kind: 'device', id } })` when the user selects a device.
The accepted local configuration is returned. See the [output guide](README.md#播放输出) for system defaults,
automatic output, mode, and latency settings.
Check `host.describe` for the corresponding commands when targeting older hosts.

## Publish

- **ZIP** — Share the packed ZIP. Users can drop it into Plugins or select it under **Installed → Install or import file**.
- **Steam Workshop** — Connect Steam, open **Plugins → Create → Choose project folder** and select your SDK project. You can also use the upload button on an open development project, or choose a ZIP or manifest.
  For the first upload, ECHO looks for `preview.png`, `preview.jpg`, `preview.jpeg` or `preview.gif` (under 1 MiB) in the project root or package. If none is found, choose an image. Confirm visibility to publish.
  For an update, bump the manifest version and keep the plugin ID. Use the same Steam account on the machine holding the publication receipt. Check the item number and choose **Update content** to keep its Steam preview and visibility, or change both in the dialog.
- **Independent install link** — Set `gpui.updateFeed` to your public HTTPS release JSON before packing. Keep this
  URL and the plugin ID across versions. Run `echo-gpui --workshop release-feed my-plugin-0.1.0.zip <https-zip-url>`.
  Upload the ZIP first, then publish the generated JSON. Users can paste the JSON URL into **Installed → Install from link**.
  See the [release feed format and update steps](README.md#通过链接分发和更新).

Report bugs or request SDK capabilities in [GitHub Issues](https://github.com/Moekotori/echo-gpui-workshop-sdk/issues).
Include the ECHO GPUI version, platform, a minimal manifest and the relevant log. Remove credentials and private library data.

### Expose a service to other players

Start an installed plugin whose current version has been approved with
`echo-server --local-core --database /path/to/library.sqlite --workshop-plugin community.playlist-service`.
Repeat the option for additional services. Plugins start in argument order. The existing
`--workshop-source` option also checks that the plugin registered a music provider.

Register your own JSON commands using `context.commands.register`. Other plugins can call
`context.commands.core.list()` to discover them and `context.commands.core.invoke(pluginId, commandId, input)`
to run them. The handler receives the caller's plugin ID and runs in the service's playback zone.
These APIs also work in single-process mode. The existing `commands.list/invoke` address the caller's host.

The `playlist-service` template stores ordered playlists of up to 256 reusable references in plugin records.
Send `save` a payload such as `{id, title, tracks}`. Read back `{value, summary, revision}` with
`get({id})` and submit `value.tracks` to the client's own queue. Pass the revision to replace or
remove a playlist. The `list` command accepts `{limit, before?}` and returns `items` and `nextCursor`.
Read references from `queue.get().items`, `playback.getCurrentTrack()` or a track-change event.
A row's `reference` is a catalog or registered-source item ready for `queue.submit`. Transient
rows return null and older hosts may omit the field. Preserve order and duplicates when saving.

A native app can use the workspace's Rust `echo-client` crate directly. Construct
`echo_client::Client::new(database_path)` with the local Core's database path, then call
`list_workshop_commands().await` and `invoke_workshop_command(caller_id, plugin_id, command_id, input).await`
over same-user IPC. Give your app its own stable caller ID.

Shell scripts can discover and invoke services with `echo-corectl`. Both commands print JSON.

```sh
echo-corectl /path/to/library.sqlite workshop list
echo-corectl /path/to/library.sqlite workshop invoke community.playlist-service list '{"limit":25}'
```

### Standalone applications

For direct access to your own local Core workspace, including scans, backups, tag writes and device settings, use the [owner interface](standalone/owner.md).

Import `createCoreClient` from `./standalone/core.mjs` in a Node application. TypeScript declarations ship alongside it. Provide `{database, appId, zone}`. The SDK ZIP includes Windows x64 and Linux x64 controllers. On other platforms build one from the [Rust SDK](rust/), then put the matching `echo-corectl` on PATH or pass its path as `executable` or `ECHO_CORECTL`.

Call `await core.describe()` for the running Core's command list and limits. The typed client covers source browsing and search, queue editing and saved snapshots, playback control and speed, bookmarks and saved segments, track versions and ordered links, artwork, lyrics, history, timers, signal path, output and DSP. Use `core.invoke(method, input)` for any advertised command. Calls use the existing Workshop input schemas and entitlement checks. Plugin handlers see the caller as `app/<appId>`. Plugin-private credentials and storage belong to the plugin runtime.

`core.forZone(2)` creates an independent client for the second playback zone. Each client sends commands to its own `zone` and has its own lifetime. `for await (const snapshot of core.watch({signal}))` delivers an initial state followed by updates for that zone. Breaking out or aborting releases the subscription. Open a new subscription after a disconnect. Subsequent calls rediscover the Core. Check the resulting state before retrying an interrupted write. Close each client when finished.

Run `node standalone/player.mjs DATABASE` to list sources. Use `node standalone/player.mjs DATABASE PLUGIN PROVIDER "query" --zone 2` to search. Add `--append 1` or `--play 1` to select the first result.

Rust clients call `Client::workshop_host` and `Client::subscribe`. Any language can use `echo-corectl DATABASE --zone 2 sdk APP_ID session`. Send one UTF-8 JSON object per line, such as `{"method":"queue.get","input":{"limit":10}}`. Read one ordered response per request, with a `value` or an `error`. Use `sdk APP_ID watch` for a stream of snapshots or `sdk APP_ID call METHOD '[JSON]'` for a single call.

### Watch available sources and service commands

Use `for await (const {revision, sources, commands} of core.watchDiscovery({signal, reconnect: true}))` to replace your menus with the initial directory and each updated directory. Sources and commands from one registration appear together across zones. A provider leaving or disconnecting removes its entries. Slow readers receive the latest snapshot. Compare revisions within a single Core run. Break, abort, or close the client to unsubscribe. With `reconnect: true`, the reader can start before the Core or stay open across restarts. It retries transient connection failures with backoff from 200 ms to 5 s and delivers a full snapshot on reconnection, even for the same revision number. Aborting also stops pending retries. The default reports a disconnect to the caller.

Run `node standalone/player.mjs DATABASE --watch` while starting or stopping the station example. Rust clients can use `Client::watch_workshop_discovery(true)` and `next().await` to reconnect. With `echo-corectl DATABASE sdk APP_ID watch-discovery`, write and flush one newline per requested JSON line. Keep stdin open while waiting. Close it to unsubscribe. Add `--reconnect` to keep reading across Core restarts.

### Provide music and commands from a standalone app

Use `await core.provide({sources, commands})` to publish an application's contributions together to the local Core. Each source has an ID, title, search and resolve handlers, and optional browse handler. Commands have an ID, title and `run(input, {callerPluginId, signal})`. Other clients discover the app ID in `sources.list()` and `commands.list()`, then use their existing source and command APIs. Workshop plugins discover service commands via `context.commands.core`. Queues remain zone-specific.

Run `ECHO_STATION_URL='https://your-server.example/live.mp3' node standalone/station.mjs DATABASE 'My station'` for an example that publishes both a music source and a playlist service. From another client, call `const list = await player.commands.invoke('example.station', 'playlist')` and `await player.queue.submit({mode:'append', tracks:list.tracks})`.

The promise resolves after the Core acknowledges registration. Use stable IDs and resolve stream URLs at playback. Handle cancellation via the supplied signal. A second live instance using the same ID is rejected. Await `registration.close()` to stop serving, or close the client. Exiting the app releases its registrations. Observe `registration.closed` for disconnects and register again after the Core returns.

Rust exposes `Client::register_workshop_app` with separate event and reply halves. Other languages can use `echo-corectl DATABASE sdk APP_ID provide` with newline-delimited JSON. Send a manifest with `sources: [{id,title,browse}]` and `commands: [{id,title}]`, then await `{"type":"ready"}`. For each `{type:"call", id, method, input}` reply once with `{id, value}` or `{id, error}`. On `{type:"cancel",id}`, abort and reply unless the terminal response was already sent. Close stdin to unregister. For acknowledged release and immediate ID reuse, send `{"type":"release"}` and wait for `{"type":"released"}`.


## Library enrichment

[Metadata Enrichment](library-enrichment/README.md) indexes the active local library by missing field in cursor-paged batches using `library.enrichment.scan`, limited to the kinds the user picked when the host declares `library.enrichment.scanKinds`. Candidates at or above 70% can be written automatically; the rest are reviewed before calling `library.enrichment.fillTags` or `lyrics.fillMissing`. The host checks that the data is still missing before saving. Use `network.request` for bounded HTTPS requests that respect the host network settings and `artwork.previewUrl` for image previews.
