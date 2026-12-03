# 远程音源与服务提供器 / Remote providers

[开发者总入口](../SDK.md) · [网关](README.md) · [OpenAPI](openapi.json) · [源数据类型](../starter/echo-workshop.d.ts)

远程应用可以向自己获授权的 ECHO Core 登记音源或服务命令。Core 把它们放进现有音源与命令发现目录，同一个注册可供各播放区使用。用它接入自己的音乐服务器、电台、目录搜索、按需解析的播放源或自动化服务。

## 发放提供器凭据

在网关主机使用 `ECHO_SDK_GRANTS_DIR` 中的授权目录给第三方应用发放 `provider` 凭据。

```powershell
node remote/grants.mjs issue $env:ECHO_SDK_GRANTS_DIR my-radio provider --hours 168
```

`provider` 允许应用登记来源和命令、接收回调和提交回执。网关用签发时的应用 ID 注册，并验证会话归属。未限定播放区的具名所有者凭据也可登记。目录作用于整个 Core，提供器凭据按应用授予。

## Node.js

```js
import { createRemoteClient } from './remote/client.mjs';

const echo = createRemoteClient({ origin: process.env.ECHO_SDK_ORIGIN, token: process.env.ECHO_SDK_TOKEN });
const stationUrl = new URL(process.env.MY_RADIO_URL).href;
const track = { providerTrackId: 'live', title: 'My Radio' };
const registered = await echo.provide({
    sources: [{
        id: 'stations',
        title: 'My stations',
        search: ({ query }) => ({ tracks: track.title.toLowerCase().includes(query.toLowerCase()) ? [track] : [] }),
        browse: () => ({ tracks: [track] }),
        resolve: ({ providerTrackId }) => {
            if (providerTrackId !== track.providerTrackId) throw new Error('Station unavailable');
            return { title: track.title, url: stationUrl };
        },
    }],
    commands: [{
        id: 'station-status', title: 'Read station status',
        run: (_input, { callerPluginId }) => ({ available: true, caller: callerPluginId }),
    }],
});
try {
    await registered.closed;
} finally {
    await registered.close();
}
```

在应用停用时调用 `registered.close()`。被撤销、断线或关闭网关时，Core 回收注册。搜索、浏览与解析回调会收到 `AbortSignal`。使用分页查询和稳定曲目 ID，在 `resolve` 时才生成或刷新播放地址。读取型应用可通过 `sources.list` 和发现流找到来源，控制型应用可按目录条目入队播放。接入歌词或 MV 时可在 [Workshop 的歌词或 MV 回调](../README.md)中调用已获授权的服务命令。[跨插件和 Core 命令](../README.md#独立应用提供音源和服务)

## HTTP 与 Python

`POST /echo-sdk/v1/providers` 接收 `{"sources":[{"id":"stations","title":"My stations","browse":true}],"commands":[{"id":"station-status","title":"Read station status"}]}`，以 SSE 返回 `ready`、`call`、`cancel` 和 `released`。至少提供一个声明。连接打开期间注册有效。

- `ready` 返回 `sessionId` 与 `appId`。
- `call` 返回 `id`、`method` 与 `input`。`method` 可以是 `search`、`browse`、`resolve` 或 `command`。`input.id` 是已注册的音源或命令 ID。搜索使用 `query`、`page`、`pageSize`，浏览使用 `collectionId`、`page`、`pageSize`，解析使用 `providerTrackId`，命令包含 `input` 和 `callerPluginId`。
- 使用同一凭据 `POST /echo-sdk/v1/providers/{sessionId}/reply`，发送 `{"id":1,"value":...}` 或 `{"id":1,"error":"..."}`。每次调用只接收一个回执。收到 `cancel` 时结束工作并返回对应回执。
- 回复路由也接受 `{"type":"release"}`。收到 `released` 后，该应用 ID 可以重新注册。

[Python SDK](../python/README.md)提供 `provider_events(manifest)`、`provider_reply(session_id, request_id, value)` 和 `provider_release(session_id)`，可用标准库从独立程序处理这套协议。保持订阅连接，直到应用主动退出、凭据失效或网关中断。
