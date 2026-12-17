# 拾光 · 原生页面中的听歌片段

从「插件」分别启用 `markers` 和 `marker-format`。在原生队列页点「顶部打点」和「底部记录」，然后点「记下此刻」。最近记录会显示歌名和时间。点击「查看全部」打开独立的记录页。记录由拾光保存，最多 30 条。同一首歌同一秒连续点击只保留一条。这里的记录独立于播放器书签。

支持新版接口的客户端可在「历史」打开「历史打点」，再从插件工具启用「快捷键·定位歌曲 → 记下此刻」。使用原先的定位快捷键保存片段，点击「恢复定位歌曲快捷键」撤销。可用 `node sdk.mjs inspect markers --with marker-format --tool mark-shortcut --route history` 在 SDK 目录联调。

## 把页面放进原生界面

在激活期间注册普通页面，通过 `workspace.register` 声明 `header` 或 `footer`。用户点击工具后才会嵌入，每个位置只保留最后选择的一个组件。再次点击或使用宿主的关闭按钮移除。退出或重载时会释放组件。

```js
workspace.register('recent', {
    title:'底部记录', mode:'footer', page:'recent',
    routes:['queue','home'], height:84
});
workspace.register('key', {
    title:'拾光', mode:'shortcut', page:'list', target:'key.queue'
});
```

- `height` 使用逻辑像素，整数范围 64 到 200，默认 96。矮窗口会限制高度。使用紧凑行布局，允许文字截断。组件内的页面链接会打开正常的插件页面。
- `routes` 限制组件及按钮出现的位置。切出范围后组件保留，回到可见页面再显示。歌词、独立应用和全视口场景不承载这些组件。
- `shortcut` 和 `replace` 分开授权。点击「快捷键·队列 → 拾光」后，触发客户端已配置的「播放队列」快捷操作会打开拾光。侧栏队列仍然可用。点「恢复队列快捷键」撤销。该工具不能指定 `routes`，停用、重载和重启都会撤销授权。
- 支持 `key.queue`、`key.search`、`key.home`、`key.library`、`key.albums`、`key.artists`、`key.playlists`、`key.folders`、`key.history` 、`key.genres`、`key.liked`、`key.online`、`key.radio`、`key.locate`、`key.filter` 和 `key.sort`。没有绑定的命令需在客户端快捷键设置中配置。插件无法借此注册系统热键或读取按键序列。

## 跨插件拦截

```js
// 格式插件
hooks.provide('timestamp', 1, {from:'community.markers'}, ({seconds}) => {
    if (!Number.isSafeInteger(seconds)) return {op:'return', value:null};
    return {op:'replace', value:String(Math.floor(seconds/60)).padStart(2,'0')+
        ':'+String(seconds%60).padStart(2,'0')};
});

// 调用插件
hooks.connect('filter', 'timestamp', {
    provider:'community.marker-format', hook:'timestamp', major:1
});
const label = await hooks.filter('timestamp', {seconds:36}, signal);
```

激活期间注册。双方使用明确的插件 ID 和主版本，接收端核对宿主传入的调用方。仅连接可信插件。示例只发送秒数。宿主调用、命令或页面动作也能使用 `connect`，此时对方会收到匹配调用的整个输入，页面动作仅发送 data。优先用自定义 `filter` 传递必要字段。提供方每个插件最多 16 项，每条链的本地和外部处理器合计最多 8 个。共享通道自身的 `commands.invoke` 不接受外部拦截。

返回 `{op:'pass'}` 继续，`{op:'replace',value}` 替换输入后继续，`{op:'return',value}` 提前结束。自定义过滤链默认返回最终输入。提供方缺失、拒绝调用或返回无效结果时抛错，后续步骤不会自动执行。调用方需校验结果，处理错误和取消，避免重复写入。

在 SDK 目录用两个受信任的工程联调。模拟环境能检查注册和消息，窗口布局与快捷操作需在客户端检查。

```sh
node sdk.mjs inspect markers --with marker-format --route queue --tool save
node sdk.mjs inspect markers --route queue --tool save
```
