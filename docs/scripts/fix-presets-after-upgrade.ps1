<#
.SYNOPSIS
    DSH 升级后，一键修复「逆向模式」「渗透模式」等 agent preset 的已知不兼容写法。

.DESCRIPTION
    DSH 每次升级都可能改动 preset composition 的“合法写法”。本脚本把 2026-12-01 那轮修复
    （三个层次、已实测通过）固化成可重复执行的规则，升级后跑一遍即可：

      R1  失效的包子路径        —— 例：@deepseek-ai/dsh-tool-subagent-control/list-agents
                                    （0.2.2 已并入主入口，exports 不再有 ./list-agents）
      R2  prompt 模板变量白名单 —— 模板里出现 {{provider}} / {{model}} 之外的变量
                                    （0.2.2 移除了 {{cwd}}），会报 unknown prompt variable
      R3  插件 config 的废弃键  —— 例：dsh-tool-subagent 的 persona / toolFilter
                                    （0.2.2 显式抛错：“persona is no longer supported”）

    R1、R3 可以自动修；R2 只报告（删哪一句取决于语义，交给人/agent 判断）。

.PARAMETER Apply
    不加这个开关时只做**演练**（打印将删除/报告的内容，不写任何文件）。
    加上才真正修改，并且会先备份成 `<原文件>.bak-fix-<时间戳>`。

.PARAMETER ProfileRoot
    profile 目录，默认 $env:USERPROFILE\.dsh\profiles\web。

.PARAMETER DshHome
    DSH home，默认 $env:USERPROFILE\.dsh。

.PARAMETER DshRoot
    DSH 安装目录的 node_modules；省略时自动探测。

.EXAMPLE
    # 1) 先看会改什么（不写文件）
    pwsh -File fix-presets-after-upgrade.ps1

    # 2) 确认无误后应用
    pwsh -File fix-presets-after-upgrade.ps1 -Apply

    # 3) 重启 DSH，然后新开两个模式的会话验证

.NOTES
    退出码：0 = 无需修改或已修好；1 = 演练模式下存在待修项（提示你要加 -Apply）。
    改完后务必重启 DSH —— preset 在启动期装载。
#>
[CmdletBinding()]
param(
    [switch]$Apply,
    [string]$ProfileRoot = (Join-Path $env:USERPROFILE '.dsh\profiles\web'),
    [string]$DshHome     = (Join-Path $env:USERPROFILE '.dsh'),
    [string]$DshRoot
)

$ErrorActionPreference = 'Stop'
$script:changes = @()
$script:reports = @()

# ============================================================================
# 0. 通用工具
# ============================================================================
function Get-Indent([string]$line) {
    if ($line -match '^(\s*)') { return $Matches[1].Length }
    return 0
}

function Test-BlankOrComment([string]$line) {
    return ($line -match '^\s*$') -or ($line -match '^\s*#')
}

function Resolve-DshRoot {
    param([string]$Explicit)
    $marker = '@deepseek-ai\dsh\package.json'
    if ($Explicit) {
        if (Test-Path (Join-Path $Explicit $marker)) { return $Explicit }
        throw "指定的 -DshRoot 不对：$Explicit 下没有 $marker"
    }
    $candidates = @()
    $npm = Get-Command npm -ErrorAction SilentlyContinue
    if ($npm) { try { $candidates += (& npm root -g 2>$null) } catch { } }
    $dsh = Get-Command dsh -ErrorAction SilentlyContinue
    $isDefaultProfile = (Resolve-Path $ProfileRoot).Path -like "*\.dsh\profiles\web"
    if ($dsh -and $isDefaultProfile) { $candidates += (Join-Path (Split-Path $dsh.Source -Parent) 'node_modules') }
    foreach ($c in $candidates) {
        if ($c -and (Test-Path (Join-Path $c $marker))) { return $c }
    }
    return $null   # 解析不到不影响 R1/R2/R3 的文本级修复，只是少一层校验
}

function Write-Section($title) {
    Write-Host ''
    Write-Host "── $title ──" -ForegroundColor Cyan
}

# ============================================================================
# 1. 目标文件
# ============================================================================
$targets = @()
$profilePatch = Join-Path $ProfileRoot 'cordis.patch.yml'
if (Test-Path $profilePatch) {
    $targets += [PSCustomObject]@{ Path = $profilePatch; Kind = 'profile patch'; Archive = $false }
}

$nm = Join-Path $ProfileRoot 'node_modules'
foreach ($pattern in @('*\preset\*\agent.cordis.yml', '@*\*\preset\*\agent.cordis.yml')) {
    Get-ChildItem -Path (Join-Path $nm $pattern) -ErrorAction SilentlyContinue | ForEach-Object {
        $targets += [PSCustomObject]@{ Path = $_.FullName; Kind = '插件包内 composition'; Archive = $false }
    }
}

$archived = Join-Path $DshHome '.agent-presets'
if (Test-Path $archived) {
    Get-ChildItem -Path (Join-Path $archived '*\agent.cordis.yml') -ErrorAction SilentlyContinue | ForEach-Object {
        $targets += [PSCustomObject]@{ Path = $_.FullName; Kind = '历史存档（不生效）'; Archive = $true }
    }
}

if ($targets.Count -eq 0) {
    Write-Host "没找到任何 composition 文件（profile patch: $profilePatch）" -ForegroundColor Yellow
    exit 1
}

Write-Host ''
Write-Host "模式：$(if ($Apply) { '应用（会写文件）' } else { '演练（不写文件）' })" -ForegroundColor $(if ($Apply) { 'Yellow' } else { 'Green' })
Write-Host "Profile : $ProfileRoot" -ForegroundColor DarkGray
Write-Host "文件    : $($targets.Count) 个" -ForegroundColor DarkGray

# ============================================================================
# 2. 逐文件处理
# ============================================================================
foreach ($t in $targets) {
    if ($t.Archive) { continue }   # 历史存档只提示，不修

    $text = [System.IO.File]::ReadAllText($t.Path)
    $nl = if ($text -match "`r`n") { "`r`n" } else { "`n" }
    $lines = [System.Collections.Generic.List[string]]::new()
    ($text -split "`r?`n") | ForEach-Object { $lines.Add($_) }
    $originalCount = $lines.Count
    $changed = $false

    # ---- R1：失效的包子路径（当前已知：list-agents）----
    for ($i = 0; $i -lt $lines.Count; $i++) {
        if ($lines[$i] -notmatch "^\s*name:\s*['""]?([^'""\s]+/[^'""\s]+)['""]?\s*$") { continue }
        $spec = $Matches[1]
        if ($spec -notmatch '/list-agents$') { continue }

        $start = $i
        $indent = Get-Indent $lines[$i]
        # 往前找同一行的 `- id:`（缩进少 2）
        if ($i -gt 0 -and $lines[$i - 1] -match "^\s*-\s+id:") {
            if ((Get-Indent $lines[$i - 1]) -eq ($indent - 2)) { $start = $i - 1 }
        }

        $script:changes += [PSCustomObject]@{
            Rule   = 'R1 失效子路径'
            File   = Split-Path $t.Path -Leaf
            Path   = $t.Path
            Line   = $start + 1
            Detail = "删掉 id 与 name 两行：$spec（0.2.2 起该子路径不再导出）"
        }
        if ($Apply) {
            $lines.RemoveAt($i)
            if ($start -ne $i) { $lines.RemoveAt($start) }
            while ($start -lt $lines.Count -and [string]::IsNullOrWhiteSpace($lines[$start]) -and
                   $start -gt 0 -and [string]::IsNullOrWhiteSpace($lines[$start - 1])) {
                $lines.RemoveAt($start)
            }
            $changed = $true
            $i = $start - 1
        }
    }

    # ---- R3：插件 config 的废弃键（persona / toolFilter）----
    for ($i = 0; $i -lt $lines.Count; $i++) {
        if ($lines[$i] -notmatch '^\s+(persona|toolFilter):\s*') { continue }
        $keyIndent = Get-Indent $lines[$i]
        $key = $Matches[1]

        # 块结束：下一个非空、非注释且缩进 <= keyIndent 的行
        $end = $i + 1
        while ($end -lt $lines.Count) {
            if ((Test-BlankOrComment $lines[$end]) -or (Get-Indent $lines[$end]) -gt $keyIndent) { $end++; continue }
            break
        }
        $removeCount = $end - $i

        $script:changes += [PSCustomObject]@{
            Rule   = 'R3 废弃配置键'
            File   = Split-Path $t.Path -Leaf
            Path   = $t.Path
            Line   = $i + 1
            Detail = "删掉 ``${key}:`` 整个块（$removeCount 行；新版要求改用 agent preset / agentPreset）"
        }
        if ($Apply) {
            $lines.RemoveRange($i, $removeCount)
            $changed = $true
            $i--
        }
    }

    # ---- R2：prompt 模板变量白名单（只报告）----
    $allowed = @('provider', 'model')
    for ($i = 0; $i -lt $lines.Count; $i++) {
        foreach ($m in [regex]::Matches($lines[$i], '\{\{\s*([A-Za-z0-9_.-]+)\s*\}\}')) {
            $var = $m.Groups[1].Value
            if ($allowed -contains $var) { continue }
            $trim = $lines[$i].Trim()
            if ($trim.StartsWith('#')) { continue }   # 注释里的不算
            $script:reports += [PSCustomObject]@{
                Rule   = 'R2 未注册模板变量'
                File   = Split-Path $t.Path -Leaf
                Path   = $t.Path
                Line   = $i + 1
                Detail = "{{$var}} 未注册（仅 $($allowed -join ' / ')）；会话创建时会报 unknown prompt variable"
            }
        }
    }

    if ($Apply -and $changed) {
        $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
        $backup = "$($t.Path).bak-fix-$stamp"
        Copy-Item $t.Path $backup -Force
        [System.IO.File]::WriteAllText($t.Path, ($lines -join $nl))
        Write-Host "已修改：$($t.Path)" -ForegroundColor Yellow
        Write-Host "  备份：$backup" -ForegroundColor DarkGray
        Write-Host "  $originalCount → $($lines.Count) 行" -ForegroundColor DarkGray
    }
}

# ============================================================================
# 3. 输出
# ============================================================================
if ($script:changes.Count -eq 0 -and $script:reports.Count -eq 0) {
    Write-Host ''
    Write-Host '✅ 没有发现这三类已知问题。' -ForegroundColor Green
    Write-Host '   若模式仍不可用，跑 check-preset-rows.ps1 与 diff-with-standard.ps1，' -ForegroundColor DarkGray
    Write-Host '   并按 docs\dsh-upgrade-preset-recovery.md 继续排查（可能是新的失败类型）。' -ForegroundColor DarkGray
    exit 0
}

if ($script:changes.Count -gt 0) {
    Write-Section '可自动修复（R1 / R3）'
    $script:changes | Select-Object Rule, File, Line, Detail | Format-Table -AutoSize -Wrap |
        Out-String -Width 200 | Write-Host
}

if ($script:reports.Count -gt 0) {
    Write-Section '需要人工判断（R2：模板变量）'
    $script:reports | Select-Object Rule, File, Line, Detail | Format-Table -AutoSize -Wrap |
        Out-String -Width 200 | Write-Host
    Write-Host '修法：删掉含该变量的那半句/那句（工作目录由 runtime context 提供），或换成 {{model}}。' -ForegroundColor Yellow
    Write-Host '注意：中文句子里常是“工作目录 {{cwd}}。”这类独立短句，整句删掉最安全。' -ForegroundColor DarkGray
}

# 改完顺手验证
if ($Apply -and $script:changes.Count -gt 0) {
    Write-Section '验证'
    $dsh = Get-Command dsh -ErrorAction SilentlyContinue
    $isDefaultProfile = (Resolve-Path $ProfileRoot).Path -like "*\.dsh\profiles\web"
    if ($dsh -and $isDefaultProfile) {
        $out = & dsh --profile web --dump-config 2>&1
        if ($LASTEXITCODE -eq 0) {
            Write-Host "dsh --dump-config : exit 0（语法仍然合法）" -ForegroundColor Green
        } else {
            Write-Host "dsh --dump-config : exit $LASTEXITCODE —— 配置被改坏了，用同目录的 .bak-fix-* 回滚" -ForegroundColor Red
            $out | Select-Object -First 10 | Write-Host
        }
    }
    Write-Host ''
    Write-Host '★ 下一步：重启 DSH，然后新开「逆向模式」「渗透模式」各一个会话实测。' -ForegroundColor Yellow
    Write-Host '  装载期与渲染期是两条不同的失败路径，只有真实会话能证明都好了。' -ForegroundColor DarkGray
    exit 0
}

Write-Host ''
if ($script:changes.Count -gt 0) {
    Write-Host "演练结束：有 $($script:changes.Count) 处可自动修复。确认后重跑并加 -Apply。" -ForegroundColor Yellow
    exit 1
}

Write-Host "演练结束：有 $($script:reports.Count) 处需要人工处理。" -ForegroundColor Yellow
exit 1
