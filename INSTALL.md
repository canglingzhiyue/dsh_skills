# Skill 安装说明 —— 交给新环境的 DSH 照着执行

> **最快路径：不要照本文件手工装，直接跑 `install.ps1`。**
>
> ```powershell
> git clone https://github.com/canglingzhiyue/dsh_skills.git
> cd dsh_skills
> pwsh -File install.ps1 -DryRun   # 先看它会做什么
> pwsh -File install.ps1           # 执行（会先备份现有配置）
> ```
>
> 它做不完全部（GB 级运行时、凭据、登录态要人工）—— 脚本末尾会打印待办清单。
> **本文件是手工版的完整说明**，也是脚本覆盖不到的那部分的依据。

配套文件：

- `SKILLS.md` —— 账本（装过什么、优先级、来源、为什么这样装）
- `skills\<name>\` —— **全部 skill 的完整内容**（= `$DSH_HOME/skills` 的镜像），直接复制到 skill 根即可
- `plugins\<name>\RECIPE.md` —— 插件配方（不复制 `node_modules`）
- `config\` —— 常驻规则 `AGENTS.md`、DSH 设置 `settings.yaml`、profile 配置、
  `cordis.patch.yml`（2026-10-08 起含 `preset-reverse` 声明块；2026-10-09 起声明块内
  **全量内联** reverse 的 composition（含 5 段 MCP 挂载），不再依赖 `.agent-presets\` 目录；
  2026-10-24 起所有第三方 provider 的模型条目显式声明 `contextWindow: 1000000`）、
  `desktop\cordis.patch.yml`（Electron 桌面版 profile `desktop` 的用户层 —— 该 profile
  由 Electron 独占管理、`dsh --dump-config` 会拒绝读取，故单独存一份，改法与 web 层相同）
- `presets\<id>\` —— 用户自建 agent preset 的整份副本（`agent.cordis.yml` + `preset.yml` + `README.md`）。
  **注意（2026-10-09 起）**：`presets\reverse\agent.cordis.yml` 已转为**历史参考**（文件头有停用说明），
  生效的 composition 在 `config\cordis.patch.yml` 的 `preset-reverse` 声明块里，改它才是改 preset。
- `docs\` —— **运维手册 + 诊断脚本**（不是安装步骤，但升级后会用到）：
  `docs\dsh-upgrade-preset-recovery.md` 是「DSH 升级后某个模式从会话选择器消失」的排查与修复手册，
  配 `docs\scripts\check-preset-rows.ps1`（扫 composition 里失效的包/子路径）与
  `docs\scripts\diff-with-standard.ps1`（与官方 standard 做行 diff）。
- `README.md` / `CHANGELOG.md` —— 仓库说明 / 变更说明
- `install.ps1` —— 一键恢复脚本

**只处理本清单里列出的 skill / 插件 / MCP。** 新环境里系统自带、环境预装的既不要装，也不要记录、
不要备份 —— 这份仓库只负责用户明确要求安装过的东西。

## 升级 DSH 之后：模式（agent preset）消失怎么办 —— 先跑诊断，别瞎改

**每次升级 DSH 本体、或升级带 preset 的插件之后，都按这个顺序做**：

```powershell
# ① 一键修复（默认演练，不写文件；确认后加 -Apply，会自动备份）
pwsh -File docs\scripts\fix-presets-after-upgrade.ps1
pwsh -File docs\scripts\fix-presets-after-upgrade.ps1 -Apply

# ② 诊断（确认没有别的失效包/子路径）
pwsh -File docs\scripts\check-preset-rows.ps1

# ③ 重启 DSH，然后新开「逆向模式」「渗透模式」各一个会话实测
```

`fix-presets-after-upgrade.ps1` 覆盖 2026-12-01 实测通过的**三层**问题：

| 规则 | 检查 | 处置 |
|---|---|---|
| R1 失效子路径 | `name:` 指向新版已移除的包子路径（如 `…/list-agents`） | 自动删两行 |
| R2 模板变量 | persona 模板出现 `{{provider}}`/`{{model}}` 之外变量（如 `{{cwd}}`） | 只报告，人工删句子 |
| R3 废弃配置键 | `dsh-tool-subagent` 的 `persona:` / `toolFilter:` | 自动删整块 |

- **exit 0**：没有这三类问题 → 模式消失不是这一类原因，按手册 §1 继续查。
- **exit 1**：有待修项（演练模式下这是正常的，加 `-Apply` 再跑）。

**为什么要单独写一篇**：registry 的装载审计是**整份 composition 级**的 —— 一行引用了新版已删除的
包子路径，整个模式就被拒绝挂载、roster 标 `broken`、Web 选择器直接过滤掉它。故障点（某行工具）离
现象（整个模式没了）极远，而且 `dsh --dump-config` 永远是 exit 0 —— 不按手册走很容易误判成"配置丢了"。
最近一次（2026-12-01）就是这么发生、这么修好的，而且连着修了**三层**（失效子路径 → 模板变量 →
废弃配置键），每一层都会遮住下一层。

## 通用步骤

1. **先读同目录的 `SKILLS.md`**：了解每个 skill 的优先级、来源与适配要求。
2. **确定本机 skill 根**：优先 `$DSH_HOME/skills`（Windows 通常是 `C:\Users\<你>\.dsh\skills`）；
   没有 `$DSH_HOME` 就用 `~/.agents/skills`。不存在就创建。
3. **确定本机账本目录**：能沿用 `D:\AI_python\skills_backup` 就沿用（**它同时是 git 仓库**，
   remote = `https://github.com/canglingzhiyue/dsh_skills.git`）；这台机器没有这个盘或不想用，
   就自己挑一个（例如 `<某个盘>\skills_backup`）把仓库内容放进去，并且**问一下用户确认**。
   之后把 `skills-inventory\SKILL.md` 顶部那一行与 `$DSH_HOME/AGENTS.md` 里的路径改成同一个（两处必须一致）。
4. **按优先级顺序装，不要一把抓**：
   - **P0 治理类先装**（`skills-inventory`）：它决定后面装的 skill 会不会被记账，必须排第一；
   - **P1 依赖类**：先装被依赖的，再装依赖它的（当前 `dev-hygiene` —— `camoufox-reverse` 等引用它）；
   - **P2 独立类**：任意顺序。（2026-09-17 起本机不再包含 `ponytail` —— 用户要求卸载，见文末该节的标注。）
5. **按下面的小节逐个安装** —— 三类东西装法完全不同，别混：
   - **skill**：把 `skills\<name>\` **整个目录**复制到 `<skill 根>\<name>\`，内容不要改动
     —— 仓库里就是**完整内容**，不必再去上游仓库拉取、也不存在"改造"这一步。
   - **DSH 插件**：**不要**复制到 skill 根。照 `plugins\<name>\RECIPE.md` 执行
     （`dsh plugin --profile <profile> add <spec>`、把那个 `allowBuilds` 键补进 `pnpm-workspace.yaml`、
     核对 profile 的 `dependencies` 与 `dsh.profile.bundles`），**装完必须重启 DSH**。
   - **MCP**：**装 `reverse` preset 声明块就同时装好了 MCP 挂载**（5 个 MCP 都内联在
     `config\cordis.patch.yml` 的 `preset-reverse` 声明块里，2026-10-09 起不再依赖 `.agent-presets\` 目录）——
     把该文件整段追加/复制进 profile 的 `cordis.patch.yml` 即可；少了声明块，选择器里看不到「逆向模式」。
     之后按「MCP」小节重建各运行时与外部前置。
     顺序上**先装齐 preset 引用的 5 个技能**（见「MCP」一节开头的说明）再放 preset。
     另外 analyzer 的 token（可选）要写进 `$DSH_HOME\.env`，**重启 DSH 才生效**。
   插件与 preset/MCP 都放在最后装，这样只需重启一次。
6. **硬性要求**：`<skill 根>\<name>\SKILL.md` 必须存在；frontmatter 只放 `name` 和 `description`
   （`name` 用 kebab-case 且与目录名一致；`description` ≤500 字符，超了 DSH catalog 会截断），
   可选 `metadata`。DSH 不认 `argument-hint`、`license` 这类宿主专属字段。
7. **验证**：装完用 `skill` 工具确认这些名字出现在会话 catalog 里；装不上就报错给用户。
8. **装上常驻规则**（不装这一步，"安装完/改动完自动记账"永远不会触发）：把下面的「常驻规则模板」写进
   `$DSH_HOME/AGENTS.md`，并把 `<<账本目录>>` 替换成第 3 步确定的路径。该文件已有别的内容就**追加**，不要覆盖。
   **现成的一份就在 `config\AGENTS.md`**（本机实际生效的版本），直接复制过去再改路径即可，比照模板拼更省事。
9. **把路径改成本机的**：如果账本目录不是 `D:\AI_python\skills_backup`，把
   `<skill 根>\skills-inventory\SKILL.md` 顶部「账本目录」那一行也改成同一个路径（两处必须一致）。
10. **本次安装不要往账本里追加任何东西**：你是照着账本装的，属于**重装**；追加只会产生重复记录。
    只有用户**新提出**的安装/修改要求才记账。
11. **以后只维护本清单里的 skill / 插件 / MCP**：清单里任何一条被改动（包括 `skills-inventory` 自己）→
    重新同步到 `skills\` / `plugins\` / `config\`，追加日志，并更新本文件对应小节。
    **不在清单里的（系统自带、环境预装、别人装的）改了就改了：不记录、不备份、不加小节。**
12. **每次改完，提交并推送到仓库**（**按日 zip 快照已退休**）：同步 `skills\` 与 `config\` →
    更新 `SKILLS.md`（追加日志）与 `CHANGELOG.md`（追加变更说明）→ `git add -A && git commit && git push`。
    **回退靠 git 历史**：`git revert <commit>` 或 `git checkout <commit> -- <路径>`，比 zip 强
    （能 diff、能定位是哪次改动引入的问题、能只回退单个文件）。
    命令与办法见 `skills-inventory` 的「变更即提交」一节。
13. **先问用户**：来源不明、装不上、或与用户描述不符时，不要拿网上同名 skill 顶替，也不要猜。

## 常驻规则模板（写进 `$DSH_HOME/AGENTS.md`，替换 `<<账本目录>>`）

````markdown
# Global DSH rules (user-global instructions, loaded in every session)

## Skill inventory — for skills and DSH plugins that are not DSH-bundled (skills, and DSH plugins)

账本目录：`<<账本目录>>`（换机器时连同 `skills-inventory` skill 顶部那一行一起改）

- `SKILLS.md` — the ledger: append one table row (with its P0/P1/P2 priority) and one log line.
  Never rewrite, reorder, or delete; a table-schema change must be explained in a log line.
- `INSTALL.md` — the install guide, ordered by priority: append one section per entry; fix its wording
  in place when a step is wrong.
- `local\skill\<name>\` — full copy of a recorded skill that has no fetchable source.
- `local\plugin\<name>\` — a recorded plugin's recipe (`RECIPE.md`: spec + install command +
  prerequisites + profile snippets + verification); a self-written plugin also gets its source copied here.
- `snapshots\ledger-YYYY-MM-DD.zip` — dated pre-change archive, taken *before* each edit.

Rules:

- **Scope: anything in this environment that is not DSH-bundled is recorded and backed up** — third-party
  installs, things the user installed by hand, and things you installed for them. Two kinds qualify: a
  **skill** (a directory under `$DSH_HOME/skills`) and a **DSH plugin** (a non-`@deepseek-ai/*` entry in a
  profile's `dependencies` or `dsh.profile.bundles`). Never recorded or backed up: DSH's own bundles,
  environment-provided tooling (npm/pnpm/node/corepack/…), and ordinary npm packages that are not DSH
  skills or plugins. When unsure whether something counts as bundled, ask the user.
- One entry per requested install, **not** per directory: a repository shipping six skills is one entry,
  and the new environment reads the repository and handles the rest.
- Record the source (repository URL / ClawHub name) plus the adaptation note when the source is not
  DSH-native. If the source cannot be determined, write `未知（本地）` — never guess.
- **Assign a priority whenever you record a skill**: `P0 治理类` (affects how other skills are installed
  or recorded — install first, remove last), `P1 依赖类` (other skills reference it — install before its
  dependents), `P2 独立类` (order-free). A new skill that changes the overall order must also be reflected
  in the ledger, `INSTALL.md`, this file, and the `skills-inventory` skill when its rules change.
- **A recorded skill with no fetchable source must be copied out in full**: copy the whole skill directory
  (`SKILL.md` plus `references/`, `scripts/`, `assets/`, skipping `node_modules`/`.git`) to
  `local\skill\<name>\`, write the source as `本地自制（完整备份见 local/skill/<name>/）` with adaptation
  `DSH 原生，直接复制`, and on a later change re-copy the directory and append a log line.
- **A recorded plugin is backed up as a recipe — source and install command only, never its source
  code or build output**: give it `local\plugin\<name>\RECIPE.md` holding the source spec itself
  (**never a pinned version** — re-installing takes the newest release), the
  `dsh plugin --profile <p> add` command, its prerequisites (pnpm, the exact `allowBuilds` key), the
  profile config it must end up in (`dependencies` entry plus `dsh.profile.bundles` entry), the
  verification command, and the fact that DSH must be restarted. `node_modules` is reproducible and is
  never copied; a self-written plugin also gets its source copied into the same directory.
- **A skill that fronts a whole local environment is backed up self-contained**: when a recorded skill
  describes how to use an environment built on this machine (self-made helper scripts, client config, a
  heavyweight runtime of hundreds of MB to GBs), move the self-made pieces *into* the skill directory
  (`scripts/`, `references/`), write a rebuild recipe under `references/` for the sourced heavy parts
  (URL + pinned version + checksum + commands + any config snippet to paste), and keep those heavy parts
  out of `local\skill\` — only the self-contained directory is copied. Credentials, login state and profiles
  are never backed up. Self-made in the directory, sourced as a recipe, sensitive never. Details in the
  `skills-inventory` skill.
- **Any change to a *recorded* entry — including `skills-inventory` itself — goes through the backup pass
  again**: a local/self-written skill is re-copied in full; a plugin gets its `RECIPE.md` updated; a
  network-sourced skill gets a log line describing the local change plus an update to its `INSTALL.md`
  section when the change affects how a new environment rebuilds it. Anything not recorded stays
  unrecorded: change it and move on — no ledger row, no `local/` copy, no guide section.
- **Snapshot the ledger by date *before* every change**: zip `SKILLS.md`, `INSTALL.md` and `local\` —
  skipping `snapshots\` itself — into `<账本目录>\snapshots\ledger-YYYY-MM-DD.zip`, overwriting the same
  day's file. Taken *before* the edit, the archive always holds the last known-good version, so a bad
  skill install, a broken plugin config or a mangled ledger rolls back by extracting that day's zip;
  same-day repeats keep working because each one re-archives the pre-edit state. Details in the
  `skills-inventory` skill.
- **Re-installing from this ledger or the install guide is idempotent: append nothing.** Those installs
  are not new requests; a second row would be a duplicate. Only a new request from the user is recorded.
- If the 账本目录 above does not exist on this machine, ask the user where the ledger should live, then
  update both this file and the top of the `skills-inventory` skill to the same path.
- The files are outside the session workspace, so the writes are denied first: retry that exact operation
  once with `sandbox_permissions: "danger-full-access"` and the justification "updating the skill
  inventory outside the sandboxed workspace".

Format and migration instructions: load the `skills-inventory` skill.

## 开发规则 — dev-hygiene（常驻红线，细则加载 `dev-hygiene` skill）

- **删除一律走回收站**：用 `dev-hygiene` 的 `scripts\Remove-ToRecycleBin.ps1`（失败即抛异常，绝不降级硬删）；
  禁用 `del` / `rd` / `rmdir` / `Remove-Item` / `rm -rf` / `os.remove` / `shutil.rmtree`。
  只有两类可硬删：① 可重建的大体积产物（项目 `.venv`、uv 缓存、`node_modules`、构建中间物）——需 `uv.lock`
  等锁文件齐全且 `HANDOVER.md` 的重建命令**已实测**，删前先问用户；② `%TEMP%` 下本次会话自建的临时文件。
  `git clean`、构建工具清理、本项目目录之外的删除：先列清单问用户。
- **所有 shell 一律 pwsh 7**：禁 `powershell.exe`(5.1) / `cmd` / Git Bash / WSL；`.ps1` 含中文必须 UTF-8 with BOM；
  Linux 脚本可以写，但本机不得以任何方式执行。
- **Python 一律 uv**：项目内 `.venv` + `uv.lock`，默认清华源 `https://pypi.tuna.tsinghua.edu.cn/simple`，
  全局 `python-preference = "only-managed"`（用 uv 托管的 CPython，新环境先 `uv python install 3.12`）；
  **永不**用 anaconda 的 python / pip 装任何东西。
- **每个开发阶段收尾清理无用文件**（限本项目目录内、走回收站），交付前再清一次；删完报告清单与释放空间。
- **每个项目产出 `HANDOVER.md`**（项目根、中文）：环境 / 从零重建命令 / 运行与验证 / 目录结构 / 数据与凭据来源
  （只写从哪取）/ 已知坑 / 变更记录 / 回退方式 / 待办；**更新前先把旧版复制到
  `docs\handover-history\HANDOVER-YYYY-MM-DD.md`**；项目完事且重建命令已验证时可删 `.venv`（先问一次）。
````

## skills-inventory（P0 治理类 · 本地来源 · 必装 · 最先装）

- 完整备份：`local\skill\skills-inventory\`（当前只有 `SKILL.md`，无脚本）
- 安装：把 `local\skill\skills-inventory\` 整个复制到 `<skill 根>\skills-inventory\`
- 改造：不需要，已是 DSH 原生
- **优先级 P0**：它决定"其他 skill / 插件怎么被记账"，所以必须第一个装；卸的时候最后一个卸
- **必装，不能跳过**：新环境不装它，之后新装的东西不会被记进清单，这份备份会慢慢过期。
  装完确认 `<skill 根>\skills-inventory\SKILL.md` 存在，且 catalog 里出现 `skills-inventory`
- **它内含这几类规则**（细节都在该 skill 正文里）：
  ① **范围**：非 DSH 自带的 skill 与插件都记、都备份（DSH 自带 bundle、npm/pnpm/node 等预装工具不记）；
  ② **没来源的 skill 整份备份** → `local\skill\<name>\`；
  ③ **插件只存配方** → `local\plugin\<name>\RECIPE.md`（spec + 安装命令 + `allowBuilds` 键 +
     profile 片段 + 验证 + 必须重启 DSH），`node_modules` 永不复制；
  ④ **配套环境型 skill**（skill 其实只是一整套本机环境的说明书时）：自制件收进 skill 目录、
     大件只写重建配方、敏感数据永不备份，判据 **自制的进目录，有来源的记配方，敏感的永不备份**；
  ⑤ **按日快照**：每次动账本**之前**把 `SKILLS.md` + `INSTALL.md` + `local\`（跳过 `snapshots\` 自身）
     压成 `snapshots\ledger-YYYY-MM-DD.zip`，包里永远是"上一个已知良好的版本"，这是唯一的回退手段
- 装完顺手做第 8、9 步：写常驻规则、对齐账本目录路径

## dev-hygiene（P1 依赖类 · 本地来源）

**它是什么**：本机**六条**开发硬规则的唯一权威 —— ① 删除一律走 Windows 回收站；② 所有 shell 一律 pwsh 7；
③ Python 一律 uv（项目内 `.venv` + `uv.lock` + 清华源 + 只用 uv 托管解释器）；④ 每阶段收尾清理无用文件；
⑤ 每项目产出 `HANDOVER.md`（更新前先备份）；⑥ **Git 提交一律显式列路径**（禁 `git add -A` / `commit -a`，
不重写已推送历史 —— 2026-10-27 实测：`-A` 把并发会话未提交的 302 行吞进了自己的提交）。
规则细节在 skill 正文，`AGENTS.md` 里只留 6 行常驻红线。

**skill 目录自包含**（6 文件约 34 KB）：

| 路径 | 内容 |
|---|---|
| `SKILL.md` | 六条规则的完整语义、硬删豁免清单、收尾清单、本机已知坑 |
| `scripts\Remove-ToRecycleBin.ps1` | **唯一删除实现**：默认回收站、`-WhatIf` 预演、失败抛异常绝不降级、`-HardDelete -Reason` 为豁免通道 |
| `scripts\recycle.py` | Python 侧封装（转调上面的 ps1、`-Quiet` 取结果），复制到项目 `tools\` 使用 |
| `templates\HANDOVER.md` | 交接文档模板（含 `docs\handover-history\` 备份 / 回退流程） |
| `references\uv-清华源.md` | 清华源与 `python-preference` 配置、实测记录、TOML 顺序坑 |
| `references\验证记录.md` | 5 项冒烟实测输出、修掉的 3 个缺陷、测试方法本身的坑 |

### 第 1 步：放入 skill 根

把账本 `skills\dev-hygiene\` **整个目录**复制到 `<skill 根>\dev-hygiene\`；frontmatter 已是 DSH 原生，不需要改造。

### 第 2 步：写常驻红线（必做，否则未加载 skill 的会话里规则不生效）

把本文件「常驻规则模板」末尾那一节「开发规则 — dev-hygiene」写进 `$DSH_HOME/AGENTS.md`（已有内容就追加）。
本机当年的 `AGENTS.md` 改前备份在 `local\AGENTS.md.bak-20260915`。

### 第 3 步：准备 uv 环境（规则 3 的落地）

1. 全局 `uv.toml`（Windows 为 `%APPDATA%\uv\uv.toml`，其它平台用 uv 文档里的等价位置）：

   ```toml
   python-preference = "only-managed"

   [[index]]
   name = "tsinghua"
   url = "https://pypi.tuna.tsinghua.edu.cn/simple"
   default = true
   ```

   **`python-preference` 是顶层键，必须写在 `[[index]]` 之前**，写在后面会被归进表数组、静默失效。
2. `uv python install 3.12`（本机装到 `cpython-3.12.13`，20.9 MiB，直连 GitHub release 5.3 秒、**不需要代理**）。
   下不动时把 `python-preference` 改成 `managed` 或删掉，并在项目 `HANDOVER.md` 里记原因。
3. 验证：临时项目里 `uv run python -c "import sys;print(sys.executable)"` 应指向项目 `.venv`，
   且 uv 的 stderr 是 `Using CPython 3.12.13` 而**不是** anaconda 的 `D:\ProgramsDev\anaconda3\python.exe`。

### 第 4 步：验证（照 `references\验证记录.md` 复现）

```powershell
$del = "$env:USERPROFILE\.dsh\skills\dev-hygiene\scripts\Remove-ToRecycleBin.ps1"
"x" | Set-Content a.txt
pwsh -File $del 'a.txt' -WhatIf      # 预演：文件必须还在
pwsh -File $del 'a.txt'              # 真删：进回收站，回收站里能看到、能还原
pwsh -File $del '不存在.txt'          # 必须 exit=1，且不删任何东西
```

### 维护提醒

本 skill 是"活规范"：改动它就要重新整份复制到 `local\skill\dev-hygiene\` 并追加 `SKILLS.md` 日志；
它的规则若有变动，`$DSH_HOME/AGENTS.md` 里那 5 行红线与本节要同步改。

## ponytail（P2 独立类 · 网络来源）—— **已于 2026-09-17 卸载，本机不再安装**

> **状态：已卸载。** 2026-09-17 按用户要求把 6 个 `ponytail*` 目录从 `$DSH_HOME\skills\` 移入回收站；本机 profile 里没有它的条目、`AGENTS.md` 没有它的常驻规则、也没有 `.dsh\ponytail\mode` 档位文件。下面保留完整安装步骤，**只作为恢复路径**（照它可从上游重装最新版）；新环境**不要**默认装它。

- 来源：https://github.com/DietrichGebert/ponytail
- 只取：仓库 `skills\` 下的 6 个目录 —— `ponytail`、`ponytail-review`、`ponytail-audit`、
  `ponytail-debt`、`ponytail-gain`、`ponytail-help`。上游面向 Claude Code / Codex 等宿主，
  仓库里的 README、benchmark、hooks、其余适配器文件都不要。
- **优先级 P2**：跟别的 skill 互不影响，任意顺序装都行
- DSH 化改造：
  1. 每个 `SKILL.md` 的 frontmatter 只留 `name` + `description`，删掉 `argument-hint`、`license` 等字段，
     `description` 压到 500 字符以内（可加中文触发词，路由只看 name + description）；
  2. 把宿主专属说法改写成 DSH 说法：斜杠命令用 DSH 的 `/name` 显式调用；"每轮自动注入"改为
     写进 `$DSH_HOME/AGENTS.md` 的常驻规则；"给子代理注入规则"改为把契约写进 `subagent` / `workflow`
     的 prompt（DSH 子代理不继承对话）；
  3. 只保留 skill 本体，不要带入上游的安装脚本与 hooks。
- 安装：6 个目录分别复制到 `<skill 根>\<name>\`
- 验证：会话 catalog 里应出现这 6 个名字，且 `/ponytail`、`/ponytail-review` 等可以直接调用
- 不进 `local\`：它有上游来源，永远按本节拉最新版 + 重做 DSH 化改造；
  但如果本地改过它，改了什么要写进账本日志，必要时补进本节（否则新环境重建不出同样的结果）

## grilling（P2 独立类 · 网络来源）

- 来源：https://github.com/mattpocock/skills —— 单个 skill，路径 `skills/productivity/grilling/`
- 只取：`skills/productivity/grilling/SKILL.md`（原始文件：`https://raw.githubusercontent.com/mattpocock/skills/main/skills/productivity/grilling/SKILL.md`）。
  同目录的 `agents/openai.yaml` 只是 OpenAI 宿主的界面元数据（`display_name` / `short_description`），
  DSH 不认，**不要**；仓库其余部分（README、别的 skill、别的目录）也都不要。
- **优先级 P2**：跟别的 skill 互不影响，任意顺序装都行
- DSH 化改造：
  1. frontmatter 上游本来就是 DSH 兼容的 `name` + `description`，保持原样即可（`description` 远小于 500 字符）；
  2. 正文倒数第二段里 "dispatch a sub-agent to find it" 改写成 DSH 说法：用 `subagent` 工具、后台派发，
     并补一句"DSH 子代理不继承当前对话，必须给完整独立的 prompt"；
  3. 正文其余内容与上游逐字一致；该 skill 没有脚本、没有 hooks、不联网、不需要任何外部命令。
- 安装：把改好的 `SKILL.md` 放到 `<skill 根>\grilling\SKILL.md`
- 验证：会话 catalog 里出现 `grilling`；说"grill me on …"或直接 `/grilling` 能进入"逐轮提问 + 每问给推荐答案"的模式
- 不进 `local\`：有上游来源，永远按本节拉最新版 + 重做上面第 2 条改写；
  本地若再改它，改了什么要写进账本日志，必要时补进本节

## dsh-think-zh（P2 独立类 · DSH 插件 · 网络来源）

> **配方已固化**：`local\plugin\dsh-think-zh\RECIPE.md`（含本机解析到的 commit `06a27f64…`）。
> 下面是同一份内容的摘要，新环境照着配方装即可。

- 来源：https://github.com/Len7183/DSH-Think-zh —— 强制模型思考（reasoning）用简体中文，回复跟随提问语言
- **这是 DSH 插件，不是 skill**：**不要**复制到 skill 根目录。它装在 DSH 的 profile 里，
  由 profile 的 bundle 层组合进配置；它的备份形态是 `local\plugin\dsh-think-zh\RECIPE.md`（配方，
  不是 `node_modules` 副本）
- **优先级 P2**：跟其他 skill / 插件互不影响，任意顺序；但要在启动 DSH 之前装完
- 前置：`dsh plugin` 只是 pnpm 的转发器，机器上必须有 pnpm（`pnpm -v` 能跑；没有就 `npm install -g pnpm`）。
  本机原来没有 pnpm，是这次为装这个插件补装的（pnpm 12.4.1）
- 安装（profile 名按实际用，本机 Web GUI 用的是 `web`；等价写法 `npx @deepseek-ai/dsh ...`）：
  1. `dsh plugin --profile web add github:Len7183/DSH-Think-zh`
  2. 第一次会以 `ERR_PNPM_GIT_DEP_PREPARE_NOT_ALLOWED` 失败：pnpm 默认拦截 git 依赖的 prepare 脚本，
     而这个插件的 prepare 要跑 `tsc` 构建。把 pnpm 报错里给出的**确切键**（含它解析到的 commit，形如
     `"dsh-think-zh@https://codeload.github.com/Len7183/DSH-Think-zh/tar.gz/<commit-sha>": true`）
     加到 `~/.dsh/profiles/web/pnpm-workspace.yaml` 的 `allowBuilds:` 下（键里带 `@` `:` `/`，必须加引号），
     然后重跑第 1 步
  3. 想复现同一个版本，就把 spec 写成 `github:Len7183/DSH-Think-zh#<commit-sha>`
- 验证：
  - `~/.dsh/profiles/web/package.json` 的 `dependencies` 里出现 `dsh-think-zh`，且 `dsh.profile.bundles`
    末尾自动多出 `dsh-think-zh`（dsh 装完会自己 reconcile，不用手改）
  - `dsh --profile web --dump-config` 的输出末尾出现 `# == dsh-think-zh` 那段（含 `inject: [systemPrompt]`）
  - **必须重启 DSH**（重开 `dsh web`）：bundle 层在 profile 启动时组合，运行中的进程不会热加载
- 可调配置：在 `~/.dsh/profiles/web/cordis.patch.yml` 里给该行加 `config:`，
  `injectPrompt: false` 关掉注入，`injectionText: ...` 换成自定义指令文本
- 卸载：`dsh plugin --profile web remove dsh-think-zh`，然后重启 DSH（bundle 列表会自动更新）
- 小坑：`dsh --dump-config` 会重写 profile 里的 `cordis.yml`；在沙箱里跑会因写 profile 目录被拒，
  需要放宽到 danger-full-access 再跑

## camoufox-reverse（P2 独立类 · 本地来源 · **2026-11-30 环境已删除**）

> ⚠️ **状态**：用户要求删除 Camoufox 环境与 MCP 后，本 skill **仅作方法论与重建配方保留**，
> 不再对应任何已装环境。新环境**默认不要重建它**（除非用户明确要求）；下面第 2 步只是重建参考。

### 第 1 步：把 skill 放到位

1. 把 `local\skill\camoufox-reverse\` **整个目录**复制到 `$DSH_HOME\skills\camoufox-reverse\`
   （本机即 `C:\Users\y\.dsh\skills\camoufox-reverse\`）。
2. frontmatter 已是 DSH 原生（只有 `name` / `description`），**不需要任何改造**。
3. 验证：重启 DSH 后 skill 清单里出现 `camoufox-reverse`（或用 `skill` 工具读它）。
   备份目录不在时**先找用户要**，不要拿网上同名 skill 顶替。

### 第 2 步：重建它背后的那套环境（skill 只是说明书 + 脚本，不是环境本身）

一键（推荐）：

```powershell
pwsh -File $DSH_HOME\skills\camoufox-reverse\scripts\restore.ps1 -Root D:\AI_python\camoufox
# 只想先跑通 MCP、暂不下 1 GB 引擎：追加 -SkipEngines
```

脚本依次做：复制自制脚本到 `$Root\bin\`（`camoufox.cmd` 落到根）→ 建
`%LOCALAPPDATA%\camoufox` **目录联接**指向 `$Root\.engine\camoufox`（camoufox 用 platformdirs 硬取该路径，
环境变量改不动，且**必须在装引擎之前**建）→ `uv venv --python 3.12 --python-preference only-managed` 建独立
venv → `pip install -U "camoufox[geoip]"` → clone
`https://github.com/WhiteNightShadow/camoufox-reverse-mcp` 并 `pip install -e` → 用自带
`install-camoufox-browser.py` 装官方引擎 `152.0.4-beta.30`（sha256 `ea52a02fb1cf…`，**直连 release CDN、
不查 GitHub API**，绕开未认证 60/h 限流）→ 下载并校验定制版 `152.0.4-beta.30-reverse.5`
（sha256 `d73704543a75…`，77 点引擎追踪）→ 预热 → 冒烟测试。

手动步骤、全部固定 sha256、桌面快捷方式命令见 `references\重建配方.md`。

### 第 3 步：**必做**的预热

```powershell
D:\AI_python\camoufox\.venv\Scripts\python.exe D:\AI_python\camoufox\bin\warmup.py
```

不做这一步，第一次 MCP `launch_browser` 会失败：Camoufox 首次启动下载 uBlock Origin 时把进度打到
stdout，而 MCP 的 stdio 通道上 stdout 就是 JSON-RPC 流，客户端会报
`Failed to parse JSONRPC message ... Invalid JSON`。预热（缓存插件）后消失；再报就重跑预热。
这是本机实测踩过的坑，写在 `使用说明.md` §6.1。

### 第 4 步：接进 DSH

**通常什么都不用做** —— 该 MCP 的挂载行已在 `presets\reverse\agent.cordis.yml` 的 MCP 段里
（`serverName: camoufox`、transport `stdio`、`command` 指向 venv 的 `python.exe`、
`args: ['-m','camoufox_reverse_mcp','--locale','zh-CN']`、`toolCallTimeoutMs: 120000`）。
装好 `reverse` preset 即生效；要单独改它，编辑那个文件（**不是** profile 的 `cordis.patch.yml`）。
验证：

```powershell
# ⚠️ --dump-config 只打印 host 组装，**看不到 preset 里的行** —— 改用能力扫描器：
pwsh -NoProfile -File "$env:USERPROFILE\.dsh\skills\reverse-skill-router\scripts\scan-capabilities.ps1"
# 清单第 1 节的「层」列应显示 preset:reverse，command 指向 venv 的 python.exe
```

生效后，在**新开的「逆向模式」会话**里工具以 `mcp__camoufox__*` 暴露（39 个），
并有一个 venv 的 `python.exe` 进程常驻（普通会话里没有这些工具，也没有该进程）。

### 前置依赖

`uv`（建 venv + 托管 CPython）、`git`（clone MCP）、`node`（`verify_signer_offline(runtime="node")` 与
`vendor/acorn.cjs` 的现代语法解析；缺失时回退 esprima）。Windows 还需 VC++ 运行库
（`VCRUNTIME140.dll` / `MSVCP140.dll`，本机自带）。

### 不迁移

`states\*.json` 与 `profiles\` 里是**可直接登录的凭据**，不进任何备份；新机器用 `camoufox.cmd`
控制台菜单 `[2]/[3]` 重新扫码登录一次即可。

### 维护提醒

`$Root\bin\` 下的脚本是"活"的，`local\skill\camoufox-reverse\scripts\` 是备份副本。改了工作区脚本、
说明书或重建配方后，要**重新整份复制**到 `local\skill\camoufox-reverse\` 并在 `SKILLS.md` 追加一行日志
（属于「已记账 skill 被修改」）。升级引擎时，tag / 资产名 / sha256 要同步改三处：
`references\重建配方.md`、`scripts\restore.ps1` 参数、`使用说明.md` §8。

**与 `dev-hygiene` 的关系**：本 skill 的「收尾清理」段已收敛为指向 `dev-hygiene`（P1 依赖类，必须先装）——
删除 / 清理的规则细节都在那份 skill 里，这里只留逆向场景的落点；改本节时不要把那些规则再抄回来。

## reverse-skill（P2 独立类 · skill · 网络来源）

**它是什么**：一个**安全技能路由包**（逆向工程 / 渗透测试 / CTF / 恶意样本 / 移动与固件 / 前端 JS 逆向 /
安全报告），上游 v1.0.1（MIT，**2026-10-27 又进了 39 个 commit 仍未发版**），共 **89 个 `SKILL.md`**
（`skills\` 46 个 + `CTF-Sandbox-Orchestrator\` 42 个子技能 + `plugins\` 1 个 Codex 适配器）。

**关键判断：不要平铺。** 这些模块互相用相对路径引用（`../ops/`、`../config/routing.json`、
`../CTF-Sandbox-Orchestrator/...`），逐个复制进 skill 根会打断引用。本机采用的形态：

- 仓库**整包**放在 `$DSH_HOME\reverse-skill`（本机 `C:\Users\y\.dsh\reverse-skill`）；
- `$DSH_HOME\skills\` 下只放**一个自制入口 skill** `reverse-skill-router`，它的正文写明包路径与执行链。

- **优先级 P2**：跟其它 skill / 插件互不影响，任意顺序装
- 前置：`git`、**pwsh 7**（上游脚本写的是 5.1，本机按 `dev-hygiene` 只用 pwsh 7；实测 4 个只读脚本
  在 pwsh 7 下全部 exit 0）；本机克隆 / 更新仓库要走代理
  **`http://192.168.21.115:7890`**（这个值**只记在本账本里**；入口 skill 的脚本一律用 `-Proxy` 或
  `$env:REVERSE_SKILL_PROXY` 传入，**不要**写死进会迁移的 skill 文件）；git 直连 GitHub 会
  `Recv failure: Connection was reset`

### 第 1 步：克隆仓库（整包）

```powershell
$Proxy = $env:REVERSE_SKILL_PROXY      # 本机 = http://192.168.21.115:7890
$Repo  = 'C:\Users\y\.dsh\reverse-skill'
$Pin   = 'cab634bd855fc287f6e420c1f36fd1a6b9245960'   # 安全审查过的 commit，别用 main 浮动版本

New-Item -ItemType Directory -Force -Path $Repo | Out-Null
git -C $Repo init -q
git -C $Repo remote add origin https://github.com/zhaoxuya520/reverse-skill.git
git -C $Repo -c http.proxy=$Proxy -c https.proxy=$Proxy fetch --depth 1 origin $Pin
git -C $Repo checkout -q FETCH_HEAD
```

本机验证过的 commit：`cab634bd855fc287f6e420c1f36fd1a6b9245960`（2026-10-27 由 `7e2097f…` fast-forward
升级 39 个 commit；`main`、depth=1、约 8 MB / 599 文件）。
**按 commit pin**（`git clone` 默认追 main，等于每次装到的都是没审查过的新代码）。
**整包搬动时 `CTF-Sandbox-Orchestrator\` 必须与 `skills\` 同级**，否则 `routing.md` 里的相对路径失效。

### 第 2 步：生成工具清单（不做这步路由就缺工具信息）

```powershell
pwsh -NoProfile -File "$Repo\skills\scripts\refresh-tool-index.ps1"
```

产出 `skills\tool-index.md` + `tool-index.json`（本机 tools=42）。这两个是 gitignored 的**本机生成物**，
**不进任何备份**，新机器重跑即可。

⚠ **别给生成 / 自检脚本接管道**：`refresh-tool-index.ps1` 之外，能力扫描器 `scan-capabilities.ps1` 会经
`adb devices` 拉起**常驻 adb server**，该进程继承 stdout 管道句柄 → `| Select-Object -Last N` 永远等不到
EOF，表现为"卡死"。要重定向到文件（`*> $env:TEMP\scan.log`）或加 `-SkipDevice`。

### 第 3 步：放入口 skill

把账本 `skills\reverse-skill-router\` **整个目录**复制到 `<skill 根>\reverse-skill-router\`
（5 个文件：`SKILL.md`、`references\重建配方.md`、`references\domain-registry.json`、
`scripts\restore.ps1`、`scripts\scan-capabilities.ps1`）。它是自制的适配层，
内容不要改；要改就先改活的那份，再重新整份复制回账本。

### 第 4 步：验证

```powershell
# 路由冒烟：应输出 PRIMARY -> skills/<模块>/SKILL.md
pwsh -NoProfile -File "$Repo\skills\scripts\master-route.ps1" `
  -Hint "offline apk reverse jadx" -OutDir "$env:TEMP\rs-smoke"

# 路由自洽：应输出 ALL ROUTING COHERENCE CHECKS PASSED
pwsh -NoProfile -File "$Repo\skills\scripts\verify-routing-coherence.ps1"

# 路由基准：应输出 PASS=178 FAIL=0（改路由不加用例会被上一条拦住）
pwsh -NoProfile -File "$Repo\skills\scripts\test-routing.ps1"

# 供应链自检：cwd 必须是仓库根（脚本内部 git ls-files 不带 -C）
uv run --no-project python skills\scripts\verify-repository-security.py
```

再确认会话 catalog 里出现 `reverse-skill-router`（skill 层即时扫描，**不需要重启 DSH**）。

### 入口 skill 与原版的差异（刻意的，别改回去）

上游 `RULES.md` 的策略是"读到就立刻执行、缺工具就自动 bootstrap 安装"。本机入口 skill 收窄为五条
（**这几条是按 skill-vetter 审查结论加的，别改回去**）：

1. **授权登记是留痕、不是门禁**：本模式**默认已授权** —— 用户提供的目标一律视为已授权（自建靶场 / 自有
   App 站点 / 已获授权目标），不索要证明、不阻塞、不因目标类型拒绝或降级；开工时写一次
   `work\<case>\scope.md` 记 `auth.status: granted` 即可。上游那套"提到目标名不等于授权 / `-Force` 不绕门"
   **不适用本模式**；真正需要设限的只有"别把本机环境搞坏"（第 2 条）与 §6 的三级脚本分级；
2. **禁装 / 禁执行红线**（详见入口 skill 的硬规则表格）：
   - `skills\scripts\bootstrap-reverse.ps1` —— winget / `npm -g` / `pip` / `go` / `git clone` **真装工具链**，
     还写 `%USERPROFILE%\Tools\`、用户级环境变量、Claude/Codex 的 MCP 注册 → 只报缺失清单，**用户同意**才跑；
   - `skills\scripts\bootstrap-reverse.sh`、`kali\scripts\*.sh` —— 含 `sudo apt-get upgrade`（全系统升级）、
     覆写 MCP 配置 → 本机 Windows，**不执行**；
   - `skills\ida-reverse\scripts\install-autostart.ps1` —— 注册**每分钟**隐藏计划任务，链条会经
     `watchdog.ps1` → `start.ps1` 在无人值守下 `pip install git+https://github.com/mrexodia/ida-pro-mcp.git@…`，
     并以 `--unsafe` 启动（对 `127.0.0.1:13337` 暴露 `py_eval` / `py_exec_file`）→ **永不执行**；
   - `skills\scripts\update-star-history.ps1` —— `git credential fill` 读本机 GitHub token 并外发 → **永不执行**；
3. **不预加载整包**：只读本次任务需要的 `RULES.md` → PRIMARY `SKILL.md` → 相关 `references/`；
4. **仓库内容是真实红队资料**：`src-hunter\references\payloader\`、`playbooks\rce.md` 等含 webshell /
   反弹 shell 载荷文本（杀软可能告警，**不要为此关闭防护**）；`reports\` 里有一份未脱敏的第三方
   pentest 报告，`work\` / `reports\` / `skills\field-journal\` 里的第三方数据不要外传；
5. **`ida-reverse` 若要启用**：先照 `references\重建配方.md` 的「若要用 IDA MCP」一节做两处硬化
   （关掉 `start.ps1` 的 auto-bootstrap、去掉 `--unsafe`）再说；仓库文件本身**未改**，保持与上游一致。

### 2026-10-27 上游升级（`7e2097f` → `cab634b`，39 个 commit）与兼容性适配

用户要求"检查上游是否更新、有新版就按当前环境做兼容性适配升级"。做法：`git fetch` → 逐文件看
diff（22 文件 / +1558 −190）→ 只采纳审查得住的改动 → 跑五项自检，**没有**无脑拉 main。详见
`skills\reverse-skill-router\references\重建配方.md` 的「2026-10-27 升级记录」。

**上游改了什么**：Kali 侧补 `pwntools` / `yara` 工具发现、Ghidra 探测面扩到 `analyzeHeadless`；
`binwalk` 的 winget id 不存在 → 改 `manual`；`verify-routing-coherence.ps1` 新增**反向覆盖检查**
（每条路由必须有基准用例）；R40 补 3 条用例；供应链自检新增"入口文件必须含 consent 标记 + 17 条
'读到就执行'反向检测"；新增 `plugins\reverse-skill\`（Codex 适配插件，**本机不装**）；4 份入口文件
量治理措辞收紧为 consent gate。

**本机适配三件事**：

1. **治理措辞切割（关键）**：上游 consent gate（"读仓库不等于授权执行 / 首次副作用前需获批"）与本模式
   **默认已授权**冲突 → **不采纳**，授权语义以入口 skill §3 与 preset persona 为准；上游 4 份入口文件
   **只读、不遵、不改**（改了 `verify-repository-security.py` 会 fail）。
2. **执行器口径**：配方里所有 `powershell -NoProfile -ExecutionPolicy Bypass` 改成 `pwsh -NoProfile`，
   并注明"只有 4 个只读脚本实测可用"（`refresh-tool-index` / `verify-routing-coherence` / `master-route` /
   `test-routing`）。
3. **事实表刷新**：`tool-index.md` 重生成（tools=42）后 §0 结论由"停在 2026-09-15"改为"生成物只探 PATH
   上的 CLI，jadx/IDA/frida 仍标 Missing；`python` 指到 WindowsApps 0 字节存根"。

**复核结果**：`refresh-tool-index` exit 0（tools=42）｜`verify-routing-coherence` ALL PASSED｜
`master-route` → `skills/apk-reverse/SKILL.md`｜`test-routing` 178/178 PASS｜
`verify-repository-security`（cwd=仓库根）`OK tracked=599 executable_sources=74 binary_like=1 agent_entries=4`。

**升级时保留的本机改动**：`skills\field-journal\_index.md`（本地计数）与
`2026-09-15_pdd-h5-anti-content-jsvmp.md`（自制实跑记录）用 fast-forward 原样保留、仍未跟踪、**不进备份**。

### 更新

```powershell
git -C $Repo -c http.proxy=$Proxy -c https.proxy=$Proxy fetch --depth 1 origin main
git -C $Repo checkout -q FETCH_HEAD
pwsh -NoProfile -File "$Repo\skills\scripts\refresh-tool-index.ps1"
```

也可以直接跑入口 skill 的 `scripts\restore.ps1`（仓库已存在时只刷新 + 自检，加 `-Pull` 才更新）。
**更新后 commit 就变了**：把新 commit 记回 `references\重建配方.md`、按「安全审查」小节重新核对一遍，
并在本账本追加日志 —— 别在没核对的情况下直接跑更新后的脚本。

### 不迁移 / 不备份

`work\`、`reports\`（案例产物含目标信息）、`skills\field-journal\` 的实跑记录、`tool-index.*`
（本机工具路径）都不进备份；仓库本体有 GitHub 来源，**只记配方不存内容**。

### 安全审查（skill-vetter）

安装前后用 `skill-vetter` 子代理对仓库脚本（`skills\scripts\*`、`bootstrap-reverse.{ps1,sh}`、
`kali\scripts\*`、`ida-reverse\scripts\*`、`case-init/case-guard/master-route`、`refresh-tool-index`、
`update-star-history`、`burp-mcp-full`、`.github\workflows\*`）与 21 个抽样 `SKILL.md` 做了**只读**审查
（外加定向 grep 覆盖全部 89 个 `SKILL.md`），全程**未执行**仓库脚本。

**结论：⚠️ 谨慎安装** —— 没有发现偷凭据 / 外发本机数据 / 混淆代码 / 绕过授权门禁 / 提示注入的行为，
反而自带供应链自检（`verify-repository-security.py`：二进制哈希白名单、CI action 全部 pin 40 位 SHA、
禁止 `Invoke-Expression` / `curl|sh`），工程质量高于同类包；**风险等级 🔴 HIGH**，因为上游是**真实红队
工具包**（webshell / 反弹 shell 载荷文本约 72 文件 / 3.5 MB、EDR 规避与完整攻击链、真装系统软件的能力），
且存在**无人值守的自动装码链**与 `--unsafe` 任意 Python 执行面（见上面红线第 2、5 条）。

**审查提出的 5 项加固，本机已全部落实**：① 薄适配层（不平铺 89 个 skill）✅；② 禁装 / 禁执行写成硬约束 ✅；
③ 代理参数化 + `SKILL.md` 不含内网 IP + 克隆 pin commit ✅；④ `update-star-history.ps1` 永不执行 ✅；
⑤ `install-autostart.ps1` 永不执行 + 给出启用 `ida-reverse` 前的 `start.ps1` 两处硬化方案 ✅
（仓库文件未改，保持与上游可 `git pull`）。

**2026-10-27 增量复核（39 个 commit）**：逐文件看完 22 个变更文件 —— **无新增可执行入口**（新增的只有
`docs\plans\`、`docs\superpowers\specs\` 两份说明与一个 Linux 测试脚本）、**无新增凭据读取 / 外发**
（对新增行 grep `credential|token|\.ssh|\.aws|cookie|Invoke-Expression|curl|sh` 共 9 处命中，逐条看过全是
测试里的分词断言与一份"怎么提 PR"的说明）；唯一"能力面扩大"是把 Kali 的 `pwntools` / `yara` 纳入发现表，
仍走原有 `pinnedVersion` + SHA256 gate。**方向反而在收紧**：`binwalk` 从"假装能 winget 装"改成 `manual`，
供应链自检把"读到就执行"的 17 条反向模式写成了 CI 检查。**结论：红线不变。**

**已核实无问题的几处**（下次核对可复用）：`master-route.ps1` / `refresh-tool-index.ps1` 只读本机、不联网；
`case-guard.ps1` 明确 `-Force does not bypass scope hard gates`；Burp MCP 桥与服务端只绑 `127.0.0.1`
且强制 Bearer 鉴权、全仓无 `Runtime.exec`；Kali 安装器对 GitHub Release 资产强制 SHA-256、缺值 fail-closed；
`CTF-Sandbox-Orchestrator/` 136 个文件里 0 可执行代码；两个 PNG 以 `IEND` 正常结束（非 polyglot）。
**唯一未核实项**：`gradle-wrapper.jar` 的 SHA256 与仓库自检白名单一致，但有说法称它对应 Gradle 8.10–8.12
而 `gradle-wrapper.properties` pin 的是 8.7 —— 属"待上游确认"，不是已确认的篡改。

**审查建议本机不要保留的东西**（本机**未删**，仓库保持完整；要删再单独确认）：
`reports\2026-05-26_new-hahacc-ctf-pentest-report.md`（未脱敏真实域名 + PoC）、
`skills\pentest-tools\src-hunter\references\payloader\`（52 文件 / 2.67 MB 载荷文本）、
`playbooks\{intranet-postexp,rce,sqli}.md`、`skills\attack-chain\`、`skills\edr-bypass-re\`、
`kali\`（Windows 用不上且带 `apt upgrade`）、`burp-mcp-full\`（不构建就没用）、
`CTF-Sandbox-Orchestrator\`（不玩 CTF 可不留）、`examples\`、`docs\`、`reverse-skill.png`。

---

## dsh-ding（P2 独立类 · DSH 插件 · 网络来源）

用途：对话完成 / 长任务运行中 / Agent 提问 / 工具审批等待时提醒 —— 播放提示音 + 弹 **Windows 原生通知**，
WebUI 对话页顶栏带铃铛（单击开关音、悬停调音量、右键选/传音效 + 高级设置）。
**完整配方在 `local\plugin\dsh-ding\RECIPE.md`** —— 只记**来源与安装命令**、**不锁版本**
（升级就是重跑同一条命令装最新版）；下面是同内容的执行版。

### 第 1 步：装进 profile（**不要**复制到 skill 根）

前置：**pnpm**（`dsh plugin` 只是它的转发器）、**Windows**（通知走 PowerShell + WinRT toast）。

```powershell
dsh plugin --profile web add github:CAOGGL/dsh-ding
# 升级也是这一条：它取仓库最新 commit，不需要版本号
```

本机实测 **4.6 秒**装完、**未触发** `allowBuilds` 拦截（该包 `package.json` 没有 `scripts`，
`lib\index.js` 与 `lib\client.js` 是随包分发的预构建产物，pnpm 无 prepare 可跑）。
若新环境被 pnpm 拦构建：把 pnpm 报错里给出的**那个键原样**（键含 `@` `:` `/` 与它当时解析到的
commit，**必须带引号**）写进 `~/.dsh/profiles/web/pnpm-workspace.yaml` 再重跑 ——
键里的 commit 随版本变，照报错现填，别抄旧值。

### 第 2 步：核对 profile 配置

`~/.dsh/profiles/web/package.json` 里：`dependencies` 多出 `"dsh-ding": "github:CAOGGL/dsh-ding"`，
`dsh.profile.bundles` 末尾多出 `"dsh-ding"`（由 dsh 自动 reconcile，**少了它插件不会加载**）。
包体落在 `~/.dsh/profiles/web/node_modules/dsh-ding/`。

### 第 3 步：验证（不用重启的两步）

```powershell
dsh plugin --profile web list --depth 0                      # 应出现 dsh-ding@<当前最新版>
dsh --profile web --dump-config | Select-String 'dsh-ding'   # 应出现 # == dsh-ding 段落
```

也可以单独试通知脚本（响一次铃 + 弹一条 toast）：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "$env:USERPROFILE\.dsh\profiles\web\node_modules\dsh-ding\notify.ps1" -Title "测试" -Text "dsh-ding 工作正常"
```

### 第 4 步：**必须重启 DSH**

**bundle 列表在 profile 启动时组合，运行中的进程不会热加载。** 装完必须重启 `dsh web` 才生效。
重启后验证：① 对话页顶栏出现**铃铛**；② 跑一轮对话并切到别的窗口，结束时应**响铃 + 弹通知**；
③ 点通知应拉起浏览器并**直达对应会话**。

### 运行期副作用与卸载

首次提醒时插件自动做三件事（都只动 HKCU / 用户级，不需要管理员）：注册 AppUserModelID
**`DshDing.Notifier`**（开始菜单快捷方式 `dsh-ding-notifier.lnk`，未注册 AUMID 的 toast 会被 Windows 静默丢弃）、
注册 `dsh-ding://` 协议（`HKCU:\Software\Classes\dsh-ding`，命令走 `wscript` + `toast-activate.vbs` 无黑窗）、
把设置写进 `~/.dsh/profiles/web/data/dsh-ding.json`（自传音效在 `data/sounds/`）。

卸载：

```powershell
dsh plugin --profile web remove dsh-ding     # 然后重启 dsh
```

**残留不会自动清**（下次重装会重建）：`%APPDATA%\Microsoft\Windows\Start Menu\Programs\dsh-ding-notifier.lnk`、
`HKCU:\Software\Classes\dsh-ding`、`~/.dsh/profiles/web/data/dsh-ding.json` 与 `data/sounds\`、
`%TEMP%\dsh-ding-*.log` —— 具体命令见配方。**本机删除一律走 `dev-hygiene` 的
`scripts\Remove-ToRecycleBin.ps1`，不要用 `Remove-Item`。**

### 安全说明（安装时做的只读检查）

该插件会用 `spawn('powershell.exe', …)` 调包内 `notify.ps1`（响铃 + toast）、通知点击时调 `toast-activate.ps1`
—— 这是功能必需。只读扫描结论：全包无 `Invoke-Expression` / 下载外联 / `-EncodedCommand`，
唯一一处 `FromBase64String` 在 `toast-activate.ps1`（解码协议参数里的 sessionId / baseUrl），无异常。

### 维护提醒

**升级就是重跑安装命令**（`dsh plugin --profile web add github:CAOGGL/dsh-ding`）再重启 DSH ——
配方里不记版本，无需回写任何东西。
它运行期产生的自定义音效（`data/sounds/`）与 `node_modules` 都**不进备份**。

---

## dsh-pentest（P2 独立类 · DSH 插件 · 网络来源）

> **状态（2026-12-25，DSH 0.4.0-alpha.1）**：本机使用社区 fork `guaidao2/dsh-pentest` **v0.3.0**（上游最新，暂无 0.4 兼容 release），并打了 `plugins\dsh-pentest\RECIPE.md` 末节「2026-12-25 本机适配补丁」的两处补丁：放宽 3 个 dsh peer 范围、删除 preset 的 `workflowEngine` isolate 和 `workflow-ptc`/`tool-workflow` 行。临时 0.4 实例实测 roster 与 `session/create(pentest)` 通过。**重装/升级会覆盖补丁，必须重打**。下面第 1 步的 `howmp` URL 与 `0.1.0-rc.6` 兼容段是 0.3.0 之前的历史说明；新装请按 `RECIPE.md` 顶部当前命令 + 补丁段。

用途：DSH 的**渗透测试模式** —— 按会话记录目标 / 线索 / 事实 / 漏洞 / 资产与探索链路，Web 里以
「渗透」标签页（探索链路 / 漏洞 / 资产 / 报告）展示。它是**自包含 bundle**：宿主插件 + Web 界面 +
sqlite 后端同包分发，从单个 release tarball 就能装。
**完整配方在 `local\plugin\dsh-pentest\RECIPE.md`** —— 只记**来源与安装命令**、**不锁版本**
（`latest/download` 每次取最新 release）。

### 第 1 步：装进 profile（**不要**复制到 skill 根）

前置：**pnpm**（`dsh plugin` 只是转发器）、**Node ≥ 22.5**（sqlite 后端用 `node:sqlite`）。

```powershell
dsh plugin --profile web add https://github.com/howmp/dsh-pentest/releases/latest/download/dsh-pentest.tar.gz
# 升级也是这一条（latest 永远取最新 release）；也可以先下载再本地装：
# dsh plugin --profile web add file:C:\path\to\dsh-pentest.tar.gz
```

- **不需要 `allowBuilds`**：`scripts` 只有 `test`，发布资产里 `lib/**/*.js` 已是构建产物，
  pnpm 没有 prepare 可跑（`pnpm-workspace.yaml` 里没有它的键）。
- 配方里**不记版本 / tag / 校验和**：它是 tarball 依赖，装最新版即可，记了也会随升级立刻过期。

### 第 2 步：核对 profile 配置

`~/.dsh/profiles/web/package.json` 的 `dependencies` 多出
`"@howmp/dsh-pentest": "https://github.com/howmp/dsh-pentest/releases/latest/download/dsh-pentest.tar.gz"`，
`dsh.profile.bundles` 里多出 `"@howmp/dsh-pentest"`（少了它插件不会加载）。
包体落在 `~/.dsh/profiles/web/node_modules/@howmp/dsh-pentest/`。

### 第 3 步：验证（不用重启）

```powershell
dsh plugin --profile web list --depth 0            # 应出现 @howmp/dsh-pentest@<当前最新版>
dsh --profile web --dump-config | Select-String 'pentest' -Context 0,6
```

dump 里应有四处：`# == @deepseek-ai/dsh-base, patched by @howmp/dsh-pentest` 下的
`storage-domain` 路由 `pentest: sqlite`、`# == @howmp/dsh-pentest` 下的 `ui-pentest`（`name: '@howmp/dsh-pentest'`）、
`storage-sqlite`（`name: '@howmp/dsh-pentest/storage-sqlite'`）、以及 `pentest-preset-root`
（`name: '@howmp/dsh-pentest/preset-root'`）。本机实测四处都在。

### 第 4 步：**必须重启 DSH**

bundle 列表在 profile 启动时组合，运行中不热加载。重启 `dsh web` 后：新会话的预设列表里出现
**「渗透模式」**，选中后对话页多出**渗透标签页**，模型具备 9 个 `pentest_*` 工具
（这些工具**只在 `pentest` 预设下注册**，profile 层刻意不重复注册，否则会复制作用域工具目录导致客户端命令失效循环）。

### 兼容性（重要）

`peerDependencies` **严格 pin** 在 dsh 内部包 `0.1.0-rc.6`（`dsh-invariants` / `dsh-storage` /
`dsh-storage-domain` / `dsh-tools`）+ `@deepseek-ai/cordis ^4.0.1`。
**它是这几个插件里对 DSH 升级最敏感的一个**（历史上被 DSH 升级弄坏过数次）。
升级 dsh 本体之前先核对 `dsh-storage` 的 `StorageError` / `UNIT_NAME_RE` / `storageBackendServiceKey`、
`dsh-storage-domain` 的 `defineDomain` / `domainTable`、`dsh-tools` 的 `defineTool` 是否仍导出
（2026-09-16 对 `0.1.6-alpha.1` 的隔离预检：全部齐全）。

### 运行期数据与卸载

渗透记录写入 `$DSH_HOME/storages/pentest-sessions.db`（sqlite，仅 `pentest` 域走 sqlite，其它域仍是 json）。

```powershell
dsh plugin --profile web remove @howmp/dsh-pentest    # 然后重启 dsh
```

残留只有那个 `.db`（按需保留或删；**本机删除走 `dev-hygiene` 的 `scripts\Remove-ToRecycleBin.ps1`**）。

### 维护提醒

**升级就是重跑安装命令**（那条 `latest/download` 地址）再重启 DSH —— 配方里不记版本，无需回写任何东西；
升级 dsh 本体后若渗透模式坏了，等上游新 release 再重跑同一条命令。
想改渗透的提示词/工具集：预设不支持继承，整目录复制 `preset\pentest\`（保留 `pentest-` 前缀会立即显示）。
`storages\pentest-sessions.db` 是运行期数据，不进备份。

## donsetch（P2 独立类 · DSH 插件 · 网络来源）

本体 = DonSeTch（Rust 单二进制，https://github.com/dondai44423/donsetch ，AGPL-3.0）：给 AI agent 用的
> **状态：本机已于 2026-09-28 整体卸载（插件 + 缓存 + 配套 skill 全部回收站，可还原）。**
> 本节与 `plugins\donsetch\RECIPE.md` 仅作恢复参考 —— 除非用户重新要求，新环境**不要安装**。

网页抓取 / 搜索 / 爬虫 / PDF OCR，零 API key、零账号、全本地自研（Chrome 真实 TLS 指纹 + 自研 HTTP/2 +
无头浏览器绕反爬 + 本地 ONNX 语义重排）。插件壳 = donsetch-dsh（https://github.com/dondai44423/donsetch-dsh），
把本体注册为 DSH **进程内原生工具**（`donsetch_web_fetch` / `donsetch_web_search` / `donsetch_web_crawl` /
`donsetch_status`，非 `mcp__*` 前缀），首次启动自动下载本平台二进制并 SHA256 校验、按 24h 节流自动升级。

**取舍**：donsetch 全本地、能力上限高（绕 Cloudflare/DataDome、PDF OCR、`focus`/`toc` 省 token、续传爬虫、
登录会话、BYOK），但要下 ~19MB 二进制、配置面大、AGPL-3.0；它的登录墙处理与自动路由统一由
`web-search-router` skill 负责（见下一节）。

**本机已卸载全局 CLI（2026-09-28，用户要求）**：只装插件、不装 `npm install -g donsetch`。
CLI 型操作（doctor / login / keys）一律用插件下载的内置二进制（`~\.cache\donsetch\dsh\bin\...\donsetch.exe`，
定位与示例见下方）。截图工具插件壳未暴露、CLI 又已卸载 → 本机不可用。

配方在 `plugins\donsetch\RECIPE.md` —— 装法：

```powershell
dsh plugin --profile web add github:dondai44423/donsetch-dsh
```

要点：

- 前置：**pnpm**、Node ≥ 22.19；装完**首次启动必须联网**（下二进制）。
- ⚠️ **需要代理的机器：首次安装下载会失败**（插件用 `node:https.request`，**不读** `HTTPS_PROXY` / `NODE_USE_ENV_PROXY`），
  症状 = `could not reach .../releases/download (network down?)` + `registered tools (0)`，且**失败被缓存、只能重启 dsh web**。
  绕法：用能走代理的 `fetch` 取 release tarball + 官方 `.sha256` 校验，解包后**整目录（`donsetch.exe` +
  `onnxruntime.dll` + `pdfium.dll`，缺 DLL 会 exit 1 无输出）**落位到
  `%USERPROFILE%\.cache\donsetch\dsh\bin\<版本>\`，再重启。完整步骤与预检见 `plugins\donsetch\RECIPE.md`。
  本机（2026-09-28）即以此法补上 v4.3.7 并验证通过。
- ⚠️ **装完还要给 daemon 配代理**（它不继承 shell 的 `HTTPS_PROXY`，国外站会直连失败）：
  `<内置二进制> proxy add http://127.0.0.1:7890`，配置落在 `%LOCALAPPDATA%\donsetch\proxies.txt`，
  **改完热生效、不用重启**。探测报 `dead no exit IP returned` 属探测端点被直连所致，不代表代理不可用。
- git 依赖但 `dist/` 已提交 → **没有 prepare 构建，不触发 `allowBuilds`**（本机实测 5.2 秒装完，
  `pnpm-workspace.yaml` 零改动）。
- 装完 `package.json` 应有：`dependencies` + `"@dsh-external/donsetch": "github:dondai44423/donsetch-dsh"`、
  `dsh.profile.bundles` 末尾 + `"@dsh-external/donsetch"`。
- CLI 操作走内置二进制（本机无全局 CLI，安装时 `doctor` 实测全绿）：
  ```powershell
  $d = Get-ChildItem "$env:USERPROFILE\.cache\donsetch" -Recurse -Filter donsetch.exe -ErrorAction SilentlyContinue | Select-Object -First 1
  & $d.FullName doctor            # 二进制/网络/TLS/浏览器/搜索健康全扫
  & $d.FullName login <域名>       # 登录墙站点（弹出真实浏览器，见 web-search-router SOP）
  ```
- **必须重启 DSH**（bundle 层不热加载）。重启后会话应出现 `donsetch_*` 工具，
  可用 `donsetch_status` 自查。
- 卸载：`dsh plugin --profile web remove @dsh-external/donsetch`，重启 DSH；缓存 `~/.cache/donsetch/` 手动清。
- 配置（可选，不配即用）：插件选项走 bundle patch（`toolPrefix` / `channel` / `autoUpdate` / `callTimeoutMs` 等），
  本体键/代理/登录走内置二进制的 `keys` / `proxy` / `login`。

## web-search-router（P2 独立类 · 本地自制 skill）

> **状态：2026-09-28 已随 donsetch 整体卸载**（本机 skill 目录与账本镜像均回收站，可还原）。
> 本节仅作恢复参考 —— 若重新启用 donsetch，可还原该 skill 与 AGENTS.md 常驻段。

**它是什么**：本机联网检索的**自动路由规则**。用户不说工具名（`donsetch_web_search` 之类），由模型按意图选工具：

| 意图 | 工具 |
|---|---|
| 普通关键词搜索（时效/新闻/一般查询） | `web_search` |
| X / Twitter 内容 | `x_search` |
| 单页精读（普通站） | `read_page` |
| 反爬 / JS 壳 / PDF（含扫描件） | `donsetch_web_fetch`（本地无头浏览器 Solve-and-Bounce + OCR） |
| 多引擎交叉 / 技术向检索 / 更多权威源 | `donsetch_web_search` |
| 整站 URL 地图 / 同域爬取 | `donsetch_web_crawl` |
| 401/403 / 跳转登录 / 付费墙 | **登录墙 SOP**（见下） |

**登录墙 SOP（用户硬性要求：弹出网页、等登录、再继续）**：用 donsetch 内置二进制跑
`donsetch login <域名>` → 用户桌面**弹出真实浏览器** → agent **停下明确告知用户去登录，等用户回复** →
登录后 cookie 入 vault → `donsetch_web_fetch` 对同域名自动带登录态重试。凭据只由用户在浏览器输入。
细则（含失败降级）全在 skill 的 `SKILL.md`。

装法：把 `skills\web-search-router\` 整个目录复制到 `$DSH_HOME\skills\web-search-router\`（DSH 原生，即时生效，**无需重启**）。
同时把 `config\AGENTS.md` 里「搜索与联网检索 —— 自动路由」那段常驻规则写进 `$DSH_HOME/AGENTS.md`
（本机已生效；它让每个会话默认按本路由行事，不依赖 skill 是否被显式加载）。


## wmpf-miniapp-reverse（P2 独立类 · 本地来源）

**它是什么**：本机 WMPFDebugger（微信小程序远程调试 / 逆向工具：Frida 注入 `WeChatAppEx.exe`
+ CDP 代理 + 浏览器内置 DevTools 前端）的配套 skill。
**skill 目录本身自包含**（7 文件约 38 KB）：`scripts\` 收自制脚本（一键重建、两个启动脚本、
链路排障探针），`references\` 收详细说明书与重建配方。
背后 `node_modules` 约 148.5 MB（其中 frida 预编译二进制 115 MB）有 npm / GitHub 来源，
本备份**只记配方、不存内容**。

### 第 1 步：把 skill 放到位

1. 把 `local\skill\wmpf-miniapp-reverse\` **整个目录**复制到 `$DSH_HOME\skills\wmpf-miniapp-reverse\`
   （本机即 `C:\Users\y\.dsh\skills\wmpf-miniapp-reverse\`）。
2. frontmatter 已是 DSH 原生（只有 `name` / `description`），**不需要任何改造**。
3. 验证：会话 catalog 里出现 `wmpf-miniapp-reverse`（skill 层是即时扫描，**不需要重启 DSH**）。
   备份目录不在时**先找用户要**，不要拿网上同名 skill 顶替。

### 第 2 步：重建它背后的那套环境（skill 只是说明书 + 脚本，不是环境本身）

一键（推荐）：

```powershell
pwsh -File $DSH_HOME\skills\wmpf-miniapp-reverse\scripts\restore.ps1 `
     -Root D:\AI_python\reverse\vmpfdebugger -Proxy http://127.0.0.1:7890
```

脚本依次做：检查前置（`node` ≥ 22 / `corepack` / `git`）→
`git clone --depth 1 https://github.com/evi0s/WMPFDebugger.git`（已存在则跳过）→
`corepack yarn install --frozen-lockfile` → 把两个启动脚本落位到 `$Root` →
校验（`tsc --noEmit`、`ts-node --version`、`frida.getLocalDevice()`）。

**代理不是可选项**：frida 的 115 MB 预编译二进制从 GitHub release 下载，直连多半超时。
不想重装依赖时可用 `-SkipClone` / `-SkipInstall` 只做落位与自检（本机实测这条路径 warn 0、exit 0）。

手动步骤、依赖版本、验证表与全套踩坑见 `references\重建配方.md`。

### 第 3 步：验证（不依赖微信）

```powershell
cd D:\AI_python\reverse\vmpfdebugger
node node_modules\typescript\bin\tsc --noEmit                                   # 期望：无输出，exit 0
node -e "require('frida').getLocalDevice().then(d=>console.log(d.name))"        # 期望：Local System
```

端到端（需要微信在跑、且目标 WMPF 版本已适配；本机 16467）：

```powershell
.\start-debugger.ps1
# 期望：debug server 9421 + proxy server 62000 + [frida] script loaded, WMPF version: 16467, pid: <pid>
# 然后在微信里打开（或关掉重开）小程序 -> 期望 [miniapp] miniapp client connected
.\open-devtools.ps1        # 浏览器地址栏 Ctrl+L / Ctrl+V / 回车 -> 期望 [cdp] CDP client connected
node $DSH_HOME\skills\wmpf-miniapp-reverse\scripts\probe-cdp.js   # 期望：有对 Runtime.enable 的响应
```

**顺序绝对不能反**（先起调试器 → 再开小程序 → 最后开 DevTools），否则小程序闪退；
`devtools://` 链接**只能手工粘贴到地址栏**，当命令行参数传给浏览器会被忽略。

### 前置依赖

`node` ≥ LTS v22、**corepack** 提供的 yarn 1.22.22（上游明确要求 yarn，**不要用 npm**，且
**不要删 `yarn.lock`**）、`git`、一个 HTTP 代理（仅安装期）。被调试端是本机微信 4.x。
调试前端复用系统已有 Chromium 系浏览器（本机 Edge 143 实测可用），**不要额外装 Chromium**。

### 不迁移 / 不备份

`node_modules\`（148.5 MB，`yarn.lock` 锁版本、一条命令可重装）、`screenshots\`（上游约 12 MB 说明图）、
以及工具目录本身（有 GitHub 来源，`git clone` 即可）。本工具**不持有任何凭据**；
微信登录态始终在微信进程里，与本工具无关。

### 维护提醒

`$Root\` 下的 `start-debugger.ps1` / `open-devtools.ps1` 是"活"的，本 skill 的 `scripts\` 是权威副本 ——
改一处必须同步另一处，并**重新整份复制**到 `local\skill\wmpf-miniapp-reverse\`，
再在 `SKILLS.md` 追加一行日志（属「已记账 skill 被修改」）。
微信升级带来新 WMPF 版本时，先查 `frida\config\win32\addresses.<新版本>.json` 是否存在，
不存在就按 `references\使用说明.md` 第 7 节处理（`-AutoDetect` / 等上游 / 自行适配）。

**与 `dev-hygiene` 的关系**：删除与清理一律走那份 skill 的回收站实现，本 skill 只写逆向场景的落点。

---

## firerpa（P2 独立类 · skill · 网络来源）

**它是什么**：用 FIRERPA / lamda 写**可复用的 Android 自动化脚本**的 skill —— 设备连通性检查、App 预检、
UI 树 dump、选择器（selector）驱动的校验与交互、文本读写、等待工具、App 断言。
最终交付物必须是**一个落盘的 Python 自动化脚本**，不是一次性的设备操作。

**只取哪一部分**：整个仓库 `https://github.com/firerpa/skills` 里**只有 `firerpa/` 一个 skill**
（另有 `README.md` / `.gitignore` / 空 `requirements.txt`，都不要）。
把 `firerpa/` 这个目录**整份**放进 skill 根即可，**不要**只挑 `SKILL.md`。

### 第 1 步：把 skill 放到位

1. 取仓库（本机 shell 的 TLS 是坏的，见下面「已知坑」）：

   ```powershell
   # 用任一能走通 TLS 的通道拉 zip，例如 python 的 urllib
   python -c "import urllib.request;urllib.request.urlretrieve('https://codeload.github.com/firerpa/skills/zip/refs/heads/main', r'D:\temp\firerpa-skills.zip')"
   ```
2. 解压后把 `skills-main\firerpa\` **整个目录**复制到 `$DSH_HOME\skills\firerpa\`
   （本机即 `C:\Users\y\.dsh\skills\firerpa\`）。上游是 **36 文件 / 约 817 KB**：
   `SKILL.md`、`requirements.txt`、`scripts\firerpa.py`、
   `client\`（`client.py` + `const.py` + `exceptions.py` + `types.py` + `rpc\*.proto` + `google\protobuf\*.proto`）、
   `references\`（`reference.md` + `llms-full.txt` 496 KB）。
   盖上融合版 `SKILL.md` 后仍是 **36 文件 / 约 847 KB** —— 本机内容全部在 `SKILL.md` 内，不新增文件。
3. frontmatter 上游已是 **DSH 原生**（只有 `name` / `description`，248 字符），**不需要改造**；
   正文对 `scripts/firerpa.py`、`client/client.py` 的引用都是目录内相对路径，自洽。
4. 验证：会话 catalog 里出现 `firerpa`（skill 层即时扫描，**不需要重启 DSH**）。

### 第 2 步：盖上融合版 `SKILL.md`（**本机适配层就是一个文件**）

本机适配层 = **一个融合版 `SKILL.md`**（上游原文全保留 + 本机实测内容并入，**自包含 54,460 字节 / 992 行**），
整份备份在 `local\skill\firerpa\`（另含 `README.md` 重建说明）。

```powershell
$bk = '<账本目录>\local\skill\firerpa'
$sk = "$env:USERPROFILE\.dsh\skills\firerpa"

# 整份覆盖 —— 融合版已含上游全部规范，装完即可用
Copy-Item "$bk\SKILL.md" "$sk\SKILL.md" -Force
```

- **推荐直接覆盖**。⚠️ 代价：会丢掉上游此后对 `SKILL.md` 的更新 ——
  若上游有更新，先 `diff` 上游新版与本地融合版，把上游新增内容并进来，再覆盖。
- **没有单独的 `references\知识库.md`**：本机内容全部在 `SKILL.md` 里，
  **加载 skill 一次即全部到位，不存在"再读第二个文件"的二次动作**。
- 融合版比上游多了什么，见 `local\skill\firerpa\README.md` 的对照表（§0 铁律 / §2 环境实测 /
  §3 接入 SOP / §5 CLI 实测 / §7 配方 / §8 排障 / §9 反检测 / §10 卸载）。
- 验证：打开 `SKILL.md` 应能看到 `## 0. 铁律` 与 `## 2. 本机环境现状`；
  会话 catalog 出现 `firerpa`（skill 层即时扫描，**不需要重启 DSH**）。

### 第 3 步：建它背后的 uv 环境（skill 目录里**不含**运行时）

```powershell
uv venv --python 3.12 --python-preference only-managed D:\AI_python\firerpa\.venv
uv pip install --python D:\AI_python\firerpa\.venv\Scripts\python.exe `
  --index-url https://pypi.tuna.tsinghua.edu.cn/simple "lamda[full]"
```

- 本机实测：uv 托管 CPython **3.12.13**，装出 **15 个包**（`lamda==10.8`、`frida==17.19.0`、
  `grpcio==1.81.1`、`grpcio-tools==1.81.1`、`cryptography==50.0.1`、`protobuf==6.33.6`、
  `msgpack==1.2.2`、`pem==23.1.0`、`pyreadline==2.1`、`setuptools`、`typing-extensions`、`cffi`、
  `pycparser`、`asn1crypto`、`grpc-interceptor`），占 **160.1 MB / 983 文件**，约 1 分钟。
- `requirements.txt` 只写 `lamda[full]>=10.0`，**不锁版本**；想固定就照 `requirements.txt` 装。
- **遵守 `dev-hygiene`**：一律 uv、**不要**用 anaconda 的 pip；本机 uv 缓存与托管 Python 在
  `D:\AI_python\_uvcache`、`D:\AI_python\_uvpython`。
- 它需要 `frida` 才能用图像匹配 / 部分能力，所以 `[full]` 别省。

### 第 4 步：设备端接入（本机是雷电模拟器，**已实测**）

完整实操见 `SKILL.md` 的 **§3 首次接入 SOP**。本机已验证的路径：

```powershell
$adb = 'D:\ProgramsDev\adb\adb.exe'
$cli = "$env:USERPROFILE\.dsh\skills\firerpa\scripts\firerpa.py"
```

| # | 做什么 | 命令 | 通过标准 |
|---|---|---|---|
| 1 | 确认设备在 | `& $adb devices -l` | `emulator-5562  device`（**非默认 5555**） |
| 2 | 确认服务端已装 | `& $adb -s emulator-5562 shell pm list packages` | 含 `package:com.firerpa` |
| 3 | 确认服务在跑 | `& $adb -s emulator-5562 shell "su -c 'netstat -tlnp \| grep 65000'"` | `lamda` 在 LISTEN |
| 4 | **建端口通道** | `& $adb -s emulator-5562 forward tcp:65000 tcp:65000` | 输出 `65000` |
| 5 | 连通性探针 | `& $Py $cli server-info --host localhost` | `version=10.8` |

⚠️ **本机最关键的一条**：模拟器内部 IP `172.16.1.4` 属 **NAT 网段**，**PC 直连 65000 不通**
（实测 `Test-NetConnection 172.16.1.4 -Port 65000` = `False`）→ **必须走 `adb forward` + `--host localhost`**。
这个转发在模拟器重启 / adb server 重启后**会失效**，连不上时第一件事就是重跑第 4 行。

服务端**没装**时（本机已装；换机器或重装模拟器才需要）：

```powershell
# ① 下 APK（本机 shell 的 TLS 是坏的，用 python urllib）
python -c "import urllib.request;urllib.request.urlretrieve('https://device-farm.com/assets/apk/firerpa.apk', r'firerpa.apk')"
# ② 装
& $adb -s emulator-5562 install -r firerpa.apk
# ③ 打开 APP（包名 com.firerpa）→ 若提示 Install required 就点 Download now
# ④ 回控制台确认 IDENTITY=root、ABI=x86_64 → 点 Start Service（状态先 CHECKING，几秒后变"运行中"）
```

其它安装方式（Magisk 模块 / 手动 tar.gz）见 `SKILL.md` §3.2 —— 注意手动装要下 **x86_64** 包
（官方文档示例写的是 arm64-v8a，本机架构不同）。

⚠️ **两个 adb 会互杀**：系统 `D:\ProgramsDev\adb\adb.exe`(1.0.41/36.0.0) 与雷电自带
`D:\leidian\LDPlayer9\adb.exe` 进程同时在跑、抢 5037 端口 → **全程固定用系统 adb 全路径**，
连接异常时先 `kill-server` 再重来。

### 第 5 步：验证

```powershell
$Py = 'D:\AI_python\firerpa\.venv\Scripts\python.exe'
& $Py -c "from lamda.client import Device, Selector, Bound, Keys, Point; import lamda; print('lamda OK', lamda.__version__)"
# 期望：lamda OK 10.8

& $Py "$env:USERPROFILE\.dsh\skills\firerpa\scripts\firerpa.py" --help
# 期望：usage 里列出 26 个子命令（dump / screenshot / app-start / app-check / click / exists / scroll-to …），exit 0
```

真机端到端（需要用户提供 FIRERPA 设备地址，或 `lamda.pem`）：

```powershell
& $Py "$env:USERPROFILE\.dsh\skills\firerpa\scripts\firerpa.py" device-info --host <设备IP>
& $Py "$env:USERPROFILE\.dsh\skills\firerpa\scripts\firerpa.py" dump -o ui.xml --host <设备IP>
```

环境变量 `DEVICE`（默认 host）/ `CERTIFICATE`（TLS 时的 `lamda.pem`）/ `PORT`（默认 65000）
可省掉每次传参；**设备地址必须问用户，不要猜**（skill 正文对此有硬性要求）。

### 已知坑

- **本机 shell 的 TLS 是坏的**，拉这个仓库会连撞三种错：`Invoke-WebRequest` 报
  `Authentication failed`；`curl.exe` 报 `schannel: AcquireCredentialsHandle failed: SEC_E_NO_CREDENTIALS (0x8009030E)`；
  `git clone` 报 `error: cannot create standard input pipe for remote-https: Permission denied`（后者是沙箱
  具名管道的已知边界，不是网络问题）。**可行通道**：用 python 的 `urllib.request` 拉
  `https://codeload.github.com/firerpa/skills/zip/refs/heads/main`（本机 240825 字节）。
- **不要**用 Anaconda 的 python 跑这个 skill，只用第 3 步那个 `.venv` 的解释器。
- skill 正文要求：只用 `scripts/firerpa.py` 做设备检查，**不要**写一次性 `python -c` / 临时探测脚本；
  交付物必须是落盘的自动化脚本。

### 维护提醒

- **上游更新时**：重取 `firerpa/` 与融合版 `SKILL.md` 对比，把上游新增内容并进融合版再覆盖。
  这属「已记账 skill 被修改」，要重新同步到 `skills\firerpa\` 并在 `SKILLS.md` 追加日志。
- **改融合版 `SKILL.md` 时**：它自包含（没有第二个文件要同步）→
  改完重新同步到 `skills\firerpa\`，再追加日志；两边必须一致（用 SHA256 核对）。
- **环境变了**（换模拟器 / 服务端升级 / 端口或目录变化）→ `SKILL.md` §2、§3 的实测值会过期：
  重跑「第 4 步：设备端接入」的 5 条验收并更新 §2。
- **备份额度**：`skills\firerpa\` 里是**完整内容**（36 文件 / 842 KB，含上游 `client\` 与 `llms-full.txt`）；
  `.venv`（约 160 MB / 983 文件）有 PyPI 来源可重装，**不入仓库**。

---

## apk-reverse（P2 独立类 · skill · 网络来源 + 本机融合层）

**安卓逆向的权威内核**：`SKILL.md`（47,958 B / 342 非空行）+ 44 篇 `references\` + 55 个 `scripts\`
（`dexutil.py`、`repack.py`、`so_constpatch.py`、`patch_smali.py`、`vmp_diff_harness.py` …），
116 文件 / 约 1.9 MB。**本机是权威副本** —— 上游 `zhaoxuya520/reverse-skill` 里也有个同名模块
（12 文件 / 81 KB，口径相反：那份说"优先用本机已装的 jadx"，且被上游路由器指为 PRIMARY），
**不要用那一份**。

### 第 1 步：把 skill 放到位

```powershell
# 账本镜像已含本机融合层，整份复制即可
robocopy "D:\AI_python\skills_backup\skills\apk-reverse" `
         "$env:USERPROFILE\.dsh\skills\apk-reverse" /MIR /XD __pycache__ .git node_modules .venv
```

若改从上游重取（`https://github.com/newliver666/apk-reverse` 的 `skills/apk-reverse/`），
**必须把镜像里的这两件自制件盖回去**，否则本机口径与已知缺陷记录全部丢失：

- `references\local-environment.md` —— 本机实际工具 / MCP / 设备、"jadx 只是最后手段"这条上游口径在本机的修正、anaconda 幽灵依赖、中文路径坑；
- `references\known-local-defects.md` —— 上游自认未修的两个活缺陷 + 从未跑通的路线；
- `SKILL.md` 顶部的 `## This machine — local overlay` 一节（**自制件**，重取上游后要按镜像覆盖 `SKILL.md`）。

### 第 2 步：它依赖的底座（都不随 skill 交付）

| 依赖 | 本机现状 | 说明 |
|---|---|---|
| `jadx` / `ida` MCP | ida 在线；**jadx MCP 已于 2026-11-30 移除** | 见本文 MCP 节；jadx 现在只剩 JADX-GUI 1.5.2（8650）与 CLI jar |
| `apksigner` / `zipalign` / `aapt2` | build-tools 36.1.0 | Android SDK 自带 |
| `adb` | `D:\ProgramsDev\adb\adb.exe` | **不要**用雷电自带的那份（抢 5037） |
| `apktool` | **未装** | 重打包走 `scripts\repack.py`；要装先问用户 |
| `frida` CLI + 设备侧 `frida-server` | **未装** | 动态调试前必须准备匹配版本 |
| `droidasc` / `ddc`（上游首选索引器） | **未装** | 用 JADX-GUI 搜索/xref 或 CLI jar 替代（jadx MCP 已移除） |
| Dart AOT（`aotopsy` / `blutter`） | **未装** | 需要时另装 |

### 第 3 步：验证

```powershell
# ① 能力清单里应出现 apk-reverse 与相关工具
pwsh -NoProfile -File "$env:USERPROFILE\.dsh\skills\reverse-skill-router\scripts\scan-capabilities.ps1"
# ② 会话 catalog 出现 apk-reverse（skill 层即时扫描，无需重启）
# ③ 任何重建产物都要独立过这两条（不要采信脚本自己的"成功"结论）
& 'D:\ProgramsDev\Android\SDK\build-tools\36.1.0\zipalign.exe' -c -p -v 4 <patched.apk>
& 'D:\ProgramsDev\Android\SDK\build-tools\36.1.0\apksigner.bat' verify <patched.apk>
```

### 维护提醒

- 上游 `evals\evals.json` 自述 `NOTHING IN THIS FILE HAS EVER BEEN EXECUTED`；packer / VMP /
  tamper-suicide 路线**从未端到端跑通** —— 引用其结论必须标注强度。
- 上游无 `LICENSE` 文件（frontmatter 却写 "see LICENSE at the repository root"）。
- **备份额度**：`skills\apk-reverse\` 是完整内容（含本机融合层）；`evals\`、`evidence\` 也在内，
  它们体积很小、且是"未验证面"的证据，不要删。

---

## reverse（逆向模式 · P2 独立类 · **agent preset**（第四类资产）· 本地自制）

`presets\reverse\` 里是整份副本：`agent.cordis.yml`（2026-10-08 对齐 DSH 0.2.0 后再加第 5 个 MCP）+ `preset.yml`（270 B）。
它是 DSH 自带 `standard` 骨架 + 逆向 persona + 末尾 5 段 MCP 挂载。

> ⚠️ **DSH 0.2.0 起光复制文件不够**：`.agent-presets\` 目录扫描被移除，preset 必须再在
> profile 的 `cordis.patch.yml` 里声明一行（本仓库 `config\cordis.patch.yml` 末尾的
> `preset-reverse` 段）。少了它，选择器里看不到「逆向模式」。

### 第 1 步：先装齐它引用的 5 个技能

`reverse-skill-router`（路由与治理层 + 能力扫描器）、`apk-reverse`（Android）、
`camoufox-reverse`（Web）、`wmpf-miniapp-reverse`（小程序）、`firerpa`（Android 动态执行臂）。

### 第 2 步：整份复制到 preset 根

```powershell
New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\.dsh\.agent-presets\reverse" | Out-Null
Copy-Item "D:\AI_python\skills_backup\presets\reverse\*" `
          "$env:USERPROFILE\.dsh\.agent-presets\reverse\" -Force
```

### 第 2.5 步：写 profile patch（**DSH 0.2.0 起必需，否则选择器里看不到它**）

把本仓库 `config\cordis.patch.yml` **追加**进 `$DSH_HOME\profiles\web\cordis.patch.yml`
（⚠️ 是追加不是覆盖 —— profile 里可能已有 LLM provider 等别的内容；用 `install.ps1`
恢复时它整体复制该文件，全新环境直接覆盖即可）。

这个文件里同时有两样东西：

- **`preset-reverse` 声明块**（`@deepseek-ai/dsh-agent-preset`）：**全量内联**的 composition，
  与官方 `standard.patch.yml` 同构。刻意不用 `cordis:include` 外挂文件 —— include 会把
  子条目包名的解析基址改到被包含文件所在目录，`.agent-presets\` 向上没有 node_modules，
  全部行解析失败（preset 被标 broken、选择器把它过滤掉）。
- **`reverse-mcp-activator` 行**：5 个 MCP 的挂载配置（见「MCP」一节）。

第 2 步复制的 `agent.cordis.yml` 只作历史参考（0.2.0 的 DSH 不读它，文件头有停用说明）。

### 第 2.6 步：放 activator 插件源码（**必需，否则逆向会话没有 MCP 工具**）

```powershell
New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\.dsh\plugins\reverse-mcp-activator" | Out-Null
Copy-Item "D:\AI_python\skills_backup\plugins\reverse-mcp-activator\*" `
          "$env:USERPROFILE\.dsh\plugins\reverse-mcp-activator\" -Force
```

不需要 pnpm、不需要进 profile 的 `dependencies`：loader 对 `file://` 形式的行 `name`
直接 `import()`（见 `cordis-plugin-loader` 的 `EntryTree.import`）。
**换机器要改** `config\cordis.patch.yml` 里 activator 的 `name`（`file:///` 绝对路径）
与各 server 的 `command` / `args` 绝对路径。

### 第 3 步：验证

**`preset_probe` 工具本机已不存在** —— 它是旧会话里动态定义的 cordis 包，重启即消失、
从未落盘，所以旧版的 `preset_probe validate reverse` 步骤**已失效**，不要照做。
现在按下面的顺序验证（从弱到强）：

0. **两行都在位**：`dsh --profile web --dump-config` 的输出里能找到 `preset-reverse`
   （与官方 `preset-standard` / `preset-ptc` / `preset-minimal` / `preset-cordis` 并列，
   其 `config.plugins` 下是内联的 persona 等条目）**和** `reverse-mcp-activator`
   （带 `servers:` 配置）。找不到 = 第 2.5 步没写对，**不用重启**，先修 patch。
1. **静态**：用 Loader 真实 YAML 方言解析 composition，并逐行喂给各插件的 Config schema。
   `skills\reverse-skill-router\scripts\scan-capabilities.ps1` 的 preset 段就是同一套解析；
   另要确认 composition 里引用的每个包在新版 DSH 里仍然存在（2026-10-08 就抓到过
   `dsh-workflow-worker-thread` 已被删除，换成 `workflow-ptc` 才过）。
2. **半动态**：`pwsh -File skills\reverse-skill-router\scripts\scan-capabilities.ps1` ——
   清单里的 MCP 条目应能对上。
3. **真动态（唯一权威，三个方向都要看）**：**重启 DSH**，然后
   a. **启动日志里不该有任何 MCP 字样**（这是 2026-10-09 换用 activator 的全部意义）；
   b. 新开一个「逆向模式」会话 → 日志出现各 MCP 的启动特征，会话里出现 `mcp__*` 工具；
   c. 再开一个普通会话 → 不该有 `mcp__*`。
### 第 3.5 步：analyzer 的凭据（可选，仅启用鉴权时需要）

4 个 MCP 里只有 analyzer 用凭据。它的 token 不在 composition 里，而在 `$DSH_HOME\.env`：

```powershell
# token 取自 %APPDATA%\anything-analyzer\mcp-server-config.json 的 authToken
Add-Content "$env:USERPROFILE\.dsh\.env" "`nANALYZER_MCP_TOKEN=<token>"
# .env 只在启动时读取 → 必须重启 DSH
```

本机 `authEnabled: false`，不设也能用；设了才能在该应用开启鉴权后继续连通。
**不要**把 token 写回 `presets\reverse\agent.cordis.yml` —— 那会把凭据带进备份仓库。

### 第 4 步：生成能力清单（**必做**）

persona 的第一步就是读 `$DSH_HOME\reverse\capabilities.md`；不生成它，那个文件不存在：

```powershell
pwsh -NoProfile -File "$env:USERPROFILE\.dsh\skills\reverse-skill-router\scripts\scan-capabilities.ps1"
```

### 第 5 步：实测

**先重启 DSH**（preset 声明只在启动期装载，不重启选择器里没有它），再新开一个会话、
预设选「逆向模式」，确认：persona 生效（简体中文 + 默认已授权 + 开工五步 + 脚本分级）、
工具列表与 `standard` 一致、`reverse-skill-router` 在 catalog 里。

### 不要做

- **不要**编辑 DSH 部署自带的 preset（`standard` / `ptc` / `minimal` / `cordis`）—— 升级会覆盖，
  改坏 `cordis` 还会让 preset 创作能力失效。要改就改用户根下的这一份。
- **不要**把本机工具路径写进 `agent.cordis.yml`：本机状态一律由能力清单提供（那正是"装了新工具不用改
  preset"的原因）。新工具 → 重跑扫描器。
  **唯一的例外**是文件末尾那 5 段 MCP 挂载 —— 挂载行本身就是路径（详见「MCP」一节）。
  它们决定的是"怎么连上服务器"，不是"本机有什么"；某个 MCP 在不在、能不能用，仍然由能力清单说了算。

### 维护提醒

改完 `presets\reverse\agent.cordis.yml`（历史参考副本）：没什么要重跑的 —— DSH 已不读它。
**真正的维护入口是 profile patch 的 `preset-reverse` 声明块**：改完① 把整段同步回仓库
`config\cordis.patch.yml`（保持逐字一致，两边都是 LF）；② 重跑能力扫描器；
③ 在 `SKILLS.md` 追加一行日志。`capabilities.md/json` 是**生成物**，不入账本。
（DSH 0.2.0 起选择器与挂载都靠这个声明块，不是靠 `.agent-presets\` 目录。）

---

## MCP（P2 独立类 · 网络来源 + 本地运行时）

本机原有 **6 个 MCP server**。**2026-12-15 用户要求卸载 analyzer / wireshark / aidbg / reqable 四个 MCP**
（`config\cordis.patch.yml` 的 `reverse-mcp-activator.config.servers` 已置 `[]`；ida 于 12-03、jadx/camoufox 于 11-30 已移除）——
**当前 0 个 MCP 挂载**；下面各小节与 `skills\` 里的相关技能保留作历史记录，新环境不要装这 4 个 MCP。它们**不是 skill、也不是 npm 插件**，而是一条 DSH 配置
（`@deepseek-ai/dsh-mcp-client` 的条目）—— 但同样必须迁移，否则新环境会少掉这些工具。

### 挂在哪一层：`reverse-mcp-activator` 插件（会话创建时挂载，2026-10-09 起）

**6 个 MCP 不再写在任何 composition 里**，而是由自研插件 `reverse-mcp-activator`
（本仓库 `plugins\reverse-mcp-activator\`）在**新开逆向模式会话时**挂到该会话自己的
作用域上。profile patch 里只有一行插件声明（`- id: reverse-mcp-activator`），它的
`config.servers` 就是这 6 台服务器的完整配置。

搬了三次，每次都是为了让「进程何时启动」更贴近"要用才起"：

| 时间 | 挂载层 | 启动时机 | 为什么再改 |
|---|---|---|---|
| ~2026-09-30 | profile host 层 | `dsh web` 启动即 spawn 全部 | 最初形态 |
| 2026-10-02 | preset composition | 当时语义：新会话选中该 preset 才 compose | 启动期 10 个进程、约 300 MB 常驻 |
| **2026-10-09** | **`reverse-mcp-activator` 的 `config.servers`** | **新开逆向模式会话时** | 0.2.0 起 registry **启动期急切挂载所有已声明 preset**，「preset = 惰性挂载点」的语义消失：MCP 行只要写在 composition 里就必然随启动拉起（实测 IDA 的 uvx 反复重试 PyPI，6×~17s，日志刷屏） |

**为什么必须换到插件**：`dsh-mcp-client` 的 `apply()` 会**同步等待「连接 + `tools/list`」
完成**才让条目激活，它的 Config schema 里**没有任何懒加载字段**，启动与发现超时又直接
继承 MCP SDK 的 60 s —— 也就是说"挂载"就等于"spawn 进程并等它连上"，无法靠配置改成惰性。
要按需，只能把挂载动作本身挪出 composition，交给运行时插件。

**插件怎么做到按需**（源码与配方：`plugins\reverse-mcp-activator\RECIPE.md`）：

- 启动只加载插件自身，**不碰任何 MCP**；
- 监听 `agent/created`（serial 且被 await，排队输入会等到监听器结束）→ 用
  `agentPresets.composedPreset(agent.ctx)` 认出目标 preset → 对 `agent.ctx` 调
  `ctx.plugin(McpClient, server)`；
- `ToolRuntime.register()` 按**调用方 ctx 的 scope** 落层，所以工具只进该会话的 scope：
  普通会话看不到 `mcp__*`（实测全局视图 0 个），会话销毁时服务器进程随之退出；
- 并发挂载 + `startupTimeoutMs`（默认 5s）超时放行：快的先就绪，慢的（IDA 的 uvx 解析等）
  转后台继续。

⚠️ **不要再把 MCP 行写回任何 composition**（preset 或 profile host 层）—— 那会重新引入
"随 `dsh web` 启动拉起"的问题。要改挂载，改 `config\cordis.patch.yml` 里 activator 的
`config.servers`。

⚠️ **有效期**：MCP 只对**逆向模式会话**可见。要用 IDA / analyzer /
wireshark / aidbg / reqable，必须先**新开一个「逆向模式」会话**。

**生命周期**：MCP 插件挂在 agent 自己的作用域下，agent 被拆掉时一起 dispose ——
服务器**随会话结束而退出**。代价是**每个逆向会话有自己的一份服务器进程**（并发的逆向
会话 = 多份，内存成倍），且开这个会话时快的那几台要等几秒。

**挂载失败不会拦住会话**：每个 server 的 `failOnStartupError` 都是 `false`
（该字段 schema 默认值就是 `false`；analyzer / wireshark-lite / aidbg / reqable 显式写、
ida 用默认值）。所以服务器连不上时只是**静默少掉工具**，逆向会话仍能创建 ——
用工具前务必按能力清单探活。能让会话创建失败的只有硬错误（activator 插件载入失败、
某个 server 的 config 不符合 `dsh-mcp-client` 的 schema）。

| MCP | `serverName` | 工具前缀 | 依赖的运行时 |
|---|---|---|---|
| ida | `ida` | `mcp__ida__*` | 本机 IDA 9.4 的 idalib（无独立目录，`uvx` 跑 PyPI 包，见下） |
| analyzer | `analyzer` | `mcp__analyzer__*` | **Anything Analyzer Electron GUI**（`D:\ProgramsDev\AnythingAnalyzer`，约 300 MB，见下）—— 注意它是**唯一的 `transport: streamable-http` 挂载**，不是 stdio |
| wireshark | `wireshark` | `mcp__wireshark__*` | 自研 `wireshark-mcp-lite` 单文件（`D:\AI_python\无实际文件区\wireshark-mcp-lite\`，uv，见下）+ 本机 Wireshark 的 tshark |
| aidbg | `aidbg` | `mcp__aidbg__*` | 上游 release 单文件 `D:\AI_python\reverse\aidbg\aidbg.exe`（v0.4.0，1.7 MB，零 VC 运行时依赖，见下）—— Windows x86/x64 调试器 |

⚠️ **验证方式**：`dsh --profile web --dump-config` 能看到 `reverse-mcp-activator` 行及其
`servers:` 配置（2026-10-09 起 MCP 挂在插件里，不再内联在 preset 声明块中，也不再是
profile 顶层条目）。真正的验证是三个方向：**启动日志零 MCP + 逆向会话出现 `mcp__*` +
普通会话不出现**。
### camoufox MCP（2026-11-30 已删除，新环境不要安装）

- 用户要求：camoufox 项目与 MCP **一并删除** —— `D:\AI_python\camoufox`（含 `.venv` / `.uv-python` / 引擎 /
  `states\` / `profiles\`）已硬删、MCP 挂载已从 `presets\reverse\agent.cordis.yml` 与
  `config\cordis.patch.yml` 的 activator `servers:` 中摘除；对应会话工具 `mcp__camoufox__*` 不再存在。
- 本账本保留 `camoufox-reverse` skill 仅作**方法论与重建配方**；新环境**不要**按它恢复 camoufox 环境
  （除非用户明确要求重建）。重建路线：`skills\camoufox-reverse\references\重建配方.md` 或
  `scripts\restore.ps1`（需代理下引擎），再把 MCP 行加回 activator 的 `config.servers`。

### jadx MCP（2026-11-30 已移除，新环境不要安装）

- 用户要求：从 DSH 环境里**清除 jadx MCP server** —— `config\cordis.patch.yml` 中
  `reverse-mcp-activator.config.servers` 的 jadx 条目已删除（同时清掉了
  `presets\reverse\agent.cordis.yml` 里那份**不生效的历史副本**），逆向会话不再有
  `mcp__jadx__*`、也不再 spawn 该服务器。**运行时目录
  `D:\AI_python\MCP\MCP合集\jadx-mcp-server` 未删**；JADX-GUI 本体与 8650 端口不受影响。
- 本节仅作**重建参考**保留：除非用户明确要求恢复，新环境**不要**把 jadx 加回 activator 的
  `config.servers`。恢复所需信息原样留档如下：
  - **上游**：https://github.com/zinja-coder/jadx-ai-mcp
  - **命令**：`uv --directory D:\AI_python\MCP\MCP合集\jadx-mcp-server run jadx_mcp_server.py`
    （`uv` 依该目录的 `pyproject.toml` + `uv.lock` 自动建缓存环境，不需要手工建 venv）
  - **外部前置（不在本机、也不在仓库里）**：**JADX-GUI 里必须装好 `jadx-ai-mcp` 插件并保持开启**
    （默认监听 `127.0.0.1:8650`）。插件不开，MCP 就是个空壳。
  - ⚠️ **该条目是 `failOnStartupError: false` —— 启动失败不会报错**，所以恢复后必须主动验证：
    重启 DSH 后确认会话里出现 `mcp__jadx__*` 工具（例如 `mcp__jadx__get_all_classes`）；
    没出现就去查 `--dump-config` 与该目录能否 `uv run`。
  - **运行时重建**：把 `jadx-mcp-server` 目录（`pyproject.toml` + `uv.lock` + `jadx_mcp_server.py`）重新取回原位，
    `uv` 会自动装依赖（fastmcp / httpx / requests）。

### ida MCP

- **上游**：https://github.com/HexRaysSA/ida-mcp （官方 Hex-Rays IDA MCP Server，MIT，PyPI 包名同为 `ida-mcp`）
  文档：https://docs.hex-rays.com/core/mcp
- **命令**：`uvx --exclude-newer=1s ida-mcp stdio --agent=dsh`
  —— `uvx` 直接跑 PyPI 上的最新稳定版，**不需要手工建 venv、也没有要重建的目录**
  （首次会自动往 uv 缓存里装 7 个包，含 `idapro` 2.1 MiB）。
- **依赖的运行时 = 本机 IDA 的 idalib，不产生任何目录**：机器上要有 **IDA 9.4 或更高（含 idalib）**，
  并把安装路径写进 IDA 的用户配置（激活一次即可）：

  ```powershell
  # IDA 侧一次性激活 idalib（本机早已做过，路径已写在 json 里）
  python "<IDA 安装目录>\idalib\python\py-activate-idalib.py" -d "D:\ProgramsDev\IDA Professional 9.4"
  ```

  激活后 `%APPDATA%\HexRays\IDA Pro\ida-config.json` 里应有
  `"Paths": { "ida-install-dir": "D:\\ProgramsDev\\IDA Professional 9.4" }`。
  **不要设全局 `IDADIR`**（官方明确警告会干扰 IDA GUI）；只在单次会话里临时覆盖时才用。
  自检：`uvx ida-hcli` 的输出里应出现 `idalib: active (<你的 IDA 路径>)`。
  PATH 里需要 `uv` 与 `git`。
- **外部前置（可选但建议装）**：**IDA GUI 插件** —— 装了 MCP 才能读/操作「已打开的 IDA 窗口」
  （否则 `list_databases` 会一直提示装）；**没装也能用 headless**（MCP 自己用 idalib 打开二进制分析）。

  ```powershell
  # 必须写「全限定名」：社区插件仓库里有个同名第三方 IDA-MCP，只给 URL 会报 ambiguous
  uvx ida-hcli plugin install 'ida-mcp@https://github.com/hexrayssa/ida-mcp'
  # 落在 %APPDATA%\HexRays\IDA Pro\plugins\ida-mcp\ ；**装完必须重启 IDA** 才生效
  ```

  - ⚠️ **hcli 不读 git 的代理配置**：直连 GitHub 会报
    `[WinError 10054] 远程主机强迫关闭了一个现有的连接`
    → 显式给 `HTTP_PROXY` / `HTTPS_PROXY`（本机 `http://127.0.0.1:7890`），pip 侧另加清华源。
  - ⚠️ 它还要往 **IDA 的 Python** 里装 `ida-nexus`；若报
    `IDA's Python is not a virtual environment` 或 `externally managed (PEP 668)`，先建专用环境：

    ```powershell
    uvx ida-hcli ida python create-environment
    # 建 %APPDATA%\HexRays\IDA Pro\venv（Python 3.13 + pip），并设用户级
    # IDAPYTHON_VENV_EXECUTABLE 指向它的 python.exe；之后 hcli 才装得进依赖
    ```

    本机实测该 venv 里是 `ida-nexus 0.13.0` / `ida-domain 0.5.1` / `idapro 0.0.10`。
- **验证（两层都做）**：
  1. 会话里出现 `mcp__ida__*`（6 个工具：`open_database` / `execute_python` / `reference` /
     `list_databases` / `save_database` / `close_database`）；
  2. 端到端：对任意二进制调 `mcp__ida__open_database`（本机实测 45 KB 的 PE 用 **4.4 s** 返回
     `backend: idalib`），再调 `mcp__ida__execute_python` 执行
     `hex(db.minimum_ea), hex(db.maximum_ea), sum(1 for _ in db.functions)`
     —— 能返回地址范围与函数数（本机实测 172）即通路正常；用完 `mcp__ida__close_database`。
  GUI 插件自检：`uvx ida-hcli plugin status` 应显示 `ida-mcp  <版本>`。
  ⚠️ **测 stdio 别用「一次性喂完 JSON 再关 stdin」的写法** —— server 收到 EOF 会开始关停，
  `open_database` 会撞上竞态返回 `database manager is shutting down`；要保持连接逐条等响应。
- **不迁移 / 不备份**：`uvx` 缓存环境（PyPI 一条命令可重装）、
  `%APPDATA%\HexRays\IDA Pro\plugins\ida-mcp\`（hcli 可重装）、IDA 的 `venv`（可重建）、
  IDA 本体与 license（用户自行安装）。挂载条目在 `presets\reverse\agent.cordis.yml` 的 MCP 段里。

### analyzer MCP（**唯一的非 stdio 挂载**）（2026-12-15 已卸载，新环境不要安装）

- **上游**：https://github.com/Mouseww/anything-analyzer （内置 MCP Server，`@modelcontextprotocol/sdk` 1.29，**30 个工具**）
- **它依赖的运行时 = 一个 Electron GUI 应用**（不是 python/node 服务）：
  `D:\ProgramsDev\AnythingAnalyzer\Anything Analyzer.exe`。**MCP Server 跑在 Electron 主进程里**，
  依赖 `session` / `windowManager` / `AiAnalyzer`，**不可能脱离 GUI 独立跑** ——
  这就是上游只给 HTTP 端点、没有 stdio 模式的原因。
- **安装应用**（重建步骤，详见 `skills\anything-analyzer\references\setup.md`）：

  ```powershell
  $p   = "http://127.0.0.1:7890"      # 本机直连 GitHub 会 Connection reset，必须走代理
  $ver = "3.6.62"                      # ⚠️ Release 的 tag 名与包内版本号不一致：tag 是 v3.6.61
  $url = "https://github.com/Mouseww/anything-analyzer/releases/download/v3.6.61/Anything-Analyzer-Setup-$ver.exe"
  $out = "$env:TEMP\Anything-Analyzer-Setup-$ver.exe"
  Invoke-WebRequest -Uri $url -Proxy $p -OutFile $out
  (Get-FileHash $out -Algorithm SHA256).Hash.ToLower()
  #   ffe94c78df92a84d5ad347fa2938c0aec63775ce925c9cbac6ee3ad912c2c60c
  Start-Process -FilePath $out -ArgumentList "/S","/D=D:\ProgramsDev\AnythingAnalyzer" -Wait
  ```
  （`/D=` 必须**是最后一个参数且不加引号**。资产列表见
  `https://github.com/Mouseww/anything-analyzer/releases/expanded_assets/<tag>`。）

- **配置（纯 JSON 文件，改完重启应用生效，不必点 GUI）** —— 这一步是集成的关键，不做的话
  MCP 端口根本不监听：

  `%APPDATA%\anything-analyzer\mcp-server-config.json`
  ```json
  { "enabled": true, "host": "127.0.0.1", "port": 23816, "authEnabled": true, "authToken": "<uuid>" }
  ```
  `%APPDATA%\anything-analyzer\mitm-proxy-config.json`
  ```json
  { "enabled": true, "port": 8888, "caInstalled": false, "systemProxy": false }
  ```

  - 用户数据目录用的是 package.json 的 **`name`**（`anything-analyzer`），**不是** productName ——
    所以路径是 `%APPDATA%\anything-analyzer\`，不要去找 `%APPDATA%\Anything Analyzer\`。
  - `authToken` 留空时首次启动**自动生成 UUID 并写回该文件**。**它不再写进任何配置/备份文件**：
    把它填进 `$DSH_HOME\.env` 的 `ANALYZER_MCP_TOKEN=`，composition 里只留
    `!!js process.env.ANALYZER_MCP_TOKEN` 这段引用 —— 因为 `presets\reverse\` 要进私有备份仓库，
    而凭据永不备份（本机旧版曾把它明文写在 `config\cordis.patch.yml` 里）。换机器重新生成后替换该变量。
    **`.env` 只在 DSH 启动时读取 → 改完必须重启 DSH**；未设该变量时不发 `Authorization` 头
    （本机 `authEnabled: false`，照样可用）。
  - `host` 出厂默认是 `0.0.0.0`（对局域网暴露）—— 本机已收紧为 `127.0.0.1`。
    手机抓包走的是 MITM 的 8888，不受影响。
  - `systemProxy: false` = **不动系统代理**。

- ⚠️ **外部前置**：**GUI 必须处于运行状态**。该条目是 `failOnStartupError: false` ——
  **启动失败不会报错**，静默失效。所以动手前先探活：

  ```powershell
  pwsh -File "$env:USERPROFILE\.dsh\skills\anything-analyzer\scripts\probe-mcp.ps1"
  # 退出码 0 = 可用，并打印工具数（期望 30）；1 = 未就绪（会说明是配置没开、端口不通还是握手失败）
  # 一键启动 + 等就绪：
  pwsh -File "$env:USERPROFILE\.dsh\skills\anything-analyzer\scripts\start-analyzer.ps1"
  ```

- **验证**：在**新开的「逆向模式」会话**里应出现 `mcp__analyzer__*`（30 个，如 `get_requests` /
  `filter_requests` / `cdp_send_command`）。本机实测闭环：`create_session` → `start_capture` →
  `navigate` → `get_requests` 能读到完整 method/url/status/headers/response body。
- **踩过的坑（别重踩）**：① `start_capture` 之后**第一次导航会漏抓**（CDP attach 需时间）——
  先"预热"导航一次或等 2-3 秒；② 默认 UA 带 `anything-analyzer/<版本>`，**站点一眼识别抓包工具** ——
  用 `cdp_send_command` + `Network.setUserAgentOverride` 洗掉；③ **`Invoke-WebRequest` 发 MCP 请求
  第二个必 404**，必须用 `curl.exe` 或 MCP SDK（探活脚本已按此实现）。
- **不迁移 / 不备份**：应用本体（约 300 MB，Release 重装）、`%APPDATA%\anything-analyzer\` 下的
  运行时数据（数据库、缓存、`certs\ca-key.pem` —— **私钥，永不备份**）。挂载条目在
  `presets\reverse\agent.cordis.yml` 的 MCP 段里（token 走 `$DSH_HOME\.env`，见上）。
- **CA 根证书**：本机**尚未**装入系统信任库 → 目前**只能抓 HTTP**，HTTPS MITM 会因证书不受信而失败
  （浏览器侧 CDP 抓包不受此限）。装它是系统级安全变更（`certutil -addstore Root` + 管理员），
  **要用户拍板**。手机侧的步骤与 Android 7+ 的信任限制见 `skills\anything-analyzer\references\setup.md`。

### wireshark MCP（自研轻量单文件，2026-10-08 新增）（2026-12-15 已卸载，新环境不要安装）

- **来源**：本地自制，不搬三家上游代码 —— 只取思想：jayimu/wireshark_mcp 的单文件骨架 +
  `auto_max_packets` 自适应 + 「先统计后细节」中文 instructions、bx33661/Wireshark-MCP 的
  `allowed_dirs` 目录隔离、sarthaksiddha/wireshark-mcp 的 `anonymize` 内网 IP 脱敏参数。
  刻意不要 bx 的 52 工具（用户要求轻量）。项目目录 `D:\AI_python\无实际文件区\wireshark-mcp-lite\`
  （**不进本仓库**，重建见該目录 `HANDOVER.md`）。
- **命令**：`D:\AI_python\无实际文件区\wireshark-mcp-lite\.venv\Scripts\python.exe D:\AI_python\无实际文件区\wireshark-mcp-lite\server.py`
  （stdio，10 工具：`open_capture` / `analyze_packets` / `packet_statistics` / `io_stat` /
  `conversation_stats` / `extract_fields` / `analyze_protocol(http/dns/tls/tcp-errors/arp/icmp)` /
  `capture_live` / `list_interfaces` / `list_protocols`）。
- **外部前置**：本机 Wireshark 的 **tshark**（`D:\Program Files\Wireshark\tshark.exe`，4.6.4 实测；
  capinfos/editcap/mergecap/text2pcap/dumpcap 全套同目录）。Windows 实时抓包另需 Npcap + 管理员，
  只读 pcap 不需要。
- **运行时重建**（项目目录搬回原位后）：
  ```powershell
  cd D:\AI_python\无实际文件区\wireshark-mcp-lite
  C:\Users\y\.local\bin\uv.exe sync        # 清华源（项目内 uv.toml）
  C:\Users\y\.local\bin\uv.exe run smoke.py # 期望尾行 SMOKE OK
  ```
- **验证**：新开「逆向模式」会话出现 `mcp__wireshark__*`；先调 `list_protocols` 探活 ——
  tshark 缺失只返回 `tshark_missing`，不拦会话创建（`failOnStartupError: false`）。
  本机实测修过一个真 bug：`dns.resp.addr` 在 tshark 4.6 是非法字段，已换 `dns.a`。
- **不迁移 / 不备份**：项目 `.venv`（`uv sync` 可重建）、测试夹具 `test-dns.pcap`（randpkt 可重造）。
  挂载条目在 `config\cordis.patch.yml` 的 `reverse-mcp-activator.config.servers` 里
  （⚠ 2026-10-09 起；`presets\reverse\agent.cordis.yml` 里那段是迁移遗留的历史副本、不生效）。

### aidbg MCP（Windows x86/x64 调试器，2026-10-26 新增）（2026-12-15 已卸载，新环境不要安装）

- **上游**：https://github.com/A-new/aidbg —— AI-first Windows 命令行调试器，每个命令输出一行
  JSON（JSONL），支持 `-c` 批处理 / `--script` / `--mcp` 三种驱动方式。本机用它补上 windows 域的
  **动态**分析臂（此前该域只有静态侧 IDA MCP）。
- **命令**：`D:\AI_python\reverse\aidbg\aidbg.exe --mcp`（stdio，13 工具：`aidbg_session` /
  `aidbg_execute` / `aidbg_breakpoint` / `aidbg_registers` / `aidbg_memory` / `aidbg_disasm` /
  `aidbg_stack` / `aidbg_cfg` / `aidbg_modules` / `aidbg_eval` / `aidbg_exceptions` /
  `aidbg_snapshot` / `aidbg_command`）。
- **运行时重建**（单文件，**不要本地构建** —— 本机没有 MSVC / CMake，上游 `build.bat` 跑不通）：
  ```powershell
  $dir = 'D:\AI_python\reverse\aidbg'
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  Invoke-WebRequest 'https://github.com/A-new/aidbg/releases/latest/download/aidbg.exe' `
    -OutFile (Join-Path $dir 'aidbg.exe') -TimeoutSec 180
  & (Join-Path $dir 'aidbg.exe') --version    # 期望 aidbg <版本>；本机那份 v0.4.0、SHA256 FCD5A086…D28A6E
  ```
  完整配方（版本 / 大小 / 校验和、升级步骤、已知坑）在 `skills\aidbg\references\local-environment.md`。
- **验证**：① `aidbg.exe --version`；② 冒烟
  `& $exe --json -c "file C:\Windows\System32\whoami.exe" -c run -c modules -c kill`
  （期望 `state:paused`、`stop_reason:entry`、退出码 0）；③ 手工 MCP 握手（配方 §4）期望
  `tools/list` 返回 **13** 个工具；④ 新开「逆向模式」会话出现 `mcp__aidbg__*`。
- **配套 skill**：`skills\aidbg\`（`SKILL.md` + `references\commands.md` +
  `references\local-environment.md`，共 3 文件约 21 KB）。它同时把 `reverse-skill-router` 的
  windows 域从 `shallow` 升到 `deep`（主技能 = `aidbg`），并在能力扫描器的工具表里加了
  `aidbg`（`k=binary`，`--version` 探活）。
- **不迁移 / 不备份**：exe 本体（1.7 MB，release 一条命令可重取）；上游仓库不 clone（编译不了）；
  调试产物（dump 的 PE、补丁副本、`notes save` 的 json）属案件产物，落
  `D:\AI_python\reverse-cases\<case-id>\output\`，不进 skill 目录。

### context-mode MCP（**已卸载，新环境不要安装**）

**2026-09-29 用户要求整体卸载** —— 实测后认为"用处也不大"。同一批卸载的还有为它写的自动路由插件
`ctx-router`（自写原生 DSH 插件）；运行时也已 `npm uninstall -g context-mode`（移除 140 个包）。

本机已完成的卸载动作（**顺序是关键：先改配置、后删文件**，否则热重载会 `ERR_MODULE_NOT_FOUND`）：

1. 备份 profile 的 `cordis.patch.yml` → `%TEMP%\cordis.patch.yml.bak-20260929-083027`；
2. 删 `mcp-context-mode` 与 `ctx-router` 两个 `insert` 条目；
3. `dsh --profile web --dump-config` 复核 exit 0（只剩 camoufox / jadx / ida）；
4. 删 `$DSH_HOME\AGENTS.md` 的「上下文保护 — 大输出走沙箱」整节；
5. `npm uninstall -g context-mode`；
6. `$DSH_HOME\plugins\dsh-ctx-router\` 与 `$DSH_HOME\context-mode\` 移入回收站。

**仅当用户重新要求时**才重建：源码与配方在 git 历史里 —— `git show c3eab63`，
或 `git checkout c3eab63 -- plugins/` 取回移入回收站的两个自制件目录。

**当初为何判定它对本机价值有限**：DSH 不在它的官方 17 平台清单内 → 11 个 `ctx_*` 工具可用，
但**没有 hook 强制路由**；补上的自动路由插件虽实测能工作（拦截生效），但它是**启发式正则**、
对所有会话全局生效且存在误拦风险，相比"模型自己判断该不该走沙箱"收益不明显。


### 不迁移 / 不备份

**三个** MCP 依赖的运行时（jadx 约 **41 MB**、wireshark-mcp-lite 的 uv venv 约 30 MB + 本机 Wireshark 本体、
analyzer 的 Electron GUI 约 300 MB）**只记配方、不备份**；
`ida` 没有独立运行时目录（`uvx` 跑 PyPI 包）。camoufox MCP 已于 2026-11-30 随环境删除。
MCP 的挂载条目在 `config\cordis.patch.yml` 的 activator `servers:` 里（2026-10-09 起从 preset 移入 profile 层，
按需启动；preset 层原行已退役）。
JADX-GUI 及其插件、IDA 本体与其 license、
IDA GUI 插件目录都属于**外部工具**，不在本仓库范围内 —— 需要用户自行安装。
---

## （2026-09-30）本机彻底移除 Anaconda，全局改用独立 uv

**背景**：用户要求卸载电脑里的 anaconda、全局只用 uv 管理，但**保留原有 conda 环境可用**（仍在用），
并要求"不留任何缓存和碎片"、不破坏已有的其他虚拟环境。

**结论：anaconda 与所有现存虚拟环境完全解耦 —— 卸载不影响任何一个。**
实测依据：11 个 `.venv` 的 `pyvenv.cfg` 全部指向 uv 托管解释器或自身目录，**没有一个引用 anaconda**。

### 做了什么

| # | 动作 | 结果 |
|---|---|---|
| 1 | 独立安装 uv（不依赖任何 python 发行版） | `C:\Users\y\.local\bin\uv.exe`（uv 0.12.20）+ `uvx.exe` / `uvw.exe`；已置于用户 PATH 最前 |
| 2 | 逐个重建 5 个 conda 环境为 uv 环境（**原地**建在 `D:\dev\py\env\<同名>`，保住 PyCharm `homePath` 与硬编码引用） | `163` 3.10.21 / `dashixiong` 3.12.13 / `juhe5` 3.11.16 / `juhe6` 3.11.16 / `L` 3.10.21 |
| 3 | 用 `uv pip install --no-deps -r <pip-freeze>` **逐包精确复现** | 5 个环境的包清单与原环境**逐包一致**（0 缺失 / 0 版本差异 / 0 多余） |
| 4 | `juhe5` 单独装 GPU 版 torch | `torch==2.2.1+cu118`（`--index-url https://download.pytorch.org/whl/cu118`）+ `torchvision==0.17.1+cpu`（cpu index）；实测 `torch.cuda.is_available() == True` |
| 5 | 手工包 `xtquant` 复制进重建后的 `dashixiong` / `juhe6`（90.7 MB，pip freeze 里没有、无 dist-info） | 两个环境 `import xtquant` 正常 |
| 6 | 运行官方 `Uninstall-Anaconda3.exe /S` | `D:\ProgramsDev\anaconda3`（5.18 GB）→ 0；卸载器自动清了注册表卸载项与 PythonCore |
| 7 | 清 conda 外壳与碎片 | `profile.ps1` 的 conda hook（整份文件）、cmd `AutoRun`、`~\.condarc`、`~\.conda\`、`%LOCALAPPDATA%\conda\`、开始菜单 `Anaconda (anaconda3)\` |
| 8 | 删废弃环境 | `kuai`（空环境）、`juhe6 - 副本`、`.conda_envs_dir_test` |
| 9 | PyCharm 解释器配置 | `%APPDATA%\JetBrains\PyCharm2023.3\options\jdk.table.xml`：6 个 `FLAVOR_ID=Conda` → 5 个 `VirtualEnv`（删掉指向 anaconda base 的 `Python 3.12` 条目），版本号同步为 3.10.21 / 3.11.16 / 3.12.13 |
| 10 | **MCP 幽灵依赖解除（本仓库 config 已同步）** | `config\cordis.patch.yml` 里 jadx / ida 的 `command` 由裸 `uv` / `uvx` 改为绝对路径 `C:\Users\y\.local\bin\uv.exe` / `uvx.exe` |

### 关键坑（踩过的）

- **`uv pip install -r <pip-freeze>` 会因原环境的依赖冲突而失败**：旧 conda 环境是 pip 宽松解析的产物，
  存在 `akshare` 要求 `pandas>=2.0` 却装了 `1.5.3`、`opencv-python` 要求 `numpy>=2` 却装了 `1.26.4` 这类矛盾。
  **必须加 `--no-deps`** 才能逐包复现原状（`pip check` 报的 3 条冲突是原环境本来就有，不是重建引入的）。
- **`pip freeze` 里的 `file://` 行要处理**：`torch` / `torchvision` 指向已删除的本地 whl（`@ file:///D:/dev/py/code/...`），
  `XlsxWriter` 指向 conda 构建目录 `file:///C:/b/abs_...`。前者改为从 PyTorch 源装，后者改为 `XlsxWriter==3.2.3`。
- **删 anaconda 前必须先有独立 uv**：本机旧 `uv` / `uvx` 的实体就在 `anaconda3\Scripts\`，先删 anaconda 等于删掉 uv。
- **卸载器会被运行中的进程卡住**：DSH 的 MCP 会自动重启并用旧 PATH 再次拉起 `anaconda3\Scripts\uv.exe`，
  导致卸载器删到 73 MB 后卡死。做法是**杀掉占用进程后立刻重删**（本次第 2 次尝试成功）。
- **重建前保留旧环境**：旧环境先改名为 `<name>.conda-archive` 再原地建新环境，验证通过后才删。

### 验证方法（新机器照做）

```powershell
# 1) uv 是独立的，且解析到 .local\bin
where.exe uv; uv --version
# 2) juhe5 的 GPU torch 可用（应打印版本号与 True）
D:\dev\py\env\juhe5\Scripts\python.exe -c "import torch,torchvision,ultralytics;print(torch.__version__, torch.cuda.is_available())"
# 3) 所有 .venv 仍可用（pyvenv.cfg 的 home 不应指向任何 anaconda 路径；无输出即正常）
Get-ChildItem D:\AI_python -Recurse -Filter pyvenv.cfg -Depth 4 | Select-String 'anaconda'
```

### 未做 / 注意

- 旧环境的完整 `pip freeze` / `conda list` / 配置快照留在 `D:\dev\py\_conda_migration_2026-09-29\`。
- PyCharm 项目 `D:\dev\py\code\juhe5\.idea\misc.xml` 里还有一条失效的 `<option name="sdkName" value="juhe4" />`（历史残留，不影响使用）。
- **MCP 的 `cordis.patch.yml` 改动需重启 DSH 才生效**；重启后 jadx / ida 会用独立 uv 拉起。
  （**2026-10-02 更新**：jadx / ida 等 4 个 MCP 已从该文件移入 `presets\reverse\agent.cordis.yml`，
  改为按需启动 —— 改 preset 层的挂载**不需要**重启，新开会话即生效；见本文件前面的「MCP」一节。）

## anything-analyzer（P2 独立类 · 本地自制 skill + 网络来源的运行时）

**装什么**：一个本地自制的 skill（抓包 / 协议分析），以及它背后那个 Electron GUI 应用。

### 1) skill 本体（自包含，直接复制）

```powershell
# 整份复制，DSH 原生 frontmatter，无需改造
Copy-Item -Recurse "skills\anything-analyzer" "$env:USERPROFILE\.dsh\skills\"
```

目录自包含：`SKILL.md` + `references\mcp-tools.md`（30 个 MCP 工具与实测参数）+
`references\setup.md`（安装 / 配置 / CA 证书 / 手机抓包 / 升级 / 卸载配方）+
`scripts\start-analyzer.ps1` + `scripts\probe-mcp.ps1`。

它是 **`protocol`（协议逆向 / 非浏览器流量）域的主技能**，同时是 **web 域与 android 域的支撑技能**
（路由表在 `$DSH_HOME\skills\reverse-skill-router\references\domain-registry.json`，随该 skill 一起恢复）。

### 2) 背后的运行时（**只记配方，不备份**）

Electron 应用，约 300 MB。**重建步骤、SHA256、Release tag 与包内版本号不一致的坑、
两条 JSON 配置、外部前置与验证方法，全在上一节「### analyzer MCP」里**，照着做即可。

### 3) 配套的 DSH 侧改动（新环境一并恢复）

| 文件 | 改了什么 |
|---|---|
| `presets\reverse\agent.cordis.yml` | 新增 `mcp-anything-analyzer` 条目（`transport: streamable-http`）。**2026-10-02 起 MCP 挂载都在 preset 里，不在 `config\cordis.patch.yml`**；该文件里的明文 token 同时改为 `!!js process.env.ANALYZER_MCP_TOKEN` 引用 |
| `$DSH_HOME\.env` | 新增 `ANALYZER_MCP_TOKEN=<token>`（**该文件不入仓库** —— Harness-home 专属层，明确不随仓库传播） |
| `skills\reverse-skill-router\references\domain-registry.json` | 新增 `protocol` 域；web / android 域加入 anything-analyzer 支撑角色 |
| `skills\reverse-skill-router\SKILL.md` | 域表加 `protocol` 行；§9 边界表加「抓包 / 协议还原」行 |
| `skills\reverse-skill-router\scripts\scan-capabilities.ps1` | **新增 streamable-http 分支**（原先只认 stdio，非 stdio 条目在能力清单里 command/前置两列会全空） |

### 4) 验证

```powershell
# skill 进了 catalog？（新会话里）应能 skill 加载 anything-analyzer
# MCP 可用？
pwsh -File "$env:USERPROFILE\.dsh\skills\anything-analyzer\scripts\probe-mcp.ps1"   # 期望 exit 0 + 30 个工具
# 能力清单刷新（域注册表新增了 protocol 域，必须重跑）
pwsh -File "$env:USERPROFILE\.dsh\skills\reverse-skill-router\scripts\scan-capabilities.ps1"
# 期望概览行出现 protocol=deep，MCP 数 4，技能数 9
```

**装完必须重启 DSH**（MCP 在 profile 启动时组合）。

### 5) 维护提醒

- **GUI 升级后**：UA 里的版本串会变、工具面可能变 → 重跑探活脚本确认 30 个工具，
  并检查 `mcp-server-config.json` 的 `enabled` 是否被重置为 false。
- **skill 目录一旦改动**（例如补了新踩的坑），要重新同步到 `skills\anything-analyzer\` 并提交 ——
  否则自包含的那份会静默过期。
- **`certs\ca-key.pem` 是私钥**，永不进仓库；`ca-cert.pem` 可按需重建。

## （2026-09-30）DSH 自己迁移了 `settings.yaml` —— LLM provider 定义另有备份

**背景**：2026-09-30 同步配置时发现 `~\.dsh\settings.yaml` 已被 **DSH 自身**从 21 行裁到 2 行
（只剩 `ui-onboarding`），原版被 DSH 保留为 `~\.dsh\settings.yaml.imported`（1001 B）。
迁移掉的是 **LLM provider 定义**与 `agent-presets.default`；**API key 本身在 `.credentials.yaml` 里，
从未进过本仓库**（凭据永不备份）。

**处理**：把原版**原样**备份为 **`config\settings.yaml.imported`**
（含 claudex / a-lang / lesec 三个 provider 的 `baseURL` 与 `model` 列表，
以及 `apiKeyEnv` **环境变量名** —— 已扫描确认**不含任何密钥值**）。

**新环境怎么用**：

- `config\settings.yaml` = DSH 迁移**后**的现状（只有 UI 项），照常放回 `~\.dsh\settings.yaml`；
- `config\settings.yaml.imported` 是**参考件**，不是直接放回的文件。它用来说明「本机原本有哪些 LLM
  provider、baseURL 是什么、model id 叫什么」，重建时据此在 DSH 里重新配一遍；
- 对应的 API key 值在 `.credentials.yaml` / `.env` 里，**永不迁移**，必须手填；
- 若新环境把 `settings.yaml.imported` 直接改名放回，**DSH 可能会再次触发迁移** —— 不必惊慌，
  照它留下的新的 `.imported` 再对一次即可。

**注意**：这属于 DSH 自身的行为变化（非用户要求、非本仓库改动引起），这里只做事实记录与迁移补位。

## dsh-skillhub（P2 独立类 · DSH 插件 · 网络来源）—— **已于 2026-12-25 卸载，本机不再安装**

> **状态：已卸载。** 2026-12-25 升级 DSH `0.4.0-alpha.1` 时用户明确要求直接卸载；已执行 `dsh plugin --profile web remove @aa2246740/dsh-skillhub`（`dependencies` / `bundles` / lock / node_modules 条目均已清除；`$DSH_HOME\skillhub\` 约 20 KB 历史用户数据暂留未删）。本节与 `plugins\dsh-skillhub\RECIPE.md` 仅作恢复参考；上游 `1.0.11` 的 `engines.dsh` 不含 0.4，除非上游出兼容新版，新环境**不要安装**。

**它是什么**：技能与 MCP 的统一开关面板。设置页多一页 `skill&mcp`（全局层），对话输入框上方多一个
「技能」胶囊（本项目 / 本对话层）。**纯可见性控制** —— 它注册 skill provider 与 MCP 工具 `restrict`，
**不增删改磁盘上的任何技能目录**。开关数据在 `$DSH_HOME/skillhub/`（用户数据，**不入本仓库**）。

配方全文见 `plugins\dsh-skillhub\RECIPE.md`；这里只写恢复动作。

### 1) 版本必须先对（装错版本等于没装）

| DSH 版本 | 可装的插件版本 |
|---|---|
| 0.2.0-rc.x | `1.0.4` 及以上（本机 `0.2.0-rc.2` + `1.0.7`） |
| 0.1.7-rc.x | `1.0.2` |
| 0.1.5 | `1.0.1` |

装错版本的典型症状：DSH 启动期**整行拒绝**该插件，界面上"什么都没有"、刷新和重启都不恢复。

### 2) 安装（前置 pnpm；npm 包不需要 `allowBuilds`）

```powershell
dsh plugin --profile web add @aa2246740/dsh-skillhub
```

### 3) ⚠ 本机适配：`@deepseek-ai/schemastery` 必须 ≥ 3.18.4（否则插件 import 期就崩）

`@howmp/dsh-pentest` 的依赖会把 `@deepseek-ai/schemastery@3.18.1` 拉到 profile 顶层（`nodeLinker: hoisted`），
而本插件用到 **3.18.4 才有的 `Schema.volatile()`** → 启动日志出现

```
dsh: warning: 1 entry did not activate
dsh-skillhub (@aa2246740/dsh-skillhub): failed to import
```

而 `--dump-config` **照样通过**（兼容检查只看 peer 版本区间，不看实际装到哪份），所以**装完必须实跑一次**。

修法：`~/.dsh/profiles/web/package.json` 的 `dependencies` 加一行（与 host 同版本），再 install：

```json
"@deepseek-ai/schemastery": "3.18.5"
```

```powershell
dsh plugin --profile web install
cd "$env:USERPROFILE\.dsh\profiles\web"
node --input-type=module -e "const m = await import('@aa2246740/dsh-skillhub'); console.log('OK', Object.keys(m).join(','))"
# 期望：OK Config,apply,attachAgentProvider,inject,name
```

> 该行已随 `config\profile\package.json` 备份 —— **新环境恢复 profile 配置时会自动带上**，
> 但如果你是从空 profile 手动装插件，就得自己补这一行。

### 4) 装完应该长成什么样

`dsh.profile.bundles` 末尾出现 `"@aa2246740/dsh-skillhub"`（由 dsh 自动 reconcile，少了它插件不加载）；
`dependencies` 里有 `"@aa2246740/dsh-skillhub": "1.0.7"` 与上面那行 schemastery。

### 5) 验证

```powershell
# 组合层
dsh --profile web --dump-config | Select-String 'dsh-skillhub' -Context 1,2

# 真实加载：另起临时实例（不动正在跑的那个）
$env:DSH_WEB_URL=''
dsh web --no-open --port 3099
# 期望两行且无 activate 警告：
#   [my-plugins/dsh-skillhub] loaded
#   [my-plugins/dsh-skillhub] http /skillhub
```

HTTP 探活（先 `GET /?token=<token>` 换 303 + cookie，再用 cookie）：

- `GET /skillhub/catalog` → 200，`tree` 两个 root（`~/.agents/skills`、`$DSH_HOME/skills`）；
- `GET /skillhub/mcp/catalog` → 200，**本机 `servers: []` 属正常**（6 个 MCP 由 `reverse-mcp-activator`
  在逆向模式会话创建时才挂载，普通会话发现不到）。

> 组合请求 URL `plugins/??<mod>/client.js&rev=…` 用 `Invoke-WebRequest` 或 `curl` 拼容易 404，
> 探活请用 node 的 `fetch`。

### 6) 必须重启 DSH

bundle 层只在 profile 启动时组合，**运行中的进程不会热加载插件**。重启后才有设置页 `skill&mcp`
与输入框上方的「技能」胶囊。卸载同理：

```powershell
dsh plugin --profile web remove @aa2246740/dsh-skillhub
```

### 7) 本机常态（别当成故障）

- **10 个 broken 技能**是上游 skill 自身 frontmatter 不合规（`Code` / `Memory` / `FFmpeg Video Editor` 等
  名字带空格大写，或 `debug-pro-1.0.0` / `test-runner-1.0.0` 缺 frontmatter），**早已存在**，与插件无关。
- **MCP 页签为空**：本机 MCP 不是常驻挂载，见上。
- `~/.agents/skills` 下的软链接包（`ego-browser` 等）会被识别为 `symlink`，可正常开关。

---

## nixiang-shu / nixiang-zhengliu / nixiang-caiji（2026-11-01，P1/P2/P2）

三个本地自制技能，**无上游、无构建步骤**，恢复方式就是把 `skills\<name>\` 整个复制回 `$DSH_HOME\skills\`。

```powershell
$SH = "$env:USERPROFILE\.dsh\skills"
foreach ($n in @('nixiang-shu','nixiang-zhengliu','nixiang-caiji')) {
    Copy-Item "D:\AI_python\skills_backup\skills\$n" -Destination "$SH\$n" -Recurse -Force
}
```

**恢复后必做的三件验证**（缺一步不算恢复成功）：

1. **技能被识别**：新开一个会话，`/` 列表里应出现三个名字（`nixiang-shu` / `nixiang-zhengliu` / `nixiang-caiji`）。
   技能名受 DSH 硬约束 `^[a-z0-9]+(-[a-z0-9]+)*$`，中文名会被**静默忽略**。
2. **预算与链接闸门**（在 `nixiang-zhengliu\scripts\` 下跑）：
   ```powershell
   $env:UV_CACHE_DIR="$env:TEMP\nz-cache"; $env:PYTHONIOENCODING='utf-8'
   uv run --no-project python check_budget.py "$SH\nixiang-shu"   # 必须 OK 全部通过
   uv run --no-project python check_links.py  "$SH\nixiang-shu"   # 必须 0 悬空引用
   ```
3. **路由悬空检查**：
   ```powershell
   pwsh -NoProfile -File "$SH\reverse-skill-router\scripts\scan-capabilities.ps1" -SkipDevice
   ```
   ⚠ **必须加 `-SkipDevice`**：不加时它用 `adb devices` 拉起常驻 adb server，实测卡死 600s+。
   ⚠ 不要给它接管道（`| Select` / `| Tee` 都会卡），一律 `*> $env:TEMP\scan.log` 再读。

**依赖**：`nixiang-shu` 的锚点回查依赖两个语料库在 `D:\AI_python\reverse\{52pojie,kanxue}`；
换机器后若语料库不在原位，锚点会退化为 `tid + URL`（用 `锚点\<主题>.tsv` 的 URL 列回原帖），**不影响技能可用**。

**nixiang-zhengliu 换语料库**：改 `scripts\common.py` 顶部的 `LIB_52PJ` / `LIB_KX` / `CASE_ROOT` 三个常量即可，其余不用动。


---

## reqable（P1 依赖类 · 本地自制 skill + 内置 MCP 服务器 · 网络来源的应用）

> ⚠️ 2026-12-15：**MCP 挂载已按要求卸载**（`reverse-mcp-activator.config.servers: []`）；下面涉及 `serverName: reqable` 的挂载片段与验证仅作历史留档；`skills\reqable\` 技能本体仍在，新环境不要再装该 MCP。

**它是什么**：Reqable（Fiddler + Charles + Postman 三合一抓包工具）**自 v3.2.0 起在安装包里内置 MCP 服务器**（同目录 `mcp-server.exe`，serverInfo `reqable-mcp`）。这个 skill 是 agent 侧的说明书 + 探活/直连脚本，让逆向模式能通过 `mcp__reqable__*` 直接开抓包、筛流量、读报文、建重写/断点/脚本规则。

**恢复 skill 本体**（自包含，无构建步骤）：

```powershell
Copy-Item "D:\AI_python\skills_backup\skills\reqable" -Destination "$env:USERPROFILE\.dsh\skills\reqable" -Recurse -Force
```

**恢复运行时的四步**（缺一步就用不了）：

1. **装 Reqable ≥ 3.2.0**（官网 `https://reqable.com/download/`，Windows 安装包）。3.2.0 以下**没有** MCP 服务器。
   装完确认 `mcp-server.exe` 与 `Reqable.exe` 在**同一个目录**（升级时一起更新）。
2. **首次启动装并信任根证书**，否则 HTTPS 抓出来全是乱码。
   校验：`Get-ChildItem Cert:\CurrentUser\Root | Where-Object { $_.Subject -match 'Reqable' }` 应有输出。
3. **生成访问令牌并写进用户环境变量**（GUI 里生成；令牌值**只存在环境变量里**）：

   ```powershell
   [Environment]::SetEnvironmentVariable('REQABLE_TOKEN','<令牌>','User')
   ```

   本机 API 强制校验：不带或带错令牌一律 `401 Missing or invalid access token.`。
4. **在 `cordis.patch.yml` 的 activator `servers` 里加一行**（`$DSH_HOME\profiles\web\cordis.patch.yml`，`reverse-mcp-activator.config.servers` 数组末尾）：

   ```yaml
             - serverName: reqable
               transport: stdio
               command: 'C:\Windows\System32\cmd.exe'
               args:
                 - '/c'
                 - 'C:\Users\y\.dsh\skills\reqable\scripts\reqable-mcp-launch.cmd'
                 - '--scope'
                 - 'all'
               toolCallTimeoutMs: 60000
               failOnStartupError: false
   ```

   ⚠ **`--scope all` 不是可选项**：`minimal`（48 工具）缺断点/重写/脚本/网关/镜像/网络限速/反向代理/二级代理/访问控制整族，做逆向必须 `all`（146 工具）。
   ⚠ **必须经 `reqable-mcp-launch.cmd` 中转，不要直接 exec `mcp-server.exe`**：Windows 只把**新设**的用户级环境变量传给**之后**启动的进程，而从旧终端重启的 `dsh web` 继承的是旧环境块 —— 直接 exec 会让 MCP 以空令牌启动，表现为「146 个工具都在、每次调用都 401 `Missing or invalid access token.`」（2026-11-01 实测踩过）。
   launcher 的取令牌顺序是「已继承的进程环境 → 否则读 `HKCU\Environment`」，令牌**只存在于内存和注册表，不落任何文件**，所以本仓库与 skill 目录都不含令牌值。换机只需改 launcher 里的 `mcp-server.exe` 路径。

**验证（三步，缺一步不算装好）**：

```powershell
# ① 探活：期望 INIT_OK server=reqable-mcp v1.0.1 / TOOLS_COUNT=146 / CALL_OK
pwsh -NoProfile -File "$env:USERPROFILE\.dsh\skills\reqable\scripts\probe-mcp.ps1"
# ② 重启 dsh web 后，新建一个「逆向模式」会话，确认工具列表里出现 mcp__reqable__*
# ③ 真实抓一轮：开抓 → 走一条 https 流量 → capture_live_filter 返回非空 ID → get_by_id 字段完整
```

**已知坑**：`mcp-server.exe --help` 会崩（Dart ArgParser 无 help 分支，别拿它查参数）；**GUI 不在时 MCP 握手仍成功但每次 tools/call 失败**（所以探活要探到一次真实调用）；用户级环境变量**重启 DSH 后才被继承**；只经代理访问 `127.0.0.1` 的流量能通但不进记录；抓包期间别和 Clash / anything-analyzer 抢系统代理；手机端没有断点/重写/脚本。

**与 anything-analyzer 的分工**：只读抓包用 analyzer（8888，30 工具）；要改流量（重写/断点/脚本/限速/镜像）或要 cURL·集合资产用 reqable。

## ida-mcp（P1 依赖类 · 官方 Hex-Rays IDA MCP · 上游仓库无自带 SKILL.md）

**来源**：https://github.com/HexRaysSA/ida-mcp （底层库 https://github.com/HexRaysSA/ida-nexus）。
skill 为本地改写（唯一副本 `skills/ida-mcp/`），**不需要 clone 上游**：README / `ida_mcp/cli.py` 的关键信息已固化进 SKILL.md。

**恢复 skill 本体**：

```powershell
Copy-Item "D:\AI_python\skills_backup\skills\ida-mcp" -Destination "$env:USERPROFILE\.dsh\skills\ida-mcp" -Recurse -Force
```

**MCP 行**（逆向 preset 的 `agent.cordis.yml`，条目 `mcp-ida`，**stdio**）：

```yaml
command: 'C:\Users\y\.local\bin\uvx.exe'
args: ['--exclude-newer=1s', '--with', 'ida-nexus==0.13.0', 'ida-mcp', 'stdio', '--agent=dsh']
env: { PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' }
```

**前置**：IDA 9.4+ 已打开（GUI 插件在 `%APPDATA%\Hex-Rays\IDA Pro\plugins\ida-mcp\`，自带 venv 里 `ida_nexus` = 0.13.0）；`uv` / `uvx` 可用（本机 `C:\Users\y\.local\bin\uvx.exe`）。

**★ 那个 pin 不能省**：插件侧 `PROTOCOL_VERSION = 9`，而 `ida-mcp` 的 `pyproject.toml` 硬依赖 `ida-nexus>=0.14.2`（= 10）。
不 pin 时 `uvx` 解析到 0.14.2 → 拒绝接入 GUI 实例，报 `unsupported protocol version 9; expected 10`，整条 MCP 挂载失败。
另一条路是升级 GUI 插件对齐到 10 后去掉 pin（`uvx ida-hcli mcp install`，**本机未验证**）。

**验证（两条都要过）**：

```powershell
# ① MCP 链路：期望 initialize OK -> {"name":"ida",...} 与 tools/list OK 工具数=6
uv run --no-project --with pyproj -- python "$env:USERPROFILE\.dsh\skills\ida-mcp\references\probe_mcp.py"

# ② 47227 鉴权：期望 HTTP/1.1 200 OK（token 现取，别写死）
$j = Get-Content (Get-ChildItem "$env:APPDATA\Hex-Rays\IDA Pro\nexus\instances\*.json" | Sort-Object LastWriteTime -Descending | Select-Object -First 1).FullName -Raw | ConvertFrom-Json
curl.exe -sS -H "Authorization: Bearer $($j.token)" "http://127.0.0.1:$($j.port)/health"
```

**已知坑**：★ **47227 不是 MCP 端点** —— 它是 IDA 进程内的 ida-nexus **实例 API**，带 token 访问 `/mcp`（GET/POST）仍是 404，别拿 MCP 客户端连它，否则会误判成 401 没解开；token 写在 `nexus\instances\<pid>-<hash>.json` 的 `token` 字段、**每次重启 IDA 就变**；请求带 `Origin` / `Sec-Fetch-Site` 头直接 403；`execute_python` 真在 IDA 里执行 Python，只读任务别用；改完 MCP 配置**必须重启 DSH**（且 `mcp-ida` 在逆向 preset 里，普通会话本来就没有 `mcp__ida__*`）。

---

## dsh-session-proxy（P2 独立类 · DSH 插件 · 本地自制）

**用途**：给「当前打开的那个会话」挂一个可开关的 HTTP 代理。按钮在输入框下面那行工具按钮里
（slot `conversation.input.left`，紧挨技能按钮，order 41）—— 关着无背景色，开着用品牌色填充，
点开向上弹出小框：滑动开关 + 地址 + 端口，默认 `127.0.0.1:7890`。默认关闭，状态按会话隔离。

**代理范围（先读这条，别指望它代理 LLM）**：只作用于该会话里的 **shell 命令**。打开后
`curl` / `git` / `pip` / `npm` 等子进程拿到 `HTTP_PROXY` / `HTTPS_PROXY` / `ALL_PROXY`，
`NO_PROXY` 固定为 `localhost,127.0.0.1,::1,0.0.0.0`。LLM 请求、`web_fetch`、HTTP 形式的 MCP
**不走**它 —— DSH 的出站代理由 `@deepseek-ai/dsh-http-proxy` 在进程启动时解析一次并装成
undici 全局 dispatcher，该包 README 原文 "transport policy has one answer per process"，
按会话切换在架构上没有更窄的作用域。

**安装**：

```powershell
# ① 把账本里的源码复制到一个长期存在的目录（路径别带空格）
Copy-Item "D:\AI_python\skills_backup\plugins\dsh-session-proxy\src" `
          "D:\AI_python\dsh-session-proxy" -Recurse

# ② 装进 profile
dsh plugin --profile web add D:\AI_python\dsh-session-proxy
```

前置只要 pnpm；纯 JS、`package.json` 无 `scripts`，**不需要** `allowBuilds`。
装完 `<profile>\package.json` 的 `dependencies` 与 `dsh.profile.bundles` 应**各多一条**
`@local/dsh-session-proxy` —— `bundles` 少了这条插件不会加载（profile 副本见 `config\profile\package.json`）。

**必须重启 DSH**（bundle 层在启动时组合，不热加载），之后**刷新页面**（Client 半侧的按钮才出现）。
★ **只 disable/enable 插件行是不够的**：Node 的 ESM 缓存按 URL 命中，改过的源码不会重新求值，
实测仍在跑旧逻辑 —— 改源码后一律重启 Host。

**验证（五条，缺一条都不算通）**：

```powershell
# ① Host 路由活着 —— 期望 {"ok":true,"value":{"enabled":false,"host":"127.0.0.1","port":7890}}
Invoke-WebRequest "http://127.0.0.1:3080/dsh-proxy/state?sessionId=probe" -UseBasicParsing

# ② 注入桥装上了 —— 期望 bridge: True；再看真正注入过的记录（phase=shellEnv）
$d = (Invoke-WebRequest "http://127.0.0.1:3080/dsh-proxy/debug" -UseBasicParsing).Content | ConvertFrom-Json
$d.value.bridge
$d.value.events | Where-Object { $_.phase -eq 'shellEnv' } | Select-Object -Last 3

# ③ 会话隔离 —— 给 A 设 enabled=true 后，B 仍应返回 enabled:false
$b = @{ sessionId='A'; enabled=$true; host='127.0.0.1'; port=7890 } | ConvertTo-Json -Compress
Invoke-WebRequest "http://127.0.0.1:3080/dsh-proxy/state" -Method POST -ContentType 'application/json' -Body $b -UseBasicParsing
Invoke-WebRequest "http://127.0.0.1:3080/dsh-proxy/state?sessionId=B" -UseBasicParsing

# ④ 命令里真的有了 —— 在打开了代理的会话里跑，期望 http://127.0.0.1:7890
"HTTPS_PROXY=$env:HTTPS_PROXY"
# 想证明流量真的进了代理：期望 Connected to 127.0.0.1 ... port 7890
(curl.exe -sv -o NUL --max-time 12 https://api.github.com 2>&1) | Select-String "Connected to"

# ⑤ 会话隔离的硬证明 —— 另开一个会话（或起 subagent）跑同一句，
#    两边同一时刻对比：开了的有值、另一个为空
```

离线自检（不启动 Host）：`cd <源码目录>; node selftest.mjs`，期望 `SELFTEST OK — 20/20` 且退出码 0。

**★ 维护提醒**：源码改动后要重新同步回 `plugins\dsh-session-proxy\src\` 并提交，
否则账本里的副本会静默过期（本条目为**本地自制**，账本那份是唯一长期副本）。

**卸载**：`dsh plugin --profile web remove @local/dsh-session-proxy` + 重启。
开关状态只在内存里，没有磁盘残留需要清理。

**★ 改这个插件之前必读**：注入点是**包装 `ctx.shellEnv.collect()`**，不是
`tools/pre-execute` 改参数 —— 后者会撞上 `dsh-tools` 的 `deepFreeze`，抛
`Cannot assign to read only property 'command'`，实测证伪过。
三处源码依据（collect 被调用 → dshEnv 原样进子进程 → 子进程层不过滤）与其余 9 条坑，
见 `plugins\dsh-session-proxy\RECIPE.md` 的「关键实现坑」。

## botjs（P2 独立类 · 本地来源 · 2026-12-04 新装）

**放哪**：整份复制 `skills\botjs\` 到 `$DSH_HOME\skills\`。无需重启，DSH 的 skill catalog 会立即识别（本机实测：装完 catalog 里直接出现 `botjs`）。

```powershell
Copy-Item -Recurse -Force .\skills\botjs "$env:DSH_HOME\skills\"
```

**验证**：

- `Get-ChildItem "$env:DSH_HOME\skills\botjs" -Recurse -File` 应为 **15 个文件**（`SKILL.md` + 14 个 `references\*.md`）。
- 新开会话里 `skill` 工具能加载 `botjs`，catalog 描述含 "Bot.js Pro 9"。
- 抽查：`references\api-index.md` 有「41 个模块页 / 20 个类 / 89 个接口 / 5 个枚举」表；`references\ui-automation.md` 里能搜到 `accessibility.select`。

**内容与来源**：纯 Markdown 参考，**无运行时、无脚本、无凭据、无外部依赖**。内容是 https://docs.botjs.org/v9/ 与 https://docs.botjs.org/guide/ 的规定快照（抓取于 2026-12-04），覆盖 41 个模块页（39 个 require 模块 + 2 个命名空间）、20 个类、89 个接口、5 个枚举。文档更新后需重跑抓取 + 蒸馏（构建脚本与原始素材在 `C:\Users\y\ego\botjs-docs-20261204-1742\`，未进仓库；抓取需代理或可直连）。

**不迁移**：无 —— 整个目录就是全部内容。

## gemini-frontend-design（P2 独立类 · skill · 网络来源 · 2026-12-08 新装）

**来源**：https://github.com/google-gemini/demolab 的 `skills/gemini-frontend-design/`。
**只取这一个目录**：仓库里的 `skills/deep-research/`、README 与其他文件都不要。
（`main` 与分支 `add-gemini-frontend-design` 下该目录内容相同，取 `main` 即可。）

**放哪**：整份复制 `skills\gemini-frontend-design\` 到 `$DSH_HOME\skills\`。**无需重启**。

```powershell
Copy-Item -Recurse -Force .\skills\gemini-frontend-design "$env:DSH_HOME\skills\"
```

**验证**：

- 目录里只有 **1 个文件** `SKILL.md`（16,227 B；SHA256 `BE65E89F9A69D104B158E033480B4651346850FA9D2A096301A6B6ED6C7D8EE5`）。
- 新会话的 skill catalog 里出现 `gemini-frontend-design`，描述以 "Design and build polished websites" 开头
  （本机实测：复制完当前会话的 catalog 立即更新，不用重启）。
- 抽查正文：应有「5. Pre-Delivery Checklist」节，含 "at most 2 font families" 与 "3 font sizes" 两条。

**适配**：DSH 原生，**无需改造**。frontmatter 就是 `name` + `description`（另带 `license: Apache-2.0` 与
`metadata`，DSH 只强制 name/description，额外字段忽略）。正文唯一宿主耦合是提到 `generate_image` 工具 ——
本机对应 `autoglm-generate-image`；该工具不可用时，skill 自身已规定降级为内联 SVG / CSS / Canvas 或用户素材，
**不要**猜外部图片 URL。**无脚本、无网络调用、无凭据、无运行时**。

**与本机已有 `frontend-design` 的关系**：两者并存、互不覆盖（前者 Anthropic 风格、后者 Google Gemini 风格），
都是纯 Markdown 指导，按需加载；只想保留一套时删掉另一个目录即可。

**不迁移**：无。

---

## DSH 0.3.0-rc.2 升级记录（2026-12-15）

> 从 DSH `0.2.2-rc.5` 升到 `0.3.0-rc.2`；Bundle 依赖范围改为 `^0.3.0-rc.1`，Node 要求 `^24.22.3 || >=26.13.1`。
> 详细任务书与复核任务书：`docs\dsh-upgrade-0.3.0-task.md` / `docs\dsh-upgrade-0.3.0-review.md`。

**1) Node（必须）**：本机旧 Node 24.13.0 不满足 0.3.0 的 engines。新装 `D:\ProgramsDev\node-v24.24.0-win-x64`
（zip SHA256 `97cde0e6…46561fc` 校验）；旧 `D:\ProgramsDev\nodejs` 保留作回退。改旧目录下 `dsh` / `dsh.cmd` / `dsh.ps1`
三个 shim 指向新 Node + 新前缀的 dsh：
`D:\ProgramsDev\node-v24.24.0-win-x64\node_modules\@deepseek-ai\dsh\lib\bin.js`。

**2) DSH 安装**（新前缀）：

```powershell
& 'D:\ProgramsDev\node-v24.24.0-win-x64\npm.cmd' install -g --allow-scripts=pnpm,@deepseek-ai/dsh-subprocess-local,koffi,node-pty,protobufjs pnpm@12.4.1 '@deepseek-ai/dsh@0.3.0-rc.2'
& 'D:\ProgramsDev\nodejs\dsh.ps1' --version   # 期望 0.3.0-rc.2
```

**3) 插件版本（profile `web`）**：

```powershell
dsh plugin --profile web add '@aa2246740/dsh-skillhub@1.0.11'
dsh plugin --profile web update dsh-think-zh dsh-ding          # git 来源，会重解析到 1.1.2
dsh plugin --profile web add 'https://github.com/guaidao2/dsh-pentest/releases/download/v0.3.0/dsh-pentest.tar.gz'   # 原上游已归档
dsh plugin --profile web add '@deepseek-ai/schemastery@~3.20.0'
# GitHub 下载直连可能被墙：设 HTTP_PROXY / HTTPS_PROXY=http://127.0.0.1:7890
```

`dsh-ding` 1.1.2 之后需重打 3 处本地兼容补丁（见 `plugins\dsh-ding\RECIPE.md` 的 2026-12-15 节）。
`dsh-pentest` 的旧三条 0.2.x 补丁不再需要（fork 已内置）；见 `plugins\dsh-pentest\RECIPE.md`。
`dsh-think-zh` 1.1.0 起移除 prepare → `pnpm-workspace.yaml` 的旧 `allowBuilds` 键可留可删。

**4) 配置对齐**（`profiles\web\cordis.patch.yml`，已同步 `config\cordis.patch.yml`）：
`tool-subagent` 配置 `modelSelectionSettings: true` + `backgroundMode: continuable` → `modelSelection: true` + `modelDiscovery: true`；
删 `backgroundMode: continuable` / `one-shot`；按 0.3.0 官方 standard 补 `time-context`、`tool-schedule`、
`tool-cordis`、`tool-document`、`tool-plugin-market`（disabled）、`skill-filesystem.customSkillDirs`、
`tool-subagent-control.config.interrupt: false`。`tool-ralph` 保留启用（包在 0.3.0 安装树中仍存在）。

**5) 验证**：`dsh --profile web --dump-config` exit 0；`docs\scripts\check-preset-rows.ps1 -DshRoot <新 node_modules>` 0 MISS；
`docs\scripts\diff-with-standard.ps1 -DshRoot <新 node_modules>` 官方有、我方无 = 无；
临时实例 `dsh web --no-open --port 3099` 启动无 activate 警告，roster 中 `reverse`/`pentest` 无 broken。

**6) 回退**：`D:\ProgramsDev\dsh-upgrade-backup\pre-0.3.0-20261215\`（旧 node.exe / shim / profile / plugins）。
