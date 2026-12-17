# 暮笺 · 队列日记

启用后每天本地时间 21:30 读取当前队列的前六首，保留最近七次曲名、艺人和队列总数。只在本插件存储摘要。点「立即记录」可提前体验，不改变下次定时执行时间。暂停后重新启动插件仍保持暂停。可选联动 Pulse，点「发送事件」也会触发一次记录。示例仅接受 community.pulse 发出的 ping。

## 创建工程

在 SDK 根目录运行以下命令。inspect 会执行本地代码，仅运行可信工程。

```sh
node sdk.mjs init diary --template chronicle
node sdk.mjs inspect diary --run digest --restart
node sdk.mjs inspect runtime --with diary --run notify
echo-gpui --workshop test diary
echo-gpui --workshop pack diary diary.zip
```

## 日历与续跑

- 激活时调用 `tasks.schedule(id,{daily:'21:30',weekdays:[1,2,3,4,5],revision:1},run)`。weekdays 可省略，0 为周日。一次性任务改用 `{at:毫秒时间戳}`，应使用稳定的时间戳。任务标识、日程和 revision 一起确定恢复位置，修改日程或步骤语义时递增 revision。
- 插件进程退出期间没有后台服务。重新启用或恢复后，错过多次只补一次，读取恢复当时的实际队列。scheduledFor 为原定毫秒时间，普通手动执行为 null。到期任务失败并用尽重试后停止等待，手动运行可续跑，cancel 跳过本轮。pause 保留进度。控制后可 await tasks.flush() 等待持久化。
- 串行 await step(name,run)，返回可序列化的 JSON。每轮最多 16 步，合计 12 KiB。定时触发的已完成步骤会保存结果，启动后跳过。手动执行的步骤只跨本次重试复用。外部操作已成功、检查点尚未写入时可能重做，应使用 scheduledFor 构造幂等键。不要把密钥写入步骤返回值。重启联调在两次进程之间保留临时目录，结束后回收。
- automation.onMessage(topic,major,id,{from,when,debounceMs},run) 按宿主提供的发送方 ID 过滤，同名同版本的主题仅注册一次。收到消息后进入有界任务队列。投递成功表示接收端处理了消息，不保证异步任务成功。不同插件 ID 的发布者需同步修改 from。调试器不能伪造发送方手动触发。
