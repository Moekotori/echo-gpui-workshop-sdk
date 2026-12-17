# Pulse · 工坊运行时

在插件页启用 Pulse 和独立示例 runtime-monitor。点击「固定侧栏」后可切换曲库页面、换边和收起。点「发送事件」在计数器里查看来自本插件的消息，点「调试器」查看任务、依赖、最近活动或暂停任务。计数器未启用时播放和队列仍可用，依赖计数器的任务等待它上线。关闭侧栏保留插件，停用插件才终止任务。插件不负责安装或授权其他插件。

## 从 SDK 开始

在 SDK 根目录对可信工程执行以下命令。离线预览用真实 Node 插件进程和模拟曲库，不能替代原生界面验收。

```sh
node sdk.mjs init pulse --template runtime
node sdk.mjs inspect pulse
node sdk.mjs inspect pulse --with runtime-monitor --run notify
node sdk.mjs preview pulse --page debug
echo-gpui --workshop init another-pulse --template runtime
echo-gpui --workshop test pulse
echo-gpui --workshop pack pulse pulse.zip
```

## 开发约定

- `context.ui` 提供行列、文字、图标、图片、按钮、工具栏、字段、统计、分组、列表及自定义组件。组件返回普通原生节点。用 `ui.panel(page, left)` 固定普通页面，用 `ui.app(page, player)` 打开应用。必须由用户点击，同一窗口可保留一个应用和最多六个面板。侧栏在应用和歌词界面暂时隐藏，关闭后释放页面资源。
- 激活时用 `tasks.register(id, options, run)` 定义任务。用 `tasks.run` 异步排队，`cancel` 取消本轮，`pause` 暂停并清空待执行项，`resume` 恢复后续触发。定时间隔 1 秒至 24 小时，超时 100 毫秒至 120 秒，默认 15 秒。失败可指定 retries，最多重试 4 次，退避从 250 毫秒开始。写操作需自己保证幂等。每插件最多 32 个任务，最多同时运行两个，每任务只保留最新待处理触发。运行中跳过重复定时触发。回调需遵守 signal，取消不会回滚已发送的写入。没有退出的回调继续占用名额。任务仅在插件进程存活时运行。
- `automation.on(event,id,options,run)` 复用宿主事件，支持同步条件 when 和 debounceMs。默认略过订阅后的首条通知，需处理初始快照时设置 initial。曲库首次通知按来源区分。回调收到 reason、attempt、event、value、signal。
- `dependencies.declare(alias,{service,major,provider?,optional?})` 声明版本化服务，任务的 needs 引用别名。调用前检查已启用的提供者。缺少必需服务或命中多个提供者时等待，每 5 秒重查。使用 provider 指定插件 ID 消除歧义。可选依赖缺失时 call 返回 null。服务调用失败不自动改投其他提供者。
- `bus.on(topic,major,handler)` 和 `bus.publish(topic,major,value)` 通过现有命令路由发送版本化 JSON 消息。每次最多 32 个接收方，按照宿主的单调用限制逐个投递，返回逐个送达状态。只发送适合所有监听者的数据，定向请求用 services.invoke。接收方使用宿主提供的 callerPluginId 和 signal。示例只广播 ping。
- 通过 `inspector.register('debug')` 生成侧栏隐藏的调试页面，用 `ui.link` 打开。`inspector.snapshot()` 返回本插件任务、事件、服务、待处理请求及最近 64 条状态记录。日志不记录调用参数，错误消息由插件负责脱敏。inspect 可用多个 --with 启动其他本地示例，--run 触发任务，最多等待 3 秒采样。报告的 calls 字段列出最近 64 次跨插件调用的来源、目标、命令、结果和耗时，不保存消息内容。命令结束后停止会话，临时存储随之删除。
