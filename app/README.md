# Station · 音乐工作台

在插件页打开 Station，点「打开应用」。主窗口保留标题栏和宿主控制区。点「显示播放栏」可以同时使用原生播放器。点「退出应用」回到先前的页面，播放继续。应用页不需要注册歌词样式。

## 把自己的插件做成应用

在普通页面的布局中放入 `{ type: 'appMount', page: 'home', player: true }`，并用 `pages.register` 注册同一插件的普通页 `home`。需要 `pages.application` 和 `pages.layout`。旧宿主可以通过 `host.describe` 探测后改用 `pageLink`。不声明 player 时保留原生播放栏。若提供了自己的播放器，可以传 false。宿主始终保留退出入口，只允许用户点击后进入。主窗口应用一次打开一个。

普通 `pageLink` 在应用内部导航，返回历史最多 32 项，窗口页仍由系统独立打开。主窗口的 `windowId` 为 null。离开页面时宿主释放页面请求、订阅、输入和布局资源，返回时重新调用页面函数。将需要保留的筛选条件放在插件状态里。插件进程退出、宿主切换路由时会解除应用挂载。退出应用不停止插件，只有停用插件才会调用 dispose。应用模式不新增文件、网络或曲库权限。

## 开发

`application.mjs` 根据路由表注册入口、页面和动作。每个路由提供 title、render、run，可选 icon。render 返回普通工坊页面。run 收到 fields、data 和 signal。decorate 用于组合共享导航和页面外观。可以删除 Station 的播放器和全部音乐操作，仅保留路由表。动画、音频和歌词都不是应用模式的必要条件。

`plugin.mjs` 实现分页搜索、专辑及艺人下钻、收藏、创建歌单与添加歌曲、队列编辑与快照、睡眠定时、播放模式和音频状态。选择播放或恢复队列会改变当前播放会话。收藏、歌单和快照会写入当前曲库。数据通过现有的宿主命令和事件读取。工具页的定时剩余时间在打开、操作和手动刷新时读取。

`transport.mjs` 使用场景帧内时钟绘制进度与频谱。封面按当前曲目缓存，拖动结束才按曲目实例提交跳转。切换页面、更新播放状态不需要启动新进程。

在 SDK 根目录中运行以下命令。

```sh
node sdk.mjs init my-app community.my-app --template app
node sdk.mjs preview my-app --page songs --scene-frames 8
node sdk.mjs preview my-app --page queue
echo-gpui --workshop test my-app
echo-gpui --workshop pack my-app my-app.zip
```

也可以用 `echo-gpui --workshop init my-app --template app` 创建项目。
