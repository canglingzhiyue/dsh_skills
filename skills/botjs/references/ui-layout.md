# Bot.js Pro 9 · UI 布局与视图参考（ui_layout / ui_view / ui_activity / ui_res / ui_util）

> 范围：`ui/layout`（XML 布局、inflate、R 资源）、`ui/view`（控件与 Widget 机制）、`ui/activity`（Activity 生命周期与启动）、`ui/res`（图片加载与 Android 资源）、`ui/util`。
> 这些模块的符号全部由 `ui` 聚合模块转导出，`require("ui")` 可直接取用，清单见文末。
> 脚本头：需要展示界面用 `"nodejs ui";`，只跑后台但操作 UI 用 `"nodejs ui-thread";`（见陷阱），普通 `"nodejs";` 跑在非 UI 线程。

## ui_layout（ui/layout）

### R

```ts
const R: Resources
```

类似于 Android 中的 R，用于获取资源相关的 ID，比如 `R.drawable.ic_launcher`、`R.style.ScriptTheme`。访问形状为 `R.<资源类型>.<名称>` → number。

```js
"nodejs";

const { R } = require("ui");

const context = $autojs.androidContext;
console.log(context.getDrawable(R.drawable.ic_delete))
```

### defaultThemeContext

```ts
defaultThemeContext(): Context
```

获取默认主题的 Context。
返回值：`Context`（Android Context）。
同步：同步返回。

### inflateXml

```ts
inflateXml(ctx: Context, xml: string, parent?: any, attachToParent?: boolean): JsView<View>
```

解析 XML 内容并创建对应的 View 树；解析失败抛出 Android 的 `InflateException`。

- `ctx` (Context): Android Context；若要创建 androidx 相关 View，必须指定 Material 相关主题的 Context。
- `xml` (string): xml 内容。
- `parent` (any, 可选, 默认 null): 与 `attachToParent` 配合：为 true 时作为新 View 的父 View，为 false 时仅用于解析过程中生成 LayoutParams（原文两处都写作 `attachToRoot`，疑似笔误）。
- `attachToParent` (boolean, 可选, 默认 false): 创建新 View 后是否添加到 parent 中。

返回值：`JsView<View>`（原生 View 加 JS 扩展，见 `JsViewExt`）。
同步：同步返回，无 Promise/Sync 变体。

### Resource / Resources

```ts
interface Resource { [name: string]: number; }
interface Resources { [type: string]: Resource; }
```

`Resource` 是单类资源表（资源名 → 资源 id）；`Resources` 是全部资源表（资源类型 drawable/style/layout/id/string 等 → `Resource`），`R.drawable.ic_launcher` 就是两层索引的结果。

## ui_view（ui/view）

### Widget

```ts
class Widget {
  attrs: WidgetAttributes; // = {}
  constructor();

  get initialAttributes(): WidgetAttributes;
  get view(): any;

  created(): void;
  inflated(): void;
  mounted(): void;
  rootViewCreated(view: any): void;
  render(context: Context, parent: ViewGroup): any; // Abstract
  getAttribute(name: string, def: () => AttributeValue): AttributeValue;
  hasAttribute(name: string): boolean;
  setAttribute(name: string, value: AttributeValue, def: (value: AttributeValue) => void): void;

  static create(name: string): Widget | undefined;
  static of<W extends Widget>(view: View): W | undefined;
  static register(name: string, widget: WidgetClass): void;
}
```

控件封装类。生命周期：`created` → `render` → `rootViewCreated`（根 View 已创建、子控件未 inflate）→ `inflated`（子控件已 inflate、内部与初始属性已应用，外部属性未应用）→ `mounted`（外部属性已应用）。

- `attrs` (WidgetAttributes, 默认 `{}`): 控件属性集合。
- `initialAttributes` (getter): 初始属性。
- `view` (getter, any): 对应的原生 View（推断：`render` 之后可用）。
- `created()` / `inflated()` / `mounted()` / `rootViewCreated(view)` (void): 生命周期钩子，`view` 为根 View。
- `render(context, parent)` (Abstract, 返回 any): 子类实现，创建原生 View；`context` 为 Android Context，`parent` 为 ViewGroup。
- `getAttribute(name, def)`: 取属性；缺失时调用 `def` 取默认值（推断）。
- `hasAttribute(name)`: 属性是否存在。
- `setAttribute(name, value, def)`: 设置属性，并把结果交给 `def` 应用（推断）。
- `Widget.create(name)` (static): 按注册名创建 Widget 实例，未注册返回 `undefined`（推断）。
- `Widget.of(view)` (static): 从原生 View 反查 Widget 实例（推断）。
- `Widget.register(name, widget)` (static): 注册 Widget 类，供 `create` 与 XML 标签名使用（推断）。

返回值：`created`/`inflated`/`mounted`/`rootViewCreated`/`setAttribute` 返回 void；`getAttribute` 返回 `AttributeValue`；`hasAttribute`/`of`/`create` 见签名；`render` 返回 any（原生 View）。
同步：全部同步，无 Promise 变体。

### 类型别名（AttributeValue / JsView / WidgetClass）

```ts
type AttributeValue = string | null | undefined;
type JsView<T extends View> = T & JsViewExt<T>;
type WidgetClass = new () => Widget;
```

- `AttributeValue`: Widget 属性的取值类型。
- `JsView<T>`: 原生 View 与 `JsViewExt<T>` 的交叉类型。
- `WidgetClass`: Widget 构造器类型，用于 `Widget.register`。

### 索引型接口（ViewBinding / WidgetAttributes / Extras）

```ts
interface ViewBinding { [viewId: string]: JsView<View>; }
interface WidgetAttributes { [key: string]: AttributeValue; }
interface Extras { [key: string]: any; }
```

- `ViewBinding`: viewId → 已绑定 View 的映射。
- `WidgetAttributes`: Widget 属性字典。
- `Extras`: 任意附加数据字典。

### JsViewExt<T>

```ts
interface JsViewExt<T> {
  readonly binding: ViewBinding;
  readonly extras: Extras;
  attr(attrName: string): string | null | undefined;
  attr(attrName: string, value: null): void;
  clearViewBindingCache(): void;
  findView<T extends View>(id: string): JsView<T> | null;
}
```

挂在原生 View 上的 JS 扩展：任何 `JsView<T>` 都能直接用下面这些成员。

- `binding` (ViewBinding): 按 viewId 缓存的子 View 绑定表。
- `extras` (Extras): 任意附加字段的字典。
- `attr(attrName)`: 读属性，返回 `string | null | undefined`。
- `attr(attrName, value)`: 写属性，返回 void；文档中 `value` 类型只写了 `null`，疑似文档缺失（推断可传字符串，未验证）。
- `clearViewBindingCache()`: 清空 `binding` 缓存。
- `findView(id)`: 按字符串 id 查找子 View，找不到返回 `null`（推断：id 取 XML 中 `android:id` 的名字）。

返回值：见签名。
同步：全部同步。

### ViewEvent

```ts
interface ViewEvent {
  consumed: boolean;
  view: View;
}
```

控件事件对象：`view` 为事件源；`consumed` 表示事件是否已被消费（推断：置 true 阻止后续处理）。文档未说明它由哪个 API 产生（推断：Widget 的事件回调参数）。

## ui_activity（ui/activity）

### Activity

```ts
class Activity extends AndroidActivity {
  protected insetsController: any;
  constructor();

  get contentView(): View;
  protected get initialStatusBar(): StatusBarConfig | null;
  protected get layoutId(): number | null;
  protected get layoutXml(): string | null;
  protected get layoutXmlFile(): string | null;

  protected onContentViewSet(contentView: View): void;
  onCreate(savedInstanceState?: any): void;
}
```

Activity 基类，继承 Android 的 Activity。子类通过覆盖 `layoutId` / `layoutXml` / `layoutXmlFile` 声明界面（推断：三者择一，实际优先级未文档化），框架 inflate 后回调 `onContentViewSet`。

- `insetsController` (any, protected): 系统栏 insets 控制器。
- `contentView` (getter, View): 当前内容 View。
- `initialStatusBar` (getter, protected): 初始状态栏配置，`null` 表示未设置。
- `layoutId` / `layoutXml` / `layoutXmlFile` (getter, protected): 布局资源 id、布局 XML 字符串、布局 XML 文件路径；`null` 表示不使用。
- `onContentViewSet(contentView)`: 内容 View 设置后的回调。
- `onCreate(savedInstanceState?)`: 生命周期回调；重写时按 Android 惯例先调 `super.onCreate`（推断）。

返回值：构造返回 `Activity`；getter 见签名；两个方法返回 void。
同步：全部同步。

### ActivityClass

```ts
type ActivityClass<T extends Activity> = new () => T;
```

Activity 构造器类型，供 `setMainActivity` / `startActivity` 使用。

### activityLifecycle

```ts
const activityLifecycle: ActivityLifecycle;
```

Activity 生命周期事件入口（全局单例）。

### ActivityLifecycle

```ts
interface ActivityLifecycle {
  on(event: "activity_created",
     listener: (activity: Activity, savedInstanceState?: any) => void): ActivityLifecycle;
  on(event: "activity_started" | "activity_resumed" | "activity_paused"
            | "activity_stopped" | "activity_destroyed",
     listener: (activity: Activity) => void): ActivityLifecycle;
  on(event: "activity_save_instance_state",
     listener: (activity: Activity, outState: Bundle) => void): ActivityLifecycle;
  on(event: "all_activities_destroyed", listener: () => void): ActivityLifecycle;
}
```

8 个事件的重载合集；`on` 返回自身，可链式注册。

- `event`: `activity_created`、`activity_started`、`activity_resumed`、`activity_paused`、`activity_stopped`、`activity_save_instance_state`、`activity_destroyed`、`all_activities_destroyed`。
- `listener`: `activity_created` 带 `savedInstanceState`，`activity_save_instance_state` 带 `outState: Bundle`，`all_activities_destroyed` 无参，其余只带 `activity`。

返回值：`ActivityLifecycle` 自身。
同步：注册同步，回调由生命周期触发。

### setMainActivity

```ts
setMainActivity<T extends Activity>(activityClass: ActivityClass<T>): void
```

设置主 Activity，即脚本启动时展示的 Activity（推断）。参数 `activityClass` 为 Activity 构造器。
返回值：void。
同步：同步。

### startActivity

```ts
startActivity<T extends Activity>(activityClass: ActivityClass<T>, options?: IntentOptions): void
```

启动一个 Activity；`options` 是 app 模块的 `IntentOptions`（构建 Intent，字段见 app.md）。
返回值：void，不是 Promise。
同步：同步。

### StatusBarConfig

```ts
interface StatusBarConfig {
  readonly color: string | number | Color;
  readonly light?: boolean;
}
```

状态栏配置：`color` 为颜色（字符串 / 颜色 int / `color.Color`）；`light` 可选，推断控制浅色图标模式（文档无说明）。

## ui_res（ui/res）

### imageLoader / ImageLoader

```ts
const imageLoader: ImageLoader;

interface ImageLoader {
  cancel(view: View): void;
  clearDiskCache(): void;
  clearMemoryCache(): void;
  loadImageBitmap(view: View, uri: String): Promise<Bitmap>;
  loadImageDrawable(view: View, uri: String): Promise<Drawable>;
  loadImageInto(imageView: ImageView, uri: String): Promise<void>;
  loadImageIntoBackground(view: View, uri: String): Promise<void>;
}
```

`imageLoader` 是全局图片加载器单例；`view` 为关联的 View（用于取消与生命周期绑定，推断），`imageView` 为目标 ImageView，`uri` 为图片地址。

| 方法 | 返回 | 说明 |
| --- | --- | --- |
| `cancel(view)` | void | 取消该 View 上未完成的加载（推断）。 |
| `clearDiskCache()` | void | 清磁盘缓存。 |
| `clearMemoryCache()` | void | 清内存缓存。 |
| `loadImageBitmap(view, uri)` | Promise\<Bitmap\> | 加载为 Bitmap。 |
| `loadImageDrawable(view, uri)` | Promise\<Drawable\> | 加载为 Drawable。 |
| `loadImageInto(imageView, uri)` | Promise\<void\> | 加载并设置到 ImageView（推断：作为图像源）。 |
| `loadImageIntoBackground(view, uri)` | Promise\<void\> | 加载并设为 View 背景（推断）。 |

同步/异步：`cancel`、`clearDiskCache`、`clearMemoryCache` 同步；4 个 `loadImage*` 返回 `Promise`，无 Sync 变体。

### loadAndroidResources

```ts
loadAndroidResources(): Promise<void>
```

文档无说明（推断：加载 Android 资源表，使 `R.*` 与布局资源可用）。
返回值：`Promise<void>`。

## ui_util（ui/util）

### isUiThread

```ts
isUiThread(): boolean
```

判断当前线程是否是 UI 线程。
返回值：`boolean`，是否是 UI 线程。
同步：同步返回。

## 转导出清单（`require("ui")` 可直接访问）

`ui` 聚合模块转导出 30 个符号，按来源分组；本文档覆盖前 5 组共 25 个，`ui/web` 的 5 个属另一份文档：

- **ui/layout**：`R`、`Resource`、`Resources`、`defaultThemeContext`、`inflateXml`
- **ui/view**：`Widget`、`WidgetClass`、`WidgetAttributes`、`AttributeValue`、`JsView`、`JsViewExt`、`ViewBinding`、`Extras`、`ViewEvent`
- **ui/activity**：`Activity`、`ActivityClass`、`ActivityLifecycle`、`activityLifecycle`、`StatusBarConfig`、`setMainActivity`、`startActivity`
- **ui/res**：`ImageLoader`、`imageLoader`、`loadAndroidResources`
- **ui/util**：`isUiThread`
- ui/web（见 webview.md）：`IPCEvent`、`InvokeEvent`、`InvokeRequestHandler`、`JavaScriptBridge`、`JsWebView`

`ui` 模块另有两个自有尺寸常量（不属于上面的转导出）：`MATCH_PARENT` = `-1`（填满父布局/窗口）、`WRAP_CONTENT` = `-2`（自适应大小）；`Point{x,y}`、`Size{width,height}` 也是 `ui` 根模块自带的接口。

因此所需符号可以直接从 `ui` 解构：

```js
"nodejs ui";
const { inflateXml, R, defaultThemeContext, imageLoader, isUiThread } = require("ui");
```

## 约定与陷阱

- **`"nodejs ui"` 与 `"nodejs ui-thread"`**：`ui` 用于启动时展示一个 Activity（做界面）；`ui-thread` 不展示新页面，但代码跑在 UI 线程，常用于无界面的悬浮窗。默认 `"nodejs"` 在非 UI 线程，此时操作 UI 元素可用 `view.setText.invoke(view, ["hello"], "ui")` 切线程（来源：v9 入门文档，非本组 API 页）。
- **同名 `startActivity`**：`ui/activity` 的 `startActivity(activityClass, options?)` 返回 `void`；app 模块的 `startActivity(target)` 返回 `Promise<void>`，不要混用。
- **`Activity` 的布局声明点是 protected**：`layoutId`/`layoutXml`/`layoutXmlFile` 只能在子类里 `get` 覆盖，不能从实例上读。
- **`inflateXml` 参数说明有笔误**：原文把 parent 的两种行为都写成 `attachToRoot` 为 false；按 Android inflate 语义应为 true → 挂到 parent，false → 只为生成 LayoutParams。
- **`attr()` 的 setter 类型缺失**：文档只写 `value: null`，按 getter 推断实际可写字符串，未验证；写入后是否需要 `requestLayout()` 文档未提及。
- **`Widget.render` 是抽象方法**：必须由子类实现并返回原生 View；`view` getter 在 render 之前无意义（推断）。
- **`R.*` 需要 Context 配合**：`R` 只给资源 id，取 Drawable/View 要自己拿 Context（示例用 `$autojs.androidContext`，或用 `defaultThemeContext()`）。
- **`loadAndroidResources()` 先于 `inflateXml`**：需要用到应用自身资源表时先 `await` 它（推断，文档无说明）。
