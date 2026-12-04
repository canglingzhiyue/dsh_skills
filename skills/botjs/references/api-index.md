# Bot.js Pro 9 API 全量索引

> 覆盖 https://docs.botjs.org/v9/ 的全部生成页面：41 个模块页（39 个 require 模块 + 2 个命名空间）、20 个类、89 个接口、5 个枚举。
> 本文件只做定位；完整签名、参数与说明见各 `references/*.md`。

## 模块

| require 名 | 说明 | 详细文档 |
| --- | --- | --- |
| `accessibility` | 无障碍 | [accessibility.md](accessibility.md) |
| `app` | 应用 | [app.md](app.md) |
| `axios` | http请求 | [io.md](io.md) |
| `clip_manager` | 剪贴板 | [device.md](device.md) |
| `color` | 颜色 | [image.md](image.md) |
| `datastore` | 本地储存 | [data.md](data.md) |
| `device` | 设备 | [device.md](device.md) |
| `dialogs` | 对话框 | [ui-dialogs.md](ui-dialogs.md) |
| `engines` | 脚本引擎 | [engines.md](engines.md) |
| `floating_window` | 悬浮窗 | [ui-dialogs.md](ui-dialogs.md) |
| `globals` | 全局函数与变量 | [engines.md](engines.md) |
| `globals._console_` | console 对象 | [engines.md](engines.md) |
| `globals.NodeJS` | NodeJS 全局对象 | [engines.md](engines.md) |
| `image` | 图片处理 | [image.md](image.md) |
| `lang` | 语言 | [engines.md](engines.md) |
| `media` | 多媒体 | [app.md](app.md) |
| `media_projection` | 屏幕采集 / 投屏 | [app.md](app.md) |
| `notification` | 通知 | [device.md](device.md) |
| `opencv` | OpenCV | [image.md](image.md) |
| `plugin-7zip` | 7-Zip 压缩插件 | [data.md](data.md) |
| `plugin-ffmpeg` | FFmpeg 插件 | [data.md](data.md) |
| `plugin-mlkit` | ML Kit OCR 插件 | [data.md](data.md) |
| `plugins` | 插件加载 | [engines.md](engines.md) |
| `plugins-dev-core` | 插件开发指南 | [engines.md](engines.md) |
| `power_manager` | 电池管理 | [device.md](device.md) |
| `rhino` | 犀牛Java交互 | [engines.md](engines.md) |
| `sensors` | 传感器 | [device.md](device.md) |
| `settings` | 设置 | [device.md](device.md) |
| `shell` | Shell命令 | [io.md](io.md) |
| `toast` | Toast | [ui-dialogs.md](ui-dialogs.md) |
| `ui` | 用户界面 | [ui-automation.md](ui-automation.md), [ui-layout.md](ui-layout.md) |
| `ui_activity` | Activity 与生命周期 | [ui-layout.md](ui-layout.md) |
| `ui_layout` | 布局资源 | [ui-layout.md](ui-layout.md) |
| `ui_object` | 无障碍对象 | [ui-automation.md](ui-automation.md) |
| `ui_res` | 资源加载 | [ui-layout.md](ui-layout.md) |
| `ui_selector` | 无障碍选择器 | [ui-automation.md](ui-automation.md) |
| `ui_util` | UI 工具 | [ui-layout.md](ui-layout.md) |
| `ui_view` | 视图与控件 | [ui-layout.md](ui-layout.md) |
| `ui_web` | WebView 与 JS 桥 | [webview.md](webview.md) |
| `work_manager` | 定时与任务 | [engines.md](engines.md) |
| `zip` | 压缩与解压 | [data.md](data.md) |

## 类

| 名称 | 命名空间 | 说明 | 详细文档 |
| --- | --- | --- | --- |
| `StrokeDescription` | accessibility | 手势描述 | [accessibility.md](accessibility.md) |
| `Point2` | autojs_opencv |  | [image.md](image.md) |
| `Rect` | autojs_opencv |  | [image.md](image.md) |
| `Color` | color | 一个32位的颜色值，以ARGB格式表示。 | [image.md](image.md) |
| `HSLColor` | color | A color represented using \[alpha\], \[hue\], \[saturation\], and \[li | [image.md](image.md) |
| `HSVColor` | color | A color represented using \[alpha\], \[hue\], \[saturation\], and \[va | [image.md](image.md) |
| `Device` | device | Device类提供获取设备状态、信息、调整设备亮度等方法。它是一个单例，只需要通过`const { device } = require(' | [device.md](device.md) |
| `OS` | device | OS提供获取系统相关信息，比如系统版本号、版本名称。 | [device.md](device.md) |
| `Image` | image | 代表图像对象的类，通过opencv的[Mat](https://docs.opencv.org/4.5.1/d3/d63/classcv_1 | [image.md](image.md) |
| `ImageFeatures` | image |  | [image.md](image.md) |
| `ImageFeaturesImpl` | image |  | [image.md](image.md) |
| `Deferred` | lang | Deferred类，用于创建Promise的延迟对象，而无需使用`new Promise`。通过resolve或reject函数可以设置Pr | [engines.md](engines.md) |
| `TimeoutError` | lang | Error、.cause | [engines.md](engines.md) |
| `MediaPlayer` | media | 多媒体播放器。提供更丰富的音乐播放管理功能。比如播放、暂停、进度监听等。 | [app.md](app.md) |
| `Activity` | ui_activity |  | [ui-layout.md](ui-layout.md) |
| `Rect` | ui_object | 无说明--来源于21年10月25的数据 | [ui-automation.md](ui-automation.md) |
| `UiObject` | ui_object | 构造UI控件。 | [ui-automation.md](ui-automation.md) |
| `NotFoundError` | ui_selector |  | [ui-automation.md](ui-automation.md) |
| `UiSelector` | ui_selector | 控件选择器类。 | [ui-automation.md](ui-automation.md) |
| `Widget` | ui_view |  | [ui-layout.md](ui-layout.md) |

## 接口

| 名称 | 命名空间 | 说明 | 详细文档 |
| --- | --- | --- | --- |
| `Accessibility` | accessibility | 无障碍服务 | [accessibility.md](accessibility.md) |
| `AccessibilityEvent` | accessibility |  | [accessibility.md](accessibility.md) |
| `AccessibilityWindow` | accessibility |  | [accessibility.md](accessibility.md) |
| `EnableServiceOptions` | accessibility | 无障碍服务 启用配置 | [accessibility.md](accessibility.md) |
| `NextEventOptions` | accessibility |  | [accessibility.md](accessibility.md) |
| `Point` | accessibility | X坐标 | [accessibility.md](accessibility.md) |
| `ToastEvent` | accessibility | 气泡事件 | [accessibility.md](accessibility.md) |
| `BroadcastReceiver` | app |  | [app.md](app.md) |
| `EmailOptions` | app | 发送邮件的选项 | [app.md](app.md) |
| `IntentOptions` | app | Intent选项，用于构建一个Intent来启动一个Activity或者发送广播等。 | [app.md](app.md) |
| `IntentOptionsWithRoot` | app | 允许使用 Root 权限的 Intent 选项。Intent 选项用于构建一个 Intent 来启动一个 Activity 或者发送广播等。 | [app.md](app.md) |
| `PMOptions` | app | 获取已安装的应用列表的过滤选项。 | [app.md](app.md) |
| `ClipboardManager` | clip_manager | 剪贴板管理器。用于获取、设置、监听剪贴板内容 | [device.md](device.md) |
| `CompareColorOptions` | color | 比较颜色的选项。 | [image.md](image.md) |
| `Datastore` | datastore | 本地存储对象，用[createDatastore](./../modules/datastore.html#createdatastore) | [data.md](data.md) |
| `DatastoreEditor` | datastore | 本地存储编辑器。 | [data.md](data.md) |
| `DatastoreOptions` | datastore | 创建本地存储的选项。 | [data.md](data.md) |
| `Serializer` | datastore | 本地存储序列化器。 | [data.md](data.md) |
| `AndroidVersion` | device | Android版本信息。 | [device.md](device.md) |
| `DisplayMetrics` | device | 设备的显示相关信息。 | [device.md](device.md) |
| `MemoryInfo` | device | 通过[memoryInfo](./../classes/device.Device.html#memoryinfo)获取的内存信息。 | [device.md](device.md) |
| `Product` | device | 设备的主板名称。 | [device.md](device.md) |
| `StreamVolumeRange` | device |  | [device.md](device.md) |
| `DialogExt` | dialogs | 对话框类型，基于Android原生[Dialog类](https://developer.android.google.cn/referen | [ui-dialogs.md](ui-dialogs.md) |
| `DialogProperties` | dialogs | 对话框的配置属性。 | [ui-dialogs.md](ui-dialogs.md) |
| `EngineEventTarget` | engines |  | [engines.md](engines.md) |
| `ExecutionConfig` | engines | 运行配置。用于启动新的引擎执行脚本或项目时，指定其运行目录、运行参数等。 | [engines.md](engines.md) |
| `ReadOnlyExecutionConfig` | engines |  | [engines.md](engines.md) |
| `ScriptEngine` | engines | 脚本引擎对象，表示一次脚本或项目执行的引擎示例。可以通过引擎和跨脚本通信，获取引擎的状态，停止引擎运行等。 | [engines.md](engines.md) |
| `ScriptExecution` | engines | 运行的源文件的对象。 | [engines.md](engines.md) |
| `SelfScriptEngine` | engines | 当前代码的自身引擎的对象。 | [engines.md](engines.md) |
| `StopAllOptions` | engines | 停止所有引擎运行时是否显示Toast提示。默认为false。 | [engines.md](engines.md) |
| `CreateWindowOptions` | floating_window | 创建悬浮窗的选项，用于指定悬浮窗的大小和位置。 | [ui-dialogs.md](ui-dialogs.md) |
| `DragGesture` | floating_window | 设置拖拽手势是否启用。 | [ui-dialogs.md](ui-dialogs.md) |
| `DragGestureOptions` | floating_window | 悬浮窗拖拽选项。 | [ui-dialogs.md](ui-dialogs.md) |
| `FloatingWindow` | floating_window | 悬浮窗对象。用于控制悬浮窗位置、大小、内容等。 | [ui-dialogs.md](ui-dialogs.md) |
| `AutoJs` | globals | 是否是在打包后app环境中运行。若为false则是在Bot.js Pro本体中运行。 | [engines.md](engines.md) |
| `Console` | globals | 在`console`上增加`setLogFilePath`函数，用于设置日志路径。设置后所有脚本的日志将输出到该路径。 | [engines.md](engines.md) |
| `DefineClassOptions` | globals | Dex缓存文件路径。 | [engines.md](engines.md) |
| `Java` | globals | 包装为java.lang.Boolean的包装类，在调用有重载的Java方法时可以避免混淆，从而确定地调用参数类型为boolean或java | [engines.md](engines.md) |
| `NodeJS.ProcessVersions` | globals | 在`process.versions`上增加`autojspro`属性，用于获取autojspro版本。 | [engines.md](engines.md) |
| `ColorPath` | image |  | [image.md](image.md) |
| `DetectAndComputeFeaturesOptions` | image |  | [image.md](image.md) |
| `FeatureMatchingOptions` | image |  | [image.md](image.md) |
| `FeatureMatchingResult` | image |  | [image.md](image.md) |
| `FindColorOptions` | image |  | [image.md](image.md) |
| `FindImageOptions` | image |  | [image.md](image.md) |
| `Match` | image |  | [image.md](image.md) |
| `MatchTemplateOptions` | image |  | [image.md](image.md) |
| `ObjectFrame` | image |  | [image.md](image.md) |
| `OffsetColor` | image |  | [image.md](image.md) |
| `ReadOnlyProperty` | lang |  | [engines.md](engines.md) |
| `BuildNotificationOptions` | notification | 创建通知的选项，包括通知标题、通知内容、通知图标、通知点击后的行为、按钮等。 | [device.md](device.md) |
| `NotificationAction` | notification | 通知的动作，包括标题和点击通知事件，一般作为用户可点击的通知按钮显示。 | [device.md](device.md) |
| `WakeLock` | power_manager | 唤醒锁。 | [device.md](device.md) |
| `WakeUpOptions` | power_manager | 唤醒锁行为标志，默认为`PowerManager.FULL_WAKE_LOCK \| PowerManager.ACQUIRE_CAUSES_ | [device.md](device.md) |
| `SensorExt` | sensors | 禁用传感器事件。在调用本函数后，传感器将不会发送`change`和`accuracy_change`事件。 | [device.md](device.md) |
| `SettingItem` | settings | 设置项。可以通过`value`属性来读取和修改其值。 | [device.md](device.md) |
| `ExecutionResult` | shell | shell命令执行结果。由[exec](./shell.Shell.html#exec)和[exec](./../modules/shell | [io.md](io.md) |
| `Shell` | shell | Shell类，通过[createShell](./../modules/shell.html#createshell)创建新实例。 | [io.md](io.md) |
| `ShellOptions` | shell | Shell选项。用于创建新的Shell或RootAutomator时指定。参见[createShell](./../modules/shel | [io.md](io.md) |
| `ToastOptions` | toast |  | [ui-dialogs.md](ui-dialogs.md) |
| `ActivityLifecycle` | ui_activity |  | [ui-layout.md](ui-layout.md) |
| `StatusBarConfig` | ui_activity |  | [ui-layout.md](ui-layout.md) |
| `Resource` | ui_layout |  | [ui-layout.md](ui-layout.md) |
| `Resources` | ui_layout |  | [ui-layout.md](ui-layout.md) |
| `ImageLoader` | ui_res |  | [ui-layout.md](ui-layout.md) |
| `FindOptions` | ui_selector |  | [ui-automation.md](ui-automation.md) |
| `PropertyOperator` | ui_selector | !=: [PropertyValue](./../modules/ui_selector.html#PropertyValue) | [ui-automation.md](ui-automation.md) |
| `SelectorQuery` | ui_selector |  | [ui-automation.md](ui-automation.md) |
| `Extras` | ui_view |  | [ui-layout.md](ui-layout.md) |
| `JsViewExt` | ui_view |  | [ui-layout.md](ui-layout.md) |
| `ViewBinding` | ui_view |  | [ui-layout.md](ui-layout.md) |
| `ViewEvent` | ui_view |  | [ui-layout.md](ui-layout.md) |
| `WidgetAttributes` | ui_view |  | [ui-layout.md](ui-layout.md) |
| `InvokeEvent` | ui_web |  | [webview.md](webview.md) |
| `IPCEvent` | ui_web |  | [webview.md](webview.md) |
| `JavaScriptBridge` | ui_web | ↳ **`JavaScriptBridge`** | [webview.md](webview.md) |
| `JsWebView` | ui_web | (`string` \| `symbol`)\[\] | [webview.md](webview.md) |
| `Point` | ui |  | [ui-automation.md](ui-automation.md), [ui-layout.md](ui-layout.md) |
| `Size` | ui | 表示大小的对象，单位一般为像素。另外，当值为[WRAP\_CONTENT](./../modules/ui.html#wrap_conten | [ui-automation.md](ui-automation.md), [ui-layout.md](ui-layout.md) |
| `IntentTaskConfig` | work_manager | 意图任务的配置，包括广播任务（接收特定广播事件而触发）、活动任务（外部文件、链接需要打开、编辑时触发）。 | [engines.md](engines.md) |
| `IntentTaskQuery` | work_manager | 查询意图任务的条件。 | [engines.md](engines.md) |
| `TaskConfig` | work_manager | 任务配置。 | [engines.md](engines.md) |
| `TimedTaskConfig` | work_manager | 定时任务配置。 | [engines.md](engines.md) |
| `TimedTaskQuery` | work_manager | 查询定时任务的条件。 | [engines.md](engines.md) |
| `UnzipOptions` | zip | 解压选项。 | [data.md](data.md) |
| `ZipFile` | zip | 在压缩包中添加指定文件。 | [data.md](data.md) |
| `ZipOptions` | zip | 压缩选项。 | [data.md](data.md) |

## 枚举

| 名称 | 命名空间 | 说明 | 详细文档 |
| --- | --- | --- | --- |
| `BrightnessMode` | device | 亮度模式，Manual为手动亮度，Automatic为自动亮度。 | [device.md](device.md) |
| `FeatureDetectMethod` | image | ... | [image.md](image.md) |
| `FeatureMatcher` | image | ... | [image.md](image.md) |
| `SensorDelay` | sensors | 传感器事件的更新频率。 | [device.md](device.md) |
| `TraversalOrder` | ui_selector | 遍历顺序。0为正序，1为倒序。 | [ui-automation.md](ui-automation.md) |

## 每模块导出符号

### accessibility — 无障碍

`类` · `接口` · `accessibility` · `back` · `click` · `clickText` · `currentActivity` · `currentPackage` · `home` · `inputText` · `lockScreen` · `longClick` · `nextEvent` · `nextEventOrNull` · `openNotifications` · `openQuickSettings` · `performGesture` · `performGestures` · `performGlobalAction` · `press` · `scrollBackward` · `scrollForward` · `select` · `sendKeyCodeHeadsethook` · `setText` · `showLauncherAllApps` · `swipe` · `takeScreenshot` · `togglePowerDialog` · `toggleRecents` · `toggleSplitScreen` · `triggerAccessibilityButton` · `triggerAccessibilityShortcut`

### app — 应用

`接口` · `packageName` · `editFile` · `getApkInfo` · `getAppName` · `getInstalledApps` · `getInstalledPackages` · `getPackageName` · `getUriForFile` · `intentToShell` · `launch` · `launchApp` · `makeIntent` · `openAppSettings` · `openUrl` · `parseUri` · `registerBroadcastReceiver` · `sendBroadcast` · `sendEmail` · `startActivity` · `startService` · `uninstall` · `unregisterBroadcastReceiver` · `viewFile`

### clip_manager — 剪贴板

`接口` · `clipboardManager` · `clearClip` · `getClip` · `hasClip` · `setClip`

### color — 颜色

`类` · `接口` · `toColorInt`

### datastore — 本地储存

`接口` · `createDatastore`

### device — 设备

`枚举` · `类` · `接口` · `PluggedType` · `StreamType` · `device`

### dialogs — 对话框

`接口` · `Dialog` · `DialogType` · `defaultDialogType` · `buildDialog` · `setDefaultDialogType` · `showAlertDialog` · `showConfirmDialog` · `showDialog` · `showInputDialog` · `showMultiChoiceDialog` · `showSelectDialog` · `showSingleChoiceDialog`

### engines — 脚本引擎

`接口` · `broadcast` · `execScriptFile` · `getRunningEngines` · `myEngine` · `stopAll`

### floating_window — 悬浮窗

`接口` · `KeepToEdgeType` · `FLAG_DIM_BEHIND` · `FLAG_FULLSCREEN` · `FLAG_KEEP_SCREEN_ON` · `FLAG_LAYOUT_IN_SCREEN` · `FLAG_LAYOUT_NO_LIMITS` · `FLAG_NOT_FOCUSABLE` · `FLAG_NOT_TOUCHABLE` · `Maximum obscuring opacity` · `Combined obscuring opacity` · `FLAG_SECURE` · `FLAG_WATCH_OUTSIDE_TOUCH` · `canDrawOverlays` · `createWindow` · `manageDrawOverlays`

### globals — 全局函数与变量

`Namespaces` · `接口` · `JavaClass` · `JavaObject` · `ThreadMode` · `$autojs` · `$java`

### globals.NodeJS — NodeJS 全局对象

`接口`

### image — 图片处理

`枚举` · `类` · `接口` · `ImageFormat` · `Region` · `MAX_LEVEL_AUTO` · `decodeImage` · `decodeImageFromBuffer` · `decodeImageFromBufferSync` · `decodeImageSync` · `detectsColor` · `detectsMultiColors` · `encodeImage` · `encodeImageSync` · `encodeImageToBuffer` · `encodeImageToBufferSync` · `findColor` · `findColorSync` · `findImage` · `findImageInRegion` · `findImageInRegionSync` · `findImageSync` · `findMultiColors` · `findMultiColorsSync` · `loadImage` · `matchFeatures` · `matchTemplate` · `matchTemplateSync` · `readImage` · `readImageSync` · `writeImage` · `writeImageSync`

### lang — 语言

`类` · `接口` · `delay` · `lazy` · `lazyProp` · `promise`

### media — 多媒体

`类` · `playMusic` · `scanFile`

### notification — 通知

`接口` · `cancel` · `notify`

### plugins — 插件加载

`load` · `unload` · `unloadAll`

### power_manager — 电池管理

`接口` · `isIgnoringBatteryOptimizations` · `isScreenOn` · `newWakeLock` · `requestIgnoreBatteryOptimizations` · `wakeUp`

### rhino — 犀牛Java交互

`Packages` · `install`

### sensors — 传感器

`枚举` · `接口` · `Sensor` · `getSensor`

### settings — 设置

`接口` · `enableAccessibilityServiceByRoot` · `foregroundService` · `noConsoleOnLaunch` · `stableMode` · `stopAllOnVolumeUp`

### shell — Shell命令

`接口` · `ExitResult` · `PrivilegeType` · `StandardOutputType` · `InputText` · `SendKey` · `Swipe` · `Tap` · `checkAccess` · `createShell` · `exec` · `getDefaultShellOptions` · `isRootAvailable` · `setDefaultShellOptions`

### toast — Toast

`接口` · `showToast`

### ui — 用户界面

`接口` · `Activity` · `ActivityClass` · `ActivityLifecycle` · `AttributeValue` · `Extras` · `IPCEvent` · `ImageLoader` · `InvokeEvent` · `InvokeRequestHandler` · `JavaScriptBridge` · `JsView` · `JsViewExt` · `JsWebView` · `R` · `Resource` · `Resources` · `StatusBarConfig` · `ViewBinding` · `ViewEvent` · `Widget` · `WidgetAttributes` · `WidgetClass` · `activityLifecycle` · `defaultThemeContext` · `imageLoader` · `inflateXml` · `isUiThread` · `loadAndroidResources` · `setMainActivity` · `startActivity` · `MATCH_PARENT` · `WRAP_CONTENT`

### ui_activity — Activity 与生命周期

`类` · `接口` · `ActivityClass` · `activityLifecycle` · `setMainActivity` · `startActivity`

### ui_layout — 布局资源

`接口` · `R` · `defaultThemeContext` · `inflateXml`

### ui_object — 无障碍对象

`类`

### ui_res — 资源加载

`接口` · `imageLoader` · `loadAndroidResources`

### ui_selector — 无障碍选择器

`枚举` · `类` · `接口` · `PropertyQuery` · `PropertyValue` · `UiObjectFilter` · `UiObjectProvider`

### ui_util — UI 工具

`isUiThread`

### ui_view — 视图与控件

`类` · `接口` · `AttributeValue` · `JsView` · `WidgetClass`

### ui_web — WebView 与 JS 桥

`接口` · `InvokeRequestHandler`

### work_manager — 定时与任务

`接口` · `DateTime` · `DaysOfWeek` · `TaskType` · `addActivityIntentTask` · `addBroadcastIntentTask` · `addDailyTask` · `addIntentTask` · `addOneTimeTask` · `addWeeklyTask` · `getIntentTask` · `getTimedTask` · `queryIntentTasks` · `queryTimedTasks` · `removeIntentTask` · `removeTimedTask`

### zip — 压缩与解压

`接口` · `ZipFileAttribute` · `open` · `unzip` · `zipDir` · `zipFile` · `zipFiles`

