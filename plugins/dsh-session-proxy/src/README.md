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

**2. 注入链路活着** —— `/dsh-proxy/debug` 里先看 `bridge`：

```powershell
$d = (Invoke-WebRequest "http://127.0.0.1:3080/dsh-proxy/debug" -UseBasicParsing).Content | ConvertFrom-Json
$d.value.bridge     # 期望 True —— shellEnv.collect 已被包装
$d.value.sessions   # 各会话的开关状态
$d.value.events | Where-Object { $_.phase -eq 'shellEnv' } | Select-Object -Last 3
```

`phase: 'shellEnv'` 且带 `target: http://…` 的记录，就是"这一次执行真的叠上了代理"。
`phase: 'pre-execute'` 的条目只记录工具名与会话归属，不参与注入。

**3. 命令里真的有了**

在打开了代理的会话里让它跑一句：

```powershell
"HTTPS_PROXY=$env:HTTPS_PROXY"
```

期望输出 `HTTPS_PROXY=http://127.0.0.1:7890`。
想看流量真的进了代理，用 curl 的连接目标对照：

```powershell
(curl.exe -sv -o NUL --max-time 12 https://api.github.com 2>&1) | Select-String "Connected to"
# 期望 Connected to 127.0.0.1 (127.0.0.1) port 7890
```

**4. 别的会话真的没有**（这是「只对当前会话有效」的验收点）

另开一个会话（或让它起一个 subagent）跑同一句 —— 环境变量应为空，
而此时前一个会话仍然是 `http://127.0.0.1:7890`。这是"同时存在"的硬证明。

## 自检脚本（不起 Host）

```powershell
cd D:\AI_python\无实际文件区\dsh-session-proxy
node selftest.mjs
```

20 项断言：会话隔离、开关生效/失效、大小写变量、`DSH_*` 是否保留、非法 host/port 归一化、
无 agent 时不注入、卸载后恢复、`pre-execute` 不改冻结参数。
全过打印 `SELFTEST OK`，退出码 0。

## 结构与实现要点

| 文件 | 干什么 |
|---|---|
| `index.js` | Host 半侧：会话状态表、`/dsh-proxy/state` 路由、包装 `shellEnv.collect` 注入 |
| `client.js` | Client 半侧：`conversation.input.left` 里的按钮与弹层 |
| `cordis.patch.yml` | bundle 的装载行（`inject: ['webServer']` + 默认地址） |
| `selftest.mjs` | 不依赖 Host 的逻辑自检（20 项断言） |

几个刻意为之的选择：

- **注入点是 `shellEnv.collect()`，不是 `tools/pre-execute`。**
  第一版走 pre-execute 改写 `exec.arguments.command`，实测直接报
  `TypeError: Cannot assign to read only property 'command'` —— 参数在
  `dsh-tools/lib/index.js:3167` 被 `deepFreeze` 了，执行前就不可写。
  真正的口子在下游：pwsh / bash 工具每次执行都调 `ctx.shellEnv.collect(exec)`
  （`dsh-tool-pwsh/lib/index.js:624`），而 `dsh-pwsh-local` / `dsh-bash-local`
  把返回值**原样展开进子进程环境**（`...ENV_OVERRIDES, ...spec.env, ...spec.dshEnv`，
  最后一次展开优先级最高，`dsh-pwsh-local/lib/index.js:223-227`），
  且子进程层只做 NUL 字符校验、没有白名单过滤。
  包装 `collect` 既拿得到 `execution.agent`（会话归属准确），又真的进子进程。
- **不改 `process.env`。** 并发跑的多个会话共享同一个 Host 进程，
  动 `process.env` 会让别的会话一起走代理。
- **不改 `shell` 服务、也不注册 `shellEnv` contributor。** `shell` 是单实现服务，
  重复 provide 会抛错；`shellEnv.register()` 在声明期硬校验键名必须以 `DSH_` 开头
  （`dsh-shell-env/lib/index.js:64`），注册不了 `HTTP_PROXY`。包装 collect 绕开这两条。
- **状态挂在 `globalThis[Symbol.for(...)]` 上，路由只注册一次。** profile 是 live 的，
  插件 disable/enable 会重新 apply，而旧 fiber 上的 prefix 路由可能还没释放 ——
  同名再注册会抛 `duplicate prefix route`。共享状态 + 单次注册，重载不会炸，
  开关也不会被清空。
- **Client 探测端点前缀、不写死。** Client bundle 刷新即换新，Host 却要重启才换 ——
  两者版本错位时，写死路径会让 POST 打到 404，界面靠乐观更新显示"已开启"，
  下一次读取又失败。现在按 `/dsh-proxy` → `/dsh-session-proxy` 探测。
- **"读不到"不等于"关着"。** 读取失败只标记 `syncError`（按钮描边转红 + 弹层给提示），
  绝不把开关重置成关闭；只有 Host 明确回 `ok: true` 才采用它的值。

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
