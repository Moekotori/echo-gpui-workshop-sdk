# ECHO Python SDK

Python 3.10 或更新版本即可使用。把 `echo_sdk.py` 放到应用目录，或把 SDK 的 `python` 目录加入 `PYTHONPATH`。Python 标准库提供 HTTP、TLS、JSON 和事件流支持。

## 网关、Home Assistant 和自动化

先给应用发放[网关凭据](../remote/README.md#每个应用独立授权)。读取型自动化使用只读权限，控制播放器使用控制权限。使用所有者凭据时可调用工作区、曲库扫描、专辑响度和标签 MessagePack 接口。

```python
from contextlib import closing
from os import environ

from echo_sdk import RemoteClient

echo = RemoteClient(environ["ECHO_SDK_ORIGIN"], environ["ECHO_SDK_TOKEN"])
print(echo.capabilities()["commands"])
print(echo.snapshot()["playback"]["state"])
with closing(echo.events("playback")) as events:
    print(next(events))
```

`echo.call("library.query", {"category": "Songs", "page": 1})` 可分页读曲库。`echo.call("playback.control", {"action": "pause"})` 需要控制或所有者权限。`echo.for_zone(2)` 选择第二播放区，受凭据授权范围约束。

Python 服务也可通过 `provider_events`、`provider_reply` 和 `provider_release` [注册远程音源和命令](../remote/providers.md)。

## Echo Link 手机与电脑互联

直接连接已启用 Echo Link 的 ECHO。配对链接来自用户的 ECHO，交换完成后将返回的凭据保存到自己的凭据存储。下次可以复用 `origin` 和 `accessToken`。

```python
from os import environ

from echo_sdk import EchoLinkClient, pair_echo_link

grant = pair_echo_link(environ["ECHO_PAIRING_LINK"], "My Python controller")
echo = EchoLinkClient(grant["origin"], grant["accessToken"])
print(echo.status()["playback"]["state"])
tracks = echo.catalog(kind="songs", q="piano", page=1)["catalog"]["entries"]
```

`echo.queue()` 读取队列，`echo.events()` 订阅播放，`echo.stream(track_id)` 取得限时媒体地址。也可用 `echo.request()` 调用[其他已发布的 Echo Link 路由](../echo-link/README.md#http-api)。只读 LAN 共享用 `EchoLinkClient(origin, direct=True)` 查询曲库。`EchoError.status` 与 `EchoError.code` 保留服务返回的错误信息。操作超时后先读取最新状态，再决定是否重发。
