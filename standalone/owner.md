# 本机 Core 完整访问 / Local Core owner access

[全部 SDK](../SDK.md) · [Node 客户端](core.mjs) · [TypeScript 类型](core.d.mts) · [协议操作及参数](owner-reference.md)

独立应用可以通过与 Core 相同的系统用户账号访问本机工作区。启动 ECHO 的独立 Core，或运行安装包中的 `echo-server --local-core --database <曲库路径>`，然后把同一个曲库路径传给客户端。ECHO 通过本机 IPC 路由请求。应用使用与桌面相同的曲库、播放、设备和版本校验。

Owner access covers the running local Core's workspace operations. It uses the same OS account as the Core. For controllers on another device use [Echo Link](../echo-link/README.md) with that device's pairing credentials. Owner access is a separate local controller transport. Available devices, formats and subscription features follow the target Core's reported capabilities.

To grant workspace access to another device, run the [SDK gateway](../remote/README.md) on the Core host and configure an owner token. The Node owner client also supports scan and album loudness streams with `core.owner.scan` and `core.owner.albumLoudness`, plus MessagePack tag requests with `core.owner.trackTags`.

| 能力 | 对应接口 |
| --- | --- |
| 曲库浏览、计数、检索、曲目版本、专辑归并、隐藏与自定义标签 | `workspace` 的 `catalog`、`album`、`track`、`library` |
| 歌单树及内容、导入导出、收藏、备份恢复、历史 | `library`、`playlist_tree_edit`、`history_export` |
| 曲库文件夹、健康检查、扫描、媒体文件导入、标签与封面编辑 | `library`、`scan`、`track-tags` |
| 播放区、队列、队列快照、续播、循环、无缝、自动混音 | `status`、`workspace`、`submit`、`control` |
| 音频设备与固定音量、输出路由、DSP、频谱与响度 | `output`、`control`、`watch-signal-levels`、`album-loudness`；也可用已有 `core.audio` 命令 |
| Echo Link 服务、共享曲库、传输、远程设备、网络与集成 | `echo_link`、`share_library`、`network_settings`、`last_fm_status`、`last_fm_action`、`browser_audio` |
| 播放／曲库变更、插件命令和来源 | `watch-workspace`、`core.watchDiscovery()`、`core.invoke()` |

## Node.js

```js
import { createCoreClient } from './standalone/core.mjs';

const core = createCoreClient({ database: '/path/to/library.sqlite', appId: 'studio.my-editor' });
try {
    const { target, workspace } = await core.owner.describe();
    const library = await core.owner.workspace({ request: 'library', operation: 'CatalogSummary' }, target);
    const outputs = await core.owner.workspace({ request: 'output', operation: 'Devices' }, target);
    console.log(workspace.revision, library, outputs);
} finally {
    core.close();
}
```

Use `core.forZone(2).owner` for the second playback zone. `core.owner.status()` returns `target` and `boundary`. Send those values with each versioned playback edit and use a unique UUID for its `id`. Reuse an ID only for the same operation, target and boundary when recovering a lost receipt. `core.owner.watchWorkspace({ signal })` yields workspace snapshots and playback progress updates. `core.owner.watchSignalLevels({ signal })` yields the current stereo levels or `null`. Breaking out of the iterator or aborting releases the subscription.

## CLI and other languages

```sh
echo-corectl --db /path/to/library.sqlite owner describe
echo-corectl --db /path/to/library.sqlite owner session
```

`owner session` reads one UTF-8 JSON request per line and returns one `{ "value": ... }` or `{ "error": "…", "code": ... }` per request. `code` contains the Core error code where available. Closing stdin exits the session. Example requests:

```jsonl
{"type":"status"}
{"type":"workspace","request":{"request":"library","operation":"CatalogSummary"}}
{"type":"workspace","request":{"request":"library","operation":{"FolderSettings":"Local"}}}
{"type":"workspace","request":{"request":"output","operation":"Devices"}}
```

The outer `type` selects the transport operation. A `workspace` request can also carry `target` from `status` to bind it to the observed running Core. Its inner `request` uses the snake-case `WorkspaceRequest` discriminator. For externally tagged payloads such as `library.operation`, use a string for a unit variant, `{ "Name": value }` for one field, `{ "Name": [a, b] }` for tuple variants, and `{ "Name": { "field": value } }` for named fields. See the [generated wire reference](owner-reference.md) for the variant names and parameters. Some contain domain types and are edition- or platform-specific. Pair the SDK with the Core workspace revision and check the returned errors for availability.

| `type` | Payload |
| --- | --- |
| `describe`, `status`, `share_library` | No additional fields. Sharing starts the Core's existing read-only LAN service. |
| `workspace` | `request`, optional `target`. Use the dedicated stream for subscriptions. |
| `control` | `id`, `target`, `expected` (the status `boundary`) and `control` (for example `"Pause"`). Uses the Core's versioned playback command and completion receipt. |
| `submit` | `command` matching [`Command`](../rust/echo-protocol/src/lib.rs), including its versioned target and action. |
| `history_export` | `query`, `labels`. Returns the existing UTF-8 listening history export. |
| `shutdown` | `target` from `status`. Stops the selected running Core or secondary playback zone. |

Use `owner watch-workspace`, `owner watch-signal-levels`, `owner album-loudness ID [--force]`, or `owner scan JSON` for line-delimited event streams. A manual folder import uses `{"Folder":["/path/to/music",{"Import":null}]}`. Stop the controller process to release a subscription or cancel an in-progress scan. `owner track-tags INPUT OUTPUT` sends a MessagePack tag operation from `INPUT` and saves the reply to a new file at `OUTPUT`. The file payload uses the generated tag operation declarations, and serde struct-map encoding. Rust clients can use `Client::workspace`, `submit_workspace`, `workspace_scan`, `history_export`, `track_tags` and the subscription methods directly.
