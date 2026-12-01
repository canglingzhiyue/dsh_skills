# DSH 升级后「模式」（agent preset）从选择器消失 —— 排查与修复手册

> **什么时候看这篇**：升级 DSH 本体（`dsh` 换版本）或升级某个带 preset 的插件之后，
> 会话选择器里少了「逆向模式」/「渗透模式」/ 你自己写的模式，或者某个模式显示「加载失败」。
>
> **一句话**：几乎从来不是"声明丢了"，而是 **composition 里某一行引用的包/子路径在新版里不存在了**。
> registry 的装载审计是**整份 composition 级**的 —— 一行坏掉，整个模式被拒绝挂载、roster 标 `broken`、
> Web 端直接过滤掉它。所以"修一行"就能把它救回来。
>
> 本机实测记录：`2026-12-01` 用这套流程修好了同时消失的「逆向模式」与「渗透模式」——
> 实际上连着修了**三层**（失效子路径 → 模板变量 → 废弃配置键），最终**用户实测两个模式均可正常选择**。

---

## 0. 最快路径：一条命令（升级后先跑这个）

三层已知问题都已固化进脚本，升级后按顺序执行即可：

```powershell
$fix = 'D:\AI_python\skills_backup\docs\scripts\fix-presets-after-upgrade.ps1'

# ① 演练：只列出会改什么，不写任何文件
pwsh -File $fix

# ② 确认无误后应用（自动备份成 <原文件>.bak-fix-<时间戳>）
pwsh -File $fix -Apply

# ③ 重启 DSH（preset 在启动期装载，不重启不生效）

# ④ 新开「逆向模式」「渗透模式」各一个会话实测
```

脚本覆盖的三条规则（与 §6 案例库一一对应）：

| 规则 | 检查什么 | 处置 |
|---|---|---|
| **R1 失效子路径** | `name:` 指向 `…/list-agents` 这类新版已移除的包子路径 | **自动删除**该 `id` + `name` 两行 |
| **R2 模板变量** | persona 模板里出现 `{{provider}}` / `{{model}}` 之外的变量（如已移除的 `{{cwd}}`） | **只报告**（删哪句取决于语义，见 §8 坑 7） |
| **R3 废弃配置键** | `dsh-tool-subagent` 的 `persona:` / `toolFilter:` 整块 | **自动删除**该键的整个块 |

跑完仍不可用时，再走下面的 §1 判定与 §4 手工模板 —— 那说明出现了**新的**失败类型。

---

## 1. 30 秒判定：先分清是哪一类

| 现象 | 最可能的原因 | 去哪一节 |
|---|---|---|
| 选择器里**彻底没有**这个模式（连"加载失败"徽章都看不到） | preset 被标 `broken`，Web 过滤掉了 → 往下看 §3、§4 | §4 诊断 |
| 「设置 → Agent 预设（Agent presets）」里**有卡片但带失败徽章**，点不动 | 同上，只是你在设置页看到了它 | §4 诊断 |
| 模式在，但选中后**少了工具**（比如没有 `mcp__*`） | 不是 preset 的问题：MCP 挂载（`reverse-mcp-activator`）或运行时没起来 | 不是本文范围 → `INSTALL.md` 的 MCP 节 |
| 模式在，但**开启就报错回滚** | composition 里某行在**创建会话时**才炸（不是装载期），报错信息会指名那一行 | 按报错信息定位到具体行 |
| 模式在，但**选中后立刻报错**（如 `unknown prompt variable "{{cwd}}"`） | persona 模板里有本版不认识的 `{{变量}}` | §8 坑 7 |
| 连**官方 4 个模式**（标准/PTC/最小/创建者）都没了 | 不是 preset 问题，是 profile 或 `dsh-agent-preset-registry` 整体没起来 | `dsh --profile web --dump-config` 看 exit code |

**先做一件不花时间的事**：打开 `设置 → Agent 预设（Agent presets）`（不是会话里的选择器）。
**broken 的 preset 仍然会出现在这个页面，并带「加载失败」徽章，悬停能看到原因** ——
会话选择器里的 `presetOptions()` 只保留 `broken === undefined` 的条目，所以那里看不到。

```powershell
dsh --version          # 记下当前版本，和"上次好使"的版本对比
```

---

## 2. 机制：为什么一行坏掉就整个模式消失

`@deepseek-ai/dsh-agent-preset-registry` 装载一个 preset 时（`src/mount.ts` 的 `auditRows`）：

1. 逐行 `import()` 这一行 `name:` 指向的包（解析基址是 composition 所在的 scope，见 §8 坑 2）；
2. 检查行声明的 `inject` 服务在它自己的 realm 里能不能解析到；
3. 检查有没有把只该宿主拥有的服务泄漏到根 realm。

**任何一条失败 → 整个 definition 拒绝挂载**（不是跳过那一行）。
registry 把失败原因挂在 roster 条目的 `broken` 字段上；Web 客户端 `presetOptions()` 用
`filter(preset => preset.broken === undefined)` 生成选择器列表 —— 于是"一行坏 → 整个模式人间蒸发"。

> 这是刻意的设计（不会让你半组装地跑起来），代价是**故障点离现象很远**：
> 坏的是某个不起眼的工具行，表现出来却是"整个模式没了"。

---

## 3. 诊断（30 秒跑完）

仓库里带了一个只做**结构性检查**的脚本：

```powershell
pwsh -File D:\AI_python\skills_backup\docs\scripts\check-preset-rows.ps1
```

它会：

1. 找出本机所有 preset composition（profile patch 里的内联块 + 第三方插件包内的 `preset\*\agent.cordis.yml`
   + `$DSH_HOME\.agent-presets\*\agent.cordis.yml`，若存在）；
2. 逐行抽出 `name:`，跳过 `cordis:group` / `cordis:include` / `file://` 这类非包名条目；
3. 对每个 specifier 做两件事（**只做这两件，不猜运行时行为**）：
   - **包目录是否存在**（先 DSH 安装目录的 `node_modules`，再 profile 的 `node_modules`）；
   - **子路径是否被 `exports` 导出**（`@scope/pkg/sub` 这种写法要查 `package.json` 的 `exports` 有没有 `./sub`）；
4. 打印 `OK` / `MISSING_PACKAGE` / `MISSING_EXPORT` 表格，并以退出码 1 收尾（有 MISS 时）。

**判读**：

| 脚本输出 | 含义 | 动作 |
|---|---|---|
| `MISSING_EXPORT`（如 `.../list-agents`） | 包在，但新版不再导出这个子路径 —— **最常见**，就是本文的案例 | 删掉那一行，或者改成主包名（只有当主入口自己注册了对应工具时才成立） |
| `MISSING_PACKAGE` | 包整个不在了（改名 / 被拆走 / 没装） | 改成新包名，或从官方 `standard.patch.yml` 抄对应行 |
| 全部 `OK` 但仍消失 | 不是"包解析"这一类 | 回到 §1 第 4/5 行；去 `设置 → Agent 预设（Agent presets）` 看徽章上的真实原因 |

**★ 脚本的边界（别误读它）**：它**只**检查"包在不在、子路径有没有导出"，
**不**模拟 DSH 运行时的模块解析（那套解析与裸 `node` 的 `require.resolve` / `import.meta.resolve`
并不完全一致，见 §8 坑 2）。所以：脚本报 MISS 一定有问题；脚本全 OK 也不能证明一定装得上。

---

## 4. 修复模板（照抄这五步）

### 第 1 步：备份要动的文件

```powershell
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$f = "$env:USERPROFILE\.dsh\profiles\web\cordis.patch.yml"
Copy-Item $f "$f.bak-$stamp"
# 若改的是插件包内的 composition：
# $p = "$env:USERPROFILE\.dsh\profiles\web\node_modules\@howmp\dsh-pentest\preset\pentest\agent.cordis.yml"
# Copy-Item $p "$p.bak-$stamp"
```

### 第 2 步：删掉（或改掉）失效的那一行

只删 `id` + `name` 两行（连同它前后多余的空行），**其余一行都别动** ——
改动越小，和官方 composition 的漂移越小，下次升级越省事。

```yaml
# 删除前
    - id: tool-subagent-control
      name: '@deepseek-ai/dsh-tool-subagent-control'

    - id: tool-subagent-list-agents                                    # ← 删
      name: '@deepseek-ai/dsh-tool-subagent-control/list-agents'       # ← 删

    - id: tool-subagent
      name: '@deepseek-ai/dsh-tool-subagent'
```

### 第 3 步：语法 + 结构验证（两件事，缺一不可）

```powershell
# ① profile patch 仍能被 DSH 解析（exit 0 才算过；它只证明 YAML 合法 + 行 schema 没炸）
dsh --profile web --dump-config > $null; "dump exit=$LASTEXITCODE"

# ② 重跑检查脚本，MISS 应清零
pwsh -File D:\AI_python\skills_backup\docs\scripts\check-preset-rows.ps1
```

改的是插件包内的 `agent.cordis.yml` 时，还要单独验一次 YAML 结构（该文件里的 `!!js` 标签会让
标准 js-yaml 报错，先剥掉再解析）：

```powershell
$t = Join-Path $env:TEMP 'yamlcheck.cjs'
@'
const fs=require('node:fs')
const yaml=require(process.argv[2])
const f=process.argv[3]
const d=yaml.load(fs.readFileSync(f,'utf8').replace(/!!js\s+/g,''))
console.log('OK entries=', Array.isArray(d)?d.length:'?')
'@ | Set-Content $t -Encoding utf8
node $t "$env:USERPROFILE\.dsh\profiles\web\node_modules\js-yaml" `
     "$env:USERPROFILE\.dsh\profiles\web\node_modules\@howmp\dsh-pentest\preset\pentest\agent.cordis.yml"
Remove-Item $t
```

### 第 4 步：重启 DSH

**preset 声明在启动期装载**（`registry.activate()`），运行中改文件不会热生效。
`dsh --dump-config` 成功不代表已经生效 —— 它只是静态解析。

> 如果你是在一个 DSH 会话里修这个，重启会结束该会话；所以这一步交给用户，
> 或者新开一个终端跑 `dsh web` 前先把旧进程停掉。

### 第 5 步：验证（只有这一步能证明修好了）

1. 新开一个该模式的会话；
2. 选择器里能看到它、选中后不报错；
3. 该模式的**工具面**符合预期（逆向模式还要确认 `mcp__*` 按需拉起）。

**不要**用"roster 里 `broken: false`"当验证 —— 那只是形状检查。

---

## 5. 修完必须做的事（否则下次重装又坏）

1. **同步账本**（`D:\AI_python\skills_backup`）：

   ```powershell
   Copy-Item "$env:USERPROFILE\.dsh\profiles\web\cordis.patch.yml" `
             "D:\AI_python\skills_backup\config\cordis.patch.yml" -Force
   ```

   ⚠ `config\` 必须是 **live 的完整镜像**，不能是子集 —— 2026-10-10 有过一次
   "从子集回灌 profile patch，把第三方 provider 配置整段抹掉"的事故。
   同步前先 `Compare-Object` 看一眼差了什么，别反向覆盖。

2. **改的是第三方包内的 composition** → 在对应 `plugins\<name>\RECIPE.md` 里记一条
   「本机补丁 + 每次重装后要重打 + 一行判据命令」。**包内的修改会被
   `dsh plugin add/remove` 覆盖掉**，不记就等于埋雷。

3. `SKILLS.md` 追加日志、`CHANGELOG.md` 顶部追加变更说明，
   `git add <显式路径> && git commit && git push`（**禁 `git add -A`**）。

---

## 6. 历史案例库（同类问题都记在这里）

| 日期 | DSH 版本变化 | 现象 | 根因 | 修法 |
|---|---|---|---|---|
| 2026-10-08 | 0.1.0 → 0.2.0-rc.2 | 「渗透模式」消失 | `dsh-pentest` 停在 rc.30，peer pin 死 `0.1.0-rc.6`，新版启动期拒载 | `remove` 后重 `add` 拉到 rc.36（`plugin update` 因 lockfile 未变是 no-op） |
| 2026-10-08 | 0.2.0-rc.2 | 「逆向模式」消失 | 新版**移除了 `.agent-presets\` 目录扫描**（registry：「neither scans directories nor accepts preset paths」） | 改成声明式：在 profile patch 里 `insert` 一行 `@deepseek-ai/dsh-agent-preset` |
| 2026-10-08 | 同上 | 声明了仍不出现 | `cordis:include` 会把子行解析基址改成被包含文件自己的目录，`.agent-presets\reverse\` 向上没有 `node_modules` → 35 行全失败 | 放弃 include，**全量内联**进 profile patch |
| 2026-10-09 | 0.2.0 | 模式可见，但 MCP 又随 `dsh web` 常驻 | 0.2.0 的 registry **启动期急切挂载所有已声明 preset**，惰性语义消失 | 自研 `reverse-mcp-activator`，把 MCP 挂载挪到「会话创建时」 |
| **2026-12-01** | 0.2.2-rc.5 | 「逆向模式」+「渗透模式」**同时**消失 | `@deepseek-ai/dsh-tool-subagent-control` 不再导出 `./list-agents`（并入主入口）；两份 composition 各留着这一行 | 两处各删两行；查证上游 rc.37 仍未修 → 本地补丁 + 重装后重打 |
| **2026-12-01** | 0.2.2-rc.5 | 上一条修好后，两个模式**能出现在列表里，但选中即报错**：`unknown prompt variable "{{cwd}}" in section "deployment:persona-suffix"; registered variables: provider, model` | persona 的 `prefix`/`suffix` 是模板，`{{…}}` 在渲染期**严格**匹配已注册变量。0.2.2 的注册表只剩 `provider` / `model`（`dsh-agent-loop/src/index.ts:336-337`），0.1.x 的 `{{cwd}}` 被移除；两份 composition 的 persona 里各有一处 `{{cwd}}` | 删掉模板里的 `{{cwd}}`（工作目录由 runtime context 提供，不需要模板变量）；顺手改掉过时注释 |
| **2026-12-01** | 0.2.2-rc.5 | 再修一层：渗透模式仍不可选，报 `tool-subagent: persona is no longer supported; configure persona and tool plugins in an Agent Preset and select it with agentPreset (spawn only)` | `dsh-tool-subagent` 在 0.2.2 对 config 的 `persona` / `toolFilter` **显式抛错**（`dsh-tool-subagent/src/index.ts:150-152`），人格与工具必须由 agent preset 提供。上游 composition 仍是 0.1.x 写法；**上游仓库已于 2026-10-09 归档**，没有兼容版本 | 删掉两行 subagent 的 `persona` / `toolFilter` 块；代价见 RECIPE（子 agent 继承父人格、失去 deny 过滤） |

**上面三条（2026-12-01 的三次修复）均已实测通过**：用户重启后确认「逆向模式」「渗透模式」都能正常选择。
三条规则已固化进 §0 的 `fix-presets-after-upgrade.ps1`，下次升级跑一遍即可。

> **为什么修了三轮才通**：DSH 的失败是**分层暴露**的 —— 装载期 broken 会让模式消失（第一层），
> 修好后才会走到会话创建 / prompt 渲染期（第二层 `{{cwd}}`），再修好才会去 `apply()` 里校验 config
> （第三层 `persona` / `toolFilter`）。每一层都会**遮住**下一层，所以"修好一个又冒一个"是正常的，
> 不是之前修错了。

**规律**：

- 每次 **major/minor 升级**都会动"哪些包存在、哪些子路径被导出、composition 该有哪些行"；
- **官方 `standard.patch.yml` 是最好的参照**：它随版本更新，永远是对的。
  你的自定义 preset 是从某个版本的它复制来的，升级后 diff 一次就知道漂了多少（§7）；
- **两个模式同时消失 = 多半是同一行模板被复制到了两处**。

---

## 7. 进阶：和官方 `standard` 做一次 diff（判断漂移）

自定义 preset 是"某天从官方 standard 复制 + 改"来的。升级后跑一次这个 diff，
既能发现失效行，也能看到新版新增了哪些行（新增行缺失一般**不致命**，只是少功能）。

```powershell
# 输出：官方有我们没有的 / 我们有官方没有的（两份 id 集合）
pwsh -File D:\AI_python\skills_backup\docs\scripts\diff-with-standard.ps1
```

**怎么读结果**：

| 结果 | 含义 | 要不要处理 |
|---|---|---|
| 官方有、我方无（如 `tool-schedule` / `tool-office`） | 新版新增的行 | 不致命。想要新能力就补上（**需要重启**），不补也能跑 |
| 我方有、官方无，且 `name:` 里带已删除的子路径 | 失效行 | **必须处理**（本文主案例） |
| 我方有、官方无，且是我们的自定义行（persona / 自研插件 / `disabled: true` 的行） | 正常 | 不动 |

---

## 8. 别踩的坑

1. **`--dump-config` 成功 ≠ preset 可用了。**
   它只做静态解析（YAML 合法、行 schema 能过），**不装载 preset、不做 activation 审计**。
   本次修复前 `--dump-config` 一直是 exit 0，而两个模式早已 broken。

2. **裸 `node` 的模块解析 ≠ DSH 运行时的解析。**
   实测：在 profile 目录下 `require.resolve('@deepseek-ai/dsh-persona')` 失败，
   但 DSH 里那条同名行是好的；反之也有裸 node 能解析、运行时却因 `exports` 限制而失败的。
   → **不要用裸 node 的 resolve 结果判断 preset 死活**。判据只有两条：
   ① 子路径是否在包的 `exports` 里；② 重启后新开会话实测。

3. **`.agent-presets\` 目录只是"历史存档"**（0.2.0 起不再被扫描）。
   改那里面的文件**不会生效** —— 真正生效的是 profile patch 里 `preset-reverse` 那一段内联块，
   或第三方插件包内的 `preset\*\agent.cordis.yml`。改之前先确认你改的是哪一份。

4. **第三方包内的 composition 改动会被重装覆盖。**
   `dsh plugin add/remove` 会重新解包，包内文件回到上游版本 → 补丁必须记进 RECIPE 并给出一行判据命令。

5. **`failOnStartupError: false` 的 MCP 行失败是静默的** ——
   它不影响 preset 装载，别把它和本文的 broken 混为一谈（现象是"模式在、MCP 工具没了"）。

6. **不要为了绕过失效行去改 DSH 本体包**（`node_modules\@deepseek-ai\dsh\...`）——
   升级即丢，且会污染升级校验。改 composition 或改我们自己的插件。

7. **persona 模板变量有白名单，未知变量会让会话创建直接失败。**
   `dsh-persona` 的 `prefix` / `suffix` 是模板，`{{…}}` 在**渲染期**严格匹配已注册的 prompt 变量，
   写错一个字就报 `unknown prompt variable "…" in section "deployment:persona-…"; registered variables: …`。
   0.2.2 只注册了 **`provider`** 和 **`model`**（`dsh-agent-loop/src/index.ts:336-337`）；
   0.1.x 时代的 `{{cwd}}` 已被移除 —— 工作目录改由 runtime context 注入，不再走模板变量。

   **升级后必查**：

   ```powershell
   Select-String -Path $env:USERPROFILE\.dsh\profiles\web\cordis.patch.yml -Pattern '\{\{[^}]+\}\}'
   # 只应出现 {{provider}} / {{model}}；出现别的 → 删掉或换写法
   ```

   ★ 注意这和 §2 的装载审计是**两条不同的失败路径**：`unknown prompt variable` 发生在
   **会话创建 / prompt 渲染期**（模式能出现在列表里，选中就报错），而 broken 发生在**装载期**
   （模式从列表里消失）。两个都要修，修完一个才会暴露下一个。

8. **插件 config 里"废弃的键"不一定被忽略 —— 有的会直接抛错。**
   实测：`dsh-tool-subagent` 在 0.2.2 对 config 的 `persona` / `toolFilter` 两个键**显式抛错**
   （`src/index.ts:150-152`），要求改用 agent preset（`agentPreset`，且只对 `spawn` provider 有效）。
   这类错误会在插件 `apply()` 里抛出，表现为整个 preset 无法挂载，报错文本里常带
   `is no longer supported` / `configure ... in an Agent Preset`。

   **升级后先 grep 旧键**：

   ```powershell
   Select-String -Path $env:USERPROFILE\.dsh\profiles\web\cordis.patch.yml `
                 -Pattern '^\s+(persona|toolFilter|backgroundMode|text):'
   ```

   对照当前版本的插件 `src/index.ts` 里的 schema 判断保留还是删除。

---

## 9. 相关文件速查

| 文件 | 作用 |
|---|---|
| `$DSH_HOME\profiles\web\cordis.patch.yml` | profile patch：自定义 preset 的**内联声明**在这里（`preset-reverse` 段） |
| `$DSH_HOME\profiles\web\node_modules\<插件>\preset\<id>\agent.cordis.yml` | 第三方插件自带的 composition（如 `@howmp/dsh-pentest`） |
| `$DSH_HOME\.agent-presets\<id>\` | **历史存档**，0.2.0 起不生效（迁移参考用） |
| `<DSH 安装目录>\node_modules\@deepseek-ai\dsh-web-app\presets\standard.patch.yml` | **官方参照物**，永远与本版本匹配 |
| `<DSH 安装目录>\node_modules\@deepseek-ai\dsh-agent-preset-registry\src\mount.ts` | 装载审计的真实逻辑（`auditRows` / `leakedServices`） |
| `D:\AI_python\skills_backup\docs\scripts\fix-presets-after-upgrade.ps1` | **一键修复脚本**（§0）：R1/R3 自动改、R2 只报告，默认演练 |
| `D:\AI_python\skills_backup\docs\scripts\check-preset-rows.ps1` | 本手册的诊断脚本 |
| `D:\AI_python\skills_backup\docs\scripts\diff-with-standard.ps1` | 与官方 standard 的 id 集合 diff |

**一点背景**：本机 preset 的三次搬家史（2026-10-02 移出 profile、2026-10-09 又移回 + activator）
记在 `INSTALL.md` 的 `reverse` 节与 `plugins\reverse-mcp-activator\RECIPE.md`，改挂载层之前先读一遍。
