# ECHO GPUI developer SDKs

To customize a sidebar icon, run `node sdk.mjs init my-plugin --template page` and edit `sidebarIconPath` in [plugin.mjs](starter/plugin.mjs). See [page registration](README.en.md#custom-pages-and-actions) or the [API 2 panel example](original/README.md#原生面板扩展).

The [audio workbench](audio-workbench/README.md) covers offline analysis, batch export, CUE splitting and integrity reports. Preview the layout with `node sdk.mjs preview audio-workbench --page studio`. Real media requires a desktop protocol 1 host. Standalone Core and API 2 packages do not expose these workbench operations.

Open `API-INDEX.md` in the exported SDK to look up standalone commands, desktop page actions, offline previews, events and API 2 permissions. Use `capabilities.json` for machine-readable data.

Run `node sdk.mjs preview library-tools --command organize`, then try `listening` and `sound`. The [guide](README.en.md#library-and-playback-tools) covers track reviews, playlist edits, history selections, library maintenance, portable exports and audio controls. Check the [TypeScript declarations](starter/echo-workshop.d.ts) for exact signatures.

Create a [library and playback tool](library-tools/plugin.mjs) with `node sdk.mjs init my-tools --template library-tools`. Try `node sdk.mjs preview my-tools --command broadcasts` for podcasts and stations, or `--command upcoming` for the planned queue. See the [playback guide](README.en.md#library-and-playback-tools).

Use `node sdk.mjs init my-dock --template dock` to build a [workspace tool](dock/plugin.mjs). The [notes plugin](dock-notes/plugin.mjs) adds an independent panel. Run `node sdk.mjs inspect my-dock --with dock-notes --route queue --tool info` to simulate a queue toolbar action.

Create a [queue journal](chronicle/README.md) with `node sdk.mjs init diary --template chronicle`. Run `node sdk.mjs inspect diary --run digest --restart` to compare schedules across two Node processes. [Calendar and message triggers](README.en.md#calendar-and-message-triggers) are opt-in additions to protocol 1.

Create a [Workshop runtime project](runtime/README.md) with `node sdk.mjs init pulse --template runtime`. Pulse combines a dockable panel, native components, event rules, background jobs and an [independent service](runtime-monitor/plugin.mjs). Run `node sdk.mjs inspect pulse --with runtime-monitor --run notify` to inspect tasks and service bindings in a local fixture. Only run projects you trust.

Build a [main-window application](app/README.md) with `node sdk.mjs init my-app --template app`. Station demonstrates native navigation, library search, playlists, queue snapshots and playback controls. The user can exit to the previous ECHO page at any time.

[Download the latest SDK](https://github.com/Moekotori/echo-gpui-workshop-sdk/releases/latest) · [Report an issue or request an API](https://github.com/Moekotori/echo-gpui-workshop-sdk/issues) · [中文](SDK.md)

| Build | Start here |
| --- | --- |
| Native pages, windows, menus, player bars or lyrics views in ECHO | [Workshop guide](README.en.md) · [Starter](starter/) · [TypeScript definitions](starter/echo-workshop.d.ts) · [Manifest schema](schemas/manifest.schema.json) |
| Layer editor, WGSL, input, player and overlay mounts | [Studio](studio/README.md) · [Companion palette service](palette-service/plugin.mjs) |
| Scripted animations and interactive audio visualizations | [Orbital scene](scene/plugin.mjs) · [Scene guide in Chinese](scene/README.md) · [TypeScript API](starter/echo-workshop.d.ts) |
| Custom lyrics styles | [Registration and safe areas](README.en.md#native-lyrics-pages) · [Timeline and word highlighting](README.en.md#authoring-a-custom-lyric-stage) · [Playback and seeking](README.en.md#custom-transport-in-lyrics-styles) · [Layout, motion and input](README.en.md#native-layout-motion-and-input) · [Native reader](README.en.md#use-the-built-in-lyric-list) · [Turntable](lyrics-view/turntable.mjs) · [Studio](lyrics-view/studio.mjs) |
| Draw MV comments, follow playback and handle drag or resize | [Transparent overlays](README.en.md#transparent-mv-overlays) · [Offline example](mv-overlay/plugin.mjs) |
| Streaming catalogs, search, lyrics, music videos, radio, playlists or metadata | [Navidrome](navidrome/) · [LRC](lrc-source/) · [MV](mv-source/) · [Library enrichment](library-enrichment/) |
| A local player, library tool or background provider | [Standalone SDK](README.en.md#standalone-applications) · [Node client](standalone/core.mjs) · [Rust SDK and controller](rust/) |
| Complete access to your own local Core workspace | [Owner access](standalone/owner.md) · [Wire reference](standalone/owner-reference.md) |
| A phone remote, widget, home automation or LAN library client | [Echo Link SDK and HTTP reference](echo-link/README.md) · [Node client](echo-link/client.mjs) · [Types](echo-link/client.d.mts) |
| Remotely automate a Core you run with separate credentials per application | [Remote SDK gateway](remote/README.md) · [Node client](remote/client.mjs) · [Python SDK](python/) · [OpenAPI](remote/openapi.json) |
| Publish a remote music catalog, station or service command to ECHO | [Remote providers](remote/providers.md) · [OpenAPI](remote/openapi.json) |
| Audio tools or native extensions | [Audio controls and native interfaces](native/README.md) |
| Publish Workshop themes with native signature decor | [Native theme extension](README.en.md#native-theme-extension) · [Extension schema](schemas/gpui-theme.schema.json) · [Example theme](extensions/dark-side-of-the-moon/README.md) |
| Modify native UI, appearance, view controls and behavior | [Native Mod SDK](mods/README.md) · [Example profile](mods/example.profile.json) · [Profile schema](mods/profile.schema.json) |
| Plugins for the original ECHO / Steam release | [Original ECHO SDK](https://github.com/Moekotori/echo-workshop-sdk) · [GPUI migration checks](README.en.md#check-an-original-echo-plugin-before-migrating) |

Run `node sdk.mjs capabilities` in the download for the Workshop capability list. Use `echo-gpui --workshop capabilities` or `host.describe` against the installed host to check availability. Echo Link clients can read `status.capabilities` and the peer device's capabilities.

SDK source, documentation and examples are [MIT licensed](LICENSE). Running an integration requires the appropriate ECHO host and user authorization. SDK releases have their own version numbers, independent of plugin, device and native ABI versions.
