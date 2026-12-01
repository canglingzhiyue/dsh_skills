# dsh-session-proxy

给**当前打开的那个会话**挂一个可开关的 HTTP 代理。按钮在输入框下面的工具行里，紧挨技能按钮。

- 关着：按钮没有背景色。
- 开着：整块用品牌色填充，后面多一个「代理」字样。
- 点一下：向上弹出一个小框 —— 滑动开关 + 代理地址 + 端口，默认 `127.0.0.1:7890`。
- 默认关闭；每个会话各记各的，切走再切回来还是原样。

## 它到底代理什么（重要）

代理作用在**该会话里模型执行的 shell 命令**上。打开后，这个会话里跑的
`curl` / `git` / `pip` / `npm` 等子进程会拿到：

```
HTTP_PROXY  = http://<地址>:<端口>
HTTPS_PROXY = http://<地址>:<端口>
ALL_PROXY   = http://<地址>:<端口>
NO_PROXY    = localhost,127.0.0.1,::1,0.0.0.0
```

**它不代理 LLM 请求、不代理 `web_fetch`、不代理 HTTP 形式的 MCP。** 这不是偷懒：

DSH 的出站代理由 `@deepseek-ai/dsh-http-proxy` 在**进程启动时**从环境变量解析一次，
装成 undici 的全局 dispatcher。那个包自己的 README 写得很直白 ——
"transport policy has one answer per process"，进程是它能给的最窄作用域。
所以 LLM / web_fetch / MCP 的流量**在架构上做不到按会话切换**。

shell 工具每次执行都单独 spawn 一个子进程，往它环境里注东西天然是会话级的，
因此这是这套架构下唯一真正满足「只对打开的那个会话有效」的作用点。

## 安装

```powershell
dsh plugin --profile web add D:\AI_python\无实际文件区\dsh-session-proxy
```

或者由插件管理器安装本地目录（就是本次的做法）：

```
plugin_manager action=install_bundle target=D:\AI_python\无实际文件区\dsh-session-proxy
```

装完要**重启 `dsh web`**（Host 半侧的新代码只有重启才会加载），然后**刷新页面**
（Client 半侧的按钮要刷新才出现）。

## 验证

三件事，缺一件都不算通：

**1. Host 路由活着**

```powershell
Invoke-WebRequest "http://127.0.0.1:3080/dsh-proxy/state?sessionId=probe" -UseBasicParsing
# {"ok":true,"value":{"enabled":false,"host":"127.0.0.1","port":7890}}
```

**2. 注入链路活着** —— 打开 `/dsh-proxy/debug` 看 `events` 数组：

```powershell
(Invoke-WebRequest "http://127.0.0.1:3080/dsh-proxy/debug" -UseBasicParsing).Content
```

每次工具调用都会往里记一条：`name`、`agentId`、`sessionHeaderId`、`stateFound`、
`enabled`、`fired`。看到 `fired: true` 就说明前缀真的加上了。

**3. 命令里真的有了**

在打开了代理的会话里让它跑一句：

```powershell
"HTTPS_PROXY=$env:HTTPS_PROXY"
```

期望输出 `HTTPS_PROXY=http://127.0.0.1:7890`。

**4. 别的会话真的没有**（这是「只对当前会话有效」的验收点）

切到另一个会话，或在 `/dsh-proxy/state` 里给另一个 sessionId 保持 `enabled: false`，
再跑同一句 —— 环境变量应为空。

## 自检脚本（不起 Host）

```powershell
cd D:\AI_python\无实际文件区\dsh-session-proxy
node selftest.mjs
```

16 项断言：注入判定、前缀文本、会话隔离、重复注入防护、非法 host/port 归一化、
bash 与 pwsh 两种语法。全过打印 `SELFTEST OK`，退出码 0。

## 结构与实现要点

| 文件 | 干什么 |
|---|---|
| `index.js` | Host 半侧：会话状态表、`/dsh-proxy/state` 路由、`tools/pre-execute` 注入 |
| `client.js` | Client 半侧：`conversation.input.left` 里的按钮与弹层 |
| `cordis.patch.yml` | bundle 的装载行（`inject: ['webServer']` + 默认地址） |
| `selftest.mjs` | 不依赖 Host 的逻辑自检 |

几个刻意为之的选择：

- **改 `command` 文本，不改 `process.env`。** 并发跑的多个会话共享同一个 Host 进程，
  动 `process.env` 会让别的会话一起走代理。
- **不改 `shell` 服务。** 它是单实现服务，重复 provide 会抛错；而 `shellEnv`
  在 register 时硬校验键名必须以 `DSH_` 开头（`dsh-shell-env/lib/index.js:64`），
  注册不了 `HTTP_PROXY`。`tools/pre-execute` 是唯一不用替换服务、又拿得到
  `exec.agent` 的注入点；执行体在 `tool.execute(exec.arguments, …)` 时才读参数
  （`dsh-tools/lib/index.js:3310`），所以在这里改写会生效。
- **状态挂在 `globalThis[Symbol.for(...)]` 上，路由只注册一次。** profile 是 live 的，
  插件 disable/enable 会重新 apply，而旧 fiber 上的 prefix 路由可能还没释放 ——
  同名再注册会抛 `duplicate prefix route`。共享状态 + 单次注册，重载不会炸，
  开关也不会被清空。
- **监听器注册两份**（插件根 + 每个 agent 的 scope）。`tools/pre-execute` 的 carrier 是
  `Scoped<ToolRuntime>`，scoped dispatch 只投给同一 scope 链上的监听器；两份都命中同一个
  `injected` WeakSet，不会重复加前缀。

## 已知限制

- **开关状态只在内存里**：DSH 进程重启后全部回到「关闭 + 默认地址」。
- **SOCKS 代理不支持**：注入的是 `http://` 形式的代理 URL。
- **`run_in_background` 的任务同样会注入**（走的是同一个执行入口），没有单独开关。
- 改地址/端口只影响**之后**的执行；已经跑起来的命令不会变。

## 卸载

```powershell
dsh plugin --profile web remove @local/dsh-session-proxy
```

然后重启 `dsh web`。
