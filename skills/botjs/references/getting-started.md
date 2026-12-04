# Bot.js Pro 9 入门：双引擎、模块与项目

> 适用范围：第一次接触 Bot.js Pro 9，要在 Rhino 第一代 API 与 Node.js 第二代 API 之间选型；要确认脚本头怎么写、模块怎么 require、npm 怎么装、Java 怎么调、项目怎么组织、VS Code 怎么调试，以及从第一代 API 迁移时哪些东西换了名字。
>
> 内容来自官方指南页与 Pro 9「阅读须知」「迁移」两页；模块级函数签名请查 TypeDoc 模块页（阅读方法见 §6）。打包、加密与运行期故障见 [packaging.md](./packaging.md)。

## 1. Bot.js Pro 9 是什么

Bot.js Pro 是 Android 上基于 JavaScript 的代码开发平台，面向小应用开发与编程学习：用 JavaScript 和 Node.js 写一个小应用。

- **能打包分发**：可由 JavaScript 项目生成独立分发的 apk 包。
- **界面三条路**：沿用 Web 知识写界面；用 Bot.js 提供的控件写简单界面；用原生控件写界面。
- **能连通生态、有开发工具**：可安装 npm 包、加载 dex/jar/动态库，连接 Android 与 Node.js 生态（官方示例含游戏、http 服务器）；多 Tab 编辑器、调试器、LSP 智能补全，也可用 VS Code 编写和运行。

Pro 9 相对旧版的关键变化：Node.js 16.x 引擎（V8）性能为原引擎 100 倍以上、支持 ES2021；npm 生态约 200 万个包；插件打包时可合并进 apk、无需单独安装；Node.js 引擎的加密目前未被还原；VS Code 远程单步调试与自动补全（9.3 起进一步优化文件同步与手机文件管理）；打包可自定义签名、CPU 架构、启动图、权限；官方支持用 Web（含 React/Vue）写界面。

### 1.1 不能做什么

- 不可用于游戏外挂、读写内存、黑灰产等违法违规行为。
- 官方永久不提供读写其他程序内存、抓取或修改其他应用网络数据的功能。
- 不用于法律法规、部门条例、法院判决判例禁止的其他情形。

### 1.2 环境与前提

- 客户端需 Android 7.0 以上（含模拟器）；因加固，**装了 XP 框架的设备无法启动**。
- 脚本语言是 JavaScript，先补 JS 基础（Web 前端、Node.js 后端、桌面端通用）。
- **应用内自带示例非常重要**：初读文档时结合示例逐个运行，对理解功能（包括暂无文档的功能）非常关键。

## 2. 双引擎：Rhino 与 Node.js

### 2.1 引擎对照

| 维度 | Rhino 1.7.14 | Node.js 16.x（V8） |
| --- | --- | --- |
| API 名称 | 第一代 API / Rhino API（API v1） | 第二代 API / Node.js API |
| 语言标准 | ES5 + 部分 ES6 | ES2021 以上 |
| 执行性能 | 基准 | 100 倍以上 |
| 模块使用 | 全局变量直接可用（如 `$app`） | 必须 `require()` 导入 |
| 默认引擎 | 是（代码未标识时） | 需显式标识（见 §3） |
| 加密强度 | 普通/Dex/Snapshot，还原难度 1–3 星 | 目前未被还原（5 星） |
| 生态资料 | 社区源码、示例多 | npm 包与 Node.js 文档多 |

### 2.2 优劣与选型

第二代相对第一代的优势：执行性能 100 倍以上；支持 ES2021 以上标准；加密强度高、目前不能被还原；引擎自身 Bug 很少（Rhino 的模块系统与语言实现本身有不少 Bug）；API 设计更标准；可用第三方 npm 包；网络资料多。

第二代相对第一代的劣势：上手门槛高，需要理解 Promise 与异步（新手尤其吃力）；文档阅读较难且仍在完善；Rhino/第一代的社区源码、示例更多，第一代用起来更方便。

满足以下任一条，建议 **Rhino + 第一代 API**（无需配置，代码默认即此引擎）：

- 没有编程基础的新手，且不想深入学习编程；
- 代码能跑就行，不追求可维护性、可读性；
- 不追求最新语言标准，能容忍引擎与 API 设计上不符合标准的地方和 Bug。

满足以下任一条，建议 **Node.js + 第二代 API**（对 Rhino/第一代了解即可）：

- 计算机专业出身或有一定开发经验；想学行业标准和规范，为后续深入或 Android/JavaScript/Web 打基础；
- 有较高的软件安全、加密需求；
- 想用 npm 包，实现比如连接 mysql 等需求；追求更高的 JS 运行性能。

> 选择并非绝对：两代可以混着用，也可以先学一个再看另一个。但**同一个文件不要混用两代 API**——第一代的 `$app`、`sleep`、`log`、`toast` 在第二代都不存在。

## 3. 如何运行第二代 API

### 3.1 启用 Node.js 引擎（二选一）

1. 文件头写 `"nodejs";`
2. 文件名以 `.node.js` 或 `.mjs` 结尾；`.mjs` 会同时启用 ES Module。

```js
"nodejs";
// 打印 nodejs 的版本
console.log(`Node.js版本: ${process.version}`);
```

> ⚠ 用第一代引擎去跑第二代 API 脚本，会报 `Module toast not found` 或 `missing ; before statement`。把文件名改成 `.node.js` 结尾，或在文件前加 `"nodejs";` 即可。

### 3.2 UI 线程标识：`"nodejs ui"` / `"nodejs ui-thread"`

Node.js 引擎默认运行在非 UI 线程，无法操作界面；要用界面就在文件头加 `ui` 标识：

```js
"nodejs ui";
const { isUiThread } = require("ui");
console.log(isUiThread());
```

- **`ui`**：用于显示界面（Activity），比如启动后展示一个 Web 页面供用户操作。
- **`ui-thread`**：不在启动时显示新页面，但代码运行在 UI 线程；一般用于无界面脚本中显示和控制悬浮窗。

> 非 UI 线程偶尔要操作 UI 元素（比如显示对话框），用 §4.5 的线程切换方式：`view.setText.invoke(view, ["hello"], "ui")`。

### 3.3 事件循环、常驻与版本门禁

- Node.js 是「单线程 + 事件循环」；事件循环没有待处理任务时会退出，脚本随之结束（推断：常规 Node.js 语义）。需要常驻的脚本用 `$autojs.keepRunning()`。
- `$autojs.keepRunning()` 阻止事件循环退出并返回一个 id，`$autojs.cancelKeepRunning(id)` 取消；多处调用时全部取消后才真正不再保持运行。
- `$autojs.requireAutoJsVersion("Pro 9.1.0-2")`：当前版本低于指定版本时抛异常。
- `$autojs.isReleaseMode`（`true` = 打包后 app 中运行，`false` = Bot.js Pro 本体）、`$autojs.androidContext` / `$autojs.application`（Android `Context` / `Application`）。

## 4. 模块体系

### 4.1 Node.js 内置模块

Node.js 自带的几十个模块可直接 `require`：`fs`（文件系统，类似 Pro 8 的 files 模块）、`http`/`https`（请求与服务）、`worker_threads`（工作线程，类似 Pro 8 的 threads 模块）、`path`、`crypto`、`util`、`timers` 等，完整清单见 Node.js 16.x 文档。示例：

```js
"nodejs";
const fs = require("fs");
// 使用 readFile 读取文件
fs.readFile('/sdcard/脚本/test.txt', {'encoding': 'utf-8'}, (err, data) => {
    if (err) {
        console.error("读取文件失败:", err);
    } else {
        console.log("读取文件成功:", data);
    }
});
```

### 4.2 Pro 9 内置模块

Pro 9 把部分 Pro 8 模块迁移为第二代 API，作为 Node.js 内置模块的补充，例如 `app`（启动其他应用、获取应用信息、发送广播/邮件）、`ui`（自定义界面、Web 界面）。

> ⚠ **所有模块都必须用 `require()` 导入**，不能像 Pro 8 那样直接用全局变量。不能写 `app` 或 `$app`，必须 `const app = require('app')`；也可按需解构：`const { viewFile } = require('app')`。

同一模块的 API 也可能与 Pro 8 不同：大部分 API 被设计为异步而非同步阻塞；部分全局函数变成模块函数——`setClip()`/`getClip()` 在 Pro 8 是全局函数，在 Pro 9 属于 `clip_manager` 模块。

按官方 Modules 目录，第二代 API 的模块分组如下（用途取自页面标题）：

- **应用与系统**：`app` 应用、`device` 设备、`settings` 设置、`shell` Shell 命令、`power_manager` 电池管理、`sensors` 传感器、`notification` 通知、`work_manager` 定时与任务
- **界面**：`ui` 用户界面、`ui/activity`、`ui/layout`、`ui/res`、`ui/util`、`ui/view`、`ui/web`、`floating_window` 悬浮窗、`dialogs` 对话框、`toast`
- **无障碍与自动化**：`accessibility` 无障碍、`ui_object` 无障碍对象、`ui_selector` 无障碍选择器
- **图像与多媒体**：`image` 图片处理、`@autojs/opencv`、`media` 多媒体、`color` 颜色
- **数据与网络**：`axios` HTTP 请求、`datastore` 本地储存、`zip` 压缩与解压
- **运行时**：`engines` 脚本引擎、`globals` 全局函数与变量、`lang` 语言、`plugins` 插件、`rhino` Java 交互、`clip_manager` 剪贴板

### 4.3 用 npm 安装第三方模块

npm 上的模块绝大部分能在 Pro 9 中使用，但必须先安装、并且装在项目里：

1. 文件管理中点击右下角菜单 → 项目，模板选 Node.js 项目；新建项目页填应用名称、包名（包名须含英文 `.`，如 `com.example`），点确定。
2. 进入项目文件夹，点工具栏的项目图标，打开终端。
3. 执行 `npm i --no-bin-links 模块名`，装完即可在项目代码里 require。

以生成 UUID 的 `uuid` 为例：

```js
"nodejs";
const uuid = require("uuid");
console.log("uuid:", uuid.v4());
```

后续再装其他模块，都在终端里用 `cd` 进入对应项目目录；搜索模块去 npm 官网。

> ⚠ 为什么要加 `--no-bin-links`：很多 npm 模块安装时会往 `node_modules/.bin` 链接可执行脚本，而 Android 内部存储分区（sdcard）的文件系统**不支持符号链接**。副作用是 npm 脚本里常用的命令（`webpack`、`react-scripts`）不能直接调用，只能执行具体 js 路径，如 `node node_modules/webpack/bin/webpack.js`。另一方案是把默认脚本文件夹迁到 app 私有目录（支持符号链接，设置里改为 `~`），但私有目录会在卸载 APP 后被删除。

### 4.4 安装 npm 全局模块

```bash
npm i -g typescript
```

装好后可在终端直接执行 `tsc` 编译 ts 文件。

> ⚠ 不要升级 Pro 9 内置的 npm 版本，否则可能遇到意料之外的问题；**安装全局模块时不能用 `--no-bin-links`**，否则会找不到相应的命令。

### 4.5 调用 Java / Android API

方式一：`$autojs.java`（相当于全局 `$java`），原始接口：

```js
"nodejs";
// 获取 $java 对象，用于和 Java 交互
const $java = $autojs.java;
// 加载 Java/Android 类，创建对象并调用方法
const StringBuilder = $java.findClass('java.lang.StringBuilder');
const sb = new StringBuilder();
sb.append("Hello");
sb.append(2);
console.log(sb.toString());
```

- `findClass(name)`：搜索并加载 Java 类，返回的其实是一个 JS 构造函数（可 `new`，也可访问静态方法）。内部类要用 `$`：`findClass('android.app.AlertDialog$Builder')`。找不到抛 `ClassNotFoundError`，`findClassOrNull` 返回 `null`。
- `loadDex(path)` / `loadJar(path)`：返回 `Promise`，**务必 `await`**；加载未完成时无法访问其中的类。`loadJar` 实际是先把 jar 转成 dex 再加载 dex，jar 里有当前 Android 环境不支持的指令会失败，建议先转 dex。
- `create(clazz, args, threadMode)`：在指定线程创建对象（异步），同步版为 `createSync`。

方式二：`rhino` 模块，提供接近 Pro 8 的 Java 交互写法：

```js
"nodejs";
// 调用 install 后，可以直接 java.*、android.* 等来访问 Java 类
require('rhino').install();

const StringBuilder = java.lang.StringBuilder;
const sb = new StringBuilder();
sb.append(android.util.Base64.decode("YXV0b2pz", 0));
console.log(sb.toString());
```

- `install(scope?)` 默认安装在 global 作用域，装上 `Packages` 以及 `java`、`javax`、`org`、`com`、`edu`、`net`、`android` 等包变量。
- 也可只用包访问器：`const { Packages } = require("rhino");` 之后 `Packages.okhttp3.OkHttpClient`。
- 该模块不提供 `JavaAdapter` 等价能力，用 `$java.defineClass` 实现类似功能。

> ⚠ 不支持 `importClass` / `importPackage`，用赋值语句代替；`JavaAdapter` 当前版本尚不支持，使用时会抛异常。

#### 线程切换（Java 侧）

`ThreadMode` 取值：`"ui"`（UI 线程）、`"io"`（IO 线程，文件读写/网络请求）、`"compute"`（计算线程）、`"current"`（当前线程）。方法级调用写作 `invoke(接收者, 参数数组, 线程模式)`，返回 Promise：

```js
"nodejs";
require('rhino').install();
const path = require('path');
const BitmapFactory = android.graphics.BitmapFactory;
// 当前目录下的 test.png 文件
const file = path.join(__dirname, "./test.png");
async function main() {
    // 解码图片是耗时操作，指定在 io 线程执行
    const bitmap = await BitmapFactory.decodeFile.invoke(null, [file], 'io');
    console.log(bitmap);
    bitmap.recycle();
}
main();
```

- 对象级：`$java.setThreadMode(obj, 'ui')`，设置后该对象的**所有**函数调用都切到指定线程运行，非当前线程时返回 Promise。
- 类级默认：`$java.setDefaultThreadMode(clazz, 'ui')`，只影响之后创建的新对象，对已创建对象无影响。
- 回调跨线程：`$java.wrap(obj, sync?)`，用于 Java 回调不在 JS 线程触发的场景；`sync` 为 `true` 时阻塞等待 JS 线程返回值。

## 5. 线程模型

- Pro 9 的 Node.js 遵循**带事件循环的单线程模型**，因此**不能像 Pro 8 那样用 threads 模块启动新线程**。
- 多数场景不需要线程：`findImage`、`click` 等耗时操作已封装为异步，完全可以并行执行。
- 需要纯 JavaScript 计算逻辑跑在单独线程时用 Node.js 的 `worker_threads`；需要让 Java 异步函数在特定线程执行时用 §4.5 的线程模式（`'io'` / `'compute'` / `'ui'`）。

> ⚠ 两个限制：① `worker_threads` 子线程**无法访问 autojs 相关 API 与模块**（如 `$autojs`），只能访问 Node.js 内置模块和对象；② 它不像 Pro 8 的 threads 子线程那样能共享全部公共/全局变量，需要额外通信。

UI 线程的做法、`ui` 与 `ui-thread` 的区别见 §3.2；脚本常驻（不因事件循环空转而退出）见 §3.3。

## 6. 如何阅读 TypeDoc 模块文档

模块页由代码生成，中文标题 + 英文签名，按下面的套路读就不会觉得晦涩：

1. **目录**：模块页通常分 `接口`、`变量`、`函数`，还有 `类`、`枚举`、`类型别名`、`命名空间`。第一次看文档直接跳过「接口」。
2. **变量**：条目带 `Const` 标记表示常量，赋值会报错（`app.packageName = "xxx"` 会失败）；类型标在名字后面；中文注释可能缺失，只能靠变量名 + 类型推断用途。
3. **函数**：签名形如 `startActivity(target: string | IntentOptionsWithRoot): Promise<void>`。返回 `Promise<T>` 即异步，需要 `await`；不少 API 还提供 `-Sync` 结尾的同步版本（如 `$java.createSync`）。
4. **接口**：先看 `Properties` 栏；带 `Optional` 的是可选属性；想看继承来的全部属性，勾选右上角 `Inherited`，或点进父接口。**函数页**的结构则是：说明 → `示例` → `参数` 表（名称/类型/默认值/描述）→ `返回值` → `参见`。

以 `app.startActivity` 为例：参数类型是 `string | IntentOptionsWithRoot`，字符串用法同 Pro 8 的 `app.startActivity("console")`；`IntentOptionsWithRoot` 继承 `IntentOptions`，后者有 `action`、`data` 等属性，`WithRoot` 再加一个可选的 `root`，于是可以这样调用：

```js
"nodejs";
const app = require("app");
app.startActivity({
    "root": false,
    "action": "android.intent.action.VIEW",
    "data": "https://jsdevhub.com",
});
```

## 7. 项目与资源

项目就是一个包含配置、代码文件、资源文件（图片等）的文件夹。代码变复杂后要拆成多个 JS 互相调用、还要读图片音乐时，就用项目来组织；文件夹里的 `project.json` 描述项目配置，打包时不必重复填写。新建：主页「创建」→「项目」→ 选模板（首次选空项目）→ 设应用名称；新项目至少包含 `main.js`（项目主入口，运行项目时执行）与 `project.json`（名称、包名、打包配置等）。

**所有资源文件、模块文件都要放在项目文件夹下，并用相对路径引用**，这样打包时才会一起进 APK 并正确运行：

```js
// sum.js
function sum(n) {
    let result = 0;
    for (let i = 0; i < n; i++) {
        result += i;
    }
    return result;
}
module.exports = sum;

// main.js —— 用相对路径引用
let sum = require('./sum.js');
console.log(sum(100));
```

资源同理：项目里有 `apple.txt` 时用相对路径读取（原文示例写作第一代 API 的 `$files.read('./apple.txt')`；第二代 API 对应 Node.js 的 `fs` 模块）。打开项目文件夹后，上方工具栏会出现圆规图标——**只有包含 `project.json` 的项目才显示该图标**，点击进入打包页，流程与单文件打包基本一致（见 [packaging.md](./packaging.md) §1）。

## 8. project.json

`project.json` 用于配置主文件、启动图、包名等参数。

| 参数 | 类型 | 默认值 | 含义 |
| --- | --- | --- | --- |
| `androidResources` | Object | `{"resDir":"res","manifest":"AndroidManifest.xml"}` | 安卓原生界面资源 |
| `build` | Object | — | 自动生成的构建信息，无需修改 |
| `assets` | string[] | `[]` | 保留字段，暂时没有作用 |
| `encryptLevel` | number | `0` | 加密级别：0 不加密、1 本地加密、2 在线加密（仅 8.7 以上支持） |
| `icon` | string | `"icons/icon.png"` | 桌面图标 |
| `ignore` | string[] | `["build"]` | 从 VS Code 同步项目时的忽略文件；Pro 9.3 以上由 `.autojs.sync.ignore` 代替 |
| `launchConfig` | Object | — | 启动配置 |
| `main` | string | `"main.js"` | 入口文件 |
| `name` | string | `""` | app 名字 |
| `optimization` | Object | — | 优化配置，打包缩体积 |
| `packageName` | string | `""` | 包名，须符合 Android 包名规范；上传商店时须唯一 |
| `permissionConfig` | Object | `{"manifestPermissions":[],"requestListOnStartup":[]}` | 权限配置 |
| `publish` | Object | — | 发布/上传商店配置 |
| `scripts` | Object | — | 构建等时机自动运行的脚本 |
| `useFeatures` | string[] | `[]` | 特性，目前有 `continuation`（是否使用协程特性） |
| `versionCode` | number | `1` | 版本号 |
| `versionName` | string | `"1.0.0"` | 给用户看的版本名称 |

最小配置实例：

```json
{
    "name": "新建项目",
    "main": "main.js",
    "ignore": ["build"],
    "packageName": "com.example",
    "versionName": "1.0.0",
    "versionCode": 1
}
```

### 8.1 子配置字段

**androidResources**：`resDir`（Android 资源文件夹，默认 `"res"`）、`manifest`（AndroidManifest.xml 路径，默认 `"AndroidManifest.xml"`）。

**build**：自动生成勿改——`build_id`、`build_number`（每次构建自增 1）、`build_time`（13 位时间戳）、`release`（是否打包后项目）。打包软件据此判断是否需解压覆盖安装包文件到数据路径，因此安装后可自动更新本地项目文件。

**launchConfig**：`displaySplash`（默认 `true`；即使设 `false`，打包后首次启动仍显示启动图）、`hideLogs`、`splashIcon`、`splashLayoutXml`（8.5 以上自定义启动图）、`splashText`（默认 `"Powered by Bot.js Pro"`）、`stableMode`。

**permissionConfig**：`manifestPermissions`（打包后声明的权限列表；为 `null` 时默认 122 个自带权限）、`requestListOnStartup`（启动时自动申请的权限，**必须包含在 `manifestPermissions` 内**，否则无法申请）。

**publish**：`maxAutoJsVersion`/`minAutoJsVersion`/`maxProVersion`/`minProVersion`/`minSdkVersion`（默认均为 0）、`category`（默认 `"其他"`）、`details`、`summary`、`permissions`（如 `"root"`，暂时没有作用）、`tags`（商店暂无标签过滤，暂时没有作用）。

**optimization**：`removeOpenCv`（不需要图色模块）、`unusedResources`（不需要内置图标），默认均为 `false`。

### 8.2 ignore 配置（`ignore` 字段 + 3 个独立文件）

`ignore` 字段的规则与 `.gitignore` 相同：

```bash
# / 表示 当前文件所在的目录
# 忽略 public 下的所有目录及文件
/public/
# 不忽略 /public/assets（特例）
!/public/assets
# 忽略具体的文件
index.js
# 忽略所有的 js 文件
*.js
# 忽略 a.js、b.js
[ab].js
```

匹配规则同 Linux 文件匹配：`/` 开头表示目录，`*` 通配多个字符，`?` 通配单个字符，`[]` 是单字符匹配列表，`!` 表示不忽略（跟踪）。

三个独立的 ignore 文件，都放在项目文件夹下：

- `.botjs.source.ignore`：匹配的文件不视为 Bot.js 的 JavaScript 源码，**不参与加密**（典型用途：只在 Web 中加载的 js）。
- `.botjs.build.ignore`：匹配的文件**不参与打包 apk**，最终 apk 中不含这些文件（典型用途：已用 webpack 打成单文件的 `node_modules`）。
- `.botjs.sync.ignore`：匹配的文件在 VS Code 插件运行、同步、保存电脑文件时被忽略。

> ⚠ 文件名在原文中有两种写法：`project.json` 的 `ignore` 字段说明写 `.autojs.sync.ignore`，正文小节标题写 `.botjs.sync.ignore`。以项目里实际存在的文件为准。

### 8.3 scripts 构建钩子

`scripts` 字段配置构建等时机自动执行的 shell 命令，例如 `"scripts": {"build-apk-pre-prepare": "sh build.sh"}` 会在打包 apk 前自动运行 `build.sh`，可在打包前做自定义文件替换、混淆。这些命令里可以用 `node build.js` 执行 js（纯 Node.js 环境）；**暂不支持执行 Bot.js 环境的 js 脚本**。

打包分四个阶段：准备（拷贝项目文件、apk，处理源文件）→ 构建（aapt 编译、添加内置图标包、改写 Manifest、处理插件）→ 优化（移除无用资源/模块、混淆组件）→ 打包（签名、压缩、清理工作区）。每阶段前后各有一个触发点：`build-apk-pre-prepare`、`build-apk-post-prepare`、`build-apk-pre-build`、`build-apk-post-build`、`build-apk-pre-optimize`、`build-apk-post-optimize`、`build-apk-pre-package`、`build-apk-post-package`。

脚本中可通过环境变量取信息：`BUILD_APK_WORKSPACE`（构建临时工作区，即解压 apk 的临时项目）、`BUILD_APK_WORKSPACE_PROJECT`（工作区下的项目文件夹）、`BUILD_APK_OUTPUT`（apk 目标输出路径）；当前项目路径用 `pwd` 一类命令获取。

## 9. VS Code 调试

- **能力**：智能扫描、连接设备，永久授权后可自动连接；在 VS Code 直接浏览、管理、编辑、运行手机文件；高效增量的文件同步，避免运行时文件缺失；可运行与手机环境一致的远程终端，无需 adb 命令。
- **准备**：Bot.js 1.0.1 以上（插件需此版本才能发挥全部作用）；VS Code（Win/Mac/Linux，官网免费，搜索引擎里的「付费版」多是假货）；扩展面板搜 `chinese` 装中文语言包，再搜 `Bot.js` 装 **Bot.js Tools**，装完重启 VS Code。

### 9.1 连接设备（三种方式）

- **智能连接（推荐）**：前提是手机与电脑在同一局域网（同一 WiFi，或手机开热点给电脑；模拟器需开桥接模式）。Bot.js 首页侧拉菜单 →「开发调试」→ 开启「允许远程调试」；VS Code 按 `F1` 或 `Ctrl+Shift+P` 打开命令面板，输入 `Bot.js` 选「重新扫描设备」；手机弹授权窗选「永久允许」或「本次允许」。首次连接后，之后重新扫描即可自动连接，无需输入 IP。
- **手动连接**（模拟器等场景）：同样需要同一局域网，或电脑有公网 IP/绑定域名。命令面板选「连接到新设备」，插件显示电脑 IP（多网卡时选与手机同网段的，可用 `ipconfig`（Windows）或 `ifconfig`（macOS/Linux）确认）；然后在 Bot.js 侧拉菜单开启「允许远程调试」→「主动连接电脑」→ 输入该 IP。
- **USB/adb 连接**（不在同一局域网、或模拟器，传输效率可能更高）：手机开开发者模式与 USB 调试（模拟器开 ADB 调试），命令面板「连接到新设备」→ 使用 adb 连接 → 在设备列表中选择。提示「没有已通过 adb 连接到设备」时，检查手机是否弹出「是否允许 USB 调试」弹框，允许后重试。连接后报 `Connection Timeout`、`Connection Refused` 说明该 IP 连不上，见 §9.4。

### 9.2 新建项目与运行

- 建议以项目为单位调试，即使只是单文件也放进项目，可获得更好的调试与自动补全体验。命令面板输入「新建」，选 `新建第一代API项目(Rhino)` 或 `新建第二代API项目(Node.js)`（按 §2 选型）；选一个**空文件夹**或新建文件夹，点「新建到这里」即创建并打开项目，会生成 `project.json`、自动补全文件、`main.js` 等。
- 运行：命令面板选「Bot.js: 运行」或按 `F5`；快捷键可能冲突而失效，可点命令右侧的设置图标重新绑定。
- 每次运行，插件把电脑上的文件变化同步到设备脚本文件夹下的 `.remote`，再运行文件；文件量很大（几千上万）时会变慢。
- 打开已有项目：**不要打开很大的文件夹**（如整个 D 盘），否则同步缓慢或失败；代码依赖其他模块/图片时打开所在文件夹，而不是只打开单文件（只开单文件时仅该文件会被同步）；打开项目时默认运行当前打开的文件，要跑主文件用「运行项目」；「运行单文件」只同步该文件。

### 9.3 日志、停止与单步调试

- 日志：菜单「查看」→「输出」，切换到设备的日志输出。
- 停止：「Bot.js: 停止当前脚本」，或「Bot.js: 停止所有脚本」。
- 单步调试：切到目标文件 → 菜单「运行」→「启动调试」→ 选 `Bot.js Debug`，代码在第一行停下。
- 工具栏：▶️ 继续运行；→ 单步运行（执行当前函数下一行）；↓ 单步进入（进入当前行的子函数）；↑ 单步跳出（执行完当前函数剩余部分，回到调用处）；🔁 重新运行。
- 点击行号左侧可下断点；暂停时左侧变量区显示全局/局部变量，调用堆栈区显示堆栈，鼠标悬停变量可看值；还可在「查看」→「调试控制台」动态执行表达式。

> ⚠ 单步调试 UI 脚本时可能提示「Bot.js 无响应」，这是 UI 线程被调试阻塞，点继续等待即可；部分设备即使点「继续等待」也会杀掉进程，原生 Android 开发同样会遇到。

### 9.4 多设备、设备文件、远程终端、同步与排障

- 多设备：VS Code 左下角显示当前设备名，点击可切换；切换后再次运行即在选中设备上执行。
- 设备文件：命令面板「Bot.js: 浏览设备文件」→ 选文件夹或整个脚本文件夹 → 点「√」；插件会重新加载（VS Code 的设计），提示「新设备已连接」后左侧文件管理中出现手机目录。可新建/删除/重命名、拖拽上传、右键下载。直接编辑运行可省去同步时间，但**没有 Bot.js 函数自动补全**（ts 语言服务对虚拟文件系统的限制）。
- 远程终端：菜单「查看」→「终端」，点右上角「+」旁的下拉箭头，选「Bot.js 远程终端」；它运行在手机上，环境与 Bot.js 一致，可执行 node/npm 命令。
- 同步规则：运行/调试把打开文件夹的**全部文件**同步到设备脚本文件夹下的 `.remote` 临时文件夹；保存项目/文件则同步到设备的脚本文件夹，同步是增量的。`.botjs.sync.ignore` 规则与 `.gitignore` 一致（如 `/.git`）。
- 连不上时依次排查：① 手机与电脑不在同一局域网（看手机 WLAN 详情里的 IP 如 `192.168.0.10`，在电脑 `ping` 它）；② Windows 把该网络设成了公用网络（在 WLAN 设置改为专用网络）；③ 防火墙挡端口（临时关防火墙验证，或放通 `8129`、`9317`、`21503`）；④ 路由器、校园网、公司网络不允许设备互连。
- 锁屏/后台时断连或文件管理失效：开启 Bot.js 前台服务、锁定后台、关闭电量优化、加入后台白名单；或保持 Bot.js 在前台并打开「调试时屏幕常亮」。

## 10. 从第一代 API 迁移

### 10.1 两条总则

- 启用方式见 §3.1（Pro 9 默认仍是 Rhino/第一代 API，需显式标识才走 Node.js）。
- 所有模块改为导入；第一代的全局变量与函数大多数不能直接用。**即使模块同名，API 设计也可能不同**——例如第一代取屏幕宽度是 `device.width`，第二代是 `device.screenWdith`（原文拼写如此）。

### 10.2 全局变量 → 导入模块

```js
// 第一代API
app.viewFile(...)
// 第二代API
const app = require('app');
app.viewFile(...)
// 也可以这样只导入需要的函数
const { viewFile } = require('app');
viewFile(...)
```

### 10.3 全局函数 → 模块函数

```js
// 第一代API
sleep(1000)
log(context.getPackageName())
toast('')
// 第二代API
const { delay } = require('lang');
const { showToast } = require('toast')
async function main() {
    await delay(1000);
    const context = $autojs.androidContext;
    console.log(context.getPackageName());
    showToast('Hello');
}
main();
```

### 10.4 模块对照表

| 第一代 API | 第二代 API / 替代 |
| --- | --- |
| `app`、`color`、`device`、`dialogs`、`engines`、`media`、`plugins`、`power_manager`、`sensors`、`settings`、`shell`、`work_manager`、`zip` | 同名模块仍存在（API 设计可能不同） |
| `base64` | `Buffer`：`Buffer.from('autojs','utf8').toString('base64')`；反向 `Buffer.from('YXV0b2pz','base64').toString('utf8')` |
| `canvas` / `debug` | canvas 仅在 UI 界面中与旧版类似（无 UI 界面暂不支持）；`debug` 暂无代替 |
| `console` | `console.log` 直接可用；`print`、`log` 必须改写为 `console.log`（不能简写） |
| `crypto` / `util` / `timers` | Node.js 同名模块；`setTimeout`、`setInterval` 等全局函数仍可直接用 |
| `events` | `exit` 用 `process.on('exit', () => {})` 代替 |
| `floaty` | `floating_window` 模块 |
| `files` | Node.js `fs` + `path` |
| `http` | 推荐内置 `axios` 模块（功能强得多） |
| `storages` | `datastore` 模块 |
| `threads` | 见 §5（`worker_threads` 或异步化） |
| `ui` | `ui` 模块（API 差别较大，直接查模块文档） |
| `WebSocket` | npm 模块 `ws`（功能更完整） |

### 10.5 全局函数逐条对照

| 第一代 | 第二代 |
| --- | --- |
| `sleep(ms)` | `lang` 模块的 `delay`：`await delay(1000)` |
| `toast` / `toastLog` | `toast` 模块的 `showToast('hello', {log: true})` |
| `exit()` | `process.exit()` |
| `random(min, max)` | `Math.random()` 自行取整（见下） |
| `requiresApi(n)` / `requiresAutojsVersion(v)` | 前者用 `device` 模块 `OS.requiresAndroidVersion`；后者读 `process.versions.autojspro` 后判断 |
| `runtime.requestPermissions`（原文拼写 `requesetPermissions`） | `ui.Activity` 中的 `this.requestPermissions` |
| `runtime.loadJar` / `runtime.loadDex` | `$java.loadJar` / `$java.loadDex` |
| `context` | `$autojs.androidContext` |

`random` 需要自己实现：

```js
"nodejs";
function random(min, max) {
    min = Math.ceil(min);
    max = Math.floor(max);
    return Math.floor(Math.random() * (max - min + 1)) + min;
}
console.log(random(10, 30));
```

### 10.6 异步与 Promise

- 理解异步与 Promise 是使用第二代 API 最关键的一步，也是它比第一代门槛高的原因之一（迁移页该节原文标注「未完待续」）。书写模式：大多数 API 返回 Promise → 用 `await`（或 `.then()`）等待；同步版本以 `-Sync` 结尾。
- 迁移页的「UI界面代码迁移」「多线程与异步」两节原文为空，UI 部分请直接看 `ui` 模块文档。
