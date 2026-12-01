# dsh-session-proxy — 会话级代理开关（DSH 插件，自写）

| 项 | 值 |
|---|---|
| **名称** | `@local/dsh-session-proxy` |
| **类型** | DSH 插件（bundle：Host 半侧 + Client 半侧） |
| **优先级** | P2 独立类（与其它条目互不影响，不改安装顺序） |
| **来源** | **本地自制** —— 本目录 `src\` 是源码唯一长期副本（工作区里的那份是临时项目目录） |
| **记录日期** | 2026-12-01 |

## 它是什么

给**当前打开的那个会话**挂一个可开关的 HTTP 代理。按钮落在输入框下面那行工具按钮里
（slot `conversation.input.left`，紧挨技能按钮，order 41）：

- 关着：无背景色。
- 开着：整块用品牌色填充，后面多一个「代理」字样。
- 点一下：向上弹出小框 —— 滑动开关 + 地址 + 端口，默认 `127.0.0.1:7890`。
- 默认关闭；状态按会话隔离，切会话互不影响。

**代理作用于该会话里模型执行的 shell 命令**（`pwsh` / `bash` 子进程），打开后注入：

```
HTTP_PROXY / HTTPS_PROXY / ALL_PROXY = http://<地址>:<端口>
NO_PROXY = localhost,127.0.0.1,::1,0.0.0.0
```

**不代理 LLM 请求、不代理 `web_fetch`、不代理 HTTP 形式的 MCP。**
原因不是实现取巧：DSH 的出站代理由 `@deepseek-ai/dsh-http-proxy` 在**进程启动时**解析一次、
装成 undici 全局 dispatcher，该包 README 明写 "transport policy has one answer per process"，
进程是它能给的最窄作用域。shell 每次执行单独 spawn 子进程，是唯一真正会话级的作用点。
→ **新环境不要试图把它改成"按会话代理 LLM"，那需要替换全局 dispatcher，会影响全部会话。**

## 源码清单（`src\`）

| 文件 | 作用 |
|---|---|
| `index.js` | Host：会话状态表（挂 `globalThis[Symbol.for(...)]`）、`/dsh-proxy/state` 路由、`tools/pre-execute` 注入 |
| `client.js` | Client：`conversation.input.left` 的按钮与弹层（纯内联样式，只用 `--dsw-alias-*` token） |
| `package.json` | `dsh.bundle.patch` + `dsh.client`（`platform: web`、`immediately: true`） |
| `cordis.patch.yml` | 装载行：`inject: ['webServer']` + 默认 `host` / `port` |
| `selftest.mjs` | 不依赖 Host 的逻辑自检（16 项断言），`node selftest.mjs` |
| `README.md` | 面向使用者的说明（含验证步骤与已知限制） |

## 安装

**前置**：pnpm（`dsh plugin` 只是它的转发器）；**不需要** `allowBuilds`（纯 JS，无 `scripts`）。

```powershell
# ① 把本目录的 src\ 复制到一个可长期存在的位置（路径不要带空格）
Copy-Item "D:\AI_python\skills_backup\plugins\dsh-session-proxy\src" `
          "D:\AI_python\dsh-session-proxy" -Recurse

# ② 装进 profile
dsh plugin --profile web add D:\AI_python\dsh-session-proxy
```

等价做法：在 Web UI 里用插件管理器安装本地目录
（`plugin_manager action=install_bundle target=<绝对目录>`）。

**装完必须重启 `dsh web`**（Host 半侧是 bundle 层，启动时组合，运行中不热加载），
然后**刷新页面**（Client 半侧的按钮才会出现）。
⚠ 只 disable/enable 插件行是**不够**的：Node 的 ESM 缓存按 URL 命中，改过的 `index.js`
不会被重新求值 —— 实测改完代码后 enable 仍在跑旧逻辑。**改源码后一律重启 Host。**

## 装完应该长成什么样

`<profile>\package.json` 里：

```jsonc
"dependencies": {
  "@local/dsh-session-proxy": "link:D:/<你放的路径>/dsh-session-proxy"
},
"dsh": { "profile": { "bundles": [ /* … 末尾多出 */ "@local/dsh-session-proxy" ] } }
```

`bundles` 里那条**必须存在**，少了它插件不会加载。
（profile 配置的完整副本见本账本 `config\profile\package.json`。）

## 验证（四条，缺一条都不算通）

```powershell
# ① Host 路由活着 —— 期望 {"ok":true,"value":{"enabled":false,"host":"127.0.0.1","port":7890}}
Invoke-WebRequest "http://127.0.0.1:3080/dsh-proxy/state?sessionId=probe" -UseBasicParsing

# ② 注入链路活着 —— 看 events 数组里每次工具调用的观测记录
#    name / agentId / sessionHeaderId / stateFound / enabled / fired
Invoke-WebRequest "http://127.0.0.1:3080/dsh-proxy/debug" -UseBasicParsing

# ③ 会话隔离 —— 给 A 会话 POST enabled=true 后，B 会话仍应返回 enabled:false
$b = @{ sessionId='A'; enabled=$true; host='127.0.0.1'; port=7890 } | ConvertTo-Json -Compress
Invoke-WebRequest "http://127.0.0.1:3080/dsh-proxy/state" -Method POST -ContentType 'application/json' -Body $b -UseBasicParsing
Invoke-WebRequest "http://127.0.0.1:3080/dsh-proxy/state?sessionId=B" -UseBasicParsing

# ④ 命令里真的有了 —— 在打开了代理的会话里跑
"HTTPS_PROXY=$env:HTTPS_PROXY"        # 期望 http://127.0.0.1:7890
```

**离线自检**（不启动 Host，验证判定逻辑与前缀文本）：

```powershell
cd <源码目录>; node selftest.mjs      # 期望 SELFTEST OK — 16/16，退出码 0
```

## 关键实现坑（重装/改代码前先看这几条）

1. **路由前缀是 `/dsh-proxy`，刻意不跟包名同形。** profile 是 `patchReload: live`，
   插件 disable/enable 会重新 `apply`，而旧 fiber 上的 `webServer` prefix 路由可能还没释放 ——
   同名再注册会抛 `webserver: duplicate prefix route`，整行加载失败。
2. **状态挂在 `globalThis[Symbol.for('@local/dsh-session-proxy/shared-state')]`**，不是 apply 闭包。
   否则重载后开关全丢；配合"路由只注册一次"（`shared.routeRegistered`），重载不会炸。
3. **`shellEnv` 注册不了 `HTTP_PROXY`。** `dsh-shell-env/lib/index.js:64` 硬校验键名必须以
   `DSH_` 开头；`ctx.shell` 又是单实现服务（重复 provide 抛错）。所以只能在
   `tools/pre-execute` 里改写 `exec.arguments.command` —— 执行体在
   `tool.execute(exec.arguments, …)` 时才读参数（`dsh-tools/lib/index.js:3310`），改写会生效。
4. **注入走 command 文本，不走 `process.env`。** 并发会话共享同一个 Host 进程，
   动进程环境会让**所有**会话一起走代理，直接违背"只对当前会话"。
5. **监听器注册两份**（插件根 + 每个 agent 的 `agent.ctx`）。`tools/pre-execute` 的 carrier 是
   `Scoped<ToolRuntime>`，scoped dispatch 只投给同一 scope 链上的监听器；两份命中同一个
   `injected` WeakSet，不会重复加前缀。`agent/created` 之外还要遍历
   `ctx.get('agents').list()`，否则插件加载时已存在的会话补不上。
6. **本插件的历史教训（务必保留）**：首次安装时路由用的是 `/dsh-session-proxy`，改前缀后
   旧路由残留在内存里，导致新实例注册失败 —— 排查了很久。**改路由前缀前先重启一次，别在脏进程里调。**

## 卸载

```powershell
dsh plugin --profile web remove @local/dsh-session-proxy
```

然后重启 `dsh web`。状态只在内存里，卸载无需清理磁盘残留
（源码目录可以自行保留或删除）。

## 本机现状（2026-12-01）

- 已装进 `web` profile，`bundles` 与 `dependencies` 均已写入。
- **Host 路由与会话隔离已实测通过**；**`tools/pre-execute` 的注入链路尚未在重启后复验** ——
  备忘：本账本 L220 记录过自写插件 `dsh-ctx-router` 用同一缝（`tools/pre-execute`）成功拦截过，
  exec 实测带 `agent` 字段，所以链路本身是通的，待重启后按上面「验证」四条跑一遍即可。
- 自检脚本 16/16 通过。
