# 音频工作台 · Audio Workbench

桌面工坊协议 1 示例。启用后从侧栏打开「音频工作台」，或在本地曲目右键菜单选择「分析音频」「加入批量导出」。分析读取本机曲库里的歌曲，不依赖当前播放，也不改变播放状态。插件声明 `gpui.lyricsViewPermissions: ["audio:canvas"]` 以取得分析权限。

- **音频分析** 显示左右声道、主频段、采样率、估算节拍与峰值。节拍、响度、频段均可独立缺失，检查 `unavailable`。本例绘制 120 个时间桶。插件可申请最多 4096 桶，并用 `spectrogram:true` 取得左右声道频谱列。
- **批量导出** 可跨搜索选择最多 200 首。起止点按原曲秒数计算，留空导出整曲。速度 0.5–2，增益 −24 至 +12 dB，首尾淡入淡出 0–500 ms。选好目录后在新文件夹生成副本。原文件不变。每个片段可单独设置，允许多次使用同一首歌。
- **CUE 分轨** 选择本机 CUE 后先查看标题和时长，再选择 WAV 或可用的 FLAC。宿主保留分轨计划，在写入前复核源文件。
- **曲库体检** 可检查已选曲目、已登记文件夹或整个本机曲库。查看异常或全部结果，必要时保存文本报告。报告包含本地完整路径，分享前请检查。

在分析结果上点击「剪辑导出」可单独裁剪这首歌。检测到高能段时还可围绕第一个高能点预填约 20 秒的区间。点击「返回批量选择」恢复原有选曲和起止时间。在支持的 ECHO Pro 环境中，可把已保存的听音方案渲染到输出文件，当前播放的音效保持不变。

## 开发与调试

在 SDK 目录下运行以下命令。生成的项目附带类型声明，入口为 `content/plugin.mjs`。

```sh
node sdk.mjs init my-studio --template audio-workbench
node sdk.mjs check my-studio
node sdk.mjs preview my-studio --page studio
node sdk.mjs preview my-studio --command overview
```

在支持该能力的桌面构建中，也可运行 `echo-gpui --workshop init my-studio --template audio-workbench` 创建项目。用 `echo-gpui --workshop test my-studio overview` 查看格式与当前会话信息。离线预览用合成数据演示分析、事件、停止与释放。需要选择文件或确认的操作在离线预览中返回取消，不会读写磁盘。

### 分析任意本地曲目

```js
const w = context.audio.workbench;
const job = await w.analyze(track.id, {
    buckets: 512, spectrogram: true, bands: true, loudness: true, tempo: true,
});
const done = await w.wait(job.id, signal);
if (done.hasResult) {
    const result = await w.read(job.id);
    if (result.kind === 'analysis') draw(result.profile, result.bands);
}
```

### 从同一首歌导出多个片段

```js
const {pages, audio:{workbench:w}} = context;
const cut = pages.registerAction('cut', async ({data}) => {
    if (typeof data !== 'string') return;
    const job = await w.exportTracks([
        {id:data, name:'Intro', start:0, end:8, fadeMs:100},
        {id:data, name:'Loop', start:8, end:20, speed:0.8, gainDb:-2},
    ], {format:'flac', bitDepth:24, compressionLevel:5});
    if (job) pages.invalidate('studio');
});
```

把 `cut` 绑定到原生按钮，输入为本地歌曲 ID。先用 `formats()` 查询当前支持的采样率、声道和码率组合。默认不保留源标签。需要时启用 `preserveMetadata`。仅在 `listeningScenes` 可用时传入已保存的 `sceneId`，整个批次使用同一份听音方案快照。

### 后台任务

每个运行中的桌面插件可同时执行一个任务，会话最多保留最近四个任务。使用 `onChanged` 驱动进度，使用 `list()` 恢复页面。关闭页面可用 `AbortSignal` 停止等待，真正停止任务需调用 `cancel(id)`。插件退出会请求停止，已生成的文件保留。结束后先检查 `state`、`hasResult` 和 `failed`，批处理可部分成功。用 `release(id)` 释放结果，分轨前请保留 CUE 任务。体检用 `read(id,{page:1,issuesOnly:true})` 分页，每页最多 100 项。

分析、批量导出与体检需要桌面本机曲库。选择 CUE、分轨、导出、体检和保存报告都要求用户主动触发原生页面操作。文件选择器取消时返回 `null`，保存报告取消返回 `false`。此示例不向其他插件转交原始文件、工作台任务或分析结果。

## English

Use this desktop template to analyze a local track, export several clips, split a CUE image or inspect the library. The two track menu actions analyze a song or add it to a batch. The SDK preview synthesizes analysis data and dismisses file dialogs. Run the native plugin to check real media. Use the task event for progress and cancellation, then check for partial failures before releasing the result. Text reports contain full local paths. A running plugin retains at most four jobs and can run one at a time.
