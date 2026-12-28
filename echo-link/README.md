# Echo Link SDK

[全部 SDK](../SDK.md) · [All SDKs](../SDK.en.md) · [Node 客户端](client.mjs) · [TypeScript 类型](client.d.mts)

Echo Link 让手机、自动化服务和其他播放器接入用户的 ECHO。Player 支持配对后遥控与曲库访问，Bridge 以只读方式共享曲库。Node 18.17 或更新版本可直接使用本目录中的客户端。其他语言可按下文发送 HTTP 请求。

## 配对并读取播放状态

1. 在 ECHO 底栏打开 **Echo Link** 并启动服务，生成新的配对链接。在同一个可达网络内打开客户端。
2. 将一次性 `echo://pair?...` 链接或 ECHO 复制的带 `#pair=...` 网页链接传给 `pairEchoLink`。配对链接有效期为两分钟。
3. 保存返回的 `origin`、`clientId` 和 `accessToken` 到应用的凭据存储。下次用 `createEchoLinkClient` 直接重连。收到 `401` 时让用户重新配对。用户可在 ECHO 中撤销设备授权。

```js
import { createEchoLinkClient, pairEchoLink } from './echo-link/client.mjs';

const grant = await pairEchoLink(process.env.ECHO_PAIRING_LINK, {
    clientName: 'My ECHO dashboard',
    platform: 'desktop',
    signal: AbortSignal.timeout(5000),
});
const echo = createEchoLinkClient(grant);
const status = await echo.status({ signal: AbortSignal.timeout(5000) });
console.log(status.device.name, status.playback.track?.title);

const { catalog } = await echo.catalog({ kind: 'songs', q: 'piano', page: 1 });
console.log(catalog.entries.map(track => track.title));
```

For a small remote or dashboard, use `status()` to read the current state, `action()` for confirmed user input, `queue()` for pages and `events({ signal })` for live snapshots. Reuse a saved grant across launches. Keep pairing links, access tokens and temporary media URLs in the application or its credential store.

## HTTP API

Use the device's HTTP(S) origin. Discover it via `_echo-link._tcp.local.` using the advertised port, IPv4 address and TXT fields `deviceId`, `name`, `versions`, `role`, `direct` and `apiPath`. `role=player` may be paired. `role=bridge` is read-only; query its peer API with `X-Echo-Link-Direct: 1` and `X-Echo-Link-Version: 1`, without `Authorization`. In Node use `createEchoLinkClient({ origin, direct: true })` for this path. Player direct mode is separately controlled by the user and uses the v1 routes. For paired Player requests send `Authorization: Bearer <accessToken>`. For configured remote access use the HTTPS origin selected by the user.

### Pairing and playback

| Method and path | Request and response |
| --- | --- |
| `POST /echo-link/v2/pair` | JSON `{pairingId, secret, clientName, platform?}` from the pairing link. On `201` returns `{apiVersion, clientId, accessToken, scopes, apiBaseUrl}`. |
| `GET /echo-link/v2/status` | Device info, `capabilities` and the latest `playback` snapshot. |
| `GET /echo-link/v2/queue?page=1` | 24 entries per page. `clamp=1` returns the effective page and page count. `upcoming=1` scopes results to upcoming entries. |
| `POST /echo-link/v2/actions/playback` | JSON `{requestId, action, ...parameters}`. On success returns `{requestId, ok, completedAt}`. |
| `GET /echo-link/v2/events` | Bearer-authenticated server-sent events. Starts with `snapshot`, then sends changes with a complete `snapshot` and, for playlist events, `playlistScope`. |
| `POST /echo-link/v2/events/ticket` | Returns a same-peer, single-use ticket for browser `EventSource`, valid for 60 seconds, plus `eventsUrl`. Use it on the paired origin. |
| `GET /echo-link/v2/artwork/current` | Artwork bytes for the currently playing track, if present. |
| `GET /echo-link/v2/big-screen/lyrics?playbackId=…` | Lyrics for the named playback instance. Refresh status on `409`. |
| `POST /echo-link/v1/playback/command` | Companion commands. `playPause`; `playTrack` with `{output:"pc", trackId}`; `playAlbum` with `{output:"pc", albumId, startTrackId?}`; `handoff` with `{target:"pc", trackId, positionMs}`; `queueReplace` with `{output:"pc", trackIds, startIndex?, startTrackId?, positionMs?}`. Use `command` as the discriminator. |

Check `capabilities.playbackActions` before showing controls. `seek` uses `positionMs`. `setVolume` takes `volume` from 0 to 1 and requires `volumeControlEnabled`. `setPlaybackRate` takes `rate` from 0.5 to 2. `setPlaybackOrder` takes an advertised `mode`. Supply the snapshot's `playbackId` on `seek` and guarded `pause` when targeting a specific playback instance. For `playQueueItem`, `removeQueueItem` and `moveQueueItem` use the page's `queueId`, which identifies an occurrence even when the same track is queued twice. `moveQueueItem` also takes a zero-based `targetIndex`. Refresh queue or playback state after a stale `409`.

Use a distinct `requestId` for each intended v2 action. The host remembers recent IDs per client with a capacity and expiry. After a lost response, refresh state before deciding whether to reissue a write. The SDK performs no automatic write retries. For snapshots compare `epoch` and `revision`; a new connection starts with a fresh snapshot. Close each event iterator when its view closes. Reconnect with backoff after disconnects and check authorization through `status()` if the stream ends unexpectedly.

Treat `queueId` and `currentQueueId` as opaque strings. They identify the playback instance, queue revision and position. After a restart or upgrade, v1 and v2 reject stale or unscoped IDs with `409 stale_queue`. Discard the cached page and fetch a new one before accepting another edit.

### Library, media and transfers

| Method and path | Request and response |
| --- | --- |
| `GET /echo-link/peer/v1/device` | Device identity and available capabilities, including `playbackControl` and `songTransfers`. |
| `GET /echo-link/peer/v1/catalog` | `kind=songs,albums,artists,playlists,liked,folders,genres` (one value per request), with `q`, `page`, `sort` and optional `parentKind`/`parentId`. Use `catalog.entries` and `catalog.total` to page. Sort availability depends on the category. |
| `GET /echo-link/peer/v1/thumb?id=…&size=160` | Returns `image: {mime, bytes}` with base64 content, or `null`. Pass a `coverId` from a catalog entry. |
| `GET /echo-link/peer/v1/lyrics?id=…` | Lyrics for a catalog track. |
| `GET /echo-link/peer/v1/stream?id=…` | A temporary `track.streamUrl`. Clients that can apply subtrack boundaries may send `sourceRange=1`. |
| `POST /echo-link/v1/library/tracks/{id}/stream` | Player stream grant. Send `{target:"phone", sourceRange?:1, acceptDsd?:true, acceptTta?:true}`. |
| `POST /echo-link/v1/transfers/download?id=…` | Returns `{url, name}` for the original file. The grant is tied to the client and peer address. |
| `POST /echo-link/v1/transfers/upload` | Raw file body with a percent-encoded filename in `X-ECHO-File-Name`. The receiving ECHO controls whether transfers are enabled and accepted. |

When fetching a granted `streamUrl`, use only the provided media grant and ordinary `Range` requests. A returned `sourceRange: {startSeconds, endSeconds}` describes the logical track within the source file. Apply both bounds in your player. Renew grants when they expire. Remote stream availability depends on the source format, local library and device settings.

### DSP

On a paired player that reports `capabilities.dspControl`, `GET /echo-link/v2/dsp` returns the DSP snapshot, including `target`, `equalizer`, `modules`, `pcmSrc`, `presets` and `scenes`. `PUT /echo-link/v2/dsp` accepts `{target, action, ...parameters}`. Use the `target` from the latest snapshot. On `409` read the current DSP state before showing or applying another edit.

```js
const path = '/echo-link/v2/dsp';
const dsp = await echo.request(path);
await echo.request(path, {
    method: 'PUT',
    body: { target: dsp.target, action: 'preamp', value: -3 },
});
```

`bypass`, `equalizer` and `limiter` take boolean values. `preset` and `listeningScene` take IDs from the snapshot. `preamp` and `headroom` use dB, `limiterCeiling` uses dB or `null`, and `limiterRelease` uses milliseconds. `bandGain`, `bandFrequency`, `bandQ`, `bandEnabled` and `bandFilter` accept a zero-based `band` and a `value`. `moduleSetting` takes `module`, `field`, `value` and an optional `band`. Use the module snapshot for the fields supported by the target output.

### Additional companion capabilities

These routes support the companion workflows. Read the device's advertised capabilities before using them and preserve the caller's user confirmation for imports and transfers.

| Route family | Purpose |
| --- | --- |
| `/echo-link/v1/library/sync/collections`, `/tracks`, `/merge` (under `library/sync`) | List collections, read tracks with `key` and `offset`, and preview or merge a version-1 collection with its track references. |
| `/echo-link/v1/library/sync2/state`, `/echo-link/v1/library/sync2/replace` | Read a collection by `key`. Replace via POST with `{version:2, expectedRevision, desired}`. Re-read the collection on revision conflict. |
| `/echo-link/v1/personal-state` | GET paired personal state; POST `{version:1, expectedRevision, state}`. |
| `/echo-link/v1/phone-library`, `/echo-link/v1/phone-presence` | Native companion library sharing and presence publication. |
| `/echo-link/v1/transfers/session`, `/file`, `/ack`, `/cancel` (under `transfers`) | The native companion song-receive session, file download, acknowledgment and cancellation. |

JSON errors use `error.code`, `error.message` and optional `error.requestId`. In Node these surface as `EchoLinkError` with `status`, `code` and `requestId`. Availability, authorization and conflicts are reported by the connected host. For in-app pages, sources, lyrics and MV providers, see the [Workshop SDK](../README.md). For same-machine Core control and provider registration, use the [standalone SDK](../README.en.md#standalone-applications).
