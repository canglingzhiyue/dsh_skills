---
name: ida-mcp
description: 本机已装好的 Hex-Rays 官方 IDA MCP（`uvx ida-mcp`，serverInfo `ida`，6 个工具）+ IDA 9.4 GUI 插件派生出的 ida-nexus 实例 API（127.0.0.1:47227，Bearer 鉴权）。当需要让 Agent 直接驱动 IDA 做反编译 / 反汇编 / 交叉引用（`mcp__ida__*`）、解释 47227 为什么 401、修 `unsupported protocol version 9; expected 10`、或提到 ida-mcp / ida-nexus / IDA MCP / 47227 / decompile / disasm / xrefs 时使用。核心结论：**47227 不是 MCP 端点**（带 token 也是 404），它只是 nexus 实例控制 API；MCP 只能走 `uvx --with ida-nexus==0.13.0 ida-mcp stdio`。
---

# ida-mcp — Hex-Rays 官方 IDA MCP（本机版）

官方仓库：https://github.com/HexRaysSA/ida-mcp （README / `ida_mcp/cli.py` / `pyproject.toml` 已读，2026-12-01 拉取 main 分支）。
**该仓库不自带 `SKILL.md`**，本技能由 README + `cli.py` + 本机实测拼成，不是上游原文。

三层关系（这是最容易搞错的地方）：

```
Agent ──stdio MCP──> ida-mcp（PyPI, zeromcp）──HTTP+Bearer──> ida-nexus 实例 API（47227, 在 ida.exe 进程内）──> IDA 9.4 GUI / idalib worker
                                                              ^ 这一层不是 MCP，别拿 MCP 客户端去连它
```

## 0. 本机事实（2026-12-01 全部实测）

| 项 | 值 |
|---|---|
| IDA | `D:\ProgramsDev\IDA Professional 9.4\ida.exe`（PID 82528，GUI 常驻） |
| IDA GUI 插件 | `%APPDATA%\Hex-Rays\IDA Pro\plugins\ida-mcp\`（含 `ida_mcp_plugin.py`、`ida-mcp.ts`） |
| 插件自带 venv | `%APPDATA%\Hex-Rays\IDA Pro\venv\`，其中 `ida_nexus` = **0.13.0**，`PROTOCOL_VERSION = 9` |
| 实例注册表 | `%APPDATA%\Hex-Rays\IDA Pro\nexus\instances\<pid>-<hash>.json` ← **token 与 port 都在这里** |
| 实例 API | `http://127.0.0.1:47227`，`Server: ida-nexus/0.13.0`，监听进程就是 `ida.exe` 自己 |
| MCP 本体 | `uvx ida-mcp`（PyPI），stdio 传输，**默认无鉴权**（官方 `http` 子命令默认端口 8737，也没有 auth 参数） |
| 本机 uvx | `C:\Users\y\.local\bin\uvx.exe`；默认源 `https://pypi.tuna.tsinghua.edu.cn/simple` |
| 工具数 | **6**：`open_database` / `execute_python` / `reference` / `list_databases` / `save_database` / `close_database` |
| 会话日志 | `%APPDATA%\Hex-Rays\IDA Pro\mcp\sessions\*.jsonl`（`uvx ida-mcp dashboard --open` 可看） |

## 1. 47227 的认证方式（401 的答案）

**认证 = `Authorization: Bearer <token>`**，token 每个实例随机生成，落在实例注册 JSON 里：

```
%APPDATA%\Hex-Rays\IDA Pro\nexus\instances\<pid>-<hash>.json
  {"record_id":"...","backend":"gui","pid":82528,"port":47227,"version":9,
   "idb_path":"...","idb_key":"...","exe_path":"...","managed":false,
   "started_at":...,"token":"b8042ef0-..."}     ← 就是它
```

服务端实现（`ida_nexus/_http.py:244-254`，main 分支）：取 `Authorization` 单值头，与 `Bearer {server.token}` 做
`hmac.compare_digest`；不等则 `401 {"status":"unauthorized"}` + `WWW-Authenticate: Bearer`。
另外两条容易被忽视的前置条件：**`Host` 头必须在 `allowed_hosts` 里**（默认 loopback），且**请求不得带 `Origin` 或 `Sec-Fetch-Site`**（带了直接 403，浏览器 JS 天然打不进来）。

工作目录含中文时**脚本落案件库**；token 每次重启 IDA 会变，**不要写死**，按 md5 / pid 现取：

```powershell
$inst = Get-ChildItem "$env:APPDATA\Hex-Rays\IDA Pro\nexus\instances\*.json" |
        Sort-Object LastWriteTime -Descending | Select-Object -First 1
$j = Get-Content $inst.FullName -Raw | ConvertFrom-Json
curl.exe -sS -H "Authorization: Bearer $($j.token)" "http://127.0.0.1:$($j.port)/health"
```

**实测（2026-12-01）**：

| 请求 | 结果 |
|---|---|
| `GET /health` 无 token | `401 {"status":"unauthorized"}` |
| `GET /health` + `Authorization: Bearer <token>` | **`200`**，返回 `{"status":"ok","record_id":"82528-f4f38d","backend":"gui","pid":82528,"version":9,"idb_path":"...main.i64",...}` |
| `GET /mcp` + token | **`404 {"ok":false,"error":"Not Found"}`** |
| `POST /mcp` + token + `initialize` | **`404`** |

→ **47227 上根本没有 `/mcp`**。它只有这些路由（`ida_nexus/_server.py:945-1075`）：
`/health`、`/idb_events`、`/release_lease`、`/poll_autoanalysis`、`/wait_autoanalysis`、`/execute_python`、`/cancel_operation`、`/save_database`、`/shutdown_database`。
所以「让 47227 变得可被 MCP 调用」这个目标本身不成立，**要连的是 ida-mcp，不是 47227**。

## 2. 唯一可用的调用方式（带 pin）

```powershell
$env:UV_DEFAULT_INDEX = 'https://pypi.tuna.tsinghua.edu.cn/simple'
uvx --exclude-newer=1s --with ida-nexus==0.13.0 ida-mcp stdio --agent=dsh
```

DSH 的 MCP 配置片段（`~\.dsh\.agent-presets\reverse\agent.cordis.yml` 的 `mcp-ida` 行）应形如：

```yaml
- id: mcp-ida
  name: '@deepseek-ai/dsh-mcp-client'
  config:
    serverName: ida
    transport: stdio
    command: 'C:\Users\y\.local\bin\uvx.exe'
    args:
      - '--exclude-newer=1s'
      - '--with'
      - 'ida-nexus==0.13.0'
      - 'ida-mcp'
      - 'stdio'
      - '--agent=dsh'
    env: { PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' }
    toolCallTimeoutMs: 600000
```

（**本技能只记录，不改 DSH 的 MCP 配置** —— 改配置要主会话做并重启 `dsh web`。）

## 3. 验证命令（两条，都是硬的）

**A. 认证是否通**（不碰数据库）：

```powershell
curl.exe -sS -i -H "Authorization: Bearer $tok" http://127.0.0.1:47227/health
# 期望 HTTP/1.1 200 OK
```

**B. MCP 链路是否通**（真实握手 + 真实工具调用，只读）：

```powershell
uvx --with pyproj -- python probe_mcp.py   # probe_mcp.py 见 references/probe_mcp.py
```

实测输出（2026-12-01）：

```
[initialize] OK -> {"name": "ida", "version": "20260929.0.1"}
[tools/list] OK 工具数=6
  前 12 个: open_database, execute_python, reference, list_databases, save_database, close_database
```

`tools/call list_databases` 实测返回 GUI 里那个实例：

```json
{"instances":[{"path":"D:\\...\\debug\\main.i64","backend":"gui","status":"available"}]}
```

**「tools/list 通了」不等于「GUI 通了」**——必须看到 `status: available` 才算 GUI 侧真被连上。这一条是本机判定「可被调用」的唯一硬证据。

## 4. 已知坑

- ★ **`unsupported protocol version 9; expected 10`** —— 这是本机遇到的真实报错，来源是 `ida_nexus/_registry.py:422-427`。
  IDA GUI 插件内置 nexus **0.13.0 → PROTOCOL_VERSION 9**；而 `ida-mcp` 的 `pyproject.toml` 硬依赖
  **`ida-nexus>=0.14.2` → PROTOCOL_VERSION 10**（main 分支 `_registry.py:25`）。`uvx ida-mcp` 不带 pin 时
  会解析到 0.14.2，于是拒绝接入 GUI 实例，报这条错。**修法二选一**：
  1. 客户端降级（已实测可用）：`--with ida-nexus==0.13.0`；
  2. 升级 GUI 插件（未在本机验证）：`uvx ida-hcli mcp install` / `uvx ida-hcli plugin install ida-mcp@https://github.com/HexRaysSA/ida-mcp`，
     升完插件后两侧协议对齐到 10，pin 要去掉。
  协议版本号 ≠ 包版本号（`docs/ARCHITECTURE.md:383`），别拿 0.13.0 / 0.14.2 当协议号看。
- ★ **别拿 MCP 客户端连 47227**：那是 nexus 控制 API，`/mcp` 恒 404。挂了必然「连不上」，且报错信息与鉴权无关，极易误判成 401 没解开。
- ★ **token 会随 IDA 重启变化**，且被 `*_http.py` 用 `hmac.compare_digest` 严格比对；写死脚本迟早 401。
- `Origin` / `Sec-Fetch-Site` 头会让服务端直接 403（`_http.py:239-242`），用浏览器或某些 HTTP 客户端调试时会踩到。
- `uvx` 必须 `--exclude-newer=1s`（README 官方写法）：不加会用到缓存的旧解析结果，pin 可能不生效。
- 本机 **git 缺失**且直连 GitHub 会 reset，仓库只能用 codeload zip 拿：`https://codeload.github.com/HexRaysSA/ida-mcp/zip/refs/heads/main`。
- ⚠ `execute_python` 是真的在 IDA 里执行任意 Python（`_server.py:1024`）。**改库操作前先存盘 / 备份 .i64**，只读任务别用它。
- 官方 README 建议**关掉其它 IDA MCP**（如 mrexodia 的 `ida-pro-mcp`）以免 Agent 混淆——本机若两者都挂，`open_database` 的行为会互相打架。

## 5. 只读优先原则

`reference`（xrefs / 反编译 / 反汇编查询）和 `list_databases` 是只读的，优先用它们。
`open_database` / `save_database` / `close_database` / `execute_python` 有副作用：会打开文件、落盘、或改动当前数据库状态（GUI 里已开的库尤其危险），**动之前先问人**。

## 6. 【未验证】

- `ida-mcp http --port 8737` 这条 Streamable HTTP 模式本机**没跑过**（也不建议，同一台机上没必要再多一层端口）。
- 升级 GUI 插件对齐协议 10 的流程**未在本机执行**，`uvx ida-hcli` 是否在离线/镜像下可用未验证。
- 官方 `hooks` / `dashboard` / `logs` 三个子命令只读了代码，没跑。
