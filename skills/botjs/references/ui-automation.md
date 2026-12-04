# Bot.js Pro 9 · UI 自动化参考（ui / ui_object / ui_selector）

> 范围：`ui` 根模块的尺寸常量与坐标接口、`ui_object`（`Rect`、`UiObject`）、`ui_selector`（`UiSelector`、`NotFoundError`、`TraversalOrder`、`FindOptions`、`PropertyOperator`、`SelectorQuery`、`PropertyQuery`、`PropertyValue`、`UiObjectFilter`、`UiObjectProvider`）。
> 第二代 API 需脚本头 `"nodejs";`，模块用 `require` 取得；选择器查找全部是 `Promise`，`UiObject` 的属性与方法全部同步。
> 坐标级点击/长按/滑动/手势/输入文本属于 `accessibility` 模块，文末给签名速查，完整说明见 accessibility.md。

## 入口与模块关系

```js
"nodejs";
const accessibility = require("accessibility");      // 无障碍服务 + 坐标级操作
const { MATCH_PARENT, WRAP_CONTENT } = require("ui"); // 根模块常量/坐标接口
```

| 要拿什么 | 来源 | 签名 |
| --- | --- | --- |
| 控件选择器 | `accessibility.select(query?)` | `select(query?: SelectorQuery): UiSelector` |
| 当前窗口根控件 | `accessibility.root()` / `rootOrNull()` | `Promise<UiObject \| null>` / `UiObject \| null` |
| 选择器实例 | `new UiSelector()`（文档无导入示例，见文末陷阱） | `new UiSelector(): UiSelector` |
| 尺寸常量、`Point`、`Size` | `require("ui")` | 见下节 |

典型链路：`accessibility.select(条件)` → `first()/all()` 得到 `UiObject` → 读属性（`text`、`boundsInScreen`）或调用操作（`click()`、`setText()`）；选择器依赖无障碍服务，`accessibility.root()` 在服务未启动时会等待服务启动，`rootOrNull()` 则不等待、直接返回 `null`。

## ui（根模块）

### MATCH_PARENT

```ts
const MATCH_PARENT: -1
```

尺寸常量：大小填满父布局/窗口。

### WRAP_CONTENT

```ts
const WRAP_CONTENT: -2
```

尺寸常量：自适应大小。

### Point

```ts
interface Point {
  readonly x: number;
  readonly y: number;
}
```

坐标点；文档无额外说明（与 `accessibility.Point` 同名，属不同模块）。

### Size

```ts
interface Size {
  readonly width: number;
  readonly height: number;
}
```

表示大小的对象，单位一般为像素；值为 `WRAP_CONTENT` 时表示自适应大小，为 `MATCH_PARENT` 时表示填满父布局/窗口。

### 转导出（`require("ui")` 可直接访问）

`ui` 聚合模块转导出 30 个符号，完整清单见 ui-layout.md；其中自动化相关的是（其余 `R`、`inflateXml`、`Widget`、`imageLoader`、`loadAndroidResources`、`defaultThemeContext` 等属布局与视图）；类型 `Activity` / `ActivityClass` 也由本模块转导出。

- `isUiThread(): boolean` — 是否 UI 线程。
- `startActivity<T>(activityClass, options?)` / `setMainActivity<T>(activityClass)` — 启动 / 设置主 Activity。
- `activityLifecycle` — 生命周期事件入口；类型 `ActivityLifecycle`。

## ui_object（无障碍对象）

### Rect

```ts
class Rect {
  constructor(left: number, top: number, right: number, bottom: number);
  left: number;
  top: number;
  right: number;
  bottom: number;
  readonly centerX: number;
  readonly centerY: number;
  readonly width: number;
  readonly height: number;
  sort(javaRect: any): Rect;
  static fromJava(javaRect: any): Rect;
}
```

控件矩形，通常取自 `UiObject.boundsInScreen`。

- `left` / `top` / `right` / `bottom` (number): 左、上、右、下边界，按此顺序构造。
- `centerX` / `centerY` (getter, number): 中心点坐标（推断：由边界计算，可直接用于坐标点击）。
- `width` / `height` (getter, number): 宽高。
- `sort(javaRect)` (any): 文档无描述。
- `fromJava(javaRect)` (static, any): 由 Java 的 `android.graphics.Rect` 转换（推断）。

返回值：getter 返回 `number`；`sort` / `fromJava` 返回 `Rect`。
同步：全部同步，无 Promise 与 Sync 变体。

### UiObject

```ts
class UiObject {
  constructor(javaObject: any, depth: number, indexInParent: number,
              root?: UiObject, parent?: UiObject);
  readonly depth: number;
  readonly indexInParent: number;
  readonly parent?: UiObject;
  readonly root: UiObject;
  protected javaObject: any;
  // 45 个只读属性、32 个方法见下表
}
```

构造 UI 控件：Java 控件对象、控件深度、在父控件中的索引（从 0 开始）、根控件与父控件。一般不由用户直接构造，而是通过 `UiSelector` 或根控件取得（推断）。

- `javaObject` (any, protected): Java 中的控件对象。
- `depth` (number): 控件深度。
- `indexInParent` (number): 控件在父控件中的索引，从 0 开始。
- `root` (UiObject): 所属根控件。
- `parent` (UiObject, 可选): 父控件。

返回值：构造返回 `UiObject`。

**只读属性**（全部为同步 getter）：

| 属性 | 类型 | 说明 |
| --- | --- | --- |
| `accessibilityFocused` | boolean | 控件是否处于无障碍焦点。 |
| `availableExtraData` | string[] | 控件可用的额外数据。 |
| `boundsInScreen` | Rect | 控件在屏幕中的边框位置。 |
| `canOpenPopup` | boolean | 控件是否可打开弹窗。 |
| `checkable` | boolean | 控件是否可被勾选。 |
| `checked` | boolean | 控件是否已被勾选。 |
| `childCount` | number | 子控件的数量。 |
| `children` | UiObject[] | 子控件的列表。 |
| `className` | string | 控件的类名。 |
| `clickable` | boolean | 控件是否可被点击。 |
| `contentInvalid` | boolean | 控件内容是否无效（例如日期格式不正确）。 |
| `contextClickable` | boolean | 控件是否可在上下文中点击。 |
| `desc` | string | 控件的描述信息。 |
| `dismissable` | boolean | 控件是否可以关闭。 |
| `drawingOrder` | number | 控件在父控件中的绘制顺序，通常用于区分同一层次的控件。 |
| `editable` | boolean | 控件是否可编辑。 |
| `enabled` | boolean | 控件是否已启用；禁用状态通常灰色且不可点击。 |
| `error` | string | 控件的错误信息文本。 |
| `focusable` | boolean | 控件是否可获取焦点。 |
| `focused` | boolean | 控件是否已获取焦点。 |
| `fullId` | string | 控件的完整 id，前方会带应用页面信息。 |
| `hintText` | string | 控件的提示文本。 |
| `id` | string | 控件的 id。 |
| `inputType` | number | 控件的输入类型（取值见 android.text.InputType）。 |
| `isHeading` | boolean | 控件是否代表标题。 |
| `isImportantForAccessibility` | boolean | 控件自认为是否关键。 |
| `isMultiLine` | boolean | 控件是否为多行可编辑文本。 |
| `isPassword` | boolean | 输入类型是否为密码（内容用星号代替）。 |
| `isTextEntryKey` | boolean | 控件是否为键盘或小键盘中的文本输入键。 |
| `liveRegion` | number | 节点的活动区域模式，区域变化时会通知用户。 |
| `longClickable` | boolean | 控件是否可被长按。 |
| `maxTextLength` | number | 控件的最大文本长度。 |
| `originalText` | string | 控件的原始文本。 |
| `packageName` | string | 控件所在应用的包名。 |
| `paneTitle` | boolean | 控件所在窗口的标题（原文类型为 boolean，疑似笔误）。 |
| `screenReaderFocusable` | boolean | 屏幕阅读器是否应将该控件视为可聚焦单元。 |
| `scrollable` | boolean | 控件是否可滑动。 |
| `selected` | boolean | 控件是否选中。 |
| `showingHintText` | boolean | 控件是否正显示提示文本。 |
| `text` | string | 控件的文本内容。 |
| `textSelectionEnd` | number | 控件中选中文本的结束位置。 |
| `textSelectionStart` | number | 控件中选中文本的起始位置。 |
| `tooltipText` | string | 控件的工具提示文本。 |
| `visibleToUser` | boolean | 控件是否可见。 |
| `windowId` | number | 控件所在的窗口 id。 |

**方法**（全部同步；返回 `boolean` 表示是否成功，另标注者除外）：

| 方法 | 返回 | 说明 |
| --- | --- | --- |
| `accessibilityFocus()` | boolean | 获取无障碍焦点。 |
| `clearAccessibilityFocus()` | boolean | 清除无障碍焦点。 |
| `clearFocus()` | boolean | 清除焦点。 |
| `clearSelection()` | boolean | 取消选用该控件。 |
| `click()` | boolean | 点击该控件；返回 false 可能是控件不可点击或界面无法响应。 |
| `collapse()` | boolean | 折叠控件。 |
| `contextClick()` | boolean | 点击上下文。 |
| `copy()` | boolean | 将选中文本复制到剪贴板。 |
| `cut()` | boolean | 将选中文本剪切到剪贴板。 |
| `dismiss()` | boolean | 关闭控件。 |
| `expand()` | boolean | 展开控件。 |
| `focus()` | boolean | 获取焦点。 |
| `longClick()` | boolean | 长按该控件。 |
| `pageDown()` / `pageUp()` | boolean | 向下 / 向上翻页。 |
| `pageLeft()` / `pageRight()` | boolean | 向左 / 向右翻页。 |
| `paste()` | boolean | 粘贴内容到该控件。 |
| `recycle()` | void | 回收控件。 |
| `refresh()` | void | 刷新控件。 |
| `scrollBackward()` | boolean | 向后滚动（一般为向上或向左）。 |
| `scrollForward()` | boolean | 向前滚动（一般为向下或向右）。 |
| `scrollDown()` / `scrollUp()` | boolean | 向下 / 向上滚动。 |
| `scrollLeft()` / `scrollRight()` | boolean | 向左 / 向右滚动。 |
| `scrollToPosition(position: number)` | boolean | 滚动到指定位置。 |
| `select()` | boolean | 选用该控件。 |
| `setSelection(start: number, end: number)` | boolean | 选中文本。 |
| `setText(text: string)` | boolean | 输入文本。 |
| `showOnScreen()` | boolean | 显示到屏幕上。 |
| `tree()` | UiObject[] | 文档无描述（推断：以该控件为根的控件树）。 |

- `scrollToPosition` 的 `position` (number): 需滚动到的位置。
- `setSelection` 的 `start` / `end` (number): 选中的开始 / 结束位置。
- `setText` 的 `text` (string): 要输入的文本内容。

## ui_selector（无障碍选择器）

### UiSelector

```ts
class UiSelector {
  constructor();
  static defaultUiObjectProvider: UiObjectProvider;

  all(): Promise<UiObject[]>;
  first(): Promise<UiObject | undefined>;
  firstOrNull(): Promise<UiObject | undefined>;
  findFirst(options?: FindOptions): Promise<UiObject>;
  findFirstOrNull(options?: FindOptions): Promise<UiObject | null>;
  last(): Promise<UiObject>;
  lastOrNull(): Promise<UiObject | undefined>;
  findLast(options?: FindOptions): Promise<UiObject>;
  findLastOrNull(options?: FindOptions): Promise<UiObject | undefined>;
  takeAt(i: number): Promise<UiObject>;
  takeAtOrNull(i: number): Promise<UiObject | undefined>;
  findAt(i: number, options?: FindOptions): Promise<UiObject>;
  findAtOrNull(i: number, options?: FindOptions): Promise<UiObject | undefined>;

  atLeast(min: number): UiSelector;
  atLeastOne(): UiSelector;
  atMost(max: number): UiSelector;
  maxRetries(max: number): UiSelector;
  timeout(timeout: number): UiSelector;
  where(filter: SelectorQuery | UiObjectFilter): UiSelector;
  from(target: UiSelector | UiObject | UiObject[] | UiObjectProvider): UiSelector;
}
```

控件选择器类。配置方法（`atLeast` … `from`）返回自身，可链式调用；查找方法返回 `Promise`。

- `all()`: 获取全部符合条件的控件。
- `first()` / `firstOrNull()`: 第一个符合条件的控件；文档对 `firstOrNull` 明确“找不到返回 null”，`first` 未说明失败行为（推断：抛 `NotFoundError`）。
- `findFirst(options?)` / `findFirstOrNull(options?)`: 带 `FindOptions` 的 `first` 版本（文档正文只有占位符 `....`）。
- `last()` / `lastOrNull()` / `findLast(options?)` / `findLastOrNull(options?)`: 最后一个符合条件的控件。
- `takeAt(i)` / `takeAtOrNull(i)`: 第 i 个符合条件的控件，`i` 从 0 起（推断：与 `indexInParent` 的“从 0 开始”一致）。
- `findAt(i, options?)` / `findAtOrNull(i, options?)`: 带 `FindOptions` 的 `takeAt` 版本。
- `atLeast(min)` (number): 设置最少返回的控件数量。
- `atLeastOne()`: 设置最少返回一个控件。
- `atMost(max)` (number): 设置最多返回的控件数量。
- `maxRetries(max)` (number): 查询重试次数。
- `timeout(timeout)` (number): 查询超时时间（文档未写单位，推断为毫秒）。
- `where(filter)`: 设置选择条件，可传 `SelectorQuery` 对象或 `UiObjectFilter` 函数。
- `from(target)`: 设置选择控件的来源，可传选择器、单个控件、控件数组或 `UiObjectProvider`。

返回值：`all` 返回 `Promise<UiObject[]>`；其余查找返回 `Promise<UiObject>`（`OrNull` 变体为 `null`/`undefined`）。
异步：所有查找都是异步 Promise，没有 `*Sync` 变体；安全变体是 `*OrNull`（找不到返回 null/undefined，而非抛错）。

```js
"nodejs";
const accessibility = require("accessibility");

(async () => {
  // 由已确认签名组合：键取 UiObject 属性名，值为字符串
  const btn = await accessibility.select({ className: "android.widget.Button", text: "登录" }).firstOrNull();
  if (btn) btn.click();
})();
```

### NotFoundError

```ts
class NotFoundError
```

文档只有类名，无成员、无说明（推断：非 `OrNull` 查找失败时抛出）。

### TraversalOrder

```ts
enum TraversalOrder {
  Normal = 0,
  Reverse = 1,
}
```

遍历顺序：`0` 正序，`1` 倒序。当前 `UiSelector` 方法未暴露接收该枚举的参数（推断：由内部遍历或后续 API 使用）。

### FindOptions

```ts
interface FindOptions {
  readonly timeout: number;
  readonly maxRetries: number;
}
```

`findFirst` / `findAt` / `findLast` 系列的选项；与选择器级的 `timeout()` / `maxRetries()` 同名同义（推断：选项覆盖单次查找）。

### PropertyOperator

```ts
interface PropertyOperator {
  "="?: PropertyValue;
  "!="?: PropertyValue;
  "<"?: PropertyValue;
  "<="?: PropertyValue;
  ">"?: PropertyValue;
  ">="?: PropertyValue;
}
```

属性的比较操作符集合，字段可选；语义即字面比较（推断）。

### SelectorQuery

```ts
interface SelectorQuery {
  [key: string]: PropertyQuery;
}
```

选择器条件对象：键为控件属性名，值为匹配条件（推断：属性名取 `UiObject` 的 getter 名，如 `text`、`id`、`className`、`desc`）。

### PropertyQuery

```ts
type PropertyQuery = PropertyValue | RegExp;
```

选择器查找条件的值的类型接口。比较操作符对象（`PropertyOperator`）也作为值出现在 `where` 条件里（推断：文档类型未列出 `PropertyOperator`，但 `PropertyOperator` 接口存在且 `PropertyValue` 不能表达比较）。

### PropertyValue

```ts
type PropertyValue = string | number | boolean;
```

选择器条件的具体值类型。

### UiObjectFilter

```ts
type UiObjectFilter = (obj: UiObject) => boolean;
```

控件过滤器：返回 `true` 表示通过。

- `obj` (UiObject): 控件。

返回值：`boolean`，是否通过。

### UiObjectProvider

```ts
type UiObjectProvider = () => UiObject[];
```

控件提供器，返回控件列表；文档说明可返回控件列表或返回控件列表的 Promise（类型声明未体现 Promise，推断实际实现允许两者）。

返回值：`UiObject[]`（或它的 Promise）。

## 坐标级操作速查（accessibility 模块）

仅签名与一句说明；服务启用、截图、事件监听等见 accessibility.md。

| 函数 | 签名 | 说明 |
| --- | --- | --- |
| `click` | `click(x: number, y: number): Promise<boolean>` | 点击屏幕坐标。 |
| `longClick` | `longClick(x: number, y: number): Promise<boolean>` | 长按屏幕坐标。 |
| `press` | `press(x: number, y: number, duration: number): Promise<boolean>` | 按住一段时间，`duration` 毫秒。 |
| `swipe` | `swipe(x1: number, y1: number, x2: number, y2: number, duration: number): Promise<boolean>` | 直线滑动，`duration` 毫秒。 |
| `performGesture` | `performGesture(points: Point[], duration: number, delay?: number): Promise<boolean>` | 折线路径手势，`delay` 默认 0 毫秒。 |
| `performGestures` | `performGestures(gestures: StrokeDescription[]): Promise<boolean>` | 同时模拟多个手势。 |
| `setText` | `setText(text: string, index?: number): Promise<boolean>` | 设置第 index 个输入框的文本。 |
| `inputText` | `inputText(text: string, index?: number): Promise<boolean>` | 在原文后追加输入。 |
| `clickText` | `clickText(text: string, index?: number): Promise<boolean>` | 点击屏幕中的文本。 |
| `scrollForward` | `scrollForward(index?: number): Promise<boolean>` | 向下或向右滑动。 |
| `scrollBackward` | `scrollBackward(index?: number): Promise<boolean>` | 向上或向左滑动。 |
| `takeScreenshot` | `takeScreenshot(displayId?: number): Promise<Image>` | 截图，返回 image 模块的 `Image`。 |

## 约定与陷阱

- **同步/异步边界**：`UiObject` 全部同步（`boolean`/`void`/属性值）；`UiSelector` 全部异步 Promise，没有 `*Sync` 变体，用 `await` 或 `.then()`。
- **`ui` 根模块不含选择器类**：`require("ui")` 的转导出清单（见上文「转导出」）里没有 `UiSelector`/`UiObject`/`Rect`，它只有自身的尺寸常量、坐标接口加 30 个转导出。文档未给出 `UiSelector` 的导入示例，实际脚本优先用 `accessibility.select()` 取得选择器。
- **`findXxx` 与 `xxx` 的区别**：带 `find` 前缀的接受 `FindOptions`（`timeout`、`maxRetries`），不带的多是简单版本；两组都另有 `OrNull` 安全变体。
- **`first()` 的失败行为未文档化**：签名也是 `Promise<UiObject | undefined>`，与 `firstOrNull()` 同形，只靠 `NotFoundError` 的存在推断未找到时会抛错。
- **文档记录缺陷**：`lastOrNull()` 的原始签名是嵌套的 `Promise<undefined | Promise<UiObject | undefined>>`（本文按单层 Promise 归一化）；`paneTitle` 的返回类型写成 `boolean` 但说明是“窗口的标题”；`click()` 的说明让你“用 `clickCenter()` 代替”，但 `UiObject` 成员表中没有 `clickCenter`，不要直接调用。
- **`UiObject` 复用**：`recycle()`/`refresh()` 无返回说明；控件树在界面变化后可能失效，取到 `UiObject` 后尽快操作，需要重试时重新查找（推断）。
- **`tree()` 无描述**：只保证返回 `UiObject[]`，不要假设顺序与是否包含自身。
