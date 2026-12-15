# DSH 0.3.0 升级复核任务书

> 日期：2026-12-15　对应任务书：[dsh-upgrade-0.3.0-task.md](dsh-upgrade-0.3.0-task.md)
> 升级目标：`@deepseek-ai/dsh 0.2.2-rc.5 → 0.3.0-rc.2`，Node `24.13.0 → 24.24.0`
> 复核方式：静态/结构检查 + **独立临时实例（端口 3099，新 dsh，同 profile/同 DSH_HOME）** 实跑。
> 说明：主实例（PID 213116，3080）在升级期间未重启，仍是旧进程内存里的 0.2.2 代码；
> 重启主实例后会重新按本复核书校验一遍 UI 项（见 §4）。

## 1. 升级前已修问题是否仍成立（2026-12-01 三层修复）

| # | 升级前修复项 | 复核方法 | 结果 |
|---|---|---|---|
| 1 | 删掉失效的 `list-agents` 子路径行（0.2.2-rc.5 移除了 `./list-agents`） | `check-preset-rows.ps1 -DshRoot <new>` 扫描 2 个活 composition / 70 行；活文件 0 MISS（仅历史存档 `.agent-presets` 仍报 1 条 MISS，不生效）；fork pentest preset 已不含该行 | ✅ 通过 |
| 2 | persona 模板里的 `{{cwd}}` 已删（0.2.2 起只注册 provider/model） | `grep '{{'` patch：只出现 `{{model}}`；`fix-presets-after-upgrade.ps1` 演练报 0 条待修 | ✅ 通过 |
| 3 | subagent 两行的废弃键 `persona` / `toolFilter` 已删 | patch 中 `persona:|toolFilter:|backgroundMode|modelSelectionSettings` 零残留；`fix-presets-after-upgrade.ps1` 报 0 条待修 | ✅ 通过 |
| 4 | 逆向模式 / 渗透模式在 roster 健康、可创建会话 | 临时实例 3099：`POST /api/agentPresets/list` → `presets` 含 `reverse`（逆向模式）、`pentest`（渗透模式）、`pentest-executor`，**全部无 `broken` 字段**；`POST /api/session/create` with `agentPreset: reverse` → 200 + sessionId；同上 `pentest` → 200 + sessionId | ✅ 通过 |

## 2. 本次升级新处理项复核

| # | 项 | 证据 | 结果 |
|---|---|---|---|
| 5 | Node 升级到 24.24.0（满足 `^24.22.3 \|\| >=26.13.1`） | `<new>\node.exe -v` = `v24.24.0`；zip SHA256 校验通过（`97cde0e6…46561fc`） | ✅ 通过 |
| 6 | DSH 0.3.0-rc.2 装在新前缀、`dsh` shim 指向新节点 | `dsh --version` = `0.3.0-rc.2`（cmd 与 ps1 shim 均验） | ✅ 通过 |
| 7 | `tool-subagent` 配置迁移（删 `modelSelectionSettings`/`backgroundMode`，改 `modelSelection: true` + `modelDiscovery: true`）；fork 行删 backgroundMode | patch grep 确认；`--dump-config` exit 0 | ✅ 通过 |
| 8 | 对齐 0.3.0 官方 standard 新增行（`time-context`、`tool-schedule`、`tool-cordis`、`tool-document`、`tool-plugin-market`、`skill-filesystem.customSkillDirs`、`tool-subagent-control.interrupt: false`） | `diff-with-standard.ps1`：「官方有、我方无」= （无）；我方多出项均为自定义（preset-reverse / reverse-mcp-activator / tool-ralph / codex / claude-code） | ✅ 通过 |
| 9 | 插件版本更新 | 实际安装：skillhub `1.0.11`、think-zh `1.1.2`、dsh-ding `1.1.2`、pentest fork `0.3.0`、schemastery `3.20.0`、（drop-caret 0.2.3 / vendor 三件保持）；plugin add 后无 `incompatible` 警告 | ✅ 通过 |
| 10 | 渗透插件换 fork 后旧补丁不再需要 | fork 包 `name=@howmp/dsh-pentest`、`version=0.3.0`；其 `cordis.patch.yml` 已含 `tool-document`、`modelSelection: true`，无 `list-agents`/`{{cwd}}`/`persona`/`toolFilter` 残留；包内无 `preset/` 目录（preset 改补丁层行） | ✅ 通过 |
| 11 | dsh-ding 0.3.0 兼容补丁 | `lib/index.js` 3 处：`snapshotEvents()` 回退 `session.events`（2 处）+ `phaseKind` 存在性判断；`node --check` exit 0；临时实例启动无 activate 警告 | ✅ 通过（静态+语法） |
| 12 | 临时实例启动（等价重启演练） | 3099 端口 ~4s 监听；日志：`[my-plugins/dsh-skillhub] loaded` / `http /skillhub` / `dsh web: http://127.0.0.1:3099/?token=…`；**无 `did not activate`、无 fatal**；HTTP `/` 401（浏览器信任围栏，正常）；token 登录后 200；退出/强杀后端口关闭、无残留子进程 | ✅ 通过 |
| 13 | reverse-mcp-activator 在 0.3.0 下仍能按需挂载 | 临时实例 + `agentPreset: reverse` 会话创建后，进程树出现 `cmd.exe → D:\ProgramsDev\reqable\mcp-server.exe --scope all`；即 `createRequire` 解析 `@deepseek-ai/dsh-mcp-client` 成功、`agent/created` 钩子触发 | ✅ 通过 |
| 14 | 临时 home 发现：`@local/dsh-session-proxy` 符号链接需存在 | 纯临时 home 复制（robocopy /XJ 跳过 symlink）时启动 warning：`cannot resolve profile bundle "@local/dsh-session-proxy"`；补建 symlink 后消失 → 真 home 有 symlink，**不是问题**（重建临时 home 需带 symlink） | ℹ️ 备注 |
| 15 | 既有问题（与升级无关） | `wireshark-mcp-lite` 路径 `D:\AI_python\无实际文件区\wireshark-mcp-lite\…` 与 `D:\AI_python\reverse\aidbg\aidbg.exe` 在本机不存在；reverse 会话创建时 spawn 报「系统找不到指定的路径」；analyser/reqable 正常 | ⚠️ 遗留（升级前即存在） |

## 3. `--dump-config` / 结构检查输出摘要

- `dsh --profile web --dump-config`：exit 0，1992 行；`preset-reverse` / `reverse-mcp-activator` / 4 个 MCP serverName 均在。
- `check-preset-rows.ps1`：`扫描文件 2 个，插件行 70 条` → `✅ 所有活 composition 的插件行都引用了存在的包与子路径`（exit 0）；历史存档提示 1 条 `list-agents` MISS（不生效）。
- `diff-with-standard.ps1`：`官方有、我方无：（无）`；`我方有、官方无：preset-reverse / reverse-mcp-activator / tool-ralph / tool-subagent-claude-code / tool-subagent-codex`（均为自定义）。
- `fix-presets-after-upgrade.ps1`（演练）：`✅ 没有发现这三类已知问题`（exit 0）。

## 4. 主实例重启后的 UI 项复核（2026-12-15 12:18–12:42 实测，已勾选）

主实例已于 **12:17:21** 由用户重启：监听 3080 的进程 PID **226504**，命令行为
`"D:\ProgramsDev\node-v24.24.0-win-x64\node.exe" ...\@deepseek-ai\dsh\lib\bin.js web --no-open`，
`node -v = v24.24.0`、`dsh --version = 0.3.0-rc.2`；启动日志
`D:\ProgramsDev\dsh-upgrade-backup\logs\dsh-web-restart-20261215-121721.out.log` 有 skillhub 两行、无 fatal/activate 警告
（err 日志只有 MCP spawn 的「系统找不到指定的路径」，即 §2 #15 既有遗留）。

- [x] 重启主实例：3080 起来、HTTP 可访问、无 fatal 日志（见上）。
- [x] 新会话选择器里能看到「逆向模式」「渗透模式」：实测菜单 8 项 —— 标准模式 / 渗透模式 / 聊天模式 / PTC 模式 /
      极简模式 / 创造模式 / **逆向模式** / **渗透执行（子 agent）**。
- [x] 逆向模式会话 `mcp__*` 工具按需出现：重启后该会话（`agent-preset/selected = reverse`）的
      `request/header` 统计 **186 个工具 = 40 非 MCP + 146 `mcp__reqable__*`**；`mcp__analyzer__*` 没有（23816 端口未监听）、
      wireshark/aidbg 路径不存在（既有遗留），与预期一致（"analyzer / reqable；路径修好前 wireshark / aidbg 不会有"）。
- [x] 渗透模式会话：新建 `session-3697d676-…`（`agentPreset: pentest`），UI 页签为 **对话 / 轨迹 / 渗透**；
      该会话 `request/header` 显示 40 个工具含 **9 个 `pentest_*`**（add_asset/add_fact/add_finding/add_goal/add_intent/
      graph/report/state/submit）；`storages\pentest-sessions.db` 5.7 MB 仍在（shm 12:17:27 更新）。
- [x] 设置 → **skill&mcp** 面板渲染正常（列出 5 组：1.0.5 6 项 / autoglm / feishu / nixiang / DSH 目录 17 项），
      输入框上方「技能」胶囊弹出同一 tree 面板，`/skillhub/catalog?sessionId=…` 正常返回（1.0.11 的 `useAnchoredPosition` 已修）。
- [x] dsh-ding：`%TEMP%\dsh-ding-notify.log` 在重启后有 **12:21:00 / 12:26:00** 两次
      `run: title=[DSH …]` → `toast: shown via DshDing.Notifier` → `notify: done`；UI 有「提示音已开启 / 气泡通知 / ⚙ 高级设置」控件。
      （`quietOnViewing` 生效时 `noSound=True`，属插件正常行为。）
- [x] dsh-drop-caret：拖入 (模拟) 文件夹 URI → 输入框出现 `data-composer-chip="dsh-drop-caret"` 的 `@docs` chip，引用源注册正常。
      **残留限制**：0.3.0 输入框从 `textarea` 改为 Lexical `contenteditable`，插件 `caretOffsetFromPoint()` 仍查 `textarea`
      得到 -1 → 偏移退化为「末尾追加」（实测在 "AB" 后拖入落在 "AB" 之后）。**插入可用、精确光标落点不可用**，未改代码。
- [x] `@local/dsh-session-proxy`：输入框「会话代理」面板打开，显示地址 `127.0.0.1` / 端口 `7890`；
      点击开关 → aria-label 变为 **`会话代理已开启 127.0.0.1:7890`** → 再点 → 回到 **`会话代理已关闭`**（已恢复关闭状态）。
      `/dsh-proxy/*` 未单独请求（开关/路由已注册，未发实际代理请求）。
- [x] vendor 三件（webview-clipboard / vscode-file-links / vscode-open-external）：三者的 `client.js` 均出现在页面组合 bundle
      （`…dsh-drop-caret/client.js,dsh-webview-clipboard/client.js,dsh-vscode-file-links/client.js,dsh-vscode-open-external/client.js…`）中已加载。
      **限制**：本机 `%USERPROFILE%\.vscode\extensions` / `.cursor\extensions` 里**没有**配套 VS Code 扩展
      （找不到 deepseek/harness/vithrive 相关目录）→ webview 内功能（剪贴板桥、文件链接跳转、外链）无法在此机验证；浏览器内为 no-op/降级。
- [x] 会话历史可打开：UI 打开历史会话「答题系列API探索」（逆向模式，正文/工具记录正常显示）；另 `session/list` 返回既有历史会话。

> 复核过程中额外创建了一个测试用渗透会话 **「仅回复两字好的」**（cwd=youku，`session-3697d676-…`，存在于「未分组」），
> 用于验证渗透标签页；已清空其输入框草稿，未删除。不需要可在 UI 里归档或忽略。

## 5. 回滚步骤（若重启后主实例失败）

1. 停掉新实例。
2. 恢复 `dsh` 三个 shim 与旧 `node.exe`：从 `D:\ProgramsDev\dsh-upgrade-backup\pre-0.3.0-20261215\`
   （`node.exe`、`dsh`、`dsh.cmd`、`dsh.ps1`）拷回 `D:\ProgramsDev\nodejs\`。
   旧全局包仍在 `D:\ProgramsDev\nodejs\node_modules\@deepseek-ai\dsh`（未被覆盖）。
3. 恢复 profile：`D:\ProgramsDev\dsh-upgrade-backup\pre-0.3.0-20261215\profile-web\` 整目录拷回
   `C:\Users\y\.dsh\profiles\web\`；`plugins\` 与 `.agent-presets\` 同目录备份。
4. 重启旧 DSH（`dsh web`），确认 `dsh --version` = `0.2.2-rc.5`。
5. 账本改动走 `git revert <commit>` 或 `git checkout <commit> -- <path>`。

## 6. 一句话结论

升级 + 主实例重启后的复核**全部完成**：DSH 0.3.0-rc.2 在 Node 24.24.0 下正常运行，`--dump-config`、
preset 结构检查、diff-with-standard 全通过；主实例 3080 重启成功（PID 226504，无 fatal）；模式选择器含逆向/渗透，
逆向会话拿到 146 个 `mcp__reqable__*` 工具，渗透会话出现「渗透」标签与 9 个 `pentest_*` 工具，历史会话可打开；
skillhub 面板、dsh-ding 通知、session-proxy 开关正常。

**残留问题（非本次升级引入或轻微）**：
1. `dsh-drop-caret` 0.2.3 在 0.3.0 下引用插入可用，但「按拖放点精确插入」退化为末尾追加（`textarea` → Lexical 编辑器）。
2. vendor 三件的完整功能需 VS Code 扩展（本机未装扩展），只在浏览器侧验证到已加载。
3. 既有遗留：`wireshark-mcp-lite`、`aidbg.exe` 路径不存在，analyzer 23816 未监听 → 逆向会话当前实际只有 reqable MCP 可用。

其余 §1/§2 项（含 0.2.2 时代三条修复）全部通过。复核过程中创建了一个测试用渗透会话「仅回复两字好的」。

## 7. 后续变更（2026-12-15 下午，用户指示）

- **卸载四个 MCP**：`C:\Users\y\.dsh\profiles\web\cordis.patch.yml` 的 `reverse-mcp-activator.config.servers` 置 `[]`（analyzer / wireshark / aidbg / reqable）；`dsh --profile web --dump-config` 通过；新的 reverse 会话不再拉起 reqable MCP（API 实测 session-af70f181-…，宿主 launcher 数 6→6）；旧会话的 6 个 reqable launcher 随 DSH 重启消失。能力清单重跑后 **MCP: 0**；`scan-capabilities.ps1` 修了 `.agent-presets` 历史存档 MCP 被计入的 bug（MCP 曾报 3）。skills 本体保留（只卸挂载）。
- **修 drop-caret 精确落点**：`dsh-drop-caret\lib\client.js` 适配 0.3.0 Lexical contenteditable —— 落点 DOM 选区 + Lexical 同步 + `input.actions.captureInsertion()`；偏移坐标改 detectText（`input.projection.detectText.length` clamp），多 URI 步进 +2；旧 textarea 路径保留。ego-browser 实测：已有文本 `ABCDEF` 中间 drop → 插在 ABC 与 DEF 之间；开头 drop 插在文本前；双 URI 顺序正确；已有 chip 的草稿 drop 正常。§4 的 drop-caret 残留限制已消除。**重装 dsh-drop-caret 会覆盖此补丁。**
