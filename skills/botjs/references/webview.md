# Bot.js Pro 9 WebView API（ui/web）

> 覆盖 `ui/web` 模块（TypeDoc 命名 `ui_web`）及全部接口：`JsWebView`、`JavaScriptBridge`、`IPCEvent`、`InvokeEvent`，以及类型别名 `InvokeRequestHandler`。
> 需要 `"nodejs";`；在页面中执行脚本、与页面双向通信都通过 `JsWebView.jsBridge`。这些页面没有列出工厂函数或用法示例，WebView 实例的获取方式原文未说明。
> `JsWebView` 继承 Android `WebView`：页面加载沿用父类方法（`loadUrl` / `loadData` 等），原文未列出（推断）。

## ui/web — 模块

模块本身只导出一个类型别名；4 个接口与别名经 `ui` 模块再导出，均为类型声明，不是可直接调用的函数。

### InvokeRequestHandler
```ts
type InvokeRequestHandler = (event: InvokeEvent, ...args: any) => any | Promise<any>
```
`JavaScriptBridge.handle` 的处理函数类型：首参为 `InvokeEvent`，其余为透传参数，可返回任意值或 Promise。

### JsWebView
```ts
interface JsWebView extends WebView {          // 同时具备 Node.js EventEmitter 能力
  readonly jsBridge: JavaScriptBridge
  addListener(event: string | symbol, listener: (...args: any[]) => void): JsWebView
  emit(event: string | symbol, ...args: any[]): boolean
  eventNames(): (string | symbol)[]
  getMaxListeners(): number
  listenerCount(event: string | symbol): number
  listeners(event: string | symbol): Function[]
  off(event: string | symbol, listener: (...args: any[]) => void): JsWebView
  on(event: string | symbol, listener: (...args: any[]) => void): JsWebView
  once(event: string | symbol, listener: (...args: any[]) => void): JsWebView
  prependListener(event: string | symbol, listener: (...args: any[]) => void): JsWebView
  prependOnceListener(event: string | symbol, listener: (...args: any[]) => void): JsWebView
  rawListeners(event: string | symbol): Function[]
  removeAllListeners(event?: string | symbol): JsWebView
  removeListener(event: string | symbol, listener: (...args: any[]) => void): JsWebView
  setMaxListeners(n: number): JsWebView
}
```
- `jsBridge`（只读，JavaScriptBridge）：该 WebView 的 JS 桥，执行脚本与 IPC 的入口。
- 其余方法为 Node.js `EventEmitter` 标准 API（`on` / `off` / `once` / `emit` 等），均同步返回自身以支持链式调用；原文未列出可监听的事件名。
- 页面加载：用父类 `WebView` 的 `loadUrl(url)`、`loadData(data, mimeType, encoding)`、`reload()`、`goBack()`、`goForward()` 等（推断，原文未列出），之后通过 `jsBridge` 注入或调用。

### JavaScriptBridge
```ts
interface JavaScriptBridge {
  eval(code: string): Promise<any>
  handle(action: string, handler: InvokeRequestHandler): JavaScriptBridge
  invoke(channel: string, ...args: any): Promise<any>
  on(event: string, listener: (event: IPCEvent, ...args: any) => void): JavaScriptBridge
  send(event: string, ...args: any): void
}
```
#### eval
```ts
eval(code: string): Promise<any>
```
在页面中执行 JavaScript 并返回结果。
- `code` (string): 要执行的脚本。
返回 `Promise<any>`：执行结果；异步。
#### handle
```ts
handle(action: string, handler: InvokeRequestHandler): JavaScriptBridge
```
为 `action` 注册处理函数，处理函数收到 `InvokeEvent`（含 `channel` 与 `arguments`）。
- `action` (string): 动作名（原文标注 `undefined`，按语义推断为 `string`）。
- `handler` (InvokeRequestHandler): 处理函数。
返回 `JavaScriptBridge`（自身）；同步。
#### invoke
```ts
invoke(channel: string, ...args: any): Promise<any>
```
按 `channel` 发起调用并等待结果（推断）。
- `channel` (string): 通道名。
- `...args` (any): 透传参数。
返回 `Promise<any>`：调用结果；异步。
#### on
```ts
on(event: string, listener: (event: IPCEvent, ...args: any) => void): JavaScriptBridge
```
监听 IPC 事件，回调首参为 `IPCEvent`（含 `name`）。
- `event` (string): 事件名。
- `listener` (`(event: IPCEvent, ...args: any) => void`): 回调。
返回 `JavaScriptBridge`（自身）；同步。
#### send
```ts
send(event: string, ...args: any): void
```
发送 IPC 事件，不等待结果（推断）。
- `event` (string): 事件名。
- `...args` (any): 透传参数。
返回 `void`；同步。

### IPCEvent
```ts
interface IPCEvent {
  readonly name: string   // 事件名
}
```
`JavaScriptBridge.on` 回调的首参。

### InvokeEvent
```ts
interface InvokeEvent {
  readonly arguments: any[]   // 调用参数数组
  readonly channel: string    // 通道名
}
```
`InvokeRequestHandler` / `handle` 处理函数收到的请求事件。

### 调用关系（推断）

- 脚本 → 页面：`jsBridge.eval(code)` 执行脚本；`jsBridge.invoke(channel, ...args)` 等待页面返回。
- 页面 → 脚本：`jsBridge.handle(action, handler)` 注册处理函数；`jsBridge.on(event, listener)` 监听事件。
- 事件：`send` 发出、`on` 接收；原文未给出页面侧 API 名与方向细节，以上按签名推断。
