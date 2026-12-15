# DSH 升级改造任务书：0.2.2-rc.5 → 0.3.0-rc.2

> 日期：2026-12-15　目标：`@deepseek-ai/dsh@0.3.0-rc.2`（npm `latest`/`next`，2026-12-14 发布）
> 依据：`v0.3.0-rc.1` / `v0.3.0-rc.2` release notes、`docs/upgrade-guide/v0.3.0-*`、
> 0.3.0-rc.2 安装包内的 `standard.patch.yml`、本机 2026-12-15 只读调查结论。
> 状态图例：`[ ]` 待做　`[x]` 已做　`[!]` 失败/阻塞

## 0. 现状与目标

| 项 | 升级前（实测 2026-12-15） | 升级目标 |
|---|---|---|
| DSH | `0.2.2-rc.5`（`D:\ProgramsDev\nodejs\node_modules\@deepseek-ai\dsh`） | `0.3.0-rc.2` |
| Node | `24.13.0`（`D:\ProgramsDev\nodejs\node.exe`） | `24.24.0` LTS（满足 `^24.22.3 \|\| >=26.13.1`） |
| Cordis | `~4.1.0` | `~4.2.0` |
| schemastery | `~3.19.0`（profile 里钉 3.18.5） | `~3.20.0` |
| 宿主进程 | PID `213116`（node），监听 `127.0.0.1:3080` | 重启后由新实例接管 3080 |
| `$DSH_HOME` | `C:\Users\y\.dsh` | 不变 |
| 生效 profile | `profiles\web`（`patchReload: live`） | 不变 |

**硬阻塞**：0.3.0-rc.2 `engines.node = ^24.22.3 || >=26.13.1`；本机 24.13.0 不满足。
**次要阻塞**：0.3.0 优先从 bundle 自己声明的依赖路径解析包，profile 顶层 schemastery 压版本不再可靠。

## 1. 备份与回退（先于一切修改）

备份根：`D:\ProgramsDev\dsh-upgrade-backup\pre-0.3.0-20261215\`

| 备份内容 | 源 | 回退方法 |
|---|---|---|
| 旧 Node 可执行 | `D:\ProgramsDev\nodejs\node.exe` | 拷回 |
| 旧 dsh shim | `D:\ProgramsDev\nodejs\dsh`、`dsh.cmd`、`dsh.ps1` | 拷回 |
| 旧 profile | `C:\Users\y\.dsh\profiles\web`（含 node_modules、vendor、所有 .bak） | 整目录拷回 |
| 旧自写插件 | `C:\Users\y\.dsh\plugins` | 拷回 |
| 旧历史 preset | `C:\Users\y\.dsh\.agent-presets` | 拷回 |
| 版本记录 | `versions.txt`（node/dsh/插件版本、文件 SHA256） | 对照 |
| 账本 | `D:\AI_python\skills_backup`（git） | `git revert` / `git checkout <commit> -- <path>` |

回退顺序：停 DSH → 还原 shims / profile / plugins → `npm i -g @deepseek-ai/dsh@0.2.2-rc.5`（旧 prefix）
→ 用旧 node.exe 启动。账本改动用 git 回退。

## 2. 破坏点清单（必须处理）

### 2.1 运行时

- [ ] **Node 24.13.0 → 24.24.0**：装到**并行目录** `D:\ProgramsDev\node-v24.24.0-win-x64`（不覆盖运行中的 node.exe），
      校验 SHA256；旧 `D:\ProgramsDev\nodejs` 整个保留。装完把旧 `dsh` 三个 shim 指向新 node + 新 dsh lib
      （或切换 PATH，二者取其一，见 §3 步骤 4）。

### 2.2 官方插件/配置（`profiles\web\cordis.patch.yml`）

| 位置 | 现状 | 0.3.0 问题 | 处理 |
|---|---|---|---|
| preset-reverse `tool-subagent`（L365-371） | `modelSelectionSettings: true` + `backgroundMode: continuable` | 两键在 0.3.0 Config 中已无（静默失效）；官方 standard 改 `modelSelection` + `modelDiscovery` | 删旧键，加 `modelSelection: true`、`modelDiscovery: true` |
| preset-reverse `tool-subagent-fork`（L377-382） | `backgroundMode: continuable` | 同上 | 删 `backgroundMode`；按 0.3.0 standard 同形 |
| preset-reverse `tool-ralph`（L417-421） | 启用（新版 standard 默认 disabled） | 0.3.0 官方 standard 无此行；包在 devDeps 里，安装树是否带上需核对 | 升级后查 `@deepseek-ai/dsh-tool-ralph` 是否存在；不存在就删行（属于本机额外能力，删掉是功能回退，记录在案） |
| preset-reverse 其余行 | 与 0.2.x standard 同形 | 0.3.0 `standard.patch.yml` 差异（新增 `tool-schedule`/`skill-office` 等） | 升级后 `diff-with-standard.ps1` 看差；不致命的按需补，不盲抄 |
| `llm-pi-ai`（L50-74） | ak03 + opencode-go，含 `input:[text,image]`、`maxTokens` | pi-ai 升 1.9/1.10，模型目录接口与自定义图片配置需迁移 | 对照新 `dsh-llm-pi-ai` 配置 schema 核对字段；必要时改 `input` 写法 |
| `agent-default-model`（L75-80） | `provider: opencode-go` / `model: deepseek-v4.1-flash` / `reasoningEffort: max` | 默认模型初始化接口调整 | 升级后 dump-config 校验字段仍被接受 |
| `ui-settings-general`（L81-84） | `welcomeNoticeVersion` | 字段是否仍接受 | dump-config / 新 schema 校验 |
| `ui-conversation`（L85-88） | `busyEnter: steer` | 字段是否仍接受 | 同上 |
| `reverse-mcp-activator` 配置（L449-544） | 4 个 MCP（analyzer / wireshark / aidbg / reqable） | 0.3.0 MCP client Config 仍接受这些字段（新增可选 `toolLoading` 等不配不受影响） | 不改；实测 MCP 按需挂载仍工作 |
| `dsh-session-proxy` 行（L545-546） | `disabled: false`，来自本地 link 插件 | 自建插件需适配（见 2.4） | 实测后修源码 |

### 2.3 profile 依赖（`profiles\web\package.json`）

| 依赖 | 现状 | 处理 | 修复来源 |
|---|---|---|---|
| `@aa2246740/dsh-skillhub` | 1.0.7 | **升 1.0.11**（官方明写适配 0.3.0-rc.1；1.0.7 客户端用的 `useAnchoredPosition` 在 0.3.0 已无） | npm |
| `dsh-think-zh` | github 0.2.0 | **升 1.1.2**（commit 实测 0.3.0-rc.1 兼容 + 客户端适配） | GitHub |
| `dsh-ding` | github 1.0.2 | **升 1.1.2**；0.3.0 无官方声明。服务端 `agent.phase`、`session.events` 是已知失效点，实测后自改（`phase→status`、`session.events→snapshotEvents()`） | GitHub + 自改候选 |
| `@howmp/dsh-pentest` | 0.1.0-rc.36（官方已归档 2026-10-09，无 0.3.0 版） | **换社区 fork `guaidao2/dsh-pentest v0.3.0`**（2026-12-13 Release，peer `^0.3.0-rc.1`，不上 npm） | GitHub Release/tarball |
| `dsh-drop-caret` | 0.2.3（最新，无更新） | 保留实测；若坏：`react` peer 18 / 旧 slot、input-trigger、`sessions.scope` → 自改源码或临时移除 | 自改/等上游 |
| `dsh-webview-clipboard` / `dsh-vscode-file-links` / `dsh-vscode-open-external` | 本地 vendor 0.3.0/0.2.0/0.1.0 | 插件本体上游未变；配套 VS Code 扩展 v1.1.8 才含 0.3.0 修复（跨站导航 403、模型目录）→ 升级扩展即可，vendor 可不动 | 配套扩展 v1.1.8 |
| `@local/dsh-session-proxy` | 1.0.0，link 到 `D:\AI_python\无实际文件区\dsh-session-proxy` | 自建：`shellEnv.collect` 包装、`/dsh-proxy/*` 路由、`agent.session.header.id` —— 实测；坏则改源码（备份副本在 `plugins\dsh-session-proxy\src`） | 自改 |
| `@deepseek-ai/schemastery` | `3.18.5`（profile 钉死） | 0.3.0 用 `~3.20.0`；改为 `~3.20.0`（或删 pin，倾向改 `~3.20.0`） | profile 编辑 |

### 2.4 自写插件 `reverse-mcp-activator`

[reverse-mcp-activator](C:/Users/y/.dsh/plugins/reverse-mcp-activator/index.mjs)：
`agent/created` 监听 + `agentPresets.composedPreset(agent.ctx)` + `agent.ctx.plugin(McpClient, server)` + 从 profile 目录
`createRequire` 解析 `@deepseek-ai/dsh-mcp-client`。

0.3.0 风险点：bundle 依赖解析路径变化、`ctx.emit` 聚合抛错、`agent/created` payload 形态；
`loadClient` 解析失败只 warn → **MCP 静默不挂**。处理：升级后实测 MCP 是否附着；
若失败，把解析根改成新 dsh 安装目录（`D:\ProgramsDev\node-v24.24.0-win-x64\node_modules\...`）或用新包路径；必要时改接口。

### 2.5 渗透模式的三条历史补丁（`plugins\dsh-pentest\RECIPE.md`）

1. 删 `list-agents` 子路径行（0.2.2 失效）
2. 删 persona 里 `{{cwd}}`
3. 删 subagent 的 `persona` / `toolFilter` 块

换 fork v0.3.0 后：fork 已重做 preset（`subagent_fork` 移除、`office→document`、preset 改补丁层普通行）。
这三条要在 fork 版上**逐条复核**：已内置就不重复打；仍在则重打；RECIPE 的判据路径要同步改为主位置。
本地历史文件 `.agent-presets\reverse\agent.cordis.yml` 仍为 RETIRED 存档，不动。

### 2.6 不应被破坏（回归校验）

- [ ] skills 目录（18 个）与 `SKILLS.md`/`INSTALL.md` 账本结构
- [ ] `$DSH_HOME\AGENTS.md` 全局规则
- [ ] 会话历史（`$DSH_HOME\sessions`）与 pentest 历史库（`storages\pentest-sessions.db`）
- [ ] 4 个 MCP 服务器配置与按需挂载（analyzer/wireshark/aidbg/reqable）
- [ ] 自定义 provider（ak03 / opencode-go）与默认模型
- [ ] 逆向模式 / 渗透模式在会话选择器中出现且可用

## 3. 执行步骤

1. 备份（§1）并记录版本 + SHA256。
2. 下载 `node-v24.24.0-win-x64.zip`（npmmirror 或 nodejs.org），校验 `SHASUMS256.txt`，解压到
   `D:\ProgramsDev\node-v24.24.0-win-x64`；`& <new>\node.exe -v` 期望 `v24.24.0`。
3. 新 prefix 下装 pnpm（与旧版一致）与 `@deepseek-ai/dsh@0.3.0-rc.2`：
   `<new>\npm.cmd install -g pnpm@<old> @deepseek-ai/dsh@0.3.0-rc.2`（registry = npmmirror）。
   校验 `<new>\dsh --version` = `0.3.0-rc.2`。
4. 切启动入口（二选一，优先改 shim 不改 PATH，因为 NODE_HOME 是 Machine 级）：
   备份并改 `D:\ProgramsDev\nodejs\dsh` / `dsh.cmd` / `dsh.ps1` → 调新 node + `<new>\node_modules\@deepseek-ai\dsh\lib\bin.js`。
   `dsh --version`（在 PATH 上）应回答 `0.3.0-rc.2`。
5. 按 §2.3 更新 profile 依赖（一条条 `dsh plugin --profile web add ...`；注意 GitHub 直连需代理 `127.0.0.1:7890`）。
6. 按 §2.2 改 `cordis.patch.yml`（先读 0.3.0 安装包内 `dsh-web-app\presets\standard.patch.yml` 对照），改 `package.json` 的 schemastery pin。
7. 静态校验：`dsh --profile web --dump-config` exit 0；
   `check-preset-rows.ps1 -DshRoot <new>\node_modules` 无 MISS；
   `diff-with-standard.ps1` 差异可解释。
8. 临时实例启动验证：`$env:DSH_WEB_URL=''; dsh web --no-open --port 3099`（用新 dsh）→ 无启动报错、
   无 `did not activate`；检查 HTTP 首页与 `/skillhub/catalog`；核对 roster 里 reverse / pentest 不 broken；
   探完停掉临时实例，不留孤儿进程。
9. 主实例（PID 213116，3080）重启：由用户执行或经确认后执行；重启后按复核任务书实机验证。
10. 更新账本（`config\cordis.patch.yml`、`config\profile\package.json`、`plugins\*\RECIPE.md`、`SKILLS.md`、`INSTALL.md`、`CHANGELOG.md`），
    显式路径 `git add` / commit / push。

## 4. 验收口径

- `dsh --version` = `0.3.0-rc.2`；`node -v` = `v24.24.0`（或 ≥26.13.1）。
- `dsh --profile web --dump-config` exit 0，且出现 `preset-reverse` / `reverse-mcp-activator` / 4 个 MCP `serverName`。
- 临时实例启动无 fatal、无 `entry did not activate`，HTTP 可访问。
- 新会话选「逆向模式」「渗透模式」不报错；逆向会话 `mcp__*` 工具按需出现。
- 插件 UI/功能抽查：skillhub 页面可开、输入框正常、会话代理开关正常。
- 升级前已修的三条问题仍成立；无新增 broken。

## 5. 风险与回退

| 风险 | 缓解 |
|---|---|
| Node 升级动到运行中的 host | 并行目录安装，不覆盖旧 node.exe；shim 可回退 |
| GitHub 直连下载失败 | 走本机代理 `127.0.0.1:7890` 或镜像；失败则保留旧插件并记录 |
| pentest fork 与本机补丁冲突 | 先读 fork 的 preset 再决定重打/跳过 |
| `patchReload: live` 导致编辑 patch 被旧 host 热载 | 改动先做备份；逐段小改；必要时先停 patchReload 风险项 |
| 临时实例占用共享数据锁 | 用独立端口，验证后立即停 |
| 主实例重启失败 | 保留旧 node/旧 dsh 全局树/旧 profile 备份，按 §1 回退 |

---

## 执行记录（2026-12-15 已完成）

1. **备份**：`D:\ProgramsDev\dsh-upgrade-backup\pre-0.3.0-20261215\`（`node.exe`、`dsh`/`dsh.cmd`/`dsh.ps1`、
   `profile-web\`、`plugins\`、`agent-presets\`、`versions.txt`）。
2. **Node**：`node-v24.24.0-win-x64.zip`（SHA256 `97cde0e6…46561fc` 校验通过）解压到
   `D:\ProgramsDev\node-v24.24.0-win-x64`。`node -v` = v24.24.0。
3. **DSH**：在新前缀 `npm install -g --allow-scripts=pnpm,@deepseek-ai/dsh-subprocess-local,koffi,node-pty,protobufjs pnpm@12.4.1 @deepseek-ai/dsh@0.3.0-rc.2`；
   `dsh --version` = 0.3.0-rc.2。
4. **shim**：改 `D:\ProgramsDev\nodejs\dsh|dsh.cmd|dsh.ps1` 指向新 node + 新 lib/bin.js（旧 dir 的
   node_modules 不动，作回退）。
5. **插件**：skillhub 1.0.11、think-zh 1.1.2、dsh-ding 1.1.2、pentest → guaidao2 fork v0.3.0、
   schemastery 3.20.0；`dsh plugin add/update`（GitHub 下载带 `HTTP(S)_PROXY=http://127.0.0.1:7890`）。
6. **配置**：`cordis.patch.yml` 按 0.3.0 standard 对齐（tool-subagent 两键改 modelSelection/modelDiscovery、
   删 backgroundMode/modelSelectionSettings、补 time-context/tool-schedule/tool-cordis/tool-document/
   tool-plugin-market/skill-filesystem immutDir、subagent-control interrupt:false）。`dsh-ding` 打 3 处
   兼容补丁（snapshotEvents / phaseKind）。
7. **静态校验**：dump-config exit 0（1992 行）；check-preset-rows 0 MISS；diff-with-standard 官方有我方无 = 无；
   fix-presets 演练 0 待修。
8. **临时实例 3099**：启动 ~4s，无 activate 警告，roster 含 reverse/pentest/pentest-executor 均无 broken；
   reverse 会话创建触发 activator（reqable mcp-server spawn 实证）；pentest 会话创建 200；探完已停、端口关闭。
9. **未做**：主实例（PID 213116，3080）尚未重启（保持旧内存进程）；UI 级复核见复核任务书 §4。
10. **遗留（与升级无关）**：`wireshark-mcp-lite`、`aidbg.exe` 路径在本机不存在（MCP spawn 报找不到路径）。
