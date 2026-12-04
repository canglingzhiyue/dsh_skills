# 设备、传感器与系统

> 覆盖第二代（Node.js / V8）API 的 `device`、`sensors`、`power_manager`、`notification`、`clip_manager`、`settings` 六个模块，以及 `Device` / `OS` 类、`BrightnessMode` / `SensorDelay` 枚举和配套接口。
> 脚本首行必须写 `"nodejs";`，模块一律 `require()`；本页所有符号均为同步返回，没有 Promise 风格，也没有 `xxxSync` 变体——只有系统弹窗、事件回调这类行为异步，会在对应符号处注明。事件监听必须配合 `$autojs.keepRunning()` 让脚本进程常驻，否则监听随脚本结束失效；`device` 部分函数需要「修改系统设置」权限，缺权限会抛异常。

## 速查

| 模块 | 导入 | 主要导出 |
| --- | --- | --- |
| `device` 设备 | `const { device, OS, BrightnessMode } = require("device")` | `device` 单例、`OS`、类型 `PluggedType` / `StreamType` |
| `sensors` 传感器 | `const { getSensor, SensorDelay } = require("sensors")` | `getSensor`、类型 `Sensor`（= 原生 Sensor + `SensorExt`） |
| `power_manager` 电源 | `const pm = require("power_manager")` | `wakeUp`、`newWakeLock`、`isScreenOn`、`isIgnoringBatteryOptimizations`、`requestIgnoreBatteryOptimizations` |
| `notification` 通知 | `const notification = require("notification")` | `notify`、`cancel` |
| `clip_manager` 剪贴板 | `const { clipboardManager, getClip } = require("clip_manager")` | `clipboardManager`、`getClip` / `setClip` / `hasClip` / `clearClip` |
| `settings` 设置 | `const settings = require("settings")` | 5 个 `SettingItem<boolean>` 配置项 |

## device - 设备

设备信息与操作：屏幕宽高、亮度、音量、震动、内存、CPU 架构、电池、设备标识，以及系统版本判断。主要能力在 `Device`（单例实例）与 `OS`（静态类）上。

### device

```ts
const device: Device = Device.instance;
```

`Device` 的单例实例，直接解构即可，不要 `new`。

```js
"nodejs";
const { device } = require("device");
device.brightness = 255;                     // 亮度 0-255，可写
device.setVolume("music", 10, ["SHOW_UI"]); device.vibrate(500);
```

### PluggedType

```ts
type PluggedType = "usb" | "wireless" | "ac";
```

`device.batteryPluggedTypes` 的元素类型；未连接电源时该属性返回空数组。

### StreamType

```ts
type StreamType =
    | "music" | "alarm" | "notification" | "voice_call"
    | "system" | "ring" | "dtmf" | "accessibility";
```

音量类型：`music` 音乐(媒体)、`alarm` 闹钟、`notification` 通知、`ring` 铃声、`voice_call` 通话、`system` 系统、`dtmf` DTMF、`accessibility` 辅助功能。

### Device

```ts
class Device extends EventEmitter {
    get androidId(): string;                 // Android ID
    get battery(): number;                   // 电量 0~100 浮点
    get batteryPluggedTypes(): PluggedType[]; // 电源类型数组，未接电为 []
    get bootloader(): string;                // Bootloader 版本号
    get brightness(): number;                // 亮度 0-255
    set brightness(value: number): void;
    get brightnessMode(): BrightnessMode;    // 亮度模式
    set brightnessMode(value: BrightnessMode): void;
    get buildId(): string;                   // 构建 ID
    get cpuApis(): string[];                 // CPU 架构，如 ["arm64-v8a","armeabi-v7a"]
    get display(): string;                   // 展示给用户的构建 ID
    get displayMetrics(): DisplayMetrics;    // 宽高/像素密度
    get externalStorageDirectory(): string;  // 主共享(外部)存储目录路径
    get fingerprint(): string;               // 构建唯一标识串
    get hardware(): string;                  // 硬件名称
    get imei(): string | null;               // IMEI，无权限可能抛异常
    get macAddress(): string | null;         // MAC 地址（原文无描述）
    get memoryInfo(): MemoryInfo;            // 内存信息，单位字节
    get product(): Product;                  // 产品信息
    get screenHeight(): number;              // 屏幕高度(px)
    get screenWidth(): number;               // 屏幕宽度(px)
    get serial(): string;                    // 设备唯一标识，Android 10 起可能无权限
}
```

单例，继承 `EventEmitter`（素材该页未列出具名事件）。只有 `brightness`、`brightnessMode` 可写，其余均为只读 getter。

- `imei` / `serial`：无权限获取时可能抛异常；从 Android 10 开始应用不再有权限获取 IMEI，`serial` 同样可能拿不到。
- `externalStorageDirectory`：共享/媒体存储目录（现代设备即内部存储），写入需 `WRITE_EXTERNAL_STORAGE`，KITKAT 起读取需 `READ_EXTERNAL_STORAGE`；应用私有文件应放 `getExternalFilesDir`。

#### 方法

```ts
getVolume(type: StreamType): number;
getVolumeRange(type: StreamType): StreamVolumeRange;   // 如 {min: 0, max: 15}
setVolume(type: StreamType, volume: number, flags?: string[]): void;
vibrate(millis: number): void;                         // 需应用在前台
cancelVibration(): void;
```

| 符号 | 参数 | 返回 | 说明 |
| --- | --- | --- | --- |
| `getVolume(type)` | `type` (StreamType, 必填): 音量类型 | `number` | 按类型取音量，如 `device.getVolume("music")` |
| `getVolumeRange(type)` | `type` (StreamType, 必填): 音量类型 | `StreamVolumeRange` | 取该类型的音量范围 |
| `setVolume(type, volume, flags?)` | `type` (StreamType, 必填)；`volume` (number, 必填): 目标音量；`flags` (string[], 可选, 默认 `[]`): 附加行为 | `void` | `flags` 见 AudioManager 的 `FLAG_*`，如 `['SHOW_UI','PLAY_SOUND','VIBRATE']` 表示弹提示框、播提示音并震动 |
| `vibrate(millis)` / `cancelVibration()` | `millis` (number, 必填): 震动毫秒数；后者无参 | `void` | 震动一段时间（需应用在前台）/ 取消震动 |

### OS

```ts
class OS {
    static readonly ANDROID_BASE: AndroidVersion;   // Android 1.0；其余版本常量见下方列表
    static get incremental(): string;      // 源码版本控制内部号，如 git commit id
    static get release(): string;          // 用户可见版本串，如 "1.0"、"3.4b5"
    static get sdkName(): string;          // 如 "10"、"7.0"、"4.4W"，新版本可能返回 unknown
    static get sdkVersionCode(): number;   // API 级别，Android 10=29，7.0=24
    static get securityPatch(): string;    // 安全补丁版本号
    static requiresAndroidVersion(version: AndroidVersion, message?: string): void;
}
```

静态类，提供系统版本号与版本名称（示例中 `OS.sdkName` → `"7.1"`，`OS.sdkVersionCode` → `25`）。

#### 静态常量

类型均为 `AndroidVersion`：

- 1.x：`ANDROID_BASE` (1.0)、`ANDROID_BASE_1_1` (1.1)、`ANDROID_CUPCAKE` (1.5)、`ANDROID_DONUT` (1.6)
- 2.x：`ANDROID_ECLAIR` (2.0)、`ANDROID_ECLAIR_0_1` (2.0.1)、`ANDROID_ECLAIR_MR1` (2.1.x)、`ANDROID_FROYO` (2.2.x)、`ANDROID_GINGERBREAD` (2.3)、`ANDROID_GINGERBREAD_MR1` (2.3.3)
- 3.x：`ANDROID_HONEYCOMB` (3.0.x)、`ANDROID_HONEYCOMB_MR1` (3.1.x)、`ANDROID_HONEYCOMB_MR2` (3.2)
- 4.x：`ANDROID_ICE_CREAM_SANDWICH` (4.0)、`ANDROID_ICE_CREAM_SANDWICH_MR1` (4.0.3)、`ANDROID_JELLY_BEAN` (4.1)、`ANDROID_JELLY_BEAN_MR1` (4.2)、`ANDROID_JELLY_BEAN_MR2` (4.3)、`ANDROID_KITKAT` (4.4.2)、`ANDROID_KITKAT_WATCH` (4.4W)
- 5.x–6.x：`ANDROID_L` (5.0)、`ANDROID_LOLLIPOP_MR1` (5.1)、`ANDROID_M` (6.0)
- 7.x–8.x：`ANDROID_N` (7.0)、`ANDROID_N_MR1` (7.1)、`ANDROID_O` (8.0)、`ANDROID_O_MR1` (8.1)
- 9–12：`ANDROID_P` (9)、`ANDROID_Q` (10)、`ANDROID_R` (11)、`ANDROID_S` (12)

#### requiresAndroidVersion

```ts
static requiresAndroidVersion(version: AndroidVersion, message?: string): void;
```

要求最低在指定 Android 版本运行：当前系统版本更低时抛异常；`message` 不传则默认为 `Requires Android ${version.name}(API ${version.code}) to run this code`。

- `version` (AndroidVersion, 必填): 最小 Android 版本，通常直接传常量如 `OS.ANDROID_N`
- `message` (string, 可选): 异常信息

### BrightnessMode

```ts
enum BrightnessMode {
    Manual = 0,     // 手动亮度
    Automatic = 1,  // 自动亮度
}
```

素材示例写作 `BrightnessMode.AUTOMATIC`，与枚举项 `Automatic` 不一致，请按枚举项原名取值（推断：示例为文档笔误）。

### 值对象接口

`device` 模块导出的纯数据接口，属性均只读：

- `AndroidVersion`：`code`（API 版本，Android 10 为 29）、`name`（版本名，如 `4.4.2`、`"12"`）
- `DisplayMetrics`：`widthPixels` / `heightPixels`（像素）；`density`（逻辑密度，160dpi 屏为 1，120dpi 屏为 0.75，按 dpi 分档缩放 UI）；`densityDpi` / `xdpi` / `ydpi`（每英寸像素数）；`scaledDensity`（字体比例因子，≈ density，可随用户字体偏好微调）
- `MemoryInfo`：`totalMem` / `availMem`（总/可用内存，字节）、`threshold`（可用内存低于此值即视为低内存）、`lowMemory`（`true` 表示系统认为当前低内存）
- `Product`：`board` / `device` / `brand` / `model` / `name`（主板名、工业设计名、品牌、型号、产品名，对应 `Build.BOARD` / `DEVICE` / `PRODUCT` / `MODEL`；原文 `brand`、`name` 都写作“产品名称”）
- `StreamVolumeRange`：`min` / `max`（某音量类型的最小/最大值）

`device.product` 返回值形如 `{ name: 'mars', device: 'mars', board: 'mars', brand: 'Xiaomi', model: 'M2102K1AC' }`。

## sensors - 传感器

提供传感器信息与数据，包括距离、光线、重力、方向、加速度等。**只能获取传感器数据，Bot.js Pro 不提供模拟或伪造传感器数据/事件的功能。**

### Sensor

```ts
type Sensor = AndroidSensor & SensorExt;
```

`getSensor` 的返回类型：Android 原生 `Sensor` 对象再叠加 `SensorExt` 扩展。

### getSensor

```ts
function getSensor(name: string): Sensor | undefined;
```

按名称获取传感器对象，找不到返回 `undefined`。

- `name` (string, 必填): 传感器名称

常见名称：`accelerometer` 加速度、`magnetic_field` 磁场、`orientation` 方向、`gyroscope` 陀螺仪、`light` 光线、`pressure` 压力、`temperature` 温度、`proximity` 接近(距离)、`gravity` 重力、`linear_acceleration` 线性加速度；完整列表见 Android `Sensor#TYPE_ALL`。

```js
"nodejs";
const { getSensor, SensorDelay } = require("sensors");
const sensor = getSensor("light");
sensor.enableSensorEvent(SensorDelay.Normal)
      .on("change", (event, lux) => console.log(lux));
$autojs.keepRunning();   // 必须：保持进程常驻才能持续收事件
```

### SensorExt

```ts
interface SensorExt {
    enableSensorEvent(delay?: SensorDelay): SensorExt;
    disableSensorEvent(): SensorExt;
    on(event: "change", listener: (event: SensorEvent, ...args: any) => void): SensorExt;
    on(event: "accuracy_change", listener: (event: SensorEvent, accuracy: number) => void): SensorExt;
}
```

`getSensor` 返回对象在原生 `Sensor` 上扩展的成员，两个开关都返回自身，可链式调用。

| 符号 | 参数 | 返回 | 说明 |
| --- | --- | --- | --- |
| `enableSensorEvent(delay?)` | `delay` (SensorDelay, 可选): 事件频率 | `SensorExt` | 启用事件；调用前不会收到 `change` / `accuracy_change` |
| `disableSensorEvent()` | — | `SensorExt` | 禁用事件 |
| `on("change")` / `on("accuracy_change")` | listener `(event: SensorEvent, ...args)` / `(event, accuracy: number)` | `SensorExt` | 数据回调（后续参数随传感器类型）/ 精度回调（`accuracy` 0~3，0 不可靠，1→3 低到高） |

### SensorDelay

```ts
enum SensorDelay {
    Fastest = 0,  // 尽可能快地获取
    Game = 1,     // 适合游戏
    Ui = 2,       // 适合 UI
    Normal = 3,   // 默认频率
}
```

作为 `enableSensorEvent` 的参数，决定 `change` 事件频率（枚举项是 `Ui`，不是 `UI`）。

### 各传感器 `change` 事件参数

首个参数恒为 `SensorEvent`，下列为后续参数（单位取自原文）。

| `name` | 后续参数 / 单位 | `name` | 后续参数 / 单位 |
| --- | --- | --- | --- |
| `accelerometer` | `(ax, ay, az)` 加速度 `m/s^2` | `gravity` | `(gx, gy, gz)` 重力加速度 `m/s^2` |
| `magnetic_field` | `(hx, hy, hz)` 磁场强度 `uT` | `linear_acceleration` | `(ax, ay, az)` 线性加速度 `m/s^2` |
| `orientation` | `(azimuth, pitch, roll)` 方向角 | `pressure` | `(pressure)` 气压 `hPa` |
| `gyroscope` | `(axisX, axisY, axisZ)` 角速度 `rad/s` | `temperature` | `(temperature)` 温度 `°C` |
| `light` | `(lux)` 光线强度 `lx` | `proximity` | `(distance)` 距离 `cm` |

## power_manager - 电源

控制本应用的电源策略：通过忽略电池优化让应用在后台更不容易被系统杀死，也可申请唤醒锁点亮屏幕。**使用本模块可能影响设备电池寿命。**

### isScreenOn

```ts
function isScreenOn(): boolean;
```

设备处于交互状态时返回 `true`——已唤醒并准备与用户交互（不保证用户正在操作）；返回 `false` 表示正在打盹或睡眠，需先唤醒。

### wakeUp

```ts
function wakeUp(options?: WakeUpOptions): void;
```

获取一个唤醒锁，唤醒屏幕并保持一段时间，`timeout`（默认 5 秒）后自动释放。

- `options` (WakeUpOptions, 可选): 唤醒锁选项，见 `WakeUpOptions`

```js
"nodejs";
const { isScreenOn, wakeUp } = require("power_manager");
if (!isScreenOn()) wakeUp();
```

### newWakeLock

```ts
function newWakeLock(levelAndFlags: number, tag: string): WakeLock;
```

创建指定级别和标志的唤醒锁，`levelAndFlags` 用按位或 `|` 组合级别与可选标志。

- `levelAndFlags` (number, 必填): 级别必须**恰好指定一个**——`PARTIAL_WAKE_LOCK`、`FULL_WAKE_LOCK`、`SCREEN_DIM_WAKE_LOCK`、`SCREEN_BRIGHT_WAKE_LOCK`；标志可组合——`ACQUIRE_CAUSES_WAKEUP`、`ON_AFTER_RELEASE`
- `tag` (string, 必填): 调试用类名或标记

返回 `WakeLock`，再调用其 `acquire()` / `release()`。创建无需权限，实际获取/释放需要 `android.Manifest.permission.WAKE_LOCK`。若只为保持屏幕常亮，优先用 `FLAG_KEEP_SCREEN_ON`（无需权限，且平台会随应用切换正确管理）。

### isIgnoringBatteryOptimizations

```ts
function isIgnoringBatteryOptimizations(pkg?: string): any;
```

返回当前是否对应用 `pkg` 启用了「忽略电池优化」。

- `pkg` (string, 可选, 默认本应用包名 `packageName`): 应用包名

返回 `any`（原文如此），语义为布尔值：是否已忽略电池优化。

### requestIgnoreBatteryOptimizations

```ts
function requestIgnoreBatteryOptimizations(forceRequest?: boolean, pkg?: string): void;
```

请求用户忽略对本应用 `pkg` 的电池优化。系统弹出确认弹窗，**过程是异步的，确认结果不会返回**——需要结果请稍后再查 `isIgnoringBatteryOptimizations()`。

- `forceRequest` (boolean, 可选, 默认 `false`): `false` 时若已开启忽略电池优化就不再请求；`true` 一律请求
- `pkg` (string, 可选, 默认本应用包名): 要忽略电池优化的包名

```js
"nodejs";
const { isIgnoringBatteryOptimizations, requestIgnoreBatteryOptimizations } = require("power_manager");
if (!isIgnoringBatteryOptimizations()) requestIgnoreBatteryOptimizations();
```

### WakeLock

```ts
interface WakeLock extends AndroidWakeLock {
    acquire(timeout?: number): void;   // 获取；不传 timeout 则一直持有到 release()
    acquire(): void;
    isHeld(): boolean;                 // 当前是否持有
    release(): void;                   // 释放
    release(flags?: number): void;
}
```

由 `newWakeLock` 创建，继承 Android 原生 `PowerManager.WakeLock`。素材把 `acquire` / `release` 的返回值写成 `boolean` / `` `void` ``（带反引号），与其 TS 签名 `void` 不一致，以签名为准。

### WakeUpOptions

```ts
interface WakeUpOptions {
    flags?: number;   // 默认 FULL_WAKE_LOCK | ACQUIRE_CAUSES_WAKEUP | ON_AFTER_RELEASE
    timeout?: number; // 唤醒锁释放时间，默认 5000 毫秒
}
```

`flags` 为唤醒锁行为标志，默认 `PowerManager.FULL_WAKE_LOCK | PowerManager.ACQUIRE_CAUSES_WAKEUP | PowerManager.ON_AFTER_RELEASE`。

## notification - 通知

在通知栏显示消息，用户可点击通知打开应用或直接从通知执行操作。模块还宣称支持「获得用户授权后监听其他应用通知」，但素材该页只导出 `notify` 与 `cancel`；`cancel` 说明中提到的 `requestListeningNotifications` 不在本页导出列表中，使用时需另查文档。

### notify

```ts
function notify(id: number, n: BuildNotificationOptions): void;
```

按通知选项创建并显示通知。相同 `id` 再次调用会**更新**该通知，`id` 也可用于取消。

- `id` (number, 必填): 通知唯一 id，为避免与 Bot.js 自身通知冲突建议从 `10000` 开始
- `n` (BuildNotificationOptions, 必填): 通知选项，见下

### cancel

```ts
function cancel(id: number): void;
```

按 id 取消通知。**只能取消本应用通过 `notify` 发出的通知**；获取/取消其他应用的通知需用 `requestListeningNotifications`（本页未导出）。

- `id` (number, 必填): 即 `notify` 时传入的 id

### BuildNotificationOptions

```ts
interface BuildNotificationOptions {
    contentTitle?: string;              // 通知内容标题
    contentText?: string;               // 通知内容文本
    ticker?: string;                    // 通知显示时状态栏上的内容
    actions?: NotificationAction[];     // 动作列表，用于配置额外按钮
    autoCancel?: boolean;               // 点击通知后自动取消，默认 false
    ongoing?: boolean;                  // 常驻通知，表示后台任务（播放音乐、下载等），用户无法手动清理
    silent?: boolean;                   // 是否静默通知，默认 false
    onContentClick?: VoidFunction;      // 点击通知内容时的回调
    onDelete?: VoidFunction;            // 通知被删除时的回调
}
```

全部属性可选。

```js
"nodejs";
const notification = require("notification");

const id = 10001;
notification.notify(id, {
    contentTitle: "后台任务进行中",
    contentText: "点击取消任务",
    ongoing: true,
    autoCancel: true,
    onContentClick: () => notification.cancel(id),   // 原文此处调用未定义的 showCounterNotification(0)
});
```

### NotificationAction

```ts
interface NotificationAction {
    title: string;              // 按钮标题，必填
    onClick?: VoidFunction;     // 点击按钮后的回调
}
```

通知的动作，一般渲染为用户可点击的按钮。

## clip_manager - 剪贴板

获取、设置剪贴板内容。**在 Android 10 以上，由于系统限制，应用在后台无法访问、监听剪贴板。**

```ts
const clipboardManager: ClipboardManager;
function getClip(): string | null;         // 获取剪贴板文本内容
function setClip(text: string): void;      // 设置内容，text 为文本
function hasClip(): boolean;               // 剪贴板是否有内容
function clearClip(): void;                // 清除剪贴板内容
```

`clipboardManager` 的类型为 `ClipboardManager`，四个方法签名见上，另有 `on(event: "clip_changed", listener: () => void): ClipboardManager`——剪贴板内容变化时触发，返回自身可链式调用。

```js
"nodejs";
const { clipboardManager, getClip, setClip, hasClip } = require("clip_manager");
setClip("Hello World!");
console.log(hasClip(), getClip());
clipboardManager.on("clip_changed", () => console.log("changed:", getClip()));
$autojs.keepRunning();     // 必须：保持进程，否则监听立即失效
```

## settings - 设置

脚本/打包应用的开关配置。每个配置项是一个 `SettingItem<T>`，通过 `value` 属性读写（直接生效，无独立函数）：

```ts
interface SettingItem<T> { value: T; }

const enableAccessibilityServiceByRoot: SettingItem<boolean>;  // 用 Root 权限启用无障碍，下次启用时尝试生效
const foregroundService: SettingItem<boolean>;                 // 前台服务，用于保活与截图权限
const noConsoleOnLaunch: SettingItem<boolean>;                 // 启动时不显示日志界面，仅打包后 APP 生效
const stableMode: SettingItem<boolean>;                        // 稳定模式：取消 FLAG_INCLUDE_NOT_IMPORTANT_VIEWS，布局分析省略细节，下次启用无障碍生效
const stopAllOnVolumeUp: SettingItem<boolean>;                 // 音量上键停止所有脚本，仅打包后 APP 生效
```

`stableMode` 的原文说明写作 `FLAG_INCLUDE_NOT_重要_VIEWS`（应为 `AccessibilityServiceInfo.FLAG_INCLUDE_NOT_IMPORTANT_VIEWS`，疑为替换失误）。

```js
"nodejs";
const settings = require("settings");
console.log(settings.foregroundService.value);   // 读；写入：settings.foregroundService.value = true（推断）
```
