<#
.SYNOPSIS
    检查本机 agent preset composition 里每一行引用的包：包在不在、子路径有没有被 exports 导出。

.DESCRIPTION
    DSH 升级后「某个模式从选择器消失」，最常见的原因是 composition 里某一行引用了
    新版已移除的包子路径（例如 0.2.2-rc.5 移除了 @deepseek-ai/dsh-tool-subagent-control/list-agents）。
    registry 的装载审计是整份 composition 级的：一行失败 → 整个 preset 拒绝挂载 → roster 标 broken
    → Web 选择器把它过滤掉。本脚本把那一行找出来。

    扫描范围（存在才扫）：
      * $ProfileRoot\cordis.patch.yml                          （自定义 preset 的内联声明）
      * $ProfileRoot\node_modules\*\preset\*\agent.cordis.yml   （插件自带的 composition）
      * $ProfileRoot\node_modules\@*\*\preset\*\agent.cordis.yml
      * $DshHome\.agent-presets\*\agent.cordis.yml             （0.2.0 起不生效的历史存档，只提示不计错）

.PARAMETER DshRoot
    DSH 安装目录的 node_modules（其下应有 @deepseek-ai\dsh）。
    省略时自动探测：npm root -g → dsh 命令所在目录下的 node_modules。

.PARAMETER ProfileRoot
    profile 目录，默认 $env:USERPROFILE\.dsh\profiles\web。

.PARAMETER DshHome
    DSH home，默认 $env:USERPROFILE\.dsh。

.EXAMPLE
    pwsh -File check-preset-rows.ps1
    pwsh -File check-preset-rows.ps1 -ProfileRoot "$env:USERPROFILE\.dsh\profiles\tui"

.NOTES
    ★ 边界：本脚本只做【结构性检查】—— 包目录是否存在、exports 有没有导出该子路径。
      它不模拟 DSH 运行时的模块解析，所以：
        · 报 MISS 一定有问题（2026-12-01 的根因就是这一类）；
        · 全部 OK 也不能证明 preset 一定装得上（还要重启后新开会话实测）。
      退出码：0 = 无 MISS（历史存档的问题不算）；1 = 有 MISS。
#>
[CmdletBinding()]
param(
    [string]$DshRoot,
    [string]$ProfileRoot = (Join-Path $env:USERPROFILE '.dsh\profiles\web'),
    [string]$DshHome     = (Join-Path $env:USERPROFILE '.dsh')
)

$ErrorActionPreference = 'Stop'

# ============================================================================
# 1. 定位 DSH 安装目录（约定：$DshRoot 就是那个 node_modules）
# ============================================================================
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
    if ($dsh) { $candidates += (Join-Path (Split-Path $dsh.Source -Parent) 'node_modules') }

    foreach ($c in $candidates) {
        if ($c -and (Test-Path (Join-Path $c $marker))) { return $c }
    }
    throw '找不到 DSH 安装目录。请用 -DshRoot 指定（例如 -DshRoot "D:\ProgramsDev\nodejs\node_modules"）。'
}

$DshRoot = Resolve-DshRoot -Explicit $DshRoot
$DshPkgRoot = Join-Path $DshRoot '@deepseek-ai\dsh'

# ============================================================================
# 2. 收集 composition 文件
# ============================================================================
$targets = @()

$profilePatch = Join-Path $ProfileRoot 'cordis.patch.yml'
if (Test-Path $profilePatch) {
    $targets += [PSCustomObject]@{ Path = $profilePatch; Kind = 'profile patch（内联 preset）'; Archive = $false }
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
        $targets += [PSCustomObject]@{ Path = $_.FullName; Kind = '历史存档（0.2.0 起不生效）'; Archive = $true }
    }
}

if ($targets.Count -eq 0) {
    Write-Host '[检查] 没找到任何 composition 文件。' -ForegroundColor Yellow
    Write-Host "  profile patch : $profilePatch（不存在）"
    Write-Host "  profile root  : $ProfileRoot"
    exit 1
}

# ============================================================================
# 3. 判定工具
# ============================================================================
function Split-PackageSpec {
    param([string]$Spec)
    # '@scope/pkg/sub/path' → @scope/pkg + ./sub/path；'pkg/sub' → pkg + ./sub
    if ($Spec.StartsWith('@')) {
        $parts = $Spec.Split('/')
        if ($parts.Count -lt 2) { return $null, $null }
        $pkg = ($parts[0..1] -join '/')
        $sub = if ($parts.Count -gt 2) { './' + ($parts[2..($parts.Count - 1)] -join '/') } else { $null }
        return $pkg, $sub
    }
    $parts = $Spec.Split('/')
    if ($parts.Count -lt 1) { return $null, $null }
    $sub = if ($parts.Count -gt 1) { './' + ($parts[1..($parts.Count - 1)] -join '/') } else { $null }
    return $parts[0], $sub
}

function Find-PackageDir {
    param([string]$Package)
    $bases = @(
        (Join-Path $DshPkgRoot 'node_modules'),   # dsh 自己的依赖（绝大多数 @deepseek-ai/* 在这里）
        $DshRoot,                                 # 与 dsh 同级的扁平安装
        $nm                                       # profile 的 node_modules（第三方插件及其依赖）
    )
    foreach ($b in $bases) {
        $candidate = Join-Path $b $Package
        if (Test-Path (Join-Path $candidate 'package.json')) { return $candidate }
    }
    return $null
}

function Test-SubpathExported {
    param([string]$PackageDir, [string]$SubPath)
    # 'OK' / 'MISSING_EXPORT' / 'NO_EXPORTS'（旧式包：没有 exports 时任意子路径都可解析）
    $manifest = Get-Content (Join-Path $PackageDir 'package.json') -Raw | ConvertFrom-Json
    if ($null -eq $manifest.PSObject.Properties['exports']) { return 'NO_EXPORTS' }

    $exports = $manifest.exports
    if ($exports -is [string]) { return 'MISSING_EXPORT' }   # 只声明了一个入口
    $keys = @($exports.PSObject.Properties.Name)
    if ($keys -contains $SubPath) { return 'OK' }
    foreach ($k in $keys) {
        if ($k.EndsWith('/*') -and $SubPath.StartsWith($k.Substring(0, $k.Length - 1))) { return 'OK' }
    }
    return 'MISSING_EXPORT'
}

# ============================================================================
# 4. 扫行（只认「`- id: x` 后面缩进 +2 的 name:」，model 名 / preset 显示名不算）
# ============================================================================
$rows = @()
foreach ($t in $targets) {
    $lines = Get-Content -LiteralPath $t.Path -ErrorAction Stop
    $pendingIndent = -1

    for ($i = 0; $i -lt $lines.Count; $i++) {
        $line = $lines[$i]

        if ($line -match "^(\s*)-\s+id:\s*\S+\s*$") {
            $pendingIndent = $Matches[1].Length
            continue
        }
        if ($line -match '^(\s*)-\s') { $pendingIndent = -1; continue }   # 换了一个列表条目

        if ($line -notmatch "^(\s*)name:\s*(['""]?)([^'""\s#]+)\2\s*$") { continue }
        $indent = $Matches[1].Length
        $spec = $Matches[3]
        if ($pendingIndent -lt 0 -or $indent -ne ($pendingIndent + 2)) { continue }
        $pendingIndent = -1

        # 非包名条目
        if ($spec -match '^cordis:' -or $spec -match '^file:' -or $spec -match '^\.{1,2}/' -or $spec -match '^/') { continue }
        # 插件行几乎都是 scope 包或带斜杠的包；裸名（如模型名 deepseek-v4.1-flash-1017）不猜，直接跳过
        if ($spec -notmatch '^@' -and $spec -notmatch '/') { continue }

        $pkg, $sub = Split-PackageSpec -Spec $spec
        if (-not $pkg) { continue }

        $dir = Find-PackageDir -Package $pkg
        if (-not $dir) {
            $state = 'MISSING_PACKAGE'
        }
        elseif ($sub) {
            $state = Test-SubpathExported -PackageDir $dir -SubPath $sub
            if ($state -eq 'NO_EXPORTS') { $state = 'OK' }
        }
        else {
            $state = 'OK'
        }

        $rows += [PSCustomObject]@{
            State   = $state
            Line    = $i + 1
            Spec    = $spec
            File    = Split-Path $t.Path -Leaf
            Kind    = $t.Kind
            Archive = $t.Archive
            Path    = $t.Path
        }
    }
}

# ============================================================================
# 5. 输出
# ============================================================================
Write-Host ''
Write-Host "DSH 安装目录 : $DshPkgRoot" -ForegroundColor Cyan
Write-Host "Profile      : $ProfileRoot" -ForegroundColor Cyan
Write-Host "扫描文件     : $($targets.Count) 个，插件行 $($rows.Count) 条" -ForegroundColor Cyan
Write-Host ''

$bad = @($rows | Where-Object { $_.State -ne 'OK' -and -not $_.Archive })
$archiveBad = @($rows | Where-Object { $_.State -ne 'OK' -and $_.Archive })

if ($bad.Count -gt 0) {
    $bad | Select-Object State, Line, Spec, File, Kind | Format-Table -AutoSize -Wrap | Out-String -Width 200 | Write-Host

    foreach ($r in $bad) {
        Write-Host "── $($r.State) ── $($r.Spec)" -ForegroundColor Red
        Write-Host "   文件: $($r.Path):$($r.Line)" -ForegroundColor DarkGray
        switch ($r.State) {
            'MISSING_EXPORT' {
                Write-Host '   含义：包在，但新版不再导出这个子路径（升级破坏 preset 的典型方式）。' -ForegroundColor Yellow
                Write-Host '   修法：删掉该 id+name 两行；或改成主包名（仅当主入口自己注册了对应工具时成立）。' -ForegroundColor Yellow
            }
            'MISSING_PACKAGE' {
                Write-Host '   含义：包整个不在了（改名 / 拆分 / 没装）。' -ForegroundColor Yellow
                Write-Host '   修法：对照官方 standard.patch.yml 该行的写法改成新包名。' -ForegroundColor Yellow
            }
        }
    }
}

if ($archiveBad.Count -gt 0) {
    Write-Host ''
    Write-Host "ℹ 历史存档里有 $($archiveBad.Count) 处同类问题（$($archived)）—— **不生效、不影响运行**：" -ForegroundColor DarkGray
    $archiveBad | ForEach-Object { Write-Host "   $($_.State)  $($_.Spec)  ($($_.File):$($_.Line))" -ForegroundColor DarkGray }
    Write-Host '   只有当你打算把存档迁回 profile patch 时才需要先修它。' -ForegroundColor DarkGray
}

Write-Host ''
if ($bad.Count -eq 0) {
    Write-Host '✅ 所有活 composition 的插件行都引用了存在的包与子路径。' -ForegroundColor Green
    Write-Host '   重启 DSH 后新开会话实测才是最终判据（本脚本不模拟运行时解析）。' -ForegroundColor DarkGray
    exit 0
}

Write-Host "❌ 发现 $($bad.Count) 处问题。修复步骤见 docs\dsh-upgrade-preset-recovery.md 第 4 节。" -ForegroundColor Red
exit 1
