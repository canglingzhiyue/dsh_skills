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

# ② 注入桥装上了 —— 期望 bridge: True
$d = (Invoke-WebRequest "http://127.0.0.1:3080/dsh-proxy/debug" -UseBasicParsing).Content | ConvertFrom-Json
$d.value.bridge
#    再看真正注入过的记录（别只看 pre-execute 那些观测条目）
$d.value.events | Where-Object { $_.phase -eq 'shellEnv' } | Select-Object -Last 3

# ③ 会话隔离 —— 给 A 会话 POST enabled=true 后，B 会话仍应返回 enabled:false
$b = @{ sessionId='A'; enabled=$true; host='127.0.0.1'; port=7890 } | ConvertTo-Json -Compress
Invoke-WebRequest "http://127.0.0.1:3080/dsh-proxy/state" -Method POST -ContentType 'application/json' -Body $b -UseBasicParsing
Invoke-WebRequest "http://127.0.0.1:3080/dsh-proxy/state?sessionId=B" -UseBasicParsing

# ④ 命令里真的有了 —— 在打开了代理的会话里跑
"HTTPS_PROXY=$env:HTTPS_PROXY"        # 期望 http://127.0.0.1:7890
# 想证明流量真的进了代理，看连接目标（期望 Connected to 127.0.0.1 ... port 7890）
(curl.exe -sv -o NUL --max-time 12 https://api.github.com 2>&1) | Select-String "Connected to"

# ⑤ 硬证明：另开一个会话（或起一个 subagent）跑同一句，两边同时对比
#    开了代理的会话有值、另一个会话为空 —— 这才是"只对当前会话有效"的验收
```

**离线自检**（不启动 Host，验证判定逻辑与叠加的变量）：

```powershell
cd <源码目录>; node selftest.mjs      # 期望 SELFTEST OK — 20/20，退出码 0
```

## 关键实现坑（重装/改代码前先看这几条）

1. **注入点是 `shellEnv.collect()` 的包装，不是 `tools/pre-execute` 改参数。**
   ★ **第一版走错了路，别再走回去**：在 `tools/pre-execute` 里改写
   `exec.arguments.command`，实测直接抛
   `TypeError: Cannot assign to read only property 'command' of object '#<Object>'`
   —— 因为 `dsh-tools/lib/index.js:3167` 是
   `arguments: deepFreeze(snapshotJsonValue(exec.arguments))`，**参数在执行前就深度冻结**。
2. **真正的口子在三处源码上，缺一条都不成立**：
   - `dsh-tool-pwsh/lib/index.js:624`（bash 是 `:650`）每次执行都调
     `ctx.shellEnv.collect(exec)`，入参 `exec` **带 `agent`** → 会话归属拿得到；
   - `dsh-pwsh-local/lib/index.js:223-227` / `dsh-bash-local` 把它**原样展开进子进程环境**：
     `env: { ...ENV_OVERRIDES, ...spec.env, ...spec.dshEnv }`，最后一次展开优先级最高；
   - `dsh-subprocess-local/lib/runner-launch-*.js:1516 targetEnvironment()` 只做 NUL 字符校验，
     **没有白名单过滤** → 非 `DSH_` 开头的键也能进子进程。
3. **`shellEnv.register()` 不能用来干这件事。** 它在声明期硬校验键名必须 `DSH_` 开头
   （`dsh-shell-env/lib/index.js:64`），注册不了 `HTTP_PROXY`；而 `ctx.shell` 是单实现服务，
   重复 provide 会抛错。所以只能**包装 collect**（不是注册 contributor、不是替换服务）。
4. **包装必须幂等。** 模块重载后 `shared.bridge` 会丢、但服务实例上的包装还在 ——
   用 `shared.bridge` 判重，卸载时把 `shellEnv.collect` 还原成 `original`。
5. **不改 `process.env`。** 并发会话共享同一个 Host 进程，动进程环境会让**所有**会话
   一起走代理，直接违背"只对当前会话"。
6. **大小写各写一份。** `curl` 两种都认、`pip`/`git` 习惯小写、`npm` 认大写；
   只写一种时总有工具读不到。`NO_PROXY` 固定 `localhost,127.0.0.1,::1,0.0.0.0`。
7. **路由前缀是 `/dsh-proxy`，刻意不跟包名同形。** profile 是 `patchReload: live`，
   插件 disable/enable 会重新 `apply`，而旧 fiber 上的 `webServer` prefix 路由可能还没释放 ——
   同名再注册会抛 `webserver: duplicate prefix route`，整行加载失败。
8. **状态挂在 `globalThis[Symbol.for('@local/dsh-session-proxy/shared-state')]`**，不是 apply 闭包。
   否则重载后开关全丢；配合"路由只注册一次"（`shared.routeRegistered`），重载不会炸。
9. **Client 里两条铁律（2026-12-01 用户报的 bug 就是踩了它们）**：
   ① **端点按候选列表探测，不能写死** —— Client bundle 刷新页面即换新，Host 却要重启才换，
      两者版本错位时写死路径会让 POST 打到 404，界面靠乐观更新显示"已开启"，
      下一次读取又失败，用户看到的就是"开关自己关掉了"；
   ② **"读不到"不等于"关着"** —— `loadState` 失败只能标记 syncError（按钮描边转红 + 弹层提示），
      绝不能把开关重置成 off，只有 Host 明确回 `ok: true` 才采用它的值。
10. **改过源码必须重启 Host，disable/enable 插件行不够** —— Node 的 ESM 缓存按 URL 命中，
   重新 enable 跑的还是旧代码（实测）。改 `webServer` 路由前缀前尤其要先重启，别在脏进程里调。

## 卸载

```powershell
dsh plugin --profile web remove @local/dsh-session-proxy
```

然后重启 `dsh web`。状态只在内存里，卸载无需清理磁盘残留
（源码目录可以自行保留或删除）。

## 本机现状（2026-12-01，端到端已验证）

- 已装进 `web` profile，`bundles` 与 `dependencies` 均已写入。
- **五条全部实测通过**（重启后跑的真命令，不是静态推断）：
  1. `/dsh-proxy/debug` 的 `bridge: true`；
  2. 打开的会话里 `HTTPS_PROXY` / `HTTP_PROXY` / `ALL_PROXY` / `https_proxy` 全部为
     `http://127.0.0.1:7890`，`NO_PROXY` 为 `localhost,127.0.0.1,::1,0.0.0.0`；
  3. **流量真的进了代理**：`curl -v` 显示 `Connected to 127.0.0.1 (127.0.0.1) port 7890`
     + `CONNECT tunnel: HTTP/1.1 negotiated`；同一目标强制直连时显示
     `Connected to api.github.com (20.205.243.168) port 443`；
  4. **关掉立刻失效**：POST `enabled:false` 后下一条命令的两个变量变空，curl 退回直连；
  5. **会话隔离（硬证明）**：本会话开着代理的同时，起一个 subagent 在另开的会话里跑同一句，
     它的变量为空 —— 两边在同一时刻对比。
- 离线自检 20/20 通过。
- **一个仍然存在的粗糙处**：调试期留下的 `- id: dsh-session-proxy / disabled: false`
  覆盖行还在 profile 的 `cordis.patch.yml` 末尾（`plugin_manager` 自动写的），
  与 bundle 自带的那行重复但无害。
