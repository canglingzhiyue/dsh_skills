# 应用控制、媒体与投屏

覆盖 `app`（启动/卸载应用、应用信息查询、Intent、广播、邮件）、`media`（音乐播放与媒体扫描）、`media_projection`（屏幕采集；官方页为空，仅作说明）三个模块。
第二代 API：脚本头必须写 `"nodejs";`，模块用 `require` 导入，如 `const app = require("app")` 或按需 `const { startActivity, packageName } = require("app")`。
返回 `Promise` 的是异步函数（用 `await` 等待）；以 `Sync` 结尾的是同步变体；未标 Promise 的函数同步返回。

```js
"nodejs";
const app = require("app");
const media = require("media");
```

## app 模块

app 模块用于使用其他应用、与其他应用交互，例如发送意图、打开文件、发送邮件等。`startActivity` 和 `sendBroadcast` 是进阶函数，可完成模块没有内置的交互。

### packageName
```ts
const packageName: any
```
当前应用的包名。在 Bot.js Pro 中运行为 `com.Cloudcontrol.script`，在打包应用中运行为打包应用的包名。

### editFile
```ts
editFile(file: string): void
```
用其他应用编辑文件；文件不存在的情况由编辑文件的应用处理，找不到可编辑该文件的应用时抛出 `ActivityNotException`。
- `file` (string): 文件路径
返回：`void`（同步）。

### getApkInfo
```ts
getApkInfo(file: string, options?: PMOptions): android.content.pm.PackageInfo | null
```
解析 apk 文件并返回包信息。
- `file` (string): 文件路径
- `options` (PMOptions, 可选): 过滤选项
返回：`android.content.pm.PackageInfo`；apk 无法解析时为 `null`（同步）。

### getAppName
```ts
getAppName(packageName: string): string | null
```
获取应用包名对应的已安装应用的名称，找不到该应用返回 `null`。
- `packageName` (string): 应用包名
返回：`string | null`（同步）。

### getInstalledApps
```ts
getInstalledApps(options?: PMOptions): android.content.pm.ApplicationInfo[]
```
获取安装的应用列表，返回 `ApplicationInfo` 对象数组；没有安装任何应用时返回空数组。`options.match` 指定返回哪些应用，`options.get` 指定携带哪些信息。
- `options` (PMOptions, 可选): 过滤选项
返回：`android.content.pm.ApplicationInfo[]`；设置 `match` 为 `uninstalled_packages` 时会包含已删除但保留数据的应用（同步）。

### getInstalledPackages
```ts
getInstalledPackages(options?: PMOptions): android.content.pm.PackageInfo[]
```
获取安装的应用列表，返回 `PackageInfo` 对象数组；没有安装任何应用时返回空数组。
- `options` (PMOptions, 可选): 过滤选项
返回：`android.content.pm.PackageInfo[]`（同步）。

### getPackageName
```ts
getPackageName(targetAppName: string): string | null
```
获取应用名称对应的已安装应用的包名；找不到返回 `null`，同名对应多个应用时只返回其中一个的包名。
- `targetAppName` (string): 应用名称
返回：`string | null`（同步）。

### getUriForFile
```ts
getUriForFile(pathOrUri: string): android.net.Uri
```
从文件路径创建 Uri 对象。高版本 Android 限制在 Uri 中暴露文件绝对路径，返回的 Uri 会是 `content://...` 形式。
- `pathOrUri` (string): 文件路径或文件 uri，如 `/sdcard/1.txt`、`file:///sdcard/1.txt`
返回：`android.net.Uri`，可作为 Intent 的 `data` 属性（同步）。

### intentToShell
```ts
intentToShell(options: IntentOptions): string
```
根据选项构造一个 Intent，转换为对应 shell 的 `am`/`intent` 命令的参数。
- `options` (IntentOptions): Intent 选项
返回：`string`，shell 命令参数（同步）。

### launch
```ts
launch(packageName: string): boolean
```
通过应用包名启动应用；包名对应应用不存在返回 `false`，否则返回 `true`。高版本 Android 或部分系统限制后台启动应用，即使返回 `true` 也可能没有实际启动。
- `packageName` (string): 要启动的应用包名
返回：`boolean`，是否找到该应用，不代表真正启动成功（同步）。

### launchApp
```ts
launchApp(targetAppName: string): boolean
```
通过应用名称启动应用；不存在返回 `false`，否则返回 `true`；同名对应多个应用时随机启动其中一个。同样受后台启动限制。
- `targetAppName` (string): 要启动的应用名称
返回：`boolean`，是否找到该应用，不代表真正启动成功（同步）。

### makeIntent
```ts
makeIntent(options: IntentOptions): any
```
根据 Intent 选项构造新的 Intent 对象。Intent 可用于启动 Activity、启动 Service、传递广播。除非应用专门暴露 Activity，否则无 root 权限时无法用 Intent 跳转到特定 Activity；有 root 权限时在参数中加 `"root": true` 即可。
- `options` (IntentOptions): 构建 Intent 的选项
返回：`any`，新的 Intent 对象（同步）。

### openAppSettings
```ts
openAppSettings(packageName: string): boolean
```
打开应用的详情页（设置页）；找不到该应用返回 `false`，否则返回 `true`。
- `packageName` (string): 包名
返回：`boolean`，是否成功打开应用设置页（同步）。

### openUrl
```ts
openUrl(url: string): void
```
用浏览器打开网站 url；没有安装浏览器应用时抛出 `ActivityNotException`。
- `url` (string): 网站 Url，需要以 `http://` 或 `https://` 开头
返回：`void`（同步）。

### parseUri
```ts
parseUri(uri: any): android.net.Uri
```
解析 uri 字符串并返回相应的 Uri 对象。即使格式错误也返回 Uri 对象，但之后访问其 scheme、path 等值可能因解析失败返回 `null`。高版本 Android 上 `file://` 路径会返回 `content://` 形式。
- `uri` (any): uri 字符串或 uri 对象；传入对象时直接返回该对象自身
返回：`android.net.Uri`（同步）。

### registerBroadcastReceiver
```ts
registerBroadcastReceiver(filter: any): BroadcastReceiver
```
注册广播接收器（官方页未给出描述）。
- `filter` (any): 接收器过滤条件
返回：`BroadcastReceiver`，接收器对象（同步），供 `unregisterBroadcastReceiver` 注销。

### sendBroadcast
```ts
sendBroadcast(target: IntentOptionsWithRoot): Promise<void>
```
根据选项构造一个 Intent 并发送该广播。
- `target` (IntentOptionsWithRoot): 目标广播的名称或根据 Intent 选项构造的广播 Intent。若为字符串，可取 `inspect_layout_hierarchy`（布局层次分析）、`inspect_layout_bounds`（布局范围分析），但这些广播在打包后的应用中不可用
返回：`Promise<void>`。使用 root 权限时等待 shell 命令执行后返回，否则直接返回（异步）。

### sendEmail
```ts
sendEmail(options: EmailOptions): void
```
启用发送邮件的应用；没有安装邮箱应用时抛出 `ActivityNotException`。
- `options` (EmailOptions): 邮件发送选项
返回：`void`（同步）。

### startActivity
```ts
startActivity(target: "console" | "settings" | IntentOptionsWithRoot): Promise<void>
```
根据选项构造一个 Intent 并启动该 Activity。
- `target` (`"console"` | `"settings"` | IntentOptionsWithRoot): 目标。字符串为内置快捷目标（`console` 控制台、`settings` 设置）；对象为 Intent 选项（推断，官方参数表只列出字符串字面量，示例则传对象）
返回：`Promise<void>`。使用 root 权限时等待 shell 命令执行后返回，否则直接返回；**不管如何都不会等待 Activity 启动完成**（异步）。

```js
const { startActivity } = require("app");
startActivity({ action: "SEND", type: "text/plain", data: "file:///sdcard/1.txt" });
```

### startService
```ts
startService(target: IntentOptionsWithRoot): Promise<void>
```
根据选项构造一个 Intent 并启动该服务。
- `target` (IntentOptionsWithRoot): 构造 Service Intent 的选项
返回：`Promise<void>`。使用 root 权限时等待 shell 命令执行后返回，否则直接返回；**不会等待 Service 启动完成**（异步）。

### uninstall
```ts
uninstall(packageName: string): void
```
卸载应用，执行后弹出卸载应用的提示框。若该包名的应用未安装，由应用卸载程序处理，可能弹出“未找到应用”提示。
- `packageName` (string): 包名
返回：`void`（同步，弹出系统确认框）。

### unregisterBroadcastReceiver
```ts
unregisterBroadcastReceiver(receiver: BroadcastReceiver): void
```
注销广播接收器（官方页未给出描述）。
- `receiver` (BroadcastReceiver): 由 `registerBroadcastReceiver` 返回的接收器
返回：`void`（同步）。

### viewFile
```ts
viewFile(file: string): void
```
用其他应用查看文件；文件不存在的情况由查看文件的应用处理，找不到可查看该文件的应用时抛出 `ActivityNotException`。
- `file` (string): 文件路径
返回：`void`（同步）。

### IntentOptions
Intent 选项，用于构建一个 Intent 来启动 Activity 或发送广播等。全部字段可选。
- `action` (string, 可选): 意图的 Action，指意图要完成的动作，如 `"android.intent.action.SEND"`；以 `"android.intent.action"` 开头时可省略前缀，直接用 `"SEND"`
- `category` (string | string[], 可选): 意图的类别，较少用
- `className` (string, 可选): 启动 Activity、发送广播的目标组件的类名
- `data` (any, 可选): 意图的 Data，与该意图直接相关的数据，是一个 Uri，可以是文件路径或 Url 等；如打开文件时 action 为 `"android.intent.action.VIEW"`、data 为 `"file:///sdcard/1.txt"`
- `extras` (any, 可选): 键值对构成的 Extras（额外信息），如发邮件时的邮件标题、正文
- `flags` ((string | number)[], 可选): 额外标识，字符串或 number 数组，如 `["activity_new_task", "grant_read_uri_permission"]`
- `packageName` (string, 可选): 目标包名，限制 Intent 可解析的组件；为默认值 `null` 时所有组件都可被解析
- `type` (string, 可选): 意图的 MimeType，表示相关数据的类型，如 `"text/plain"` 为纯文本

### IntentOptionsWithRoot
允许使用 Root 权限的 Intent 选项，继承 `IntentOptions` 的全部 8 个字段（`action` / `category` / `className` / `data` / `extras` / `flags` / `packageName` / `type`），语义同上。用于 `startActivity`、`sendBroadcast`、`startService`。
- `root` (boolean, 可选): 是否使用 Root 权限，用于启动 Service、Activity 等

### PMOptions
获取已安装应用列表、解析 apk 时的过滤选项，两个字段均可选。
- `get` (string[], 可选): 指定返回的应用信息中携带哪些信息，如 `["activities", "meta_data"]`。可能的值：`activities`（Activity 组件信息）、`configurations`（硬件配置）、`gids`（group id）、`instrumentation`（Instrumentation 信息）、`intent_filters`（意图过滤）、`meta_data`（元信息，默认）、`permissions`（权限信息）、`providers`（ContentProvider 组件信息）、`receivers`（BroadcastReceiver 组件信息）、`services`（Service 组件信息）、`shared_library_files`（动态链接库文件信息）、`signatures`（签名信息，已弃用）、`signing_certificates`（签名信息）、`uri_permission_patterns`、`disabled_components`（原文写作“被卸载的但保留了数据的应用”）、`disabled_until_used_components`（禁用直到被使用的组件）、`uninstalled_packages`（被卸载但保留了数据的应用）
- `match` (string[], 可选): 指定要匹配的应用列表，如 `["disabled_components", "uninstalled_packages"]`。可能的值：`uninstalled_packages`（被卸载但保留了数据的应用）、`disabled_components`（被禁用的组件）、`disabled_until_used_components`（禁用直到被使用的组件）、`system_only`（只匹配系统应用）、`factory_only`（只匹配预装应用）、`apex`（APEX 应用）

### EmailOptions
发送邮件的选项，用于 `sendEmail`。
- `email` (string | string[]): **必填**。收件人的邮件地址，多个收件人用字符串数组
- `subject` (string, 可选): 邮件主题（标题）
- `text` (string, 可选): 邮件正文
- `attachment` (string, 可选): 附件的路径
- `cc` (string | string[], 可选): 抄送收件人的邮件地址，多个用字符串数组
- `bcc` (string | string[], 可选): 密送收件人的邮件地址，多个用字符串数组
- `chooserTitle` (string, 可选): 有多个邮件应用时，该标题在用户选择界面显示

### BroadcastReceiver
由 `registerBroadcastReceiver` 返回的广播接收器对象。
```ts
on(event: "receive", listener: (intent: Intent) => void): BroadcastReceiver
```
注册接收回调，返回接收器自身（可链式调用）。
- `event` (`"receive"`): 事件名
- `listener` ((intent: Intent) => void): 收到广播时的回调
返回：`BroadcastReceiver`（同步）。

## media 模块

media 模块提供多媒体编程支持，目前仅支持音乐播放和媒体文件扫描（视频播放等功能后续结合 UI 加入）。
导入：`const media = require("media");` 或 `const { MediaPlayer } = require("media");`

### playMusic
```ts
playMusic(uri: string, volume?: number, looping?: boolean): Promise<MediaPlayer>
```
播放音乐；在 async 函数中可用 `await` 等待播放完成。
- `uri` (string): 音乐文件路径，或网址
- `volume` (number, 可选): 播放音量，0~1 的浮点数，默认 `1`
- `looping` (boolean, 可选): 是否循环播放，默认 `false`
返回：`Promise<MediaPlayer>`（异步），解析得到播放器对象。

```js
const media = require("media");
async function playByUrl(uri) {
  await media.playMusic(uri, 1.0, false);
}
playByUrl("http://music.163.com/song/media/outer/url?id=1309394512.mp3");
```

### scanFile
```ts
scanFile(file: string): void
```
扫描文件，用于将音乐文件加入媒体库，也可将图片加入系统相册。
- `file` (string): 需要扫描的文件路径
返回：`void`（同步）。

### MediaPlayer
多媒体播放器，提供更丰富的音乐播放管理功能，如播放、暂停、进度监听等。底层对应 Android 原生 `MediaPlayer`。构造：`new MediaPlayer()`（同步）。

```ts
class MediaPlayer {
  constructor()
  play(uri: string, volume?: number, looping?: boolean): Promise<void>
  setDataSource(path: string): void
  prepare(): Promise<void>
  prepareSync(): void
  awaitForCompletion(): Promise<void>
  seekTo(msec: number): Promise<void>
  start(): void
  pause(): void
  stop(): void
  reset(): void
  release(): void
  setVolume(leftVolume: number, rightVolume?: number): void
  setLooping(looping: boolean): void
  setScreenOnWhilePlaying(keep: boolean): void
  get androidMediaPlayer(): android.media.MediaPlayer
  get currentPosition(): number
  get duration(): number
  get isPlaying(): boolean
}
```

方法/访问器（签名见上）：
- `play(uri, volume?, looping?)` — 播放音乐，async 函数中可用 `await` 等待播放完成；内部自动调用 `prepare()`。`uri` 为音乐文件路径或网址；`volume` 为 0~1 浮点音量，默认 `1`；`looping` 是否循环，默认 `false`。返回：`Promise<void>`（异步）。
- `setDataSource(path)` — 设置音乐播放的数据源，支持本地文件路径与网络音乐地址，如 `/sdcards/test.mp3`、`http://www.example.com/test.mp3`。设置后需 `prepare()`/`prepareSync()` 才能播放。返回：`void`（同步）。
- `prepare()` — 准备播放器。手动设置数据源后必须调用 `prepare()` 或 `prepareSync()` 才能播放（用于加载或下载音乐文件）；直接用 `play()` 时无需调用，`play()` 会自动调用 `prepare()`。返回：`Promise<void>`（异步，对应 `prepareAsync()`）。
- `prepareSync()` — 同步准备播放器，语义与 `prepare()` 相同，阻塞到准备完成。返回：`void`（同步）。
- `awaitForCompletion()` — 等待播放完成。返回：`Promise<void>`（异步）。
- `seekTo(msec)` — 跳转到指定时间播放；`msec` 单位毫秒。返回：`Promise<void>`（异步）。
- `start()` — 开始播放。返回：`void`（同步）。
- `pause()` — 暂停播放。返回：`void`（同步）。
- `stop()` — 停止播放。返回：`void`（同步）。
- `reset()` — 重置播放器。返回：`void`（同步）。
- `release()` — 释放与此 MediaPlayer 对象关联的资源，推荐用完立即调用；尤其应用 UI 进入后台时，除非有特殊需求应调用以释放对象。未及时释放会占用不必要的资源（如内存和编解码器实例），并可能导致设备持续耗电。返回：`void`（同步）。
- `setVolume(leftVolume, rightVolume?)` — 设置音量；`leftVolume` 左声道 0~1，`rightVolume` 右声道 0~1，默认等同左声道。返回：`void`（同步）。
- `setLooping(looping)` — 设置循环播放；`looping` 是否循环，默认 `false`。返回：`void`（同步）。
- `setScreenOnWhilePlaying(keep)` — 设置播放时是否保持屏幕常亮。返回：`void`（同步）。
- `androidMediaPlayer` — 只读访问器，安卓原生播放器对象。返回：`android.media.MediaPlayer`。
- `currentPosition` — 只读访问器，当前播放位置，单位毫秒。返回：`number`。
- `duration` — 只读访问器，音乐时长，单位毫秒。返回：`number`。
- `isPlaying` — 只读访问器，是否正在播放。返回：`boolean`。

```js
"nodejs";
const { MediaPlayer } = require("media");
const player = new MediaPlayer();
player.play("/sdcard/Music/test.mp3");
setInterval(() => console.log(player.currentPosition), 1000);
```

手动数据源并等待播放完成：`const player = new MediaPlayer(); player.setDataSource("https://www.example.com/test.mp3"); await player.prepare(); player.start(); await player.awaitForCompletion();`

## media_projection 模块

用于屏幕采集（截屏）。**官方 TypeDoc 页面为空**（`v9/generated/modules/media_projection.md` 无任何导出条目），本参考不列出该模块完整 API，未在官方页出现的签名一律不编造。

从其他模块示例（`image`、`data`、`plugin-mlkit` 页）可确认的用法：

```js
"nodejs";
const { requestScreenCapture } = require("media_projection");
const { findImage, readImage } = require("image");

async function main() {
  const capturer = await requestScreenCapture();
  const img = await capturer.nextImage();   // 采集一帧图像
  console.log(await findImage(img, await readImage("./template.png")));
}
main();
```

- `requestScreenCapture()`（推断）：请求屏幕采集权限，返回 `Promise<capturer>`，需 `await`。
- `capturer.nextImage()`（推断）：采集一帧图像，返回 `Promise<Image>`，可直接交给 `image` 模块的 `findImage`、`ocr.detect` 等函数处理。

需要精确签名时以官方文档 `v9/media_projection` 后续更新为准。
