# 执行引擎、脚本管理与全局对象

覆盖第二代（Node.js/V8）API 的 `engines`、`rhino`、`work_manager`、`lang`、`globals`、`plugins` 与插件开发说明。
脚本首行写 `"nodejs";` 才启用第二代 API；模块用 CommonJS `require` 导入，`$autojs`/`$java` 是全局变量。
异步 API 返回 Promise，带同步变体的以 `Sync` 结尾（本文件仅 `$java.createSync`）；`require("rhino").install()` 后才可直接使用 `java.*`/`android.*`。

```js
"nodejs";
const engines = require("engines");
const work_manager = require("work_manager");
const plugins = require("plugins");
require("rhino").install();
```

## engines — 脚本执行与引擎控制

提供自身引擎/运行参数/配置的读取，以及其他引擎的获取、启动、控制与引擎间通信。每次 `execScriptFile` 都是独立上下文，变量不共享；跨脚本只能用事件、广播与 `execArgv`。

### execScriptFile(file, config?)

```ts
function execScriptFile(file: string, config?: ExecutionConfig): ScriptExecution;
```
启动新引擎执行脚本或项目；同步返回 `ScriptExecution`，脚本执行本身异步。用它监听执行事件，或 `await execution.engine()` 取引擎后再通信/停止。

- `file` (string): 脚本或项目路径
- `config` (ExecutionConfig, 可选): 运行配置；`arguments` 可在子脚本的 `execArgv` 取到
- 返回 `ScriptExecution`，用于取引擎状态、通信、控制

```js
const execution = engines.execScriptFile("/sdcard/脚本/child.js");
execution.on("exception", (execution, e) => console.error(e));
execution.engine().then((engine) => engine.emit("ping", { n: 1 }));
```

### getRunningEngines()

```ts
function getRunningEngines(): ScriptEngine[];
```
获取当前正在运行的所有引擎，同步返回 `ScriptEngine[]`。

### myEngine()

```ts
function myEngine(): SelfScriptEngine;
```
取当前脚本自身的引擎，同步返回。`myEngine().execArgv` 读取启动参数，定时/意图任务触发时为 `{intent: ...}`。

### broadcast(event, ...args)

```ts
function broadcast(event: string, ...args: any[]): void;
```
向所有引擎发送同一事件，同步返回 `void`；`event` 为事件名，`...args` 为参数，必须可 JSON 序列化。

### stopAll(options?)

```ts
function stopAll(options?: StopAllOptions): void;
```
停止所有引擎运行，同步返回 `void`。

### StopAllOptions

```ts
interface StopAllOptions { toast?: boolean; }
```
`toast` 控制停止所有引擎时是否显示 Toast，默认 `false`。

### EngineEventTarget

引擎事件接口，形状同 Node.js `EventEmitter`；由 `SelfScriptEngine` 继承，用于在脚本内监听其他引擎 `emit`/`broadcast` 的事件。

```ts
interface EngineEventTarget {
  addListener(event: string, listener: (...args: any[]) => void): EngineEventTarget;
  on(event: string, listener: (...args: any[]) => void): EngineEventTarget;
  once(event: string, listener: (...args: any[]) => void): EngineEventTarget;
  prependListener(event: string, listener: (...args: any[]) => void): EngineEventTarget;
  prependOnceListener(event: string, listener: (...args: any[]) => void): EngineEventTarget;
  off(event: string, listener: (...args: any[]) => void): EngineEventTarget;
  removeListener(event: string, listener: (...args: any[]) => void): EngineEventTarget;
  removeAllListeners(event?: string): EngineEventTarget;
  eventNames(): string[];
  listenerCount(event: string): number;
  listeners(event: string): Function[];
  rawListeners(event: string): Function[];
  getMaxListeners(): number;
  setMaxListeners(n: number): EngineEventTarget;
}
```
`on`/`once`/`off` 等返回自身可链式；`ScriptEngine` 本身只有 `emit`，监听方法只在 `SelfScriptEngine` 上。

### ExecutionConfig / ReadOnlyExecutionConfig

```ts
interface ExecutionConfig {
  arguments?: any;
  path?: string[];
  workingDirectory?: string;
}
interface ReadOnlyExecutionConfig {
  readonly path: String[];
  readonly projectConfig?: any;
  readonly workingDirectory: string;
}
```

- `arguments` (any, 可选): 执行参数，目标引擎可用 `execArgv` 取回，必须可 JSON 序列化
- `path` (string[], 可选): `require()` 的搜索路径，类似 `module.paths`；文档注明暂时对 Node.js 引擎无效
- `workingDirectory` (string, 可选): 工作目录，默认脚本父目录或项目根目录，决定相对路径
- `ReadOnlyExecutionConfig`: 引擎侧只读视图（`path`/`workingDirectory` 必有，`projectConfig` 素材未说明）

### ScriptEngine / SelfScriptEngine

```ts
interface ScriptEngine {
  readonly id: number;
  readonly source: any;
  readonly sourceFile: string;
  readonly workingDirectory: string;
  readonly executionConfig: ReadOnlyExecutionConfig;
  emit(event: string, ...args: any[]): void;
  forceStop(): void;
  getTag(key: string): any;
}
interface SelfScriptEngine extends ScriptEngine, EngineEventTarget {
  readonly execArgv: any;
}
```

- `id`/`sourceFile`/`source`/`workingDirectory`: 唯一 id、源文件路径、源文件对象、运行目录（项目根或脚本父目录）
- `executionConfig`: 本次运行配置的只读视图
- `emit(event, ...args)`: 向该引擎发事件，参数须可 JSON 化；子脚本用 `myEngine().on(...)` 接收
- `forceStop()`: 强制停止引擎，同步返回；没有单独的 `stop()` 方法
- `getTag(key)`: 取与该引擎及 key 关联的 tag（原文仅英文一句）
- `execArgv`: 启动参数；由其他脚本启动时为传入的 `arguments`，定时/意图任务触发时形如 `{intent: ...}`
- `SelfScriptEngine` 另有 `on`/`once`/`off` 等全部 `EngineEventTarget` 方法

### ScriptExecution

`execScriptFile` 的返回值：记录源文件与执行配置，可监听执行事件、取引擎。

```ts
interface ScriptExecution {
  readonly source: any;
  readonly sourceFile: string;
  get engineOrNull(): null | ScriptEngine;
  get executionConfig(): ReadOnlyExecutionConfig;
  engine(): any;
  on(event: "start" | "success", listener: (execution: ScriptExecution) => void): ScriptExecution;
  on(event: "exception", listener: (execution: ScriptExecution, exception: Throwable) => void): ScriptExecution;
}
```

- `source`/`sourceFile`: 运行的源文件对象与路径；`executionConfig`: 本次运行配置（只读）
- `engineOrNull`: 引擎未就绪时为 `null`；`engine()` 异步取引擎（文档标注返回 `any`）
- 事件 `start`（线程与引擎已建好）、`success`（执行成功）、`exception`（未捕获异常，第二参数 `Throwable`）
- 素材只列这三类事件；接口说明提到的“停止运行事件”没有独立条目，勿臆造事件名
- 监听注册同步、执行异步；无 `Sync` 变体

## rhino — Rhino 兼容的 Java 互操作

提供兼容 Rhino 引擎的 Java 交互 API（导入包/类），但不提供可用的 `JavaAdapter`；需要动态继承 Java 类时改用 `$java.defineClass`。

### install(scope?)

```ts
function install(scope?: any = global): void;
```
在作用域中安装 Rhino 风格的变量与函数：`Packages`，`java`/`javax`/`org`/`com`/`edu`/`net`/`android` 等包，以及 `JavaAdapter`（当前版本不支持，使用会抛异常）。不支持 `importClass`/`importPackage`，请用赋值语句代替；同步返回 `void`。

- `scope` (any, 可选): 作用域，默认全局 `global`
- 返回 `void`

```js
require("rhino").install();
const StringBuilder = java.lang.StringBuilder;
console.log(new StringBuilder().append("Hello").toString());
```

### Packages

```ts
const Packages: JavaPackages = rhino.packages;
```
访问 Java 包/类，如 `Packages.java`、`Packages.kotlin`；不调用 `install()` 也可用 `require("rhino").Packages`，例如 `Packages.okhttp3.OkHttpClient`。

## work_manager — 定时任务与意图任务

在指定时间、广播事件或外部处理文件时自动运行脚本；打包后的脚本同样可用。系统限制下不保证准时，建议加白名单/允许自启动，并先用 `power_manager.isIgnoringBatteryOptimizations()` 判断，未忽略时调用 `power_manager.requestIgnoreBatteryOptimizations()`。

### 类型别名

```ts
type DateTime = number | string | Date;
type DaysOfWeek = "Sunday" | "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "一" | "二" | "三" | "四" | "五" | "六" | "日";
type TaskType = "TimedTask" | "IntentTask";
```
`DateTime` 支持毫秒时间戳、标准时间字符串或 `Date`；`DaysOfWeek` 星期名中英文均可；`TaskType` 为任务类型名。

### addDailyTask(task) / addOneTimeTask(task)

```ts
function addDailyTask(task: TimedTaskConfig): Promise<Task>;
function addOneTimeTask(task: TimedTaskConfig): Promise<Task>;
```
每日任务只取 `time` 的时分、忽略年月日（例 `new Date(0, 0, 0, 13, 14, 0)`）；一次性任务执行后自动从定时任务中删除。均异步返回 `Promise<Task>`，无 `Sync` 变体。

- `task` (TimedTaskConfig): `{ path, time }`

### addWeeklyTask(task)

```ts
function addWeeklyTask(task: WeeklyTaskConfig): Promise<Task>;
```
按星期运行：`time` 只取时分，`daysOfWeek` 指定星期几，异步返回 `Promise<Task>`。

- `task` (WeeklyTaskConfig): 例 `{ path, time: 1624252440000, daysOfWeek: ["Monday", "Tuesday"] }`
- `WeeklyTaskConfig` 素材未单列，按签名与示例视为 `TimedTaskConfig & { daysOfWeek: DaysOfWeek[] }`（推断）

### addBroadcastIntentTask(task) / addActivityIntentTask(task) / addIntentTask(task)

```ts
function addBroadcastIntentTask(task: IntentTaskConfig): Promise<Task>;
function addActivityIntentTask(task: IntentTaskConfig): Promise<Task>;
function addIntentTask(task: IntentTaskConfig): Promise<Task>;
```
广播任务在指定 `action` 发生时运行；活动任务在外部应用打开/分享文件或文本时运行（`action` 如 `android.intent.action.VIEW`、`android.intent.action.SEND`，`dataType` 按 MIME 过滤，如 `*/*`、`application/vnd.android.package-archive`、`text/plain`、`video/*`、`image/*`）。通用 `addIntentTask` 用 `task.type`（`"broadcast_intent_task"`/`"activity_intent_task"`）区分，推荐用两个专用函数。均返回 `Promise<Task>`。

- `task` (IntentTaskConfig): 任务配置

常见 Action：`org.autojs.autojs.action.startup`（Bot.js 启动）、`Intent.ACTION_BOOT_COMPLETED`（开机）、`Intent.ACTION_SCREEN_OFF` / `Intent.ACTION_SCREEN_ON`（熄屏/亮屏）、`Intent.ACTION_USER_PRESENT`（解锁）、`Intent.ACTION_BATTERY_CHANGED`（电量）、`Intent.ACTION_POWER_CONNECTED` / `Intent.ACTION_POWER_DISCONNECTED`（电源）、`ConnectivityManager.CONNECTIVITY_ACTION`（网络）、`Intent.ACTION_PACKAGE_ADDED` / `Intent.ACTION_PACKAGE_REMOVED` / `Intent.ACTION_PACKAGE_REPLACED`（安装/卸载/更新）、`Intent.ACTION_HEADSET_PLUG`、`Intent.ACTION_CONFIGURATION_CHANGED`、`Intent.ACTION_TIME_TICK`（每分钟）。

### queryTimedTasks(query?) / queryIntentTasks(query?)

```ts
function queryTimedTasks(query?: TimedTaskQuery): Promise<Task[]>;
function queryIntentTasks(query?: IntentTaskQuery): Promise<Task[]>;
```
按脚本路径（意图任务还可按 `action`）查询，省略参数则查全部；异步返回 `Promise<Task[]>`。

### getTimedTask(id) / getIntentTask(id)

```ts
function getTimedTask(id: number): Promise<Task | null>;
function getIntentTask(id: number): Promise<Task | null>;
```
按 `Task.id` 取任务，找不到时 resolve `null`；异步。

### removeTimedTask(id) / removeIntentTask(id)

```ts
function removeTimedTask(id: number): Promise<boolean>;
function removeIntentTask(id: number): Promise<boolean>;
```
按 `Task.id` 删除任务，不存在时 resolve `false`，否则 `true`；异步。

### TaskConfig / TimedTaskConfig / IntentTaskConfig

```ts
interface TaskConfig {
  readonly path: string;
}
interface TimedTaskConfig extends TaskConfig {
  readonly time: DateTime;
}
interface IntentTaskConfig extends TaskConfig {
  readonly action: string;
  readonly dataType?: string;
  readonly local?: boolean;
  readonly type?: "broadcast_intent_task" | "activity_intent_task";
}
```

- `path`: 脚本绝对路径；`time`: 执行时间（周期任务只取对应部分）
- `action`: 意图 action；`dataType`: 活动任务的 MIME 过滤；`local` 素材未说明；`type` 指定广播/活动类型
- 任务对象 `Task` 未单列接口，`Task.id` 供 get/remove 使用，`add*` 返回该对象

### TimedTaskQuery / IntentTaskQuery

```ts
interface TimedTaskQuery { path?: string; }
interface IntentTaskQuery { action?: string; path?: string; }
```
`path` 为脚本文件路径，`action` 为任务 action，均可省略。

### 任务触发时的上下文

任务脚本用 `myEngine().execArgv.intent` 取触发 Intent（不存在则退出）；广播任务用 Intent extras 取参数，活动任务可用 `intent.getUri()` 配合 `app` 模块的 `getPathFromUri` 取文件路径。

```js
const { myEngine } = require("engines");
const { android } = require("rhino").Packages;
const intent = myEngine().execArgv.intent;
if (!intent) process.exit();
const BatteryManager = android.os.BatteryManager;
console.log("Battery:", intent.getIntExtra(BatteryManager.EXTRA_LEVEL, -1));
```

## lang — 语言工具

提供延时、Promise 辅助与惰性属性，均从 `require("lang")` 导入。

### delay(timeout)

```ts
function delay(timeout: number): Promise<void>;
```
返回 `timeout` 毫秒后 resolve 的 Promise，不阻塞线程/事件循环（不同于 Pro 8 的 `sleep()`）；`timeout <= 0` 时立即 resolve。

### promise(executor)

```ts
function promise<T>(executor: (resolve: (value: T) => void, reject: (reason?: any) => void) => void): Promise<T>;
```
类似 `new Promise`，但 pending 期间保持引擎不退出；用于 Node.js 感知不到的 Java 异步 API，等 Java 回调返回。`executor` 形状按 Promise 构造器推断（素材签名在 `resolve` 处截断）。

### lazy(target, name, descriptor) / lazyProp(evaluator)

```ts
function lazy(target: any, name: string, __namedParameters?: PropertyDescriptor): any;
function lazyProp<T>(evaluator: () => T): ReadOnlyProperty<T>;
```
`lazy` 是 TypeScript 装饰器（JS 中不可用），装饰 getter 后首次访问求值并缓存；`lazyProp` 返回惰性只读属性，`get()` 时求值（推断：同样缓存）。`target`/`name`/`__namedParameters` 为装饰器参数，`evaluator` 为求值函数；`lazy` 返回 `any`，`lazyProp` 返回 `ReadOnlyProperty<T>`。

### Deferred<T>

```ts
class Deferred<T> {
  constructor(keepRunning?: boolean = true);
  get value(): T | undefined;
  promise(): Promise<T>;
  resolve(value: T): boolean;
  reject(reason?: any): boolean;
}
```
延迟对象，免用 `new Promise`。`value` 在 fulfilled 时为值，pending/rejected 时为 `undefined`；`resolve`/`reject` 在已 settled 时返回 `false`，否则 `true`。`keepRunning` 默认 `true`（素材未说明，按名称推断为 pending 期间保持引擎运行）。方法同步，无 `Sync` 变体。

### TimeoutError / ReadOnlyProperty<T>

```ts
class TimeoutError extends Error {
  constructor(message?: string);
  constructor(message?: string, options?: ErrorOptions);
  cause?: unknown;
  message: string;
  name: string;
  stack?: string;
}
interface ReadOnlyProperty<T> { get(): T; }
```
`TimeoutError` 继承 `Error`，`cause`/`message`/`name`/`stack` 均来自 `Error`，素材无额外说明；`ReadOnlyProperty` 只有 `get()`，返回 `T`（由 `lazyProp` 返回）。

## globals — 全局对象与 Java 交互

`$autojs` 与 `$java` 无需 `require`；`$java` 等价于 `$autojs.java`。这些 API 较原始，建议优先使用封装后的 `java`/`rhino` 模块。

### $autojs（AutoJs）

```ts
interface AutoJs {
  androidContext: Context;
  application: Application;
  isReleaseMode: boolean;
  java: Java;
  properties: ReadonlyMap<string, any>;
  keepRunning(): number;
  cancelKeepRunning(id: number): any;
  requireAutoJsVersion(version: string): any;
}
const $autojs: AutoJs;
```

- `androidContext`/`application`: Android Context 与 Application；`java`: 原始 Java API；`properties`: 只读属性表（素材未说明内容）
- `isReleaseMode`: 是否在打包后的 App 中运行，`false` 表示在 Bot.js Pro 本体
- `keepRunning()`: 保持引擎运行、阻止 Node.js 事件循环退出，返回 id；多处调用须全部取消才释放。`cancelKeepRunning(id)` 取消对应保持
- `requireAutoJsVersion(version)`: 要求最低版本（如 `"Pro 9.1.0-2"`），低于则抛异常；同步

### $java 与 Java

```ts
interface Java {
  findClass(name: string): any;
  findClassOrNull(name: string): any;
  loadDex(dexFile: string): Promise<void>;
  loadJar(jarFile: string): Promise<void>;
  create(constructor: any, args: any[], threadMode?: ThreadMode = "current"): Promise<any>;
  createSync(constructor: any, args: any[], threadMode?: ThreadMode = "current"): any;
  defineClass<C>(jsClass: C, options?: DefineClassOptions): Promise<C>;
  setThreadMode(obj: any, threadMode: ThreadMode): any;
  setDefaultThreadMode(clazz: any, threadMode: ThreadMode): any;
  wrap<T>(obj: T, sync?: Boolean = false): T;
  boxBoolean(value: number): any;
  boxByte(value: number): any;
  boxChar(value: number): any;
  boxDouble(value: number): any;
  boxFloat(value: number): any;
  boxInt(value: number): any;
  boxLong(value: number): any;
  boxShort(value: number): any;
}
const $java: Java;
```
同步方法：`findClass`/`findClassOrNull`、`createSync`、`setThreadMode`/`setDefaultThreadMode`、`wrap`、`box*`。异步（Promise）：`loadDex`/`loadJar`、`create`、`defineClass`。

#### findClass(name) / findClassOrNull(name)

按完整类名加载 Java 类，返回 JS 构造函数（可 `new`、可访问静态方法）；内部类用 `$`，如 `android.app.AlertDialog$Builder`。`findClass` 找不到抛 `ClassNotFoundError`，`findClassOrNull` 返回 `null`；均同步。

#### create(constructor, args, threadMode?) / createSync(...)

在指定线程创建 Java 对象并返回 Promise（UI 对象用 `'ui'`）；`constructor` 不是 Java 类构造函数时抛 `TypeError`，`threadMode` 默认 `'current'`。`createSync` 阻塞等待并直接返回对象，一般不建议使用。

#### defineClass(jsClass, options?)

从 JS 类动态生成 Java 类（dex），可继承 Java 类、覆写方法、实现接口；异步，首次生成有耗时，第二次复用已生成的 dex。默认缓存到当前目录的 `.codecache`，可用 `options.cacheDexFile` 指定。仅实现接口时直接 `new View.OnClickListener({ onClick: () => {} })` 即可。返回 `Promise<C>`。

#### loadDex(dexFile) / loadJar(jarFile)

异步加载 dex/jar，必须 `await`，加载完成前无法访问其中的类；均返回 `Promise<void>`。`loadJar` 内部先转 dex，jar 含当前 Android 环境不支持的指令时会失败，建议先转 dex 再加载。

#### setThreadMode(obj, threadMode) / setDefaultThreadMode(clazz, threadMode)

`setThreadMode` 让该对象后续方法调用切到指定线程，非当前线程时调用返回 Promise（需 `await`）；`setDefaultThreadMode` 只影响该类之后新建的对象，不影响已创建对象。

#### wrap(obj, sync?)

包装 JS 对象/回调，使 Java 调用其函数时切回 JS 所在线程；`sync=true` 时 Java 侧阻塞等待 JS 返回值，默认 `false`，返回类型同入参 `T`。常用于 `setOnClickListener` 等 Java 回调。

#### boxBoolean / boxByte / boxChar / boxDouble / boxFloat / boxInt / boxLong / boxShort

参数均为 `number`，返回 `any`；包装为对应 Java 包装类以消除重载歧义：`boxBoolean`→`Boolean`、`boxByte`→`Byte`、`boxChar`→`Character`（原文写作 `Char`）、`boxDouble`→`Double`、`boxFloat`→`Float`、`boxInt`→`Integer`、`boxLong`→`Long`、`boxShort`→`Short`。

### DefineClassOptions

```ts
interface DefineClassOptions {
  packageName?: string;
  implements?: any[];
  cacheDexFile?: string;
}
```
`packageName` 为生成类的包名（默认空）；`implements` 为要实现的 Java 接口列表（默认空，如 `[View.OnClickListener]`）；`cacheDexFile` 为 dex 缓存路径。

### ThreadMode / JavaClass / JavaObject

```ts
type ThreadMode = "ui" | "current" | "compute" | "io";
type JavaClass = any;
type JavaObject = any;
```
`ui` UI 线程；`io` IO 线程（文件/网络）；`compute` 计算线程；`current` 当前线程。`JavaClass`/`JavaObject` 均为 `any`。

### Console 与 console

```ts
interface Console { setLogFilePath(file: string): void; }
```
`setLogFilePath(file)` 设置所有脚本日志的输出文件，同步返回 `void`；`console` 本身是 Node.js 标准 console，素材只给这一扩展。

### NodeJS / ProcessVersions

```ts
namespace NodeJS {
  interface ProcessVersions { autojspro: string; }
}
```
`process.versions.autojspro` 返回 autojspro 版本字符串；素材只给该扩展属性。

## plugins — 插件加载

加载已安装的插件 APK，返回其 `module.exports` 导出对象；全部异步，无 `Sync` 变体。

### load(packageName)

```ts
function load(packageName: string): Promise<any>;
```
加载插件并返回插件模块 `module.exports` 导出的对象；插件未安装或不存在时抛 `PluginLoadException`。`packageName` 为插件包名（如 `org.autojs.plugin.ffmpeg`），返回 `Promise<any>`。

### unload(packageName)

```ts
function unload(packageName: string): Promise<boolean>;
```
卸载插件并返回是否成功；卸载后继续使用之前的导出对象将导致未定义行为。

### unloadAll()

```ts
function unloadAll(): Promise<void>;
```
卸载所有插件；卸载后继续使用之前的导出对象将导致未定义行为。

## plugins-dev-core — 插件开发

Pro 9 文档此页只说明：**第二代 API 与第一代完全兼容**，插件开发直接参考第一代教程（`v8/api/plugins/dev-core`）。本页没有独立的 API 或签名。
