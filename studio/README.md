# 场景工作室

在插件页打开「场景工作室」，从右侧选图层，在左侧画布拖动定位。用加减号增删图层，切换唱片、曲名、艺术家、频谱、时间、光点或歌词，调大小和透明度。「置顶」让选中图层最后绘制。支持 8 层、32 步撤销与重做。保存将作品写入当前插件的本地存储。「还原存档」恢复上次保存，「重置」恢复初始设计，未保存的编辑在插件停止时丢失。

底部「潮汐」「余晖」「星夜」是三个独立作品位。切换时保留各自草稿与撤销记录，圆点标出未保存修改。保存仅写入当前作品，旧版存档自动读入第一个位置。光迹开关可以撤销。歌词层跟随播放时钟，没有同步歌词时显示艺术家。

「导出作品」保存可分享的 JSON，不包含音频、封面、插件脚本和曲目信息。「导入作品」读取一个文件，校验版本和图层参数后替换当前草稿，支持撤销。点「固定到顶部」可跨页面显示歌词、频谱和可拖动的进度条。顶部、悬浮、播放栏分别通过 × 关闭。

开发项目使用本次会话的临时存储，热重载会保留存档，停止开发后清理。需要跨重启保存时，请导入 ZIP 并在已安装的插件中编辑。

打开「独立预览」或「悬浮显示」可看到同一作品。也可在歌词样式里选「工作室作品」。点击「替换播放栏」试用本插件的迷你播放器。点悬浮窗的 ↔ 可换边，点宿主保留的 × 恢复，插件退出也会卸下。挂载只对当前工作区会话有效。要试用外部调色板，先安装并启用 SDK 中的 `palette-service`，再点「插件配色」。

## 让图层动起来

1. 选「星夜」再点「预演」，看唱片浮动和曲名呼吸。停止预演会回到编辑位置。拖动时间轴可逐帧查看，靠近菱形会吸附。
2. 在静态图层点「添加关键帧」，会自动补齐起点和终点。在两个标记之间移动图层、修改大小或透明度会插入关键帧。在标记处编辑则更新这一帧。每层最多 16 帧。删除中间帧后可清除首尾帧。
3. 「浮动」「呼吸」「淡入淡出」会从当前位置生成三帧，替换该层已有的关键帧。「静止」保留当前姿态并清除该层的关键帧、缓动和频段响应。操作可撤销。
4. 时长、时钟和播放方式对整个作品生效。预演从零开始。独立预览、歌词舞台和悬浮窗中，场景时钟随场景运行，歌曲时钟随播放位置，逐行时钟从当前歌词起点计算，缺少同步歌词时跟随歌曲。可选循环、往返、单次停在末帧。
5. 缓动和响应只影响选中层。缓动可选平滑、线性、渐入、渐出。响应按低、中、高频放大图层，最多增加 18%，不改写关键帧。在预演或展示时生效。系统开启减少动态效果时，展示使用首帧并关闭频段缩放。

工作室 0.5 读取旧单作品和三作品位存档，保存时写入独立的新版存档。默认时钟且没有动画设置的作品继续导出 v1。带时间设置、关键帧、缓动或频段响应的作品导出 v2，需使用 0.5 或更新的工作室和 SDK。时间偏移 `offset` 从 0 到 1 严格递增，首尾必须为 0 和 1。调整时长会按比例重排关键帧。`motion.mjs` 负责采样和编辑，`timeline.mjs` 负责时间轴绘制与交互。

## 新建和打包

```sh
node sdk.mjs init my-studio --template studio
node sdk.mjs preview my-studio --page edit --scene-frames 12
echo-gpui --workshop test my-studio
echo-gpui --workshop pack my-studio my-studio.zip
```

也可用 `echo-gpui --workshop init my-studio --template studio` 新建。离线 preview 只对可信脚本做模拟，WGSL 用原生 test 校验。打开本地开发项目，在 `plugin.mjs` 修改页面与操作，在 `visual.mjs` 修改绘制。插件进程通过页面数据传递模型，绘制函数单独在 QuickJS 运行，不能捕获模块变量。每帧只更新绘制指令和参数，拖动结束后才提交一次操作。

## 场景接口

- 在 layout 中放置 `{type:'sceneMount',slot:'player',page:'transport'}` 、`{type:'sceneMount',slot:'overlay',page:'widget'}` 或 `{type:'sceneMount',slot:'ribbon',page:'ribbon'}`。目标是本插件注册的普通页，layout.body 必须是单个 scene。按钮由宿主绘制，用户点击才会挂载。页面用 `pages.invalidate(id)` 通知所有实例更新。播放进度直接读取帧内 position。
- 设置 `interactive:true`，点入场景后读取 `frame.input` 的 focused、events、pinch 和 touch。方向键、回车、空格及翻页键带按下和松开，手柄提供方向、确认、菜单和翻页动作脉冲。触摸拖动复用 pointer，pinch 是累计缩放增量，取决于设备和系统支持。示例用左右调转速、上下或捏合调缩放、确认或空格停转。没有接管文本输入和修饰键组合。
- `gpu` 为 1 到 4 个 WGSL 字符串，共至多 8192 字节。每段只写一个 echoPassN 函数，签名见 visual.mjs。uv 从左上角归一化，time 单位为秒，previous 是上一段同一像素的 RGB，初值为零。用 `draw.channel(0, r, g, b, energy)` 写入四组 vec4 中的第一组。未写入的通道为零。各段合并在一次片元绘制中，最后叠加矢量和图片。禁止循环和自定义资源绑定。需要历史画面时，给任一段末尾添加第八个参数 `history:vec3<f32>`。它是本场景上次 GPU 输出同一像素的颜色，不包含矢量和封面。第一帧为黑色。调整输出尺寸、切换着色器或更改 scene.historyKey 会清除历史。只使用七个参数的场景不分配历史纹理。示例的 echoPass2 用衰减和高亮形成光迹。
- `services.register('studio.palette',1,{title:'晚霞'},handler)` 发布能力。调用方通过 `await services.providers('studio.palette',1)` 查询已启用且主版本匹配的其他插件，选定后调用 `await services.invoke(pluginId,'studio.palette',1,{})`。示例取首个匹配项，验证返回的 RGB 数组。服务走已有命令路由，身份由宿主提供，处理函数接收 callerPluginId 和 signal。请校验输入并处理提供者退出、超时和取消。

旧宿主兼容性由清单 gpui.requires.features 指定。单独使用基础绘图可从 scene 模板开始。


## 作品交换

原生插件在页面操作内可用 `await hostInvoke('files.importJson')` 读取用户选定的 JSON 对象，取消时得到 null。调用 `await hostInvoke('files.exportJson',{suggestedName:'my-scene.json', data:project})` 请求保存，检查返回的 saved。上限 2 MiB，路径由宿主管理。作品结构与校验见 `projects.mjs`。宿主要支持 `pages.scene.feedback`、`pages.scene.ribbon` 和清单列出的命令，才可加载完整示例。

## 将作品做成独立插件

在 SDK 根目录下运行以下命令。将文件名替换成导出作品的路径，为插件指定自己的唯一 ID 和标题。

```sh
node sdk.mjs init my-sunset community.my-sunset --template studio --scene-project Echo-Studio.json --title "余晖"
node sdk.mjs preview my-sunset --page showcase --scene-frames 12
echo-gpui --workshop test my-sunset
echo-gpui --workshop pack my-sunset my-sunset.zip
```

生成的插件直接打开作品页，保留歌词样式、预览窗口和三个挂载入口。使用者不需要安装工作室或调色板。项目生成器仅读取允许的数值和开关，页面与绘制代码来自 SDK。建议另存 JSON，以便回到工作室继续编辑。
