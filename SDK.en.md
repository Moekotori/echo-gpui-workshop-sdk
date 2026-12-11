# ECHO GPUI developer SDKs

[Download the latest SDK](https://github.com/Moekotori/echo-gpui-workshop-sdk/releases/latest) · [Report an issue or request an API](https://github.com/Moekotori/echo-gpui-workshop-sdk/issues) · [中文](SDK.md)

| Build | Start here |
| --- | --- |
| Native pages, windows, menus, player bars or lyrics views in ECHO | [Workshop guide](README.en.md) · [Starter](starter/) · [TypeScript definitions](starter/echo-workshop.d.ts) · [Manifest schema](schemas/manifest.schema.json) |
| Streaming catalogs, search, lyrics, music videos, radio, playlists or metadata | [Navidrome](navidrome/) · [LRC](lrc-source/) · [MV](mv-source/) · [Library enrichment](library-enrichment/) |
| A local player, library tool or background provider | [Standalone SDK](README.en.md#standalone-applications) · [Node client](standalone/core.mjs) · [Rust SDK and controller](rust/) |
| Complete access to your own local Core workspace | [Owner access](standalone/owner.md) · [Wire reference](standalone/owner-reference.md) |
| A phone remote, widget, home automation or LAN library client | [Echo Link SDK and HTTP reference](echo-link/README.md) · [Node client](echo-link/client.mjs) · [Types](echo-link/client.d.mts) |
| Remotely automate a Core you run with separate credentials per application | [Remote SDK gateway](remote/README.md) · [Node client](remote/client.mjs) · [Python SDK](python/) · [OpenAPI](remote/openapi.json) |
| Publish a remote music catalog, station or service command to ECHO | [Remote providers](remote/providers.md) · [OpenAPI](remote/openapi.json) |
| Audio tools or native extensions | [Audio controls and native interfaces](native/README.md) |
| Publish Workshop themes with native signature decor | [Native theme extension](README.en.md#native-theme-extension) · [Extension schema](schemas/gpui-theme.schema.json) · [Example theme](../../extensions/dark-side-of-the-moon/) |
| Modify native UI, appearance, view controls and behavior | [Native Mod SDK](mods/README.md) · [Example profile](mods/example.profile.json) · [Profile schema](mods/profile.schema.json) |
| Plugins for the original ECHO / Steam release | [Original ECHO SDK](https://github.com/Moekotori/echo-workshop-sdk) · [GPUI migration checks](README.en.md#check-an-original-echo-plugin-before-migrating) |

Run `node sdk.mjs capabilities` in the download for the Workshop capability list. Use `echo-gpui --workshop capabilities` or `host.describe` against the installed host to check availability. Echo Link clients can read `status.capabilities` and the peer device's capabilities.

SDK source, documentation and examples are [MIT licensed](LICENSE). Running an integration requires the appropriate ECHO host and user authorization. SDK releases have their own version numbers, independent of plugin, device and native ABI versions.
