# The Dark Side of the Moon

> The SDK includes this guide. The theme project supplies its assets and build script separately.

A Workshop theme that pays tribute to Pink Floyd's 1973 album. A ray of white light enters a prism and leaves as six colors, and the whole window follows that light path.

The package in `content/` uses only data files:

| File | Read by | Contents |
| --- | --- | --- |
| `content/theme.json` | ECHO and ECHO GPUI | Light and dark color layers on the `classic` base. |
| `content/gpui-theme.json` | ECHO GPUI | Window wash, decor colors, the six-band spectrum, the `prism` tab mark and every signature part. See the [native theme extension](../../README.md#原生主题扩展). |
| `content/echo.workshop.json` | Both | Manifest with the size and SHA-256 of each file. |

After editing either theme file, regenerate the manifest:

```sh
node extensions/dark-side-of-the-moon/build.mjs
```

To try it locally, import `content/echo.workshop.json` from **Settings → Appearance → Theme presets → Import**, or publish `content/` as a Workshop theme and subscribe to it. Imported and subscribed Workshop themes are listed under the **Workshop** tab of the theme presets, where you can switch to them.

## Parts

- Progress bar: the played part is a ray, the playhead a small prism trailing the spectrum.
- Play button: a prism; light passes through it and fans out while playing.
- Now playing: six spectrum bars.
- Sidebar: the selected row refracts its ray through a prism at the row's end.
- Entrance: the spectrum sweeps once along the title bar.
- Backdrop: a light source, stars on the dark side, and a spectrum band across the page.
