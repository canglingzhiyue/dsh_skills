# Bot.js Pro 9 无障碍 API（accessibility）

> 覆盖 `accessibility` 模块全部导出（单例 `accessibility` 与 30 个函数），以及 `Accessibility`、`AccessibilityEvent`、`AccessibilityWindow`、`EnableServiceOptions`、`NextEventOptions`、`Point`、`ToastEvent` 接口和 `StrokeDescription` 类。
> 脚本头 `"nodejs";`，`const accessibility = require("accessibility")`。手势/触控/文本类异步返回 `Promise<boolean>`；查询与系统按键类同步。
> 依赖无障碍服务已启用（`accessibility.enableService`）；未启用时 `root` 会等待，`rootOrNull` 直接返回 `null`。

## accessibility — 无障碍

模块提供单例与一组直接操作当前活跃窗口的快捷函数。
### accessibility
```ts
const accessibility: Accessibility
```
无障碍服务实例，接口见下。
### Accessibility
```ts
interface Accessibility {
  readonly service: android.accessibilityservice.AccessibilityService | null  // 原生服务实例，未启用为 null
  readonly enabled: boolean                                                  // 服务是否启用
  root: Promise<UiObject | null>                                             // 活跃窗口根节点；服务未启动会等待，取不到为 null
  rootOrNull: UiObject | null                                                // 同步取根节点，取不到为 null
  readonly windows: AccessibilityWindow[]                                    // 当前所有窗口
  enableService(options?: EnableServiceOptions): Promise<android.accessibilityservice.AccessibilityService>  // 启用并申请权限；options.toast 气泡提示、options.timeout 原文无描述
  on(event: "toast", listener: (event: ToastEvent) => void): this             // 监听其他应用发出的 Toast
  enableKeyEvents(): this                                                    // 开启按键监听
  disableKeyEvents(): this                                                   // 关闭按键监听
  on(event: "key_event" | "key_down" | "key_up", listener: (keyCode: number, event: android.view.KeyEvent) => void): this  // 按键 / 按下 / 弹起事件
  clearCache(): this                                                         // 清除无障碍控件缓存
}
```
### currentActivity
```ts
currentActivity(): string | null
```
最近一次监测到的运行中 Activity 名；无权限返回 `null`。同步。
### currentPackage
```ts
currentPackage(clearCache?: boolean): string | null
```
当前获得焦点/活跃窗口的包名（悬浮窗获得焦点时返回悬浮窗包名）；无焦点或无权限返回 `null`。`clearCache` 默认 `true`，是否清缓存。同步。
### nextEvent
```ts
nextEvent(event: string, options?: NextEventOptions): Promise<android.view.accessibility.AccessibilityEvent>
```
等待指定无障碍事件（原文无描述，按命名推断）。`event` 事件名；`options?` 见 `NextEventOptions`。异步。
### nextEventOrNull
```ts
nextEventOrNull(event: string, options?: NextEventOptions): Promise<android.view.accessibility.AccessibilityEvent | null>
```
同 `nextEvent`，取不到时返回 `null`（推断）。异步。
### select
```ts
select(query?: SelectorQuery): UiSelector
```
UI 选择，返回选择器。`query?` (SelectorQuery) 筛选条件；选择器方法见 ui-automation 参考。同步。
### takeScreenshot
```ts
takeScreenshot(displayId?: number): Promise<Image>
```
截屏，需 Android 11+。`displayId` 默认 0（屏幕 ID）；异步返回 `Image`。
### click
```ts
click(x: number, y: number): Promise<boolean>
```
点击屏幕坐标 `(x, y)`，原点左上角，最大值一般等于分辨率。异步，返回是否成功。
### longClick
```ts
longClick(x: number, y: number): Promise<boolean>
```
长按屏幕坐标。异步，返回是否成功。
### press
```ts
press(x: number, y: number, duration: number): Promise<boolean>
```
按住坐标 `duration` 毫秒，完成时触发。异步，返回是否成功。
### swipe
```ts
swipe(x1: number, y1: number, x2: number, y2: number, duration: number): Promise<boolean>
```
直线滑动：起点 `(x1, y1)` → 终点 `(x2, y2)`，`duration` 毫秒。异步，返回是否成功。
### performGesture
```ts
performGesture(points: Point[], duration: number, delay?: number): Promise<boolean>
```
沿点数组折线模拟手势，可用大量点模拟曲线。`duration` 总时长 ms；`delay` 开始延迟 ms，默认 0；异步。
### performGestures
```ts
performGestures(gestures: StrokeDescription[]): Promise<boolean>
```
同时模拟多个手势。`gestures` 手势数组；异步。
### scrollBackward
```ts
scrollBackward(index?: number): Promise<boolean>
```
向上或向左滑动第 `index` 个可滑动布局（从 0 开始）。异步。
### scrollForward
```ts
scrollForward(index?: number): Promise<boolean>
```
向下或向右滑动第 `index` 个可滑动布局（从 0 开始）。异步。
### clickText
```ts
clickText(text: string, index?: number): Promise<boolean>
```
点击屏幕中的文本。`index` 第几个文本，默认 0；异步。
### inputText
```ts
inputText(text: string, index?: number): Promise<boolean>
```
向第 `index` 个输入框追加输入（保留原内容）。异步。
### setText
```ts
setText(text: string, index?: number): Promise<boolean>
```
设置第 `index` 个输入框文本（推断为覆盖写入）。异步。
### 全局按键与系统动作
下表符号均为同步函数，返回 `boolean` 表示是否成功：

| 符号 | 签名 | 说明 |
| --- | --- | --- |
| `back` | `back()` | 模拟返回键 |
| `home` | `home()` | 模拟 Home 键 |
| `lockScreen` | `lockScreen()` | 锁屏，需 Android 9+ |
| `openNotifications` | `openNotifications()` | 拉出通知栏 |
| `openQuickSettings` | `openQuickSettings()` | 显示快速设置（下拉到底） |
| `performGlobalAction` | `performGlobalAction(action: number)` | 模拟全局动作，`action` 为 `GlobalAction` 常量 |
| `sendKeyCodeHeadsethook` | `sendKeyCodeHeadsethook()` | 模拟回车键，需 Android 12+ |
| `showLauncherAllApps` | `showLauncherAllApps()` | 显示已安装全部应用，需 Android 12+ |
| `togglePowerDialog` | `togglePowerDialog()` | 显示电源设置 |
| `toggleRecents` | `toggleRecents()` | 模拟最近任务键 |
| `toggleSplitScreen` | `toggleSplitScreen()` | 分屏，需 Android 7.0+ |
| `triggerAccessibilityButton` | `triggerAccessibilityButton()` | 触发辅助功能键，需 Android 12+ |
| `triggerAccessibilityShortcut` | `triggerAccessibilityShortcut()` | 触发辅助功能快捷键，需 Android 12+ |
### EnableServiceOptions
```ts
interface EnableServiceOptions {
  toast?: string | boolean   // 是否启用气泡提示
  timeout?: number           // 原文无描述
}
```
### NextEventOptions
```ts
interface NextEventOptions {
  timeout: string | null     // 原文类型如此，无描述
}
```
### Point
```ts
interface Point {
  readonly x: number   // X 坐标
  readonly y: number   // Y 坐标
}
```
屏幕坐标点：原点左上角，最大值一般等于分辨率。
### ToastEvent
```ts
interface ToastEvent {
  readonly text: string         // 气泡提示文本
  readonly packageName: string  // 发出该气泡的包名
}
```
`accessibility.on("toast", ...)` 的回调参数。
### AccessibilityEvent
```ts
interface AccessibilityEvent extends android.view.accessibility.AccessibilityEvent {
  readonly source: UiObject | null
  readonly packageName: string
  readonly className: string
  readonly eventType: string
  readonly eventTime: number
  readonly action: number
  readonly contentChangeTypes: string[]
  readonly windowChangeTypes: string[]
}
```
`nextEvent` / `nextEventOrNull` 的返回值包装；各 getter 原文无描述。
### AccessibilityWindow
```ts
interface AccessibilityWindow extends android.view.accessibility.AccessibilityWindowInfo {
  readonly root: UiObject | null
  readonly id: number
  readonly active: boolean
  readonly title: string | null
  readonly type: number
  readonly bounds: Rect
  readonly layer: number
}
```
窗口信息；`bounds` 为 `Rect`，其余 getter 原文无描述。
### StrokeDescription
```ts
class StrokeDescription {
  constructor(points: Point[], duration: number, delay?: number)
  readonly points: Point[]
  readonly duration: number
  readonly delay: number
  toAndroidStrokeDescription(): StrokeDescription
}
```
手势描述（Gesture description）。`points` 路径点；`duration` 滑动时长 ms；`delay` 开始延迟 ms（文档属性名误写为 `ddelay`，应为 `delay`）。`toAndroidStrokeDescription()` 返回 `StrokeDescription`，供 `performGestures` 使用。
