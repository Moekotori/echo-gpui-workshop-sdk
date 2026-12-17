# 随行 · 队列工具

在 ECHO 中分别启用本插件和配套插件 dock-notes。顶部「随行队列」和「听歌便笺」可同时打开。每个窗口最多保留六个插件面板。同侧面板以标签切换，窄窗口合并两侧。使用「换边」「收起」「关闭」调整位置。「专注模式」打开主窗口应用，退出后回到原页面。

点「队列 → 随行」授权本次运行改用插件队列页，再点侧栏「队列」体验。点「恢复默认队列」撤销。停用、重载和重启后授权失效。替换只影响侧栏入口，播放器和其他导航路径不变。

## 开发

```sh
node sdk.mjs init my-dock --template dock
node sdk.mjs inspect my-dock --route queue --tool info
echo-gpui --workshop test my-dock
echo-gpui --workshop pack my-dock my-dock.zip
```

激活期间用 workspace.register(id,options,action?) 注册按钮，最多 12 个。panel、app、page 和 replace 的 page 必须属于当前插件的普通页面。action 可返回短通知。routes 控制显示范围，replace 不能隐藏恢复按钮。workspace.onNavigate 订阅当前页面类型，不包含路径和搜索词。快速导航只保留最新通知。需要读取当前位置时也要注册监听器。

本插件用 hooks.use('host','queue.get',handler) 限制单次读取量并记录耗时。也可以拦截本插件的 command 和 action。按注册顺序执行，await next() 可保留原请求并后处理结果，await next(value) 替换载荷，直接返回可短路。一次只能调用一次 next，不可递归进入同一拦截链。身份、窗口和取消信号由宿主提供。该扩展不拦截其他插件或宿主的内部调用。
