---
name: botjs
description: Bot.js Pro 9 第二代（Node.js）API 完整参考与实战指南：编写 Android 自动化脚本 —— UI 选择器与控件操作、图像识别与 OpenCV、设备控制、应用启动、悬浮窗、无障碍、WebView、脚本执行、定时任务、数据存储、Shell、HTTP。当用户提到 Bot.js / Bot.js Pro / botjs.org / Auto.js 第二代 API / v9 API / 安卓自动化脚本 / require("ui") 等时使用。
---

# Bot.js Pro 9 —— 第二代 Node.js API

Bot.js Pro 9 是 Android 上的 JavaScript 自动化 App（Auto.js 的官方后继）。第二代 API 跑在 Node.js（V8）引擎上：性能约为 Rhino 的 100 倍、支持 ES2021+、代码加密强度高、可直接用 npm 生态，同时保留 Android/Java 互操作能力。

> ⚠ 第一代（Rhino）API 的全局函数（`$app`、`text()`、`click()`、`waitForText()` 等）在第二代里**不存在**。第二代一切模块必须 `require`，UI 自动化走 `accessibility.select()` + `UiSelector` / `UiObject`。

## 0. 一分钟骨架

```js
"nodejs";                              // ① 文件头：启用 Node.js 引擎

const app = require("app");            // ② 模块必须 require，没有全局变量
const accessibility = require("accessibility");

async function main() {
  await app.launchApp("日历");                                    // 启动应用
  const btn = await accessibility.select({ text: "新建事件" })    // ③ 条件对象
      .timeout(8000)                                              // 最多等 8 秒
      .firstOrNull();                                             // ④ 拿第一个控件
  if (!btn) throw new Error("没找到「新建事件」");
  btn.click();                                                    // ⑤ 点它（同步，返回 boolean）
}

main().catch(console.error);
```

## 1. 文件头指令

| 写法 | 作用 |
| --- | --- |
| `"nodejs";` | 用 Node.js 引擎执行（第二代 API） |
| `"nodejs ui";` | Node.js + 启动时显示界面（Activity） |
| `"ui-thread nodejs";` 或 `"nodejs ui-thread";` | Node.js + 代码跑在 UI 线程（不新开页面，适合悬浮窗） |
| `.node.js` 后缀 | 等效于 `"nodejs";` |
| `.mjs` 后缀 | 同上，并启用 ES Module |

> 标记顺序可交换（`"nodejs ui"` 与 `"ui nodejs"` 等价，官方文档两种写法都出现过）。不写文件头默认仍是 Rhino（第一代 API）。

## 2. 模块系统

- **内置 API**：`const app = require("app")`；解构 `const { UiSelector } = require("ui_selector")`。
- **Node 内置**：`fs`、`path`、`http`、`https`、`worker_threads` 等直接 require。
- **npm 包**：项目里 `npm i --no-bin-links <包名>`（Android 存储不支持符号链接，必须加）；全局工具 `npm i -g typescript`（全局**不能**加 `--no-bin-links`）。不要升级内置 npm。
- 全部模块的清单见 `references/api-index.md`（41 个模块页 / 20 个类 / 89 个接口 / 5 个枚举）。

## 3. 异步约定

- 返回 `Promise` 的 API 必须 `await`，否则不会执行（最常见的"代码没反应"原因）。
- `xxxSync` 是同步版：简单脚本可用，跑自动化流程时少用（阻塞事件循环）。
- `xxxOrNull` / `xxxSafe`：找不到/失败时返回 `null` 而不抛异常，适合探测。
- 没有 `threads` 模块：单线程事件循环。CPU 密集任务用 Node 的 `worker_threads`，但子线程**不能**访问 `$autojs` 等 Pro 9 API。

## 4. Java / Android 互操作

两种方式（见 `references/engines.md`）：

```js
"nodejs";
// 方式一：$autojs.java 原始接口
const $java = $autojs.java;
const StringBuilder = $java.findClass("java.lang.StringBuilder");
const sb = new StringBuilder();
sb.append("Hello");

// 方式二：rhino.install() 之后直接写 java.* / android.*
require("rhino").install();
const Base64 = android.util.Base64;
```

- 耗时 Java 调用可指定线程：`BitmapFactory.decodeFile.invoke(null, [file], "io")`（`"io"` / `"ui"` / `"main"`）。
- 非 UI 线程里临时操作 UI 元素同理：`view.setText.invoke(view, ["hello"], "ui")`。
- 暂不支持 `importClass` / `importPackage` / `JavaAdapter`。

## 5. 核心 API 地图

| 目标 | 入口模块 | 参考 |
| --- | --- | --- |
| 控件选择、点击、滑动、输入 | `accessibility.select()` + `ui_selector` / `ui_object` | `references/ui-automation.md` |
| 界面 / 布局 / Activity / Widget | `ui`、`ui_layout`、`ui_view`、`ui_activity`、`ui_res`、`ui_util` | `references/ui-layout.md` |
| 对话框、悬浮窗、Toast | `dialogs`、`floating_window`、`toast` | `references/ui-dialogs.md` |
| 无障碍服务、坐标级手势、事件监听 | `accessibility` | `references/accessibility.md` |
| WebView 与 JS 桥 | `ui_web` | `references/webview.md` |
| 截图、找图、找色、OpenCV | `image`、`opencv`、`color` | `references/image.md` |
| 设备信息、亮度音量、传感器、通知、剪贴板、设置 | `device`、`sensors`、`power_manager`、`notification`、`clip_manager`、`settings` | `references/device.md` |
| 启动应用、Intent、广播、媒体播放 | `app`、`media`、`media_projection` | `references/app.md` |
| 执行/停止脚本、定时任务、$autojs、Java 互操作 | `engines`、`work_manager`、`rhino`、`globals` | `references/engines.md` |
| Shell 命令、HTTP 请求 | `shell`、`axios` | `references/io.md` |
| 本地存储、压缩解压、插件 | `datastore`、`zip`、`plugin-*` | `references/data.md` |
| 项目配置、VS Code 调试、打包、加密 | — | `references/getting-started.md`、`references/packaging.md` |

## 6. 常用配方

### 6.1 按文本/ID/类名找控件并操作

```js
"nodejs";
const accessibility = require("accessibility");

// 条件对象：键 = UiObject 属性名（text / id / className / desc / clickable ...）
const sel = accessibility.select({
  className: "android.widget.Button",
  text: "登录",
});

const btn = await sel.firstOrNull();   // 找不到返回 null，不抛错
if (btn) btn.click();

const all = await accessibility.select({ text: /同意/ }).all(); // 正则匹配，拿全部
for (const item of all) console.log(item.text, item.boundsInScreen.centerX);
```

选择器方法：`.timeout(ms)`、`.maxRetries(n)`、`.atLeast(n)` / `.atMost(n)`、`.first()` / `.firstOrNull()`、`.last()`、`.takeAt(i)`、`.all()`、`.where()`、`.from()`。
`UiObject` 全部同步：属性 `text`/`desc`/`id`/`className`/`boundsInScreen`/`clickable`/`checkable`/`scrollable`…；动作 `click()`/`longClick()`/`setText()`/`scrollForward()`/`paste()`/`expand()`/`collapse()`/`select()` 等，返回 `boolean` 表示是否成功。

### 6.2 坐标手势（无障碍服务）

```js
"nodejs";
const accessibility = require("accessibility");

await accessibility.click(540, 1200);              // 点坐标
await accessibility.swipe(540, 1600, 540, 600, 300); // 滑动，300ms
await accessibility.press(540, 1200, 1000);        // 长按 1 秒
await accessibility.clickText("确定");              // 按屏幕文本点
await accessibility.setText("hello");              // 给第 0 个输入框赋值
```

### 6.3 启动应用 / Intent / 打开链接

```js
"nodejs";
const app = require("app");

const ok = app.launchApp("日历");   // 同步，按应用名启动；找不到返回 false（同名多应用随机启动）
if (!ok) throw new Error("设备上没有「日历」这个应用");

app.openUrl("https://example.com");                                  // 同步，用浏览器打开
app.startActivity({ action: "SEND", type: "text/plain", data: "file:///sdcard/1.txt" });
// startActivity / sendBroadcast 都是 Promise；也支持 "console" / "settings" 快捷目标
```

`app` 常用同步函数：`launchApp`、`openUrl`、`openAppSettings`、`editFile`、`getAppName`、`getApkInfo`、`makeIntent`、`parseUri`；异步的有 `startActivity`、`sendBroadcast`、`sendEmail`。完整清单见 `references/app.md`。

### 6.4 截图与找图

```js
"nodejs";
const { requestScreenCapture } = require("media_projection"); // 官方示例里的截图入口
const { readImage, findImage } = require("image");
const accessibility = require("accessibility");

async function main() {
  const capturer = await requestScreenCapture();
  const template = await readImage("./template.png");   // 支持相对路径
  const screen = await capturer.nextImage();            // Image
  const pos = await findImage(screen, template);        // Point2 | null
  if (pos) await accessibility.click(pos.x, pos.y);
}
main();
```

- 另一种截图：`const img = await accessibility.takeScreenshot();`（返回 `Image`）。
- 找色：`findColor(img, color, options)` / `findMultiColors(...)`；模板匹配：`matchTemplate(img, tpl, options)` 返回 `Match[]`。
- 同步版：`readImageSync`、`findImageSync`、`writeImageSync`；`findColor` / `matchTemplate` 的 `options` 必填。
- 完整 API、`Color` / `HSLColor` / `HSVColor`、`@autojs/opencv` 见 `references/image.md`。

### 6.5 悬浮窗

```js
"nodejs ui-thread";   // UI 线程 + 不显示 Activity；只显示界面时用 "nodejs ui"
const { createWindow, canDrawOverlays, manageDrawOverlays } = require("floating_window");

if (!canDrawOverlays()) manageDrawOverlays();   // 没权限就跳系统授权页

const win = createWindow({ initialSize: { width: 320, height: 120 } });
win.setViewFromXml(
  `<vertical bg="#ffffff" padding="12"><text text="Hello" textColor="#000000" textSize="16"/></vertical>`
);
await win.show();

const keep = $autojs.keepRunning();   // 保持引擎存活（返回 id，可 cancelKeepRunning 取消）
```

悬浮窗对象是全同步的（`show()` / `close()` / `setPosition()` / `setSize()` 是 Promise），`enableDrag(view, { keepToEdge })` 可加拖拽贴边。完整字段见 `references/ui-dialogs.md`。

### 6.6 执行脚本与定时任务

```js
"nodejs";
const engines = require("engines");
const work_manager = require("work_manager");

// 执行另一个脚本（同步返回 ScriptExecution，执行本身是异步的）
const execution = engines.execScriptFile("/sdcard/脚本/child.js");
execution.on("exception", (e) => console.error(e));

// 每天 13:14 跑一次；一次性任务用 addOneTimeTask
await work_manager.addDailyTask({ path: "/sdcard/脚本/daily.js", time: "13:14" });

// 开机时运行（广播意图任务）
await work_manager.addBroadcastIntentTask({
  path: "/sdcard/脚本/boot.js",
  action: "android.intent.action.BOOT_COMPLETED",
});

// engines.stopAll();   // 停止所有脚本
```

- 定时任务受系统省电限制，建议同时申请忽略电池优化：`power_manager.requestIgnoreBatteryOptimizations()`。
- 每个 `execScriptFile` 是独立上下文，变量不共享；跨脚本通信走 `engines.broadcast()` / `emit()` 或 `execArgv`。
- 完整清单见 `references/engines.md`。

## 7. 常见坑

1. **忘写 `"nodejs";`** → 用第一代 Rhino 引擎跑，`require` 直接报错。
2. **忘 `require`**：直接用 `app` / `$app` → `ReferenceError`。
3. **忘 `await`**：Promise 未执行，界面"没反应"。
4. **`first()` vs `firstOrNull()`**：`first()` 找不到的失败行为文档未写（可能抛 `NotFoundError`）；探测场景用 `firstOrNull()`。
5. **`UiObject` 会失效**：界面变化后旧控件对象不可靠，操作前重新查找，用完 `recycle()`。
6. **UI 相关代码不在 UI 线程**：显示界面用 `"nodejs ui"`，悬浮窗用 `"nodejs ui-thread"`。
7. **权限没开**：无障碍服务、截屏、悬浮窗、存储等需要用户在系统里授权；失败往往静默。
8. **`worker_threads` 子线程访问 `$autojs`** → 不可用，只能访问 Node 内置模块。
9. **npm 安装**：项目内必须 `--no-bin-links`；全局安装不能加。
10. **v9 文档仍在完善**：部分页面只有签名、没有说明；本 skill 里凡标 `（推断）` 的内容都需实机验证。

## 8. 参考文件

| 文件 | 内容 |
| --- | --- |
| `references/getting-started.md` | 引擎选择、运行方式、模块系统、项目结构、VS Code 调试、从第一代 API 迁移 |
| `references/packaging.md` | 打包 APK、加密、AI 辅助、FAQ |
| `references/api-index.md` | 41 个模块页 / 20 个类 / 89 个接口 / 5 个枚举的全量索引 |
| `references/ui-automation.md` | `ui_selector` / `ui_object` / 选择器与控件操作 |
| `references/ui-layout.md` | `ui_layout` / `ui_view` / `ui_activity` / `ui_res` / `ui_util` |
| `references/ui-dialogs.md` | `dialogs` / `floating_window` / `toast` |
| `references/accessibility.md` | 无障碍服务、坐标手势、事件监听、截图 |
| `references/webview.md` | `ui_web`（WebView 与 JS 桥） |
| `references/image.md` | `image` / `opencv` / `color` 与图像类 |
| `references/device.md` | `device` / `sensors` / `power_manager` / `notification` / `clip_manager` / `settings` |
| `references/app.md` | `app` / `media` / `media_projection` |
| `references/engines.md` | `engines` / `rhino` / `work_manager` / `globals` / `lang` / `plugins` |
| `references/io.md` | `shell` / `axios` |
| `references/data.md` | `datastore` / `zip` / `plugin-*` |

官方文档：https://docs.botjs.org/v9/ ｜ 指南：https://docs.botjs.org/guide/ ｜ 第一代 API（v8）：https://docs.botjs.org/v8/
