# Bot.js Pro 9 对话框 / 悬浮窗 / Toast API

> 覆盖 `dialogs`（提示、确认、输入、单选、多选、选择、进度与自定义对话框）、`floating_window`（悬浮窗创建、拖拽、标志位、权限）与 `toast`（气泡提示）三个模块及全部接口。
> 约定：脚本头写 `"nodejs";`（悬浮窗另需 UI 线程头，见下），模块用 `require` 导入；本组模块的异步方法返回 Promise，没有 `Sync` 后缀的同步版本。
> 类型 `Point` / `Size` 来自 `ui` 模块：`{x, y}` / `{width, height}`；Size 取 `-1`（`MATCH_PARENT`）填满、`-2`（`WRAP_CONTENT`）自适应。

## dialogs — 对话框

用于提示关键信息、输入与简易交互，可显示为应用内弹窗或悬浮窗（见 `DialogType`）。两种导入方式等价：

```js
"nodejs";
const dialogs = require("dialogs");
const { showConfirmDialog } = require("dialogs");
```
### DialogType
```ts
type DialogType = "overlay" | "app"
```
对话框形态：`overlay` 可显示在其他应用上方，需要悬浮窗权限；`app` 为应用内对话框，仅在当前 Activity 显示，不需要额外权限。
### Dialog
```ts
type Dialog = android.app.Dialog & DialogExt
```
Android 原生 Dialog 叠加 `DialogExt` 扩展事件；`buildDialog` / `showDialog` 返回此类型，可用 `on` 监听按钮与结果。
### defaultDialogType
```ts
const defaultDialogType: DialogType = "app"
```
默认对话框类型；未显式指定 `type` 的对话框使用它，可用 `setDefaultDialogType` 修改。
### setDefaultDialogType
```ts
setDefaultDialogType(type: DialogType): void
```
修改默认对话框类型。同步，立即生效。
### buildDialog
```ts
buildDialog(properties: DialogProperties): Promise<Dialog>
```
创建但不显示对话框，可自定义标题、内容、进度条、输入框与按钮。
- `properties` (DialogProperties): 对话框配置。
返回 `Promise<Dialog>`；异步，需自行调用 `show`。
### showDialog
```ts
showDialog(properties: DialogProperties): Promise<Dialog>
```
创建并立即显示对话框（无需再调用 `show`），参数与返回值同 `buildDialog`；异步。
### showAlertDialog
```ts
showAlertDialog(title: string, properties?: DialogProperties): Promise<void>
```
提示对话框：标题 + 内容 + 一个确认按钮。
- `title` (string)、`properties?` (DialogProperties): 标题、额外配置（如 `content`）。
返回 `Promise<void>`，`await` 会等到对话框消失；异步。
### showConfirmDialog
```ts
showConfirmDialog(title: string, properties?: DialogProperties): Promise<boolean>
```
确认对话框：确认 + 取消两个按钮。
- `title` (string)、`properties?` (DialogProperties): 标题、额外配置（可用 `positive` / `negative` 改按钮文字）。
返回 `Promise<boolean>`：确认 `true`，取消 `false`；异步。
### showInputDialog
```ts
showInputDialog(title: string, prefill?: string, properties?: DialogProperties): Promise<string | null>
```
输入对话框。
- `title` (string)、`prefill?` (string)、`properties?` (DialogProperties): 标题、输入框默认文本、额外配置（如 `inputHint`）。
返回 `Promise<string | null>`：用户取消输入时为 `null`；异步。
### showSelectDialog
```ts
showSelectDialog(title: string, items: string[], properties?: DialogProperties): Promise<number>
```
选择列表对话框，点击列表项即返回结果。
- `title` (string)、`items` (string[])、`properties?` (DialogProperties): 标题、选项、额外配置。
返回 `Promise<number>`：选中项索引（从 0 开始），取消为 `-1`；异步。
### showSingleChoiceDialog
```ts
showSingleChoiceDialog(title: string, items: string[], initialSelectedIndex?: number, properties?: DialogProperties): Promise<number>
```
单选对话框，选中后需点确定。
- `title` (string)、`items` (string[]): 标题、选项。
- `initialSelectedIndex?` (number)、`properties?` (DialogProperties): 默认选中项索引、额外配置。
返回 `Promise<number>`：索引从 0 开始，取消为 `-1`；异步。
### showMultiChoiceDialog
```ts
showMultiChoiceDialog(title: string, items: string[], initialSelectedIndices?: number[], properties?: DialogProperties): Promise<number[] | null>
```
多选对话框。
- `title` (string)、`items` (string[]): 标题、选项。
- `initialSelectedIndices?` (number[])、`properties?` (DialogProperties): 预选索引（如 `[0, 2]`）、额外配置。
返回 `Promise<number[] | null>`：选中索引数组；原文说明取消时返回空数组，但返回类型含 `null`，按空数组处理更安全；异步。
### DialogProperties
```ts
interface DialogProperties {
  cancelable?: boolean                 // 是否可取消；false 时只能代码关闭，默认 false
  canceledOnTouchOutside?: boolean     // 点击对话框外是否自动取消，默认 true
  checkBoxChecked?: boolean            // 勾选框是否勾选
  checkBoxPrompt?: string              // 勾选框文字
  content?: string                     // 正文
  contentColor?: Color                 // 正文颜色
  contentLineSpacing?: number          // 正文行高倍数，1.0 为一行
  customView?: any                     // 自定义视图（inflateXml 创建）；启用后内容/进度条/输入框等配置失效
  icon?: string                        // 图标，URL 或图片对象
  inputHint?: string                   // 输入框提示
  inputPrefill?: string                // 输入框默认内容
  items?: string[]                     // 列表选项
  itemsColor?: Color                   // 列表项文字颜色
  itemsSelectMode?: "multi" | "single" | "select"  // 多选框/单选框/选择列表
  itemsSelectedIndex?: number | number[]           // 预选项：单选为索引，多选为数组
  negative?: string                    // 取消按钮文字（确定按钮左边）
  negativeColor?: Color                // 取消按钮文字颜色
  neutral?: string                     // 中立按钮文字（最左边按钮）
  neutralColor?: Color                 // 中立按钮文字颜色
  positive?: string                    // 确定按钮文字（最右边按钮）
  positiveColor?: Color                // 确定按钮文字颜色
  progress?: {                         // 进度条配置
    max: number                        // 最大值（必填）
    progress?: number                  // 当前值
    horizontal?: boolean               // 横向进度条，默认 false
    showMinMax?: boolean               // 显示最小/最大值，默认 true
  }
  title?: string                       // 标题
  type?: DialogType                    // 默认 defaultDialogType，即 app
  wrapInScrollView?: boolean           // 是否用滚动视图包裹内容，默认 true
}
```
`contentColor` / `itemsColor` / 按钮颜色均为 `Color` 类型；`progress.max` 必填；使用 `customView` 后大部分配置项失效。
### DialogExt
```ts
interface DialogExt {
  on(event: "positive" | "neutral" | "negative" | "dismiss" | "cancel",
     listener: (dialog: DialogExt) => void): DialogExt
  on(event: "single_choice" | "item_select",
     listener: (index: number, text: string | null) => void): DialogExt
  on(event: "multi_choice",
     listener: (indices: number[], texts: string[], dialog: DialogExt) => void): DialogExt
  on(event: "input_change", listener: (text: string, dialog: DialogExt) => void): DialogExt
  on(event: "input", listener: (text: string | null, dialog: DialogExt) => void): DialogExt
}
```

| 事件 | listener 参数 | 触发时机 |
| --- | --- | --- |
| `positive` | `(dialog)` | 确定按钮点击 |
| `neutral` | `(dialog)` | 中立按钮点击 |
| `negative` | `(dialog)` | 取消按钮点击 |
| `single_choice` | `(index, text)` | 单选确认/取消；取消时 `index=-1`、`text=null` |
| `multi_choice` | `(indices, texts, dialog)` | 多选确认/取消；取消时为空数组、空文本数组 |
| `item_select` | `(index, text)` | 选择菜单确认/取消；取消时 `-1` / `null` |
| `input_change` | `(text, dialog)` | 输入框文本变化 |
| `input` | `(text, dialog)` | 输入框确认/取消；取消时 `text=null` |
| `dismiss` | `(dialog)` | 对话框消失 |
| `cancel` | `(dialog)` | 对话框被取消（如点击外部） |

原文中 `single_choice` / `item_select` 的 listener 签名被表格截断，仅能确认前两个参数为 `index`、`text`。

## floating_window — 悬浮窗

显示悬浮窗、检查悬浮窗权限。涉及 UI 交互，脚本头必须声明 UI 线程：

- `"ui-thread nodejs";`：仅悬浮窗，无 Activity；
- `"ui nodejs";`：既有悬浮窗又有 UI 页面；
- `"ui-thread";` / `"ui";`：同上两种，但文件名需以 `.node.js` 结尾。

```js
"ui-thread nodejs";
const { createWindow } = require("floating_window");
const win = createWindow();
win.setViewFromXml(`<vertical bg="#ffffff"><text text="hi" textColor="#aa0000" textSize="16" width="*"/></vertical>`);
win.show();
$autojs.keepRunning();
```
### KeepToEdgeType
```ts
type KeepToEdgeType = "bounce" | boolean
```
是否自动贴边：`true` 拖拽结束自动贴边；`"bounce"` 跳跃多次后贴边（类似自带悬浮窗的弹性效果）；`false` 不贴边，默认。
### createWindow
```ts
createWindow(options?: CreateWindowOptions): FloatingWindow
```
创建新悬浮窗（未显示），可指定初始大小与位置。同步返回对象。
- `options?` (CreateWindowOptions): 创建选项，见下。
### canDrawOverlays
```ts
canDrawOverlays(): boolean
```
判断本应用是否有悬浮窗权限。同步。
### manageDrawOverlays
```ts
manageDrawOverlays(): void
```
跳转到管理悬浮窗权限的系统页面。同步，无返回值。
### 窗口标志位（常量）

| 常量 | 值 | 作用 |
| --- | --- | --- |
| `FLAG_DIM_BEHIND` | 2 | 窗口后方变暗（亮度由 `dimAmount` 控制，本模块未导出该变量） |
| `FLAG_FULLSCREEN` | 1024 | 隐藏状态栏等屏幕装饰；已废弃，推荐 `WindowInsetsController` |
| `FLAG_KEEP_SCREEN_ON` | 128 | 窗口可见时屏幕常亮 |
| `FLAG_LAYOUT_IN_SCREEN` | 256 | 窗口保持在屏幕内显示 |
| `FLAG_LAYOUT_NO_LIMITS` | 512 | 允许窗口超出屏幕范围 |
| `FLAG_NOT_FOCUSABLE` | 8 | 窗口不可获得焦点（按键穿透，隐含 `FLAG_NOT_TOUCH_MODAL`） |
| `FLAG_NOT_TOUCHABLE` | 16 | 窗口不接收触摸；Android 12+ 受系统安全限制，可能失效 |
| `FLAG_SECURE` | 8192 | 内容不可截图、录屏 |
| `FLAG_WATCH_OUTSIDE_TOUCH` | 262144 | 收到窗口外 `ACTION_OUTSIDE`（需先设 `FLAG_NOT_TOUCH_MODAL`） |

用 `FloatingWindow.addFlags` / `removeFlags` 传入，多个标志按位或组合，如 `removeFlags(FLAG_LAYOUT_NO_LIMITS | FLAG_NOT_FOCUSABLE)`。
### FloatingWindow
```ts
interface FloatingWindow {
  readonly isShowing: boolean
  readonly position: Point
  readonly size: Size
  readonly view?: any
  addFlags(flags: number): void
  close(): Promise<void>
  enableDrag(view: View, options?: DragGestureOptions): DragGesture
  on(event: "touch", listener: (event: any) => void): FloatingWindow
  removeFlags(flags: number): void
  setPosition(x: number, y: number): Promise<void>
  setSize(width: number, height: number): Promise<void>
  setView(view: View): void
  setViewFromXml(xml: string): void
  setViewFromXmlFile(xmlFile: string): Promise<void>
  show(): Promise<void>
}
```
- `isShowing` (boolean, 只读): 是否正在显示；`position` / `size` (Point / Size, 只读): 当前位置 / 大小；`view` (any, 可选只读): 内容 View，未设置时为 `undefined`。
- `addFlags` / `removeFlags` (flags: number): 增加 / 移除窗口标志位；同步。
- `close()`: 关闭悬浮窗；异步。
- `enableDrag(view, options?)`: 以 `view` 为拖动锚点启用拖拽，返回 `DragGesture`；同步。
- `on("touch", listener)`: 触摸事件（原文无描述），返回自身。
- `setPosition(x, y)` / `setSize(width, height)`: 设置位置 / 大小，单位像素；异步。`setSize` 可传负数（-1 填满、-2 自适应）。
- `setView(view)` / `setViewFromXml(xml)`: 同步设置内容 View。
- `setViewFromXmlFile(xmlFile)`: 读取 xml 文件设置内容；因读文件异步而返回 Promise。
- `show()`: 显示悬浮窗。需悬浮窗服务与权限，应用在后台可能无法启动服务；无权限用 `canDrawOverlays` 查询、`manageDrawOverlays` 跳转授权；异步。
### CreateWindowOptions
```ts
interface CreateWindowOptions {
  context?: any              // 创建用 context；传 accessibility.service 则为无障碍悬浮窗（可显示在状态栏上方），默认 $autojs.androidContext
  initialPosition?: Point    // 初始位置，如 {x: 100, y: 200}，默认 {x: 0, y: 0}
  initialSize?: Size         // 初始大小，如 {width: 100, height: 200}，默认自适应
  layoutNoLimit?: boolean    // 内容是否可超出屏幕
}
```
### DragGesture
```ts
interface DragGesture {
  setEnabled(enabled: boolean): void   // 设置拖拽手势是否启用
}
```
`enableDrag` 返回的对象，用于禁用和重新启用拖拽手势；同步。
### DragGestureOptions
```ts
interface DragGestureOptions {
  bounceDuration?: number        // keepToEdge="bounce" 时的弹性跳跃时长，默认 300ms
  keepToEdge?: KeepToEdgeType    // 贴边方式，默认 false
  onClick?: () => void           // 拖动锚点 View 的点击回调
  onLongClick?: () => void       // 拖动锚点 View 的长按回调
}
```
启用拖拽会拦截锚点 View 的触摸事件，常规点击/长按监听失效，需改用 `onClick` / `onLongClick`。

## toast — Toast
### showToast
```ts
showToast(msg: any, options?: "short" | "long" | ToastOptions): void
```
显示 Toast 气泡信息。同步，无返回值。
- `msg` (any): 文本。
- `options?`: 时长 `"short"` / `"long"`。文档参数表只列这两个字符串，同模块另定义了 `ToastOptions`，故也可能接受该对象（推断）。
- 注意：部分系统在后台无法显示 Toast，或需通知权限；连续显示多条会排队，脚本结束后仍可能继续显示。
### ToastOptions
```ts
interface ToastOptions {
  duration?: "short" | "long"   // 显示时长（推断）
  log?: string | boolean        // 原文无描述
}
```
