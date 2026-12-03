# ECHO SDK remote gateway

[开发者 SDK 总览](../SDK.md) · [Node 客户端](client.mjs) · [TypeScript 类型](client.d.mts) · [Python](../python/README.md) · [OpenAPI](openapi.json) · [所有者请求参考](../standalone/owner.md)

在自己的 Core 主机上启动网关，手机、Home Assistant、快捷指令和其他电脑可通过 HTTPS 接入。网关使用宿主内现有的同用户 Core 连接，支持两个播放区和机器可读的能力清单。使用 Node 18.17 或更新版本、正在运行的独立 Core，以及下载包内的 `echo-corectl`。现有 Echo Link 仍可用于附近设备的发现、配对、媒体取流和传歌。

## 授权并启动

每种权限使用独立密钥。只设置准备授予的权限，未配置的权限没有可用凭据。

| 环境变量 | 授权范围 |
| --- | --- |
| `ECHO_SDK_READ_TOKEN` | 查询播放、曲库、歌单、封面、歌词、设备、信号路径，订阅播放和电平。适用于大屏、桌面组件和状态同步。 |
| `ECHO_SDK_CONTROL_TOKEN` | 读取加日常操作，包括播放、队列、收藏、歌单编辑、设备切换、DSP、歌词偏移和睡眠定时器。适用于家庭自动化和遥控器。 |
| `ECHO_SDK_OWNER_TOKEN` | Core 工作区，包括曲库维护、扫描与响度、标签二进制协议、备份恢复、历史、设备管理和版本化控制。授予该密钥等同授予对这套 Core 的管理权限。 |

PowerShell 示例启动一个只读网关。

```powershell
$env:ECHO_SDK_READ_TOKEN = node remote/gateway.mjs key
node remote/gateway.mjs 'D:/path/to/library.sqlite'
```

同机访问使用 `http://127.0.0.1:26791`。将绑定改为局域网 IP 时，设置 `ECHO_SDK_TLS_CERT` 与 `ECHO_SDK_TLS_KEY` 为 PEM 文件路径，再传入绑定 IP 和端口。使用 HTTPS 反向代理时，将网关绑定在 `127.0.0.1`，把 `/echo-sdk/v1/` 转发给网关，并保留 `Authorization` 与流式响应。更换或撤销某权限的密钥后重启网关。SDK 客户端会拒绝 HTTP 非回环地址和重定向。

## 每个应用独立授权

一个应用一个凭据，按需限定权限、播放区和有效期。将授权目录放在运行 Core 的系统账号的私有应用数据目录内。以下 PowerShell 示例给客厅面板发放仅第二区、七天有效的控制凭据。

```powershell
$env:ECHO_SDK_GRANTS_DIR = Join-Path $env:LOCALAPPDATA 'ECHO GPUI/sdk-grants'
node remote/grants.mjs issue $env:ECHO_SDK_GRANTS_DIR living-room control --zone 2 --hours 168
node remote/gateway.mjs 'D:/path/to/library.sqlite'
```

`issue` 返回 `id` 和只显示一次的 `token`。在应用中保存 `token`，在宿主保留 `id` 用于撤销。授权目录只保存令牌摘要和权限。运行 `node remote/grants.mjs list <目录>` 查询已授权应用，或运行 `node remote/grants.mjs revoke <目录> <id>` 撤销一个应用。运行中的网关通常在一秒内停止接受旧凭据并断开它的订阅，其他凭据照常使用。已由 Core 接收的操作按原命令语义完成。用 `ECHO_SDK_GRANTS_DIR` 可单独启用应用凭据，也可与原有环境变量凭据一起使用。

向 ECHO 提供音源和服务命令的应用可以单独签发 [`provider` 凭据](providers.md)。注册作用于整个 Core。

## Node.js

```js
import { createRemoteClient } from './remote/client.mjs';

const echo = createRemoteClient({ origin: 'http://127.0.0.1:26791', token: process.env.ECHO_SDK_READ_TOKEN });
const { access, commands } = await echo.capabilities();
const { playback } = await echo.snapshot();
console.log(access, playback.track?.title, commands.includes('library.query'));

for await (const state of echo.forZone(2).events('playback')) {
    console.log(state.playback.state);
    break;
}
```

持有控制密钥的应用可调用 `echo.call('playback.control', { action: 'pause' })`。所有者应用可用 `echo.owner({ type: 'workspace', request: { request: 'library', operation: 'CatalogSummary' } })` 调用工作区。`echo.scan(task)` 和 `echo.albumLoudness(id)` 返回事件流。`echo.trackTags(payload)` 接收及返回 MessagePack 字节。终止订阅或中止信号会释放相应连接。播放或曲库写入超时后，先读回当前状态，再决定是否重发。

## HTTP API

Send `Authorization: Bearer <gateway token>`. All routes start with `/echo-sdk/v1/`. Append `?zone=2` for the second playback zone. Use `Content-Type: application/json` and an explicit content length for JSON writes. Read `capabilities.commands` and `capabilities.events` to decide which controls to expose.

Download [the OpenAPI definition](openapi.json) or fetch `/echo-sdk/v1/openapi.json` from a running gateway. Import it in your HTTP tooling and select the gateway origin as the server. The command catalog is returned at runtime because it depends on the connected Core and the supplied credential.

| Method and path | Request and response |
| --- | --- |
| `GET openapi.json` | OpenAPI 3.1 definition. The schema is readable before issuing a credential. |
| `GET capabilities` | Gateway version, granted access, selected zone, commands and streams supported by the connected Core. Owner credentials also return the owner transport capabilities. |
| `GET snapshot` | The current playback snapshot, Core run and queue boundary. |
| `POST call` | JSON `{ "method": "library.query", "input": { "category": "Songs", "page": 1 } }`. Returns `{ "value": … }`. |
| `GET events/playback`, `events/discovery`, `events/levels` | Server-sent events for playback, providers and audio levels. |
| `POST owner` | Owner request and result defined by the [owner interface](../standalone/owner.md). |
| `GET events/workspace` | Owner-only workspace snapshots and progress events. |
| `POST owner/scan`, `owner/album-loudness` | Owner-only event streams. Send `{ "task": … }` or `{ "id": "…", "force": false }`. |
| `POST owner/track-tags` | Owner-only MessagePack request and reply. Send `Content-Type: application/msgpack`. |
| `POST providers`, `POST providers/{sessionId}/reply` | Authenticated [provider registration and callback replies](providers.md). |

The gateway returns `401` for invalid credentials, `403` for an unavailable permission and `409` for stale or conflicting versioned actions. Event streams carry complete JSON values in each `data` field. A job reports its terminal result in `Finished`. Use a fresh connection after a disconnect. For maintenance calls that can take longer than 25 seconds, pass an explicit signal or choose a longer timeout in your HTTP client.
