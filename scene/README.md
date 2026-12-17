# Workshop Scene · 星轨

用一段 JavaScript 控制每一帧。模板同时注册侧栏页、独立播放器窗口和主歌词样式。侧栏与独立窗口分别用两个场景绘制唱片和可拖动的播放控件。点击唱片切换粒子轨道，按住加速，移动指针改变倾角。右上角「换配色」展示如何把用户点击交给插件。没有封面或频谱时也能运行。

## 开始创作

需要支持 `pages.scene` 与 `pages.scene.interactive` 的 ECHO GPUI。用 `echo-gpui --workshop init my-orbit --template scene` 或 `node sdk.mjs init my-orbit --template scene` 创建项目。编辑 `content/plugin.mjs`，通过插件开发会话打开清单并热重载。只有自己编写或信任的插件才适合在本机授权运行。

```sh
echo-gpui --workshop check my-orbit
echo-gpui --workshop test my-orbit
echo-gpui --workshop pack my-orbit my-orbit.zip
```

`test` 会执行每个已注册页面的首帧，报告指令数量或脚本错误。用下面的命令可以离线运行 60 帧，检查窄屏布局和配色动作返回的场景。输出末尾的 `scenes` 列出各场景的指令峰值、热区数和触发动作的索引。

```sh
node sdk.mjs preview my-orbit --page orbit --scene-frames 60 --scene-width 390
node sdk.mjs preview my-orbit --page orbit --action page.action.palette --scene-frames 60
```

离线检查仅适合自己编写或信任的项目。它在 Node 中加载宿主使用的同一份场景脚本 API，模拟 60 Hz 时钟、移动、按下、松开和合成频谱。它会检查参数、路径、裁剪和引用，无法验证原生画面、真实播放权限与 QuickJS 时间和内存限制。支持 1–300 帧和 64–4096 逻辑像素宽度。

旧版宿主可以在清单中通过 `gpui.requires.features` 排除，也可以在插件里检查 `host.describe()` 后提供普通页面。

## 第一个场景

在模板里替换 `orbital` 函数。Node 端负责读取曲库、封面、歌词和设置，返回含 `script` 的场景节点。单函数可使用 `orbital.toString()`，模板通过 `composeScene` 传入多个辅助函数。函数在独立的 QuickJS 环境中初始化，外层闭包和 Node 模块不可用。通过 `data` 传入 JSON，通过 `images` 引用 `layout.images` 里的图片。默认每次提交页面都会重建场景。给节点填写页面内唯一的 `key`，保持同一插件实例、布局位置和脚本内容，更新快照时就会保留动画、粒子与图层。通过 `scene.onData((next, previous) => …)` 处理变化，逐帧读 `frame.data`，避免闭包里一直用初始化时的值。切换页面、节点卸载或修改脚本可能重建场景。动画期间无需调用 `pages.invalidate()`。

```js
function orbital(scene) {
    const cover = scene.image(0)
    cover.mask = 'circle'
    scene.onUpdate(({ width, height, draw, time, audio, pointer }) => {
        draw.rect(0, 0, width, height, 0x111827ff)
        cover.x = width / 2
        cover.y = height / 2
        cover.width = cover.height = Math.min(width, height) * 0.6
        cover.rotation = time * 0.5 + (pointer.inside ? pointer.x / width : 0)
        cover.scale = 1 + audio.bass * 0.15
        draw.circle(cover.x, cover.y, cover.width * cover.scale / 2 + 5, 0xffb884ff)
    })
}
```

## 跨文件复用效果

模板的 `kit.mjs` 可以把多个普通函数打包成一段场景脚本。入口接收场景和函数表，只传入本次要用的函数。每个函数都应能独立运行，不能引用 Node 端的局部变量。颜色、歌词和配置通过 `data` 传入。函数可以放在插件包内不同的模块中，再由 `plugin.mjs` 导入。

```js
import { composeScene, keyframes, envelope } from './kit.mjs'

function pulse(scene, { keyframes, envelope }) {
    const radius = keyframes([[0, 40], [1.2, 65]], 'pingpong')
    const volume = envelope(.02, .24)
    scene.onUpdate(({ width, height, time, dt, draw, audio }) => {
        const r = radius(time) + 36 * volume(audio.bass, dt)
        draw.circle(width / 2, height / 2, r, 0xff9f69ff)
    })
}
const script = composeScene(pulse, { keyframes, envelope })
```

- `keyframes(points, repeat, easing)` 返回按秒采样的函数。时间必须严格递增，支持倒放和跳转。循环方式为 `once`、`loop` 或 `pingpong`，插值为 `linear`、`smooth` 或 `step`。
- `envelope(attack, release)` 按秒设置上升和回落速度，返回以采样值和帧间隔为参数的平滑函数。
- `randomStream(seed)` 返回可复现的伪随机数函数，适用于让预览与播放器中的粒子初始分布一致。

## 绘制和交互

- `scene.onUpdate(frame => …)` 注册一个同步回调。每帧先绘制回调发出的指令，再按创建顺序画常驻图层。状态保存在函数闭包中。
- `width, height` 使用逻辑像素，左上角是原点。`time, dt, position` 分别是动画累计时间、帧间隔和播放位置，单位为秒。暂停时动画仍可继续。跟拍和歌词用 `position`，换曲时核对 `sequence`。`playing` 表示正在播放。`reducedMotion` 开启时停止连续动画，输入和布局变化仍可更新。
- `pointer` 提供局部 `x, y, inside, down` 及距上帧的点击次数 `clicks`。`pressed/released` 记录两帧之间的按下和松开，`pressX/pressY` 是按下位置，`releaseX/releaseY` 是松开位置。`dx/dy` 是逐帧位移。节点设置 `wheel: true` 后会接管滚轮，`wheelX/wheelY` 按逻辑像素累计，默认让父页面滚动。节点声明 `audio: true` 后，`audio.bins` 提供从低到高的归一化频带，`audio.bass` 是最低八分之一的均值。其余频带按总频带数的一半分界，分别取均值得到 `mid` 和 `treble`。无数据时返回空数组和零。
- `draw.rect/gradient/circle/line/text/image` 使用无符号 `0xRRGGBBAA` 颜色。文字以垂直中线定位，水平锚点为 0 到 1。渐变角度用度。图片索引从零起，矩形和圆形图片都支持弧度旋转。完整参数见模板的 `echo-workshop.d.ts`。
- `scene.group(paint?)` 创建图层。`group.add(paint?)` 添加子层，`remove()` 移除子树。位置、弧度旋转、比例、透明度和可见性逐层继承。自绘函数 `paint(frame, transform)` 用合成后的 `x/y/scale/rotation/opacity` 绘制，`pointerX/pointerY` 已转换到图层局部坐标。`scene.image(index, group?)` 创建以中心定位的图片层。
- 在 Node 端使用 `pages.registerAction`，把返回的方法名填进节点的 `actions`。每帧用 `draw.hit(index, x, y, w, h)` 标记矩形区域，点击时由宿主选择最后一个命中的动作。脚本不能直接调用播放器或读写文件。

## 矢量路径、精灵图和弹簧

```js
function ribbon(scene) {
    const follow = scene.spring(0, 2.5)
    scene.onUpdate(({ draw, height, width, pointer, dt, reducedMotion }) => {
        const target = pointer.inside ? pointer.y : height / 2
        const y = reducedMotion ? follow.reset(target) : follow.step(target, dt)
        draw.clip(0, 0, width, height, () => {
            draw.path(0x67e8f9ff, 3, path => {
                path.moveTo(0, height / 2)
                path.cubicTo(width / 3, y, width * 2 / 3, y, width, height / 2)
            })
        })
    })
}
```

- `path(color, width, trace)` 用宽度 0 填充，正数描边。支持 `moveTo`、`lineTo`、`quadraticTo`、`cubicTo` 和 `close`。先移动到起点，每条路径最多 512 段。矩形 `clip` 最深 8 层，绘制与热区共同裁剪。
- `draw.sprite(index,x,y,w,h,u,v,uw,vh,angle,opacity,tint,additive)` 从图集取归一化子区域，旋转后绘制。染色用 `0xRRGGBB`，可开启加法混合。比如 4×4 图集的第二帧用 `u=.25, v=0, uw=.25, vh=.25`。
- `scene.spring(value, frequency)` 创建临界阻尼弹簧，频率单位为 Hz。用 `step(target, dt)` 推进，`reset(value)` 直接定位。

## 用自绘控件操作播放器

`draw.hit` 点击后原样传入动作的 `input`。对于滑杆，调用 `draw.slider(actionIndex,x,y,w,h)`，按下时锁定热区，松开后只提交一次。动作参数 `data` 包含原始 `input` 和相对热区的 `x, y`，两者均限制在 0 到 1 之间。拖动期间可用 `pointer.down` 和 `pointer.pressX` 等在本地预览，无需逐帧访问 Node。

模板将曲目实例编号和时长放在 `input`。松开后 Node 调用 `playback.seekTrack(input.sequence, input.duration * x)`，宿主校验曲目实例。动作仍受插件授权约束。页面可把场景放入正文、页眉、页脚和浮层，或复用现有的独立窗口和歌词入口。

## 预算和生命周期

一页最多四个场景，整个进程最多同时运行八个场景，放在普通布局节点里，不能嵌入按压控件。高度 16–2160，脚本最多 96 KiB，数据最多 256 KiB，图片引用和动作各 32 项。每个场景每帧最多 2048 条记录（含路径段、裁剪和热区）、64 个点击区域、8 KiB 文本，单段文本最多 1024 字节。矩形与图片的累计面积不超过 4800 万逻辑平方像素。坐标绝对值不超过 16384。

每个场景使用独立的 16 MiB JS 堆。页面退出会停止工作线程，脚本异常或超预算会在场景内显示错误。宿主仅保留最近的绘图结果和一个待处理输入。后台计算慢时会继续显示上一帧。模板使用的 Node 插件仍需按正常流程授权。
