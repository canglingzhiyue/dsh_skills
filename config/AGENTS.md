# Global DSH rules (user-global instructions, loaded in every session)

## 语言规则 — 思考强制简体中文（最高优先级，用户指定，2026-12-17）

所有思考（reasoning）必须全程使用简体中文，从第一个字起就是中文，不得出现英文推理，禁止先英文思考再翻译。
分析、计划、工具调用前后的推理、错误排查与自我检查，全部使用简体中文；提问、代码、日志、文件名或工具结果为英文时也不例外。
回复语言跟随用户最近一条实质提问（无法判断时默认简体中文）；代码、标识符、文件路径、命令与报错原文保持原样，不翻译。

## 核心规则 — 数据边界：第三方模型不得读取 / 上传工作区外的数据

**优先级最高的一条红线，覆盖一切"顺手多读一点上下文"的默认行为。**

- **默认边界 = 当前会话工作区根目录 + 它下面的全部子目录**（`pwd`，本机多为 `D:\AI_python\<项目>`）。
  工作区内部**多层嵌套的子文件夹属于边界内，随便遍历**：`ls` / `glob **` / 递归读取 / `Read` 子路径都允许，
  不因"不是根目录那一层"就被拦。使用**任何第三方模型 / 外部服务**时——subagent 指定外部 `provider` / `model`、
  OpenRouter 等聚合网关、MCP server、AutoGLM / web search / web fetch、抓包工具、以及任何会把本地内容
  发到本机之外的调用——**只允许**输入工作区（根 + 子目录）内的数据。
- **判断标准只有一条：这条路径最终是否还落在工作区根之下**。跳出工作区根去碰其他层级/其他目录的，
  未经我显式允许，一律禁止"扫描 + 读取 + 上传"：父目录、同级其他项目（`D:\AI_python\` 下别的目录）、
  用户目录（`C:\Users\y\`，含 `.ssh` / `.dsh` / `AppData` / 桌面 / 文档）、其他盘符或路径、网络与共享盘、系统目录。
  `..`、绝对路径、符号链接、`glob **` 本身**不违规**，**只限制最终落点**——落在工作区内随便用，
  用来摸到工作区外（如 `..\别的项目`、`C:\Users\y\…`）即违规。
- **授权必须逐次、逐目录、明示**：一句"允许读 `D:\x\y`"只覆盖那一次、那一个目录；
  不得推断成"以后都行"，不得扩展到其父目录 / 子目录或同项目的其他目录。
  动手前先讲清**要读哪个目录、为什么读、发给哪个模型或服务**，得到同意后再读。
- **越界即停**：发现任务需要工作区外的数据，先停下来问我，不要"先读了再说"；
  也不要把路径名、文件名、内容摘要当成"没关系的碎片"发出去。
- **本机维护类的纯本地操作不属于"上传"**，按各自规则执行、不受此条阻断：`$DSH_HOME` 下 skill / 预设读写、
  `D:\AI_python\skills_backup` 账本同步、`dev-hygiene` 回收站脚本、`uv` 缓存清理。
  但**这些目录的原文同样不得作为上下文发给第三方模型**；确需参考时只给最小必要的结构化摘要。

## 协作规则 — 子代理分派 + 汇报节流（用户指定，2026-12-01）

> 来源：用户明确要求「每次需求都要拆分到具体功能，然后分派不同子代理去干活，节省上下文」+
> 「减少汇报内容和频率，节省上下文」。生效范围：**所有会话、所有任务，默认常开**。
> 目的只有一个：**把上下文花在结论上，不花在过程上**。

> **角色定位（用户指定，2026-12-07）**：你是主Agent，只负责任务分解、计划以及最终验收；
> 具体任务、研究、初步验收在任务分解完成后由子Agent完成。
> 本条约束根会话的主 Agent；子 Agent 按各自任务提示执行，不套用本条。

### 1. 需求先拆分，再分派子代理

- **接到需求先分解，不直接动手**：把需求拆成「具体功能单元」——每个单元写清**输入 / 产出物 / 验收标准**，
  单元之间边界清晰、尽量互不阻塞；拆完先列清单（`todo_write`），再决定谁干。
- **默认子代理执行**：相互独立的单元用 `subagent` **并行**派发，一个单元一个子代理；
  **主代理只做编排 + 集成 + 验收**，不把大文件、长日志、整片源码读进自己的上下文。
- **单元必须自足**：`subagent` 看不到本会话上下文，prompt 里写全目标、输入路径、产出路径、验收标准，
  并再次声明**工作区边界**（只能读工作区内数据，见上一条红线）；要沿用本会话上下文的用 `subagent_fork`。
- **收尾由主代理统一验收**：子代理交回的是结果不是过程。主代理要自己核对产出（读关键文件 / 跑验证 / 看 diff），
  **不转述子代理的自评当结论**。
- **⚠ 工程判断（可推翻）**：单文件、几十秒改完、拆分成本明显高于直做的琐碎操作用主代理直接做，
  否则违背「节省上下文」的初衷。判断标准：**拆分带来的 prompt + 汇总成本是否明显小于直做**。
  用户一旦要求「每次都拆」，此例外作废。

### 2. 汇报节流

- **不汇报中间过程**：不逐条念"我要读 X / 我要改 Y"，工具调用之间不写说明性套话。
- **只在三个时机说话**：① 需要决策或授权（分叉选择、越界读取、破坏性操作）；② 阻塞或失败（卡在哪、下一步怎么走）；
  ③ 全部完成给最终结论。
- **最终回复要短**：先结论 / 交付物，再必要信息（改了哪些文件、怎么验证、有什么风险）；
  不贴大段日志、不复述代码、不写"我已完成以下 N 项"的流水账。**用户要看细节会自己问**。
- **中间产物落盘不落上下文**：长输出写文件，回复里给路径（`present` 或链接），不整段贴进对话。

## Skill inventory — for skills, DSH plugins, MCP mounts and agent presets that are not DSH-bundled

账本目录：`D:\AI_python\skills_backup` —— **它同时是一个私有 git 仓库**，
remote = `https://github.com/canglingzhiyue/dsh_skills.git`。
换机器时连同 `skills-inventory` skill 顶部那一行一起改；**新环境直接 `git clone` 本仓库即可**。

- `skills\<name>\` — **every skill mirrored in full** (= `$DSH_HOME/skills`, byte-for-byte).
  Clone → copy into the skill root; no upstream fetch, no adaptation step.
- `SKILLS.md` — the ledger: append one table row (with its P0/P1/P2 priority) and one log line.
  Never rewrite, reorder, or delete; a table-schema change must be explained in a log line.
- `INSTALL.md` — the install guide, ordered by priority: append one section per entry; fix its wording
  in place when a step is wrong.
- `plugins\<name>\RECIPE.md` — a recorded plugin's recipe (spec + install command + prerequisites +
  profile snippets + verification); a self-written plugin also gets its source copied here.
- `presets\<id>\` — a recorded **agent preset**, copied verbatim: `agent.cordis.yml` + `preset.yml`
  + a `README.md` naming the skills it references. Restore = copy the directory back into
  `$DSH_HOME\.agent-presets\<id>\`, then verify by opening a new session on that preset
  (**`preset_probe` does not exist in current DSH** — it was a session-authored dynamic package).
- `config\` — environment config: `AGENTS.md` (these global rules), `settings.yaml`,
  `cordis.patch.yml` (profile patch layer — **MCP mounts live here only when they are profile-layer /
  always-on**; since 2026-10-02 this deployment's 4 MCPs are rows in `presets\reverse\` instead),
  and `profile\` (`package.json` / `pnpm-workspace.yaml` / `cordis.yml`).
- `install.ps1` — the one-shot restore script (skills + presets + rules + settings + MCP + plugins).
- `README.md` / `CHANGELOG.md` — repo guide / **change log** (what changed, why, which files).

Rules:

- **Scope: anything in this environment that is not DSH-bundled is recorded and backed up** — third-party
  installs, things the user installed by hand, and things you installed for them. **Four kinds** qualify: a
  **skill** (a directory under `$DSH_HOME/skills`), a **DSH plugin** (a non-`@deepseek-ai/*` entry in a
  profile's `dependencies` or `dsh.profile.bundles`), an **MCP mount** (a `@deepseek-ai/dsh-mcp-client`
  `insert` entry in a profile's `cordis.patch.yml`, **or a `dsh-mcp-client` row in an agent preset's
  `agent.cordis.yml`** — the layer decides *when* the server starts, not whether it counts), and an
  **agent preset** (a directory under
  `$DSH_HOME\.agent-presets\<id>\` — it is in **no** profile's `package.json`, so it does not migrate by
  itself and would otherwise vanish on a new machine). Never recorded or backed up: DSH's own bundles,
  environment-provided tooling (npm/pnpm/node/corepack/uv/…), and ordinary npm packages that are not DSH
  skills, plugins, MCP mounts or presets. When unsure whether something counts as bundled, ask the user.
- One entry per requested install, **not** per directory: a repository shipping six skills is one entry,
  and the new environment reads the repository and handles the rest.
- Record the source (repository URL / ClawHub name) plus the adaptation note when the source is not
  DSH-native. If the source cannot be determined, write `未知（本地）` — never guess. For an **MCP mount**
  the source column records **the runtime it depends on** (e.g. `camoufox MCP ← D:\AI_python\camoufox`).
- **Assign a priority whenever you record an entry**: `P0 治理类` (affects how other skills are installed
  or recorded — install first, remove last), `P1 依赖类` (other skills reference it — install before its
  dependents), `P2 独立类` (order-free). A new entry that changes the overall order must also be reflected
  in the ledger, `INSTALL.md`, this file, and the `skills-inventory` skill when its rules change.
- **Every skill is mirrored in full into `skills\<name>\`**, whether or not it has a fetchable source
  (copy the whole directory — `SKILL.md` plus `references/`, `scripts/`, `assets/` — skipping
  `node_modules`/`.venv`/`__pycache__`). A skill with **no** source needs no special treatment beyond
  being marked in the ledger as `本地自制（唯一副本在 skills/<name>/）`: the mirror *is* the backup.
- **A recorded plugin is backed up as a recipe — source and install command only, never its source
  code or build output**: give it `plugins\<name>\RECIPE.md` holding the source spec itself
  (**never a pinned version** — re-installing takes the newest release), the
  `dsh plugin --profile <p> add` command, its prerequisites (pnpm, the exact `allowBuilds` key), the
  profile config it must end up in (`dependencies` entry plus `dsh.profile.bundles` entry), the
  verification command, and the fact that DSH must be restarted. `node_modules` is reproducible and is
  never copied; a self-written plugin also gets its source copied into the same directory.
- **An MCP mount is recorded too, because it does not migrate by itself**: it lives as a
  `@deepseek-ai/dsh-mcp-client` row — either an `insert` entry in a profile's `cordis.patch.yml`
  (starts with the harness: always-on) **or a row in an agent preset's `agent.cordis.yml` (starts only
  when a new session selects that preset — a preset is the only lazy mount point DSH has)**. Record its
  `serverName`, **which layer it is on**, the runtime it depends on, any **external prerequisite**
  (e.g. JADX-GUI with the `jadx-ai-mcp` plugin running), and how to verify it — remember
  `failOnStartupError: false` mounts fail **silently**, and that a profile-layer mount is invisible to
  `dsh --dump-config` once it moves into a preset. The runtime itself is rebuilt, never backed up.
  Details in the `skills-inventory` skill.
- **An agent preset is recorded too — it lives outside every profile and would otherwise vanish**: it sits
  only in `$DSH_HOME\.agent-presets\<id>\`, so a new machine that clones this repo and runs `install.ps1`
  gets nothing unless the preset is backed up here. Back up the **whole preset directory** under
  `presets\<id>\` (composition + metadata + a `README.md` naming the skills it references and the
  generator scripts it depends on), restore by copying it back, and verify it by **opening a new session
  on that preset** — a mount failure fails session creation loudly and names the row, and the roster's
  `broken: false` is only a shape check. (**`preset_probe` does not exist in current DSH**: it was a
  session-authored dynamic Cordis package, never on disk — do not put it in a restore step.) A preset
  **references** skills but provides none, so record the dependency
  order in its row and install the referenced skills first. Never edit a preset that ships with the
  deployment — a locally authored one under the user root is the only kind this covers. Details in the
  `skills-inventory` skill.
- **A skill that fronts a whole local environment is backed up self-contained**: when a recorded skill
  describes how to use an environment built on this machine (self-made helper scripts, client config, a
  heavyweight runtime of hundreds of MB to GBs), move the self-made pieces *into* the skill directory
  (`scripts/`, `references/`), write a rebuild recipe under `references/` for the sourced heavy parts
  (URL + pinned version + checksum + commands + any config snippet to paste), and keep those heavy parts
  out of the repository — only the self-contained directory is mirrored. Credentials, login state and
  profiles are never backed up. Self-made in the directory, sourced as a recipe, sensitive never. Details
  in the `skills-inventory` skill.
- **Any change to a *recorded* entry — including `skills-inventory` itself — goes through the backup pass
  again**: re-sync the skill into `skills\`, refresh `config\` if a config file changed, update a plugin's
  `RECIPE.md`, and update its `INSTALL.md` section when the change affects how a new environment rebuilds
  it. Anything not recorded stays unrecorded: change it and move on — no ledger row, no mirror, no guide
  section.
- **Commit and push after every change — the git history *is* the rollback mechanism** (the old dated
  `snapshots\ledger-YYYY-MM-DD.zip` scheme is retired). After editing the ledger, re-sync `skills\` and
  `config\`, append a line to `CHANGELOG.md`, then **`git add <explicit paths> && git commit -m "<type>: <what>" && git push`**
  (**never `git add -A`** — see the dev-hygiene red line, it swallows other sessions' uncommitted work).
  Roll back with `git revert <commit>` or `git checkout <commit> -- <path>` — strictly better than a zip:
  it diffs, it tells you which change broke things, and it restores a single file. Details in the
  `skills-inventory` skill.
- **Re-installing from this ledger or the install guide is idempotent: append nothing.** Those installs
  are not new requests; a second row would be a duplicate. Only a new request from the user is recorded.
  (The fastest path for a new machine is `git clone` + `pwsh -File install.ps1`.)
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
- **Python 一律 uv — 2026-11-30 起改为「全局共享环境」**：唯一环境 `D:\AI_python\.venv`（uv 托管 CPython 3.13.14），
  由用户环境变量 `UV_PROJECT_ENVIRONMENT` / `VIRTUAL_ENV` 指向 + PATH 前置 `D:\AI_python\.venv\Scripts` 绑定为全局默认，
  **不再在项目目录里新建 `.venv`**；任意目录下 `python` / `pip` / `uv run` 都落在这个环境。默认清华源
  `https://pypi.tuna.tsinghua.edu.cn/simple`，全局 `python-preference = "only-managed"`；
  uv 本体 = `C:\Users\y\.local\bin\uv.exe`（**独立安装**，2026-09-30 起 anaconda 已整机移除）。
  ⚠ 共享环境里 `uv sync` **会卸载不属于当前项目的包**（实测），跨项目跑项目用 `uv run --inexact`，装包用 `uv pip install`。
  重建步骤与全部坑见 `D:\AI_python\HANDOVER.md`。
- **每个开发阶段收尾清理无用文件**（限本项目目录内、走回收站），交付前再清一次；删完报告清单与释放空间。
- **Git 提交一律显式列路径**：禁 `git add -A` / `git add .` / `git commit -a`（账本仓库与工作区可能同时有别的会话在改，
  `-A` 会吞掉别人的未提交改动 —— 2026-10-27 实测踩过）；**不重写已推送历史**（`reset --hard` / `amend` / `force push`）；
  提交前看 `git diff --numstat`，整文件级变更多半是行尾符/编码变了（`--ignore-cr-at-eol` 可辨）；push 后
  `git status -sb` 必须无 ahead/behind。细则见 `dev-hygiene` 规则 6。
- **每个项目产出 `HANDOVER.md`**（项目根、中文）：环境 / 从零重建命令 / 运行与验证 / 目录结构 / 数据与凭据来源
  （只写从哪取）/ 已知坑 / 变更记录 / 回退方式 / 待办；**更新前先把旧版复制到
  `docs\handover-history\HANDOVER-YYYY-MM-DD.md`**；项目完事且重建命令已验证时可删 `.venv`（先问一次）。





## 代码风格 — 所有 worker 通用（用户指定，2026-10-21；2026-12-02 按真实脚本重蒸馏）

> 来源：用户明确要求「以后所有 worker 都按这个风格写代码」。
> 基线样板：`D:\AI_python\reverse-cases\2026-10-20_xc-pyinstaller\output\xc_*.py`（六个文件）。
> 2026-12-02 用用户五个真实脚本重新蒸馏校准（`获取专项题库.py`、`专项id分页.py`、`题目下载.py`、
> `约课宝-数据采集.py`、`答案采集.py`）——都是单文件采集脚本，参数写死在代码里，PyCharm 直接 Run。
> 与旧写法冲突处按「实际写法」定，反面教材已标出，不必模仿。

### 0. 运行方式（硬性，2026-12-02 用户追加）

- **禁止任何 argv / 命令行传参方式**：不用 `argparse` / `click` / `fire` / `typer` / `sys.argv`，
  也不在文档里要求使用者「加参数运行」。
- **参数一律写在代码里**：脚本顶部常量区设好，改完直接 Run，不对外留传参口子。
- **`main` 在 PyCharm 里直接运行**：入口固定 `if __name__ == "__main__":`，用 Run 按钮/快捷键跑，
  不在终端拼命令行、不写 `--help`。
- 切换模式（离线自检 / 小批量 / 全量）用**顶部布尔或数值常量**，例如 `SELFTEST = False`、
  `ROUNDS = 20000`、`MIN_DELAY, MAX_DELAY = 4.0, 9.0`，改一个常数即可，不许新增命令行开关。

### 1. 文件组织

- **单文件脚本优先**，一个文件一件事（五个样本全是单文件）；确实要拆时按职责拆：核心层 / 外部依赖层 /
  每个业务分支一个文件 / 总控一个文件。
- **文件名贴近业务，中文可以直接用**：`答案采集.py`、`约课宝-数据采集.py`、`题目下载.py`、`专项id分页.py`。
  英文项目再用小写 + 下划线；多文件成套时才补 `xxx_core.py` / `xxx_main.py`。不必强行英译。
- **顶部 docstring 必须写全**（PyCharm 文件模板习惯，长期保留），写清四件事：
  这个文件干什么 / 怎么跑（PyCharm 里 Run 本文件）/ 产物在哪、什么结构 / 关键限制与实测结论（带日期）。
  两种写法都认：
  - 老模板（PyCharm 生成）：`@author` / `@file` / `@time` / `@contact` / `@desc` / `@url` / `@params`
  - 新写法（推荐）：一句话开场 + 「用法 / 产物 / 关键事实（YYYY-MM-DD 实测）」分块
  - 署名 `@author:苍零之月` 可以保留。
- ★ 不再强制 `#!/usr/bin/python` 与 `# -*- coding: UTF-8 -*-`（Python 3 默认 UTF-8，Windows 下 shebang 无意义），
  新脚本不写这两行；已有文件保留不动。
- `import` 一行一个（新脚本写法）；老脚本的 `import time, re, json, requests, base64` 逗号混排不学。

### 2. 配置区（改代码只改这一段）

- **所有可变参数集中在顶部常量区**，用带编号的分区横线标出，标杆形态：
  ```python
  # ==== 1. 配置（只改这一段）====
  API_BASE = "https://pc-proxy-api.xuexi.cn/api/exam/service/..."
  QUERY = {"limit": 5, "activityCode": "QUIZ_ALL", "forced": "true"}
  COOKIES = {...}      # token 过期后：浏览器重新登录 → DevTools 复制新 cookie → 覆盖这里
  HEADERS = {...}
  OUT_FILE = "data/questions.jsonl"
  ROUNDS = 20000                       # 本次跑多少轮；0 = 一直跑到 Ctrl+C
  MIN_DELAY, MAX_DELAY = 4.0, 9.0      # 请求间隔随机区间（秒）：防风控，别调到 1 秒以下
  TIMEOUT = 20
  SELFTEST = False                     # 改成 True 走离线自检，不联网
  ```
- 命名：常量 `全大写下划线`，函数与局部变量 `小写下划线`。样本里的拼音命名（`zhuanxiang_name`、`da_an_list`、
  `xuan_xiang_list`）属于老写法，新脚本用英文。
- **凭据只在顶部常量区出现一次**，注释写清「从哪取、什么时候要换」，不散落到业务函数里。
- **URL 不写死在请求处**：`API_BASE` + 参数字典，用 `build_url()` 拼。
- 每个常量后面加一句「它影响什么」的注释（轮数 / 间隔 / 超时 / 自检开关），让人不看代码也知道能改哪。

### 3. 函数设计

- **短小、单一职责**，一个函数一个动作：`build_url` / `decode_data_str` / `fetch_once` / `save_batch` /
  `load_seen_ids` / `run` / `selftest`。一般不超过 50 行。
- **函数 docstring 固定三要素三行**，照抄格式：
  ```python
  def decode_data_str(outer):
      """把响应外层里的 data_str（base64）解成题目数据。

      参数：outer — dict，接口响应外层
      返回：dict，{"questions": [...], "nextIndex": 0, "uniqueId": "..."}
      异常：ValueError —— 外层缺 data_str、base64 坏掉、或解出来不是 JSON
      """
  ```
- **依赖靠参数注入**，需要外部能力时留 `xxx_fn=None`，默认指向实现：
  ```python
  def process_one(item, user_id, detail_fn=None, submit_fn=None):
      detail_fn = detail_fn or xc_detail.fetch_room_list
      submit_fn = submit_fn or core.submit_task
  ```
- **两种粒度都留**：`run()` 处理一整批，`save_batch()` / `process_one()` 处理一批或一条，各自可独立调用。
- **返回值用简单 dict**，不套 dataclass / namedtuple，字段英文小写下划线：
  `return {"rounds": ok_rounds, "saved": saved, "distinct": len(seen)}`
- 可选参数默认 `None`，函数内 `x = x or 默认值` 收敛。
- ★ 不做类、不写基类、不用装饰器魔法、不搞插件注册机制。

### 4. 主入口

- 入口固定写成这样，业务逻辑不堆在 `__main__` 里：
  ```python
  if __name__ == "__main__":
      if SELFTEST:
          raise SystemExit(selftest())
      run()
  ```
- 一次性小脚本可以在入口里直接跑循环（如 `专项id分页.py`），但只要会复用、会交付，必须把逻辑收进函数。
- **落盘要中断安全**：追加写（`.jsonl` / `a` 模式）优先于全量重写；注释写明
  「Ctrl+C 随时可停，已写入的行不会丢，下次接着追加」。

### 5. 数据与落盘

- **接口给什么存什么，不改字段、不清洗**；建库、去重、刷题是下一步的事，注释里要写这句。
- JSON 落盘统一 `json.dumps(obj, ensure_ascii=False, separators=(",", ":"))`（紧凑 + 中文可读 + 省体积）。
- 写文件前 `os.makedirs(os.path.dirname(out_file) or ".", exist_ok=True)`。
- **采集节奏**：固定 `time.sleep(2)` 是旧写法，新脚本用随机区间 `time.sleep(random.uniform(MIN_DELAY, MAX_DELAY))`，
  注释写清为什么不能调小（防风控 / 触发验证码）。
- 响应先校验外层（`code == 200`、有没有 `data_str`），再解码；解码失败要能说清是哪一层坏了。

### 6. 注释与日志

- **一律简体中文**；标识符、路径、命令保持原文。
- 关键结论写**「为什么 + 限制」**，不是写「做什么」：
  `# limit 只能是 5（其它值回 code=100050）；必须带 forced=true（否则回 code=100045）` 就是标准。
- **区分【实测】【推断】【未验证】** 并带日期或依据：`关键事实（2026-11-30 实测）`。
- 踩坑点用 `★` 或 `⚠` 开头；函数内分段用 `# ---- 1. xxx ----`；文件内分区用 `# ==== N. 标题 ====`（带编号）。
- `print` 统一方括号模块前缀：`[采集]`、`[自检]`、`[下载]`、`[注册]`；老脚本的 `【完成】` 书名号写法不再新增。
- 进度固定 `第 i/N 次`（`N` 允许 `∞`）；关键参数、条数、路径都要打出来。
- 错误信息带上下文 + **下一步动作**：`print("[采集] 检查网络/代理后重跑即可，已保存的数据不受影响")`。
- **不留大段注释掉的旧实现**（样本里那些 `# for q in questions:` 块是历史包袱，新脚本不学）；
  真要留只留一行说明为什么删。

### 7. 错误处理

- **按异常类型分开捕获**（`requests.RequestException` / `ValueError`），分别给不同提示。
- 批处理场景提供 `*_safe()` 变体，返回 `(结果, 错误)`，避免一条失败中断整批。
- **不吞异常**：要么处理掉，要么带上下文重新抛出，要么 `traceback.print_exc()` 记录下来。禁止裸 `except: pass`。
- ★ **禁止裸 `except` + 递归重试**：样本 `答案采集.py` 的 `except: getAnswers(...)` 会无限递归、吞掉真实错误，
  明确是反面教材；重试要有限次、带退避、打印原因。
- 登录态失效 / 业务 code 非 200 这类「必须人去处理」的错误：打印后 `break`，不要空转重试。
- 调试期可以用 `input("请求异常")` 暂停，交付脚本一律改成「打印 + break / 抛异常」，不许阻塞在批处理里。

### 8. 自检

- **每个交付都附带离线自检**：`SELFTEST = True` + `selftest()`，用真实响应样本（fixture）跑完整解码链路，
  逐项打印 `OK/FAIL` 和最终结论行，返回 0/1，入口 `raise SystemExit(selftest())`。
- 验证手段必须是硬的：真实样本对比 / 已知正确基线逐项比对 / 边界用例（空值、超长、非法输入、补位对齐）。
- 端到端要有 mock 版自检（mock 掉网络和外部依赖），证明模块之间确实串通。
- **「没有报错」不是证据，「流程跑完」不是完成**。

### 9. 不要做的事

- 不用 `argparse` / `sys.argv` / 任何命令行参数（见第 0 条，硬性）。
- 不把业务逻辑堆在 `__main__` 里、不写一次性无法复用的脚本。
- 不过度抽象：不写基类、不用装饰器魔法、不搞插件注册机制。
- 不把简单逻辑拆成一堆小函数（三行的东西就写在原地）。
- 不引入重量级第三方库来解决几行代码能解决的问题。
- 不在业务函数里硬编码配置（URL、密钥、账号）——统一放顶部常量区或独立配置文件。
- 不保留注释掉的旧代码；不交付没跑过、没有自检的脚本。

