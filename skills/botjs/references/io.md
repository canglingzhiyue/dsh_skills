# Bot.js Pro 9：shell 与 axios

覆盖第二代（Node.js/V8）API 的 `shell` 模块（执行命令、提权、输出流、模拟输入）与内置 `axios`（HTTP 请求）。
脚本首行必须写 `"nodejs";`，模块用 CommonJS `require` 导入；`shell` 无 `Sync` 函数，异步结果均为 Promise。
素材：TypeDoc 页 `modules/shell.md`、`interfaces/shell.Shell.md`、`shell.ShellOptions.md`、`shell.ExecutionResult.md`、`modules/axios.md`。

```js
"nodejs";
const shell = require("shell");
const axios = require("axios");
```

## shell — Shell 命令

类 Unix 系统通过 shell 提供与操作系统交互的命令，本模块可创建 shell 进程执行它们。
`createShell` 创建的 Shell 对象与 `exec` 执行的命令，在**非打包应用**时均支持 `node`/`npm`（除非改过 `PATH`）；`exec` 一次性执行单条命令取结果，`createShell` 常驻一个 shell 反复执行并监听输出、避免每次重建进程，多条命令时效率更高。
### 类型别名

```ts
type ExitResult = string | number;
type PrivilegeType = "root" | "adb";
type StandardOutputType = "stderr" | "stdout";
```
`ExitResult` 为 `Shell.exit()` 结果（强制杀进程时是 signal 字符串，否则是退出码）；`PrivilegeType` 供 `checkAccess`；`StandardOutputType` 区分标准输出/标准错误。
### exec(cmd, options?)

```ts
function exec(cmd: string, options?: ShellOptions): Promise<ExecutionResult>;
```

创建一个新 shell 进程并执行命令，异步返回结果；单条命令用它，多条用 `Shell`。

- `cmd` (string): 要执行的命令
- `options` (ShellOptions, 可选): Shell 选项，覆盖默认选项

返回 `Promise<ExecutionResult>`。

```js
"nodejs";
const { exec, isRootAvailable } = require("shell");
async function main() {
    console.log(await exec("npm"));
    if (await isRootAvailable()) console.log(await exec("ls /data", { root: true }));
}
main();
```

### createShell(options?)

```ts
function createShell(options?: ShellOptions): Shell;
```

创建一个 Shell 实例，**同步返回（非 Promise）**，可反复 `exec` 并监听输出。

- `options` (ShellOptions, 可选): Shell 选项，覆盖默认选项

返回 `Shell` 实例。

```js
"nodejs";
const { createShell } = require("shell");
const shell = createShell();
shell.on("line", (line) => console.log(line));
shell.exec("ls");
shell.exit();   // 结束用 exit；监听期间脚本不退出，原文用 $autojs.keepRunning() 保活
```

### 权限检查

```ts
function checkAccess(type: PrivilegeType): Promise<boolean>;
function isRootAvailable(): Promise<boolean>;
```

`checkAccess` 检查是否具备某种特权（如 root）；`isRootAvailable` 检查设备是否已 Root，**设备已 Root 不代表本应用已获得 Root 权限**（能否提权另看 `checkAccess("root")`）。

- `type` (PrivilegeType): 特权类型，`"root"` 或 `"adb"`

两者均返回 `Promise<boolean>`。
### 默认 Shell 选项

```ts
function getDefaultShellOptions(): ShellOptions;
function setDefaultShellOptions(options: ShellOptions): void;
```

`getDefaultShellOptions` 读取默认选项；`setDefaultShellOptions` 设置默认选项（是否 root/adb、环境变量等），在创建新 Shell 或 RootAutomator 时生效。两者均同步返回。

- `options` (ShellOptions): 要设为默认的选项；`Tap`/`Swipe`/`SendKey`/`InputText` 的默认 Shell 在首次调用时按此选项自动创建，**必须在调用前设置**
### 模拟输入

```ts
function Tap(x: number, y: number): Promise<void>;
function Swipe(x1: number, y1: number, x2: number, y2: number, duration?: number): Promise<void>;
function SendKey(key: string | number): Promise<void>;
function InputText(text: string): Promise<void>;
```

用默认 Shell 执行 `input` 系列命令：点击（原文记作 `input tab x y`，疑为 `input tap` 笔误）、滑动、按键 `keyevent`、输入文字。
大写字母开头的操作函数通常需要 root 或 adb 权限，否则只能在本应用内生效。全部返回 `Promise<void>`。

- `x` / `y` (number): 点击坐标
- `x1` / `y1` / `x2` / `y2` (number): 滑动起止坐标
- `duration` (number, 可选): 滑动时间，单位毫秒
- `key` (string | number): 要发送的按键
- `text` (string): 要输入的文字，**只支持 ASCII，不支持中文**

## Shell 接口

Shell 类，通过 `createShell` 创建；除 `submit` 外均为异步。
### exec / exit / submit

```ts
exec(cmd: string): Promise<ExecutionResult>;
exit(forcedly?: boolean): Promise<ExitResult>;
submit(input: string): void;
```

- `exec(cmd)`：执行 shell 命令并等待结果；`cmd` (string)。返回 `Promise<ExecutionResult>`
- `exit(forcedly?)`：退出 shell 进程；`forcedly` (boolean, 可选) 为 true 时直接杀进程并返回 signal 字符串，为 false 时用 `exit` 命令退出并返回退出码。返回 `Promise<ExitResult>`
- `submit(input)`：往 shell 标准输入提交文本，末尾无换行符会自动补一个；`input` (string)。同步返回 `void`，不等待命令处理

### on(event, listener)

```ts
on(event: "data", listener: (chunk: Buffer, type: StandardOutputType) => void): Shell;
on(event: "line", listener: (line: string, type: StandardOutputType) => void): Shell;
```

`"data"`：stdout/stderr 有新数据块时触发（`chunk` 为 Buffer）；`"line"`：有新的一行时触发（`line` 为 string）；`type` 区分来源。返回 `Shell`，可链式调用。

## ShellOptions

Shell 选项，用于创建新 Shell 或 RootAutomator（`createShell`、`exec`、`setDefaultShellOptions`）。

```ts
interface ShellOptions {
    adb?: boolean;
    cmd?: string;
    env?: any;
    root?: boolean;
}
```

- `adb` (boolean, 可选): 是否使用 adb shell（当前实现为 Shizuku）
- `cmd` (string, 可选): 启动进程的命令，如 `su` 启动 root 进程；**指定时覆盖 `root`**
- `env` (any, 可选): 环境变量，如 `{PATH: "/data/local/tmp"}`
- `root` (boolean, 可选): 是否使用 Root 权限

超时：文档未给 `exec`/`Shell`/`ShellOptions` 任何超时参数，命令会等到进程结束才 resolve，勿臆造字段。要限时只能在调用侧用 `Promise.race` 竞速，但**放弃等待不会终止已启动的进程**，需自行再 kill（推断）。
## ExecutionResult

shell 命令执行结果，由 `Shell.exec` 与模块函数 `exec` 返回。

```ts
interface ExecutionResult {
    readonly code: number;
    readonly output: string;
    readonly stderr: string;
    readonly stdout: string;
}
```

- `code` (number, 只读): 返回码（退出代码），一般 0 成功、非 0 失败
- `output` (string, 只读): 命令输出，**含标准输出与标准错误（合并流）**
- `stderr` (string, 只读): 标准错误输出
- `stdout` (string, 只读): 标准输出，如 `ls` 的 stdout 是文件列表

判断成败优先看 `code`；分通道取 `stdout`/`stderr`；要原始合并文本取 `output`。
## axios — HTTP 请求

Axios 是基于 promise 的网络请求库，作用于 Node.js 与浏览器，封装了 HTTP 请求。
Bot.js Pro 内置 **1.1.3**（Pro 9.2 及以前为 0.21.1），无需安装；也可自行安装其他版本，不会与内置版本冲突。

```js
"nodejs";
const axios = require('axios');

async function main() {
    try {
        const res = await axios.get('https://www.baidu.com');
        console.log(res);
    } catch (e) {
        console.error(e);
    }
}
main();
```

素材页只有上例与版本说明，**未列 TypeDoc 签名，也未涉及拦截器（interceptors）**。以下常见形态属 axios 公共 API（推断），以官方文档为准：

```ts
// 推断：axios 1.x 常见形态，素材未给出签名
axios.get(url: string, config?: object): Promise<AxiosResponse>;
axios.post(url: string, data?: any, config?: object): Promise<AxiosResponse>;
axios.request(config: object): Promise<AxiosResponse>;
```

响应对象通常含 `data`（已解析的响应体）、`status`、`headers`；非 2xx 默认抛异常，所以请求先包 `try/catch`（示例即此写法）。更多用法见 [axios 官方中文文档](https://axios-http.com/zh/example)。
