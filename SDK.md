# ECHO GPUI 开发者 SDK

要给工坊页面设置侧栏图标，运行 `node sdk.mjs init my-plugin --template page`，在 [plugin.mjs](starter/plugin.mjs) 中替换 `sidebarIconPath`。参考[原生页面注册](README.md#注册页面和搜索源)和 [API 2 面板清单](original/README.md#原生面板扩展)。

[音频工作台](audio-workbench/README.md) 提供离线分析、批量导出、CUE 分轨和音频体检的完整示例。运行 `node sdk.mjs preview audio-workbench --page studio` 预览布局，使用桌面构建处理真实音频。新接口仅面向桌面工坊协议 1，独立 Core 和原版包协议不包含这些文件操作。

在导出的 SDK 根目录打开 `API-INDEX.md`，按命令名查独立 Core 支持情况、桌面页面动作、离线预览和 API 2 所需权限。机器可读清单在 `capabilities.json`。

运行 `node sdk.mjs preview library-tools --command organize` 用示例数据预览曲库整理，也可换成 `listening` 或 `sound`。[示例指南](library-tools/README.md)涵盖曲目评分、标签、历史选曲、曲库检查、便携歌单和音频处理。对照[类型声明](starter/echo-workshop.d.ts)检查参数与返回值。

用 `node sdk.mjs init my-tools --template library-tools` 创建[曲库与播放工具](library-tools/README.md)。运行 `node sdk.mjs preview my-tools --command broadcasts` 读取播客和电台，或用 `--command upcoming` 查看接下来的播放顺序。

用 `node sdk.mjs init my-dock --template dock` 创建[随行队列](dock/README.md)。它与[听歌便笺](dock-notes/plugin.mjs)演示多个插件面板、工作区工具、用户选择的侧栏入口及插件内拦截。运行 `node sdk.mjs inspect my-dock --with dock-notes --route queue --tool info` 模拟队列页的概览操作。

用 `node sdk.mjs init diary --template chronicle` 创建[队列日记](chronicle/README.md)。示例包含本地日历、步骤恢复、暂停和消息联动。用 `node sdk.mjs inspect diary --run digest --restart` 比较重启前后状态。[查看普通插件的能力边界](README.md#运行时能力与边界)。

用 `node sdk.mjs init pulse --template runtime` 创建[工坊运行时示例](runtime/README.md)。Pulse 用原生组件搭建跨页面侧栏，监听播放变化，通过后台任务调用[独立计数器](runtime-monitor/plugin.mjs)。运行 `node sdk.mjs inspect pulse --with runtime-monitor --run notify` 查看服务解析、任务和消息记录。

[主窗口应用](app/README.md)用 `node sdk.mjs init my-app --template app` 新建。用户可以进入插件自己的多页工作区，在应用内使用搜索、曲库、队列、播放控制与定时工具，也可以一键回到 ECHO。

[场景工作室](studio/README.md)提供可视化图层编辑器、[关键帧时间轴与音频响应](studio/README.md#让图层动起来)、WGSL 背景、键盘与手柄操作、触控、播放栏替换和悬浮显示。用 `node sdk.mjs init my-studio --template studio` 创建工程。可搭配[独立调色板插件](palette-service/plugin.mjs)试用版本化服务。

[场景运行时与星轨模板](scene/README.md)支持自定义逐帧绘制、图层、频谱和交互。运行 `node sdk.mjs init my-orbit --template scene` 创建示例。

[下载最新版 SDK](https://github.com/Moekotori/echo-gpui-workshop-sdk/releases/latest) · [反馈与接口需求](https://github.com/Moekotori/echo-gpui-workshop-sdk/issues) · [English](SDK.en.md)

| 你想做什么 | 从这里开始 |
| --- | --- |
| 开发 ECHO 内的页面、窗口、菜单、播放栏、歌词页或歌词底栏 | [Workshop 创作指南](README.md#作者入口) · [插件模板](starter/) · [TypeScript 类型](starter/echo-workshop.d.ts) · [清单 Schema](schemas/manifest.schema.json) |
| 开发自定义歌词样式 | [注册样式与窗口安全区](README.md#原生工坊歌词页) · [时间轴与逐字绘制](README.md#自绘歌词舞台) · [播放控制与跳转](README.md#在歌词样式里实现播放控件) · [排版、动效与交互](README.md#原生排版动效与交互) · [内置歌词列表](README.md#用内置歌词列表制作样式) · [唱片室](lyrics-view/turntable.mjs) · [浮光](lyrics-view/studio.mjs) |
| 在 MV 上绘制弹幕，处理播放事件和拖动缩放 | [透明浮层](README.md#mv-透明浮层) · [离线示例](mv-overlay/plugin.mjs) |
| 接入在线曲库、搜索、歌词、MV、电台、歌单和标签／封面补全 | [音源注册](README.md#注册页面和搜索源) · [Navidrome](navidrome/) · [LRC](lrc-source/) · [MV](mv-source/) · [补全示例](library-enrichment/) |
| 开发自有播放器、本机曲库工具或后台服务 | [独立应用 SDK](README.md#独立应用-sdk) · [Node 客户端](standalone/core.mjs) · [Rust SDK 与控制器](rust/) · [独立音源和服务](README.md#独立应用提供音源和服务) |
| 完整操作自己运行的 Core，含曲库维护、设备、输出、播放控制和订阅 | [本机 Core 完整访问](standalone/owner.md) · [协议操作参考](standalone/owner-reference.md) |
| 开发手机遥控、桌面组件、智能家居或局域网曲库客户端 | [Echo Link SDK](echo-link/README.md) · [Node 客户端](echo-link/client.mjs) · [类型](echo-link/client.d.mts) · [跨语言 HTTP 参考](echo-link/README.md#http-api) |
| 从其他设备自动化控制自己的 Core，为不同应用发放权限 | [远程 SDK 网关](remote/README.md) · [Node 客户端](remote/client.mjs) · [Python SDK](python/) · [OpenAPI](remote/openapi.json) |
| 让远程音乐服务器、电台或后台应用向 ECHO 提供音源和命令 | [远程提供器 SDK](remote/providers.md) · [OpenAPI](remote/openapi.json) |
| 开发音频工具、读取信号路径、频谱和调整 DSP | [Workshop 公开音频接口](README.md#播放控制频谱与-dsp) |
| 发布带原生签名装饰的工坊主题 | [原生主题扩展](README.md#原生主题扩展) · [扩展 Schema](schemas/gpui-theme.schema.json) · [示例主题](extensions/dark-side-of-the-moon/README.md) |
| 修改原生界面、主题偏好、按钮动作和播放行为 | [原生 Mod SDK](mods/README.md) · [可编辑配置](mods/example.profile.json) · [配置 Schema](mods/profile.schema.json) |
| 试验原生音频处理传输或 Zankyo 原生模块 | [原生接口与适用版本](native/README.md) |
| 维护原版 ECHO / Steam 插件 | [原版 ECHO SDK](https://github.com/Moekotori/echo-workshop-sdk) · [GPUI 迁移指南](README.md#从原版-echo-迁移) |

在下载目录运行 `node sdk.mjs capabilities` 查看该 SDK 的 Workshop 接口清单。在实际安装的 ECHO 上运行 `echo-gpui --workshop capabilities`，或从扩展调用 `host.describe`，核对当前版本支持的命令。Echo Link 以目标设备的 `status.capabilities` 和曲库设备能力为准。

SDK 源文件、文档和示例采用 [MIT 许可](LICENSE)。运行 Workshop、独立 Core、Echo Link 或 Zankyo 扩展需要相应的 ECHO 版本和用户授权。SDK 版本独立于宿主的插件协议、设备协议和原生 ABI 版本。
