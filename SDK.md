# ECHO GPUI 开发者 SDK

[下载最新版 SDK](https://github.com/Moekotori/echo-gpui-workshop-sdk/releases/latest) · [反馈与接口需求](https://github.com/Moekotori/echo-gpui-workshop-sdk/issues) · [English](SDK.en.md)

| 你想做什么 | 从这里开始 |
| --- | --- |
| 开发 ECHO 内的页面、窗口、菜单、播放栏、歌词页或歌词底栏 | [Workshop 创作指南](README.md#作者入口) · [插件模板](starter/) · [TypeScript 类型](starter/echo-workshop.d.ts) · [清单 Schema](schemas/manifest.schema.json) |
| 接入在线曲库、搜索、歌词、MV、电台、歌单和标签／封面补全 | [音源注册](README.md#注册页面和搜索源) · [Navidrome](navidrome/) · [LRC](lrc-source/) · [MV](mv-source/) · [补全示例](library-enrichment/) |
| 开发自有播放器、本机曲库工具或后台服务 | [独立应用 SDK](README.md#独立应用-sdk) · [Node 客户端](standalone/core.mjs) · [Rust SDK 与控制器](rust/) · [独立音源和服务](README.md#独立应用提供音源和服务) |
| 完整操作自己运行的 Core，含曲库维护、设备、输出、播放控制和订阅 | [本机 Core 完整访问](standalone/owner.md) · [协议操作参考](standalone/owner-reference.md) |
| 开发手机遥控、桌面组件、智能家居或局域网曲库客户端 | [Echo Link SDK](echo-link/README.md) · [Node 客户端](echo-link/client.mjs) · [类型](echo-link/client.d.mts) · [跨语言 HTTP 参考](echo-link/README.md#http-api) |
| 从其他设备自动化控制自己的 Core，为不同应用发放权限 | [远程 SDK 网关](remote/README.md) · [Node 客户端](remote/client.mjs) · [Python SDK](python/) · [OpenAPI](remote/openapi.json) |
| 让远程音乐服务器、电台或后台应用向 ECHO 提供音源和命令 | [远程提供器 SDK](remote/providers.md) · [OpenAPI](remote/openapi.json) |
| 开发音频工具、读取信号路径、频谱和调整 DSP | [Workshop 公开音频接口](README.md#播放控制频谱与-dsp) |
| 发布带原生签名装饰的工坊主题 | [原生主题扩展](README.md#原生主题扩展) · [扩展 Schema](schemas/gpui-theme.schema.json) · [示例主题](../../extensions/dark-side-of-the-moon/) |
| 修改原生界面、主题偏好、按钮动作和播放行为 | [原生 Mod SDK](mods/README.md) · [可编辑配置](mods/example.profile.json) · [配置 Schema](mods/profile.schema.json) |
| 试验原生音频处理传输或 Zankyo 原生模块 | [原生接口与适用版本](native/README.md) |
| 维护原版 ECHO / Steam 插件 | [原版 ECHO SDK](https://github.com/Moekotori/echo-workshop-sdk) · [GPUI 迁移指南](README.md#从原版-echo-迁移) |

在下载目录运行 `node sdk.mjs capabilities` 查看该 SDK 的 Workshop 接口清单。在实际安装的 ECHO 上运行 `echo-gpui --workshop capabilities`，或从扩展调用 `host.describe`，核对当前版本支持的命令。Echo Link 以目标设备的 `status.capabilities` 和曲库设备能力为准。

SDK 源文件、文档和示例采用 [MIT 许可](LICENSE)。运行 Workshop、独立 Core、Echo Link 或 Zankyo 扩展需要相应的 ECHO 版本和用户授权。SDK 版本独立于宿主的插件协议、设备协议和原生 ABI 版本。
