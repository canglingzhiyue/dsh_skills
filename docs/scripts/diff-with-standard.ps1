<#
.SYNOPSIS
    把本机自定义 preset 与官方 standard preset 做一次行 id 集合 diff，看出升级后的漂移。

.DESCRIPTION
    自定义 preset（如「逆向模式」）是"某天从官方 standard 复制 + 改"来的。DSH 升级后，
    官方 standard 会增删行；你的副本不会自动跟。这个 diff 回答两个问题：

      · 官方有、我方无 → 新版新增的行（如 tool-schedule / tool-office），缺失一般【不致命】，只是少功能；
      · 我方有、官方无 → 要么是自定义行（persona / 自研插件 / disabled 的行，正常），
                         要么是【已废弃的行】（配合 check-preset-rows.ps1 判断，废弃行会报 MISS）。

    ★ 它只比 id 集合，不比 config 内容 —— config 漂移（超时、开关）是另一回事，本机默认不管。

.PARAMETER PresetId
    profile patch 里 preset 的 id（`- id: preset-<PresetId>` 的 config.id），默认 reverse。

.PARAMETER DshRoot
    DSH 安装目录的 node_modules；省略时自动探测。

.PARAMETER ProfileRoot
    profile 目录，默认 $env:USERPROFILE\.dsh\profiles\web。

.EXAMPLE
    pwsh -File diff-with-standard.ps1
    pwsh -File diff-with-standard.ps1 -PresetId mymode

.NOTES
    退出码恒为 0（这是分析工具，不是门槛）。
#>
[CmdletBinding()]
param(
    [string]$PresetId    = 'reverse',
    [string]$DshRoot,
    [string]$ProfileRoot = (Join-Path $env:USERPROFILE '.dsh\profiles\web')
)

$ErrorActionPreference = 'Stop'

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
    foreach ($c in $candidates) { if ($c -and (Test-Path (Join-Path $c $marker))) { return $c } }
    throw '找不到 DSH 安装目录。请用 -DshRoot 指定。'
}

$DshRoot = Resolve-DshRoot -Explicit $DshRoot
$DshPkgRoot = Join-Path $DshRoot '@deepseek-ai\dsh'

# 官方 preset 的 patch 随 dsh-web-app 发布；它可能被嵌套在 dsh 包自己的 node_modules 里
$standardPath = @(
    (Join-Path $DshPkgRoot 'node_modules\@deepseek-ai\dsh-web-app\presets\standard.patch.yml'),
    (Join-Path $DshRoot '@deepseek-ai\dsh-web-app\presets\standard.patch.yml')
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $standardPath) {
    throw "找不到 dsh-web-app 的 standard.patch.yml（在 $DshRoot 与 $DshPkgRoot\node_modules 下都没找到）"
}

$profilePatch = Join-Path $ProfileRoot 'cordis.patch.yml'
if (-not (Test-Path $profilePatch)) { throw "缺少文件：$profilePatch" }

# ---- 我方：profile patch 里 `- id: preset-<id>` 到下一个顶层 `- id:` 之间的行 id ----
$patchLines = Get-Content -LiteralPath $profilePatch
$start = -1
for ($i = 0; $i -lt $patchLines.Count; $i++) {
    if ($patchLines[$i] -match "^\s*-\s+id:\s*preset-$([regex]::Escape($PresetId))\s*$") { $start = $i; break }
}
if ($start -lt 0) { throw "profile patch 里没找到 ``- id: preset-$PresetId``（检查 -PresetId 是否写错）" }

$end = $patchLines.Count
for ($i = $start + 1; $i -lt $patchLines.Count; $i++) {
    if ($patchLines[$i] -match '^- id:') { $end = $i; break }
}

$mine = @{}
for ($i = $start; $i -lt $end; $i++) {
    if ($patchLines[$i] -match "^\s*-\s+id:\s*(\S+)\s*$") { $mine[$Matches[1]] = $true }
}

# ---- 官方：standard.patch.yml 的全部行 id ----
$theirs = @{}
foreach ($line in (Get-Content -LiteralPath $standardPath)) {
    # 跳过 `- id: preset-standard` 这类声明行本身，只比插件行
    if ($line -match "^\s*-\s+id:\s*(\S+)\s*$" -and $Matches[1] -notlike "preset-*") { $theirs[$Matches[1]] = $true }
}

$onlyTheirs = @($theirs.Keys | Where-Object { -not $mine.ContainsKey($_) } | Sort-Object)
$onlyMine   = @($mine.Keys   | Where-Object { -not $theirs.ContainsKey($_) } | Sort-Object)

Write-Host ''
Write-Host "preset id        : $PresetId" -ForegroundColor Cyan
Write-Host "我方 composition : $($mine.Count) 行  ($profilePatch)" -ForegroundColor Cyan
Write-Host "官方 standard    : $($theirs.Count) 行  ($standardPath)" -ForegroundColor Cyan
Write-Host ''

Write-Host '── 官方有、我方无（新版新增的行；缺失一般不致命，只是少功能） ──' -ForegroundColor Yellow
if ($onlyTheirs.Count -eq 0) { Write-Host '   （无）' -ForegroundColor DarkGray }
else { $onlyTheirs | ForEach-Object { Write-Host "   + $_" } }

Write-Host ''
Write-Host '── 我方有、官方无（自定义行 → 正常；已废弃的行 → 用 check-preset-rows.ps1 确认） ──' -ForegroundColor Yellow
if ($onlyMine.Count -eq 0) { Write-Host '   （无）' -ForegroundColor DarkGray }
else { $onlyMine | ForEach-Object { Write-Host "   - $_" } }

Write-Host ''
Write-Host '下一步：跑 check-preset-rows.ps1，MISS 的行就是必须处理的废弃行。' -ForegroundColor DarkGray
exit 0
