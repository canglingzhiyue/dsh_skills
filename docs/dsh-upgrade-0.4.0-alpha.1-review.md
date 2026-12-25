# DSH 0.3.0-rc.5 → 0.4.0-alpha.1 升级记录

日期：2026-12-25（Asia/Shanghai）

## 结论

- `@deepseek-ai/dsh` 已从 `0.3.0-rc.5` 安装为 `0.4.0-alpha.1`，安装前缀保持 `D:\ProgramsDev\nodejs`（Node 24.24.0 / npm 11.21.3 / pnpm 12.4.1）。
- **逆向模式 `reverse`、渗透模式 `pentest`、`pentest-executor` 均保留**：在临时 0.4 实例（端口 3099）上 `agentPresets/list` 返回 8 个 preset，三者均无 `broken`；`session/create` 分别以 `agentPreset: reverse`、`pentest` 成功（HTTP 200）。
- **dsh-skillhub 按用户要求卸载**（`dsh plugin --profile web remove @aa2246740/dsh-skillhub`），依赖、bundles、node_modules 与 lock 已移除。
- **dsh-pentest 是本地适配补丁**（上游最新仍 v0.3.0，无 0.4 兼容版）：打两处本地补丁后通过 0.4 兼容检查；未使用 `compatibility.json` 精确版本豁免。
- **主实例（3080，PID 229204）在写本记录时仍是旧 rc.5 进程**（安装器不能替换运行中的宿主内存镜像）；需要用户执行一次重启脚本，新版本才在主实例生效。写本记录时主实例尚未重启验收。

## 调研依据（官方迁移指南）

- 0.4 包内 `docs/upgrade-guide/README.md` 没有 `v0.3.0-rc.5` 段；rc.5 与 rc.4 的 843 个文件只有 `package.json` 不同（同代码重发）。
- 因此按官方 0.4 包索引把 **v0.3.0-rc.3（5 项）+ v0.3.0-rc.4（13 项）+ v0.4.0-alpha.1（11 项）共 29 篇中文指南**逐条核对；只读 v0.4.0-alpha.1 段会漏掉 workflow 移除与工具注册表迁移。
- 对本机有实际改动的是：
  - `v0.3.0-rc.3/workflow-ralph-removal`：删除 preset 中 `workflowEngine` 隔离、`workflow-ptc`、`tool-workflow`、`tool-ralph` 行；本机 preset 无 `toolOrder`、无调用 workflow/ralph 的技能文本命中。
  - `v0.4.0-alpha.1/new-file-preview-removal`：`ui-sidebar-documentpreview.newFilePreview` 已无效，删除该 profile 覆盖项。
  - `v0.3.0-rc.4/tool-registry-selector`：本机 preset 没有 `@deepseek-ai/dsh-agent-tool-presentation`，0.4 `dsh-base` 自带 `tool-registry-native` 根，无需补行。
  - 其余（agent factory、request-finish、subagent results、agent carrier、parentAgentOptions、compaction、credentials、CUA 等）逐条扫描后本机 profile/插件无相关使用，未改代码。

## 本机改动

### 1. DSH 与 profile（逆向模式）

- 全局安装：`D:\ProgramsDev\nodejs\npm.cmd install -g @deepseek-ai/dsh@0.4.0-alpha.1 --no-fund --no-audit`。
  - 首次失败 `EBUSY`：旧 rc.5 的 3 个 CUA 辅助进程占着旧 `dsh-cua-windows\...\win-x64`；只停了这些辅助进程（未停主宿主 PID 229204）后用同一命令重试成功（changed 655 packages）。
  - npm 仍提示 4 个 install-scripts 未执行（dsh-subprocess-local / koffi / node-pty / protobufjs）；升级前 rc.5 同样如此，本会话 shell 工具仍正常，暂按既有接受方式记录。
- `C:\Users\y\.dsh\profiles\web\cordis.patch.yml`：删除 reverse preset 的 `delegation` 组 `isolate.workflowEngine`、`workflow-ptc` / `tool-workflow` / `tool-ralph` 三块及相关注释；删除顶层 `ui-sidebar-documentpreview` 覆盖。未新增 `progress-updates`，保持最小改动。
- `@howmp/dsh-pentest@0.3.0`（上游 fork `guaidao2/dsh-pentest`，上游最新 v0.3.0，npm latest 仍 0.1.0-rc.37）：
  - `node_modules\@howmp\dsh-pentest\cordis.patch.yml`：删除 `delegation` 组的 `isolate.workflowEngine` 和 `workflow-ptc` / `tool-workflow` 行（与官方迁移指南一致，保留 `agentPreset: pentest-executor` 等其余配置）。
  - `node_modules\@howmp\dsh-pentest\package.json` 的 `peerDependencies` 中 `@deepseek-ai/dsh-storage`、`@deepseek-ai/dsh-storage-domain`、`@deepseek-ai/dsh-tools` 从 `^0.3.0-rc.1` 放宽为 `>=0.3.0-rc.1 <0.5.0-0`（0.4 兼容检查据此判定通过）。
  - 代码层由子代理逐 API 核对：用到的 `defineDomain` / `storageDomain.open` / `defineTool` / `ctx.tools.register` 等在 0.4 仍在；未用被移除 API。
  - **重装/升级 dsh-pentest 会覆盖这两处本地补丁，重装后需重打**；补丁步骤已写进 `plugins\dsh-pentest\RECIPE.md`。
- `@aa2246740/dsh-skillhub@1.0.11`：用户 2026-12-25 明确指示“可以直接卸载掉”；已执行 `dsh plugin --profile web remove @aa2246740/dsh-skillhub`，`package.json` 的 `dependencies`、`dsh.profile.bundles`、pnpm-lock 与 node_modules 条目均移除。`$DSH_HOME\skillhub\` 里 20 KB 历史开关数据是用户数据，暂保留未删（未入账本）。
- 其他插件（dsh-ding 1.1.2、dsh-think-zh 1.1.2、dsh-drop-caret 0.2.3、@local/dsh-session-proxy 1.0.0、vendor 三件、reverse-mcp-activator）均通过 0.4 manifest 判定；静态 API 核对通过，除 roster/会话创建外的插件 UI 交互尚待重启后人工验收（dsh-ding 的 `agent/status` 语义、drop-caret 落点、session-proxy 等）。
- `config\cordis.patch.yml`、`config\profile\package.json` 已与本机 profile 同步（含用户此前在 UI 里添加的模型/界面覆盖项）；`config\profile\pnpm-workspace.yaml` 未变。

### 2. 数据与备份

- 升级前完整备份在 `D:\ProgramsDev\dsh-upgrade-backup\pre-0.4.0-alpha.1-20261225\`：
  `nodejs-0.3.0-rc.5\`（完整全局 nodejs）、`profile-web\`、`plugins\`、`agent-presets\`、`local-plugins\`、`storages\`。
- 0.4 首次启动会把 workspace / schedule 存储域迁到 v3（旧版不再读）；升级前另备份了 `$DSH_HOME\storages\workspace.json`、`schedule.json` 及旧 `.bak` 到上述 `storages\`。
- 临时 0.4 实例启动/迁移成功；渗透记录的 `storages\pentest-sessions.db` 未改。

## 验收证据（2026-12-25，主实例重启前）

- `dsh --version` → `0.4.0-alpha.1`；`dsh --profile web --dump-config` exit 0、stderr 为空（不再有跳过 pentest/skillhub 的警告）。
- 0.4 包内 `evaluatePluginCompatibility` 复核剩余 8 个非官方包全部 compatible（含打了本地补丁的 `@howmp/dsh-pentest@0.3.0`）。
- 临时 0.4 实例（端口 3099，同 profile、同 DSH_HOME）启动约 4s 输出 URL，stderr 仅证书提示；`POST /api/agentPresets/list` 返回 8 个 preset：
  `standard`（default）、`pentest`（渗透模式）、`chat`、`ptc`、`minimal`、`cordis`、`reverse`（逆向模式）、`pentest-executor`（渗透执行（子 agent））；**均无 `broken`**。
- `POST /api/session/create`：
  - `agentPreset: reverse` → HTTP 200，`session-226b0899-fbc1-483d-b31c-d53e2db53fe2`
  - `agentPreset: pentest` → HTTP 200，`session-a7c31d27-5c36-4951-846f-b803f4dc1759`
  两个空白测试会话已留在会话库（无害，可人工删除）。
- 临时实例已停止，3099 不再监听；主实例 3080 仍由旧 PID 229204 提供（rc.5 内存镜像）。

## 重启后待办（必须）

1. 用户执行 `pwsh -NoProfile -File D:\AI_python\skills_backup\docs\scripts\restart-dsh-web.ps1`（默认 `DshRoot` 已是 `D:\ProgramsDev\nodejs`，日志 `C:\Users\y\.dsh\logs`），重启主实例使 0.4 生效。
2. 重启后复核：`dsh --version`、3080 的 URL/日志无 `skipping profile bundle` / activate 失败；新会话可看到「逆向模式」「渗透模式」并能各建一个会话。
3. 重启后可清理：
   - 旧 CUA 辅助进程已停；npm 重试留下的 `D:\ProgramsDev\nodejs\node_modules\@deepseek-ai\.dsh-KHD3pGHy`（仅 koffi 文件被旧宿主锁住）待宿主退出后删除；
   - 临时目录 `.team\`（本项目的调研下载与证据）待清理；
   - 大体积升级前备份 `D:\ProgramsDev\dsh-upgrade-backup\pre-0.4.0-alpha.1-20261225\`（约 1.2 GB）在确认主实例运行稳定后按用户偏好处理。

## 风险与回退

- 0.4.0-alpha.1 是 alpha；插件代码层静态核对不等于完整运行时验证。若主实例重启后异常：停止主宿主后可用备份 `pre-0.4.0-alpha.1-20261225\nodejs-0.3.0-rc.5\` 替换全局环境（或 `npm install -g @deepseek-ai/dsh@0.3.0-rc.5`），并还原备份的 profile 配置；workspace/schedule 若已迁 v3，旧版需要还原备份的 `storages\` 文件（会丢失备份后的新增状态，谨慎）。
- 局部补丁随重装丢失：dsh-pentest 重装后若不重打 peer 范围与 cordis 行，0.4 会再次拒载或预设 broken；救济见 RECIPE。
- skillhub 已卸载；`$DSH_HOME\skillhub\` 历史数据可保留作恢复参考，重装前先确认上游有 0.4 兼容版本。

## 附：团队调研产出（已归档摘要）

- task-1 / `.team/01-dsh-0.4-delta.md`：官方指南 29 篇逐条映射、profile/pentest 精确删行、storages 备份提醒。
- task-2 / `.team/02-plugin-compat.md`：9 组非官方插件 manifest/API 审计与上游版本查询；结论为无上游 0.4 兼容版，skillhub 后被用户决定卸载。
