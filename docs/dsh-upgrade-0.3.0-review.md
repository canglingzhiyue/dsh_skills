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

## 4. 主实例重启后必须再验的 UI 项（主实例尚未重启，未验证）

这些项在临时实例里无法或未做 UI 级实测：

- [ ] 重启主实例（关掉 PID 213116 的 node 进程，再跑 `dsh web`；可先演练再执行：
      `pwsh -File docs\scripts\restart-dsh-web.ps1`（演练）→ `... -Apply`（停旧起新））；确认 3080 起来、HTTP 可访问、无 fatal 日志。
- [ ] 新会话选择器里能看到「逆向模式」「渗透模式」；各新开一个会话不报错。
- [ ] 逆向模式会话：`mcp__*` 工具按需出现（analyzer / reqable；wireshark / aidbg 路径修好前不会有）。
- [ ] 渗透模式会话：对话页出现「渗透」标签页与 9 个 `pentest_*` 工具；历史库 `storages\pentest-sessions.db` 可读、旧数据未丢。
- [ ] 设置 → skill&mcp 面板渲染正常（1.0.11 修掉 `useAnchoredPosition`）。
- [ ] dsh-ding：跑一轮对话后能响铃 / 弹通知（验证 `snapshotEvents` 与 phase 补丁真实生效）。
- [ ] dsh-drop-caret：输入框 `@` 引用等触发行为正常（若坏 → 自改或临时移除）。
- [ ] `@local/dsh-session-proxy`：会话代理开关与 `/dsh-proxy/*` 路由实际可用。
- [ ] vendor 三件（webview-clipboard / vscode-file-links / vscode-open-external）在 VS Code 扩展里正常（配套扩展需 ≥ v1.1.8）。
- [ ] 会话历史可打开（`$DSH_HOME\sessions` 未动）。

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

升级与临时实例重启演练**通过**：DSH 0.3.0-rc.2 在 Node 24.24.0 下可启动，`--dump-config`、
preset 结构检查、diff-with-standard 全部通过；roster 里逆向/渗透模式健康且可创建会话，MCP 激活器与
skillhub 均工作；0.2.2 时代的三条修复继续成立。**主实例重启与 UI 级实测仍待用户完成后补齐
§4 勾选**；遗留的 wireshark/aidbg MCP 路径缺失与本次升级无关。
