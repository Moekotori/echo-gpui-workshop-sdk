# ECHO 原生 Mod SDK

[开发者总入口](../SDK.md) · [配置 Schema](profile.schema.json) · [示例配置](example.profile.json) · [快捷动作](shortcuts.json) · [C/C++ ABI](../native/README.md)

用 JSON 或 JavaScript 修改自己的 ECHO。支持原生视图重排、包装、替换和隐藏，支持读取和写入当前宿主的外观、歌词、播放栏、辅助功能和其他偏好。按钮可以调用 Core 命令、执行原生快捷动作或切换设置。高级扩展可显式加载与宿主构建匹配的原生模块。

## 启动和查看接口

SDK 需要支持 Shinawase 原生会话的 ECHO。Windows Steam 的 **Zankyo** 分支使用安装目录内的 `EchoZankyo.exe`，源码构建可启用 `shinawase-loader`。先用 `probe` 查看宿主公布的接口、发行渠道和 `nativeBuild`，再在独立曲库中尝试启用配置。

```powershell
node mods/sdk.mjs probe 'D:/path/to/EchoZankyo.exe'
node mods/sdk.mjs check mods/example.profile.json
node mods/sdk.mjs inspect 'D:/path/to/EchoZankyo.exe' --db 'D:/path/to/mod-test.sqlite'
node mods/sdk.mjs run 'D:/path/to/EchoZankyo.exe' mods/example.profile.json --db 'D:/path/to/mod-test.sqlite' --restore-settings
```

`inspect` 输出实际宿主的视图 ID 和设置键名。运行自定义工作区时建议先用 `--db` 指向单独的测试曲库，以便与正在使用的 ECHO 隔离。原生会话由该次启动的本机进程持有。ECHO 会显示原生扩展的实验性提示，可在界面中确认并开始交互。

## 编辑 JSON

| 字段 | 用法 |
| --- | --- |
| `id` | 配置所属的 Mod ID。选一个稳定且与其他 Mod 不同的名称。 |
| `settings` | 使用目标版本通过 `settings.get` 公布的设置键。例子包含 `uiScalePercent` 和 `accessibilityReduceMotion`。 |
| `patches` | 每项包含 `view` 和 `tree`。视图使用完整 ID，已挂载且唯一的短名称也可使用。 |
| `actions` | 把 `onClick` 的动作 ID 映射到 `shortcut`、`core` 和可选 `input`，或一个设置补丁。 |

`row`、`column`、`text`、`button` 可组合原生视图。每个补丁可包含一个 `original`，它会保留原视图和交互。把视图替换为空容器即可隐藏，移除补丁即可还原。颜色使用 24 位 RGB 整数，尺寸使用像素。

界面替换在 Mod 会话结束后移除。设置改动通过 ECHO 自己的设置系统保存。CLI 的 `--restore-settings` 在正常退出时尝试恢复启动前的值，并保留运行期间用户改过的设置。

## JavaScript 和原生模块

```js
import { launch } from './mods/session.mjs';

const echo = await launch({ executable: process.env.ECHO_NATIVE_EXECUTABLE });
const mod = echo.forMod('community.my-layout');
console.log(await echo.views());
console.log(Object.keys(await echo.settings()));
console.log((await echo.core('host.describe')).commands);

await mod.patch('echo_gpui::workspace::Workspace', {
    type: 'column', children: [{ type: 'text', text: 'My workspace' }, { type: 'original' }],
});
// On shutdown: await mod.dispose(); echo.close();
```

[`session.mjs`](session.mjs) 和 [TypeScript 声明](session.d.mts)提供 `views`、`settings`、`setSettings`、`events`、`action`、`core` 以及由 `session.describe` 枚举的原生调用。`forMod(id).nativeLoad(path)` 和 `nativeInvoke(input)` 用于自己编译并信任的原生模块。原生扩展与宿主的 `nativeBuild`、Rust 和 GPUI 构建相匹配，具体接口见 [Shinawase C ABI 和样例](../native/README.md)。

已有授权原生会话的 Loader 可把自己的请求函数传给 `bindSession(request)`，然后用 `applyProfile(session, document)` 加载同样的 JSON 配置。当前 Steam Zankyo 宿主通过了 `probe`，独立启动后的实窗会话仍待验收。独立启动器、加密协议和配置生命周期可用 SDK 测试验证。

普通 Workshop 插件可继续用 [页面、主题、歌词与播放栏接口](../README.md) 和离线预览。在远程设备上使用 [SDK 网关](../remote/README.md) 与自己授权的 Core 交互。原生视图和模块在本机的显式启动会话中修改。
