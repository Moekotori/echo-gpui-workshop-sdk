# FINAL · 创意工坊主题

> 本 SDK 收录主题说明。下文的资源和构建脚本位于单独的主题工程中。

在「插件 → 已安装」导入 content 文件夹或直接包含 echo.workshop.json 的 ZIP，再从「设置 → 外观 → 主题配色 → 创意工坊」选择 FINAL。完整效果需要支持 heroImage、grooves 和 dial 的 GPUI 版本。旧版宿主仅应用已支持的配色和装饰。

- 新版配色为暖白、炭黑和朱红。选择歌词背景「跟随主题」显示同心圆纹理。
- 首页左侧展示曲目、封面、播放操作与实时歌词，右侧保留老版看板娘。根据扣除侧栏和留白后的空间调整插画尺寸。自定义壁纸和高对比度模式优先。
- 看板娘 portrait.png 和工坊封面 preview.png 来自原版 ECHO f2950b5fe 的 final-theme-character-hero-clean.png 和 workshop/cards/final-theme.png。
- 修改包内文件后执行 node extensions/final/build.mjs，发布时选择 content。跨设备使用完整主题包，分享码不携带插画。

Windows 预览可将 ECHO_GPUI_PREVIEW_WORKSHOP_THEME 指向 content 目录。在隔离的 ui-preview 样例配置中，宿主导入主题、保存并重新加载，之后进入首页。
