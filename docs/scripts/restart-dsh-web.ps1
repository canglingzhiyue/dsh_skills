<#
.SYNOPSIS
    DSH 0.3.0 升级后，把 3080 上的旧主实例换成新实例（默认演练，-Apply 才动手）。

.DESCRIPTION
    2026-12-15 升级到 DSH 0.3.0-rc.2 后，旧主实例（旧 Node 内存里的 0.2.2 代码）需要重启才会加载新版本。
    本脚本：
      1. 找到监听 -Port 的 node 进程；
      2. 演练（默认）：只打印将停谁、将用什么启动；
      3. -Apply：停掉旧进程 → 用新 Node + 新 dsh 启动 `dsh web --no-open` → 等端口恢复监听。

    ★ 运行 -Apply 会中断当前正在该实例上运行的会话（包括触发本脚本的那个会话）。

.PARAMETER Apply
    不加只演练；加了才真正停止旧进程并启动新实例。

.PARAMETER Port
    主实例端口，默认 3080。

.EXAMPLE
    pwsh -File docs\scripts\restart-dsh-web.ps1
    pwsh -File docs\scripts\restart-dsh-web.ps1 -Apply
#>
[CmdletBinding()]
param(
    [int]$Port = 3080,
    [switch]$Apply,
    [string]$NewNode = 'D:\ProgramsDev\nodejs\node.exe',
    [string]$DshBin  = 'D:\ProgramsDev\nodejs\node_modules\@deepseek-ai\dsh\lib\bin.js',
    [string]$LogDir  = 'C:\Users\y\.dsh\logs'
)
$ErrorActionPreference = 'Stop'

if (-not (Test-Path -LiteralPath $NewNode)) { throw "找不到新 node：$NewNode" }
if (-not (Test-Path -LiteralPath $DshBin))  { throw "找不到新 dsh：$DshBin" }

$conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $conn) {
    Write-Host "端口 $Port 上没有监听进程（主实例可能已停；可直接用新 Node 启动：$NewNode $DshBin web）"
    exit 1
}
$oldPid = $conn.OwningProcess
$oldProc = Get-Process -Id $oldPid -ErrorAction SilentlyContinue
Write-Host "当前监听 $Port 的进程：PID=$oldPid  Name=$($oldProc.ProcessName)"

if (-not $Apply) {
    Write-Host ''
    Write-Host '演练（不写不改）：'
    Write-Host "  1) 将停止 PID=$oldPid（端口 $Port 的监听者）"
    Write-Host "  2) 将用 [$NewNode] 启动 [$DshBin] web --no-open"
    Write-Host "  3) 日志写到 $LogDir\dsh-web-restart-<时间戳>.out.log / .err.log"
    Write-Host '确认后加 -Apply 执行。'
    exit 0
}

Write-Host "停止旧实例 PID=$oldPid …"
Stop-Process -Id $oldPid -Force
for ($i = 0; $i -lt 15; $i++) {
    Start-Sleep -Seconds 1
    if (-not (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)) { break }
}

# 顺手把旧目录 node.exe 换成新版本（让 PATH 上的 node 也走 24.24.0；失败只警告、不影响启动）
$oldNode = 'D:\ProgramsDev\nodejs\node.exe'
try {
    if (Test-Path -LiteralPath $oldNode) {
        $nh = (Get-FileHash -LiteralPath $NewNode -Algorithm SHA256).Hash
        $oh = (Get-FileHash -LiteralPath $oldNode -Algorithm SHA256).Hash
        if ($nh -ne $oh) { Copy-Item -Force -LiteralPath $NewNode -Destination $oldNode -ErrorAction Stop; Write-Host "旧目录 node.exe 已替换为 $((Get-Item -LiteralPath $NewNode).VersionInfo.ProductVersion)" }
        else { Write-Host '旧目录 node.exe 已是新版本' }
    }
} catch { Write-Warning "替换旧目录 node.exe 失败（可忽略，dsh 仍用新 Node 启动）：$($_.Exception.Message)" }

New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$out = Join-Path $LogDir "dsh-web-restart-$stamp.out.log"
$err = Join-Path $LogDir "dsh-web-restart-$stamp.err.log"

# 清掉从旧会话继承的 DSH_*（DSH_HOME 保留）
$env:DSH_WEB_URL = ''; $env:DSH_SESSION_ID = ''; $env:DSH_PROFILE_DIR = ''
$env:DSH_INSTALL_DIR = ''; $env:DSH_NODE_EXECUTABLE = ''; $env:DSH_PROFILE = ''; $env:DSH_SHELL = ''

$p = Start-Process -FilePath $NewNode -ArgumentList @($DshBin, 'web', '--no-open') -PassThru -RedirectStandardOutput $out -RedirectStandardError $err -WindowStyle Hidden
Write-Host "已启动新实例 PID=$($p.Id)；日志：$out"

$up = $false
for ($i = 0; $i -lt 60; $i++) {
    Start-Sleep -Seconds 1
    if ($p.HasExited) { Write-Host "新实例提前退出 code=$($p.ExitCode)"; break }
    if (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) { $up = $true; Write-Host "端口 $Port 恢复监听（$($i + 1) s）"; break }
}
if (-not $up) {
    Write-Host '新实例未在 60 秒内恢复端口监听；查看日志后按任务书 §5 回退：'
    Write-Host "  $out"; Write-Host "  $err"
    exit 1
}
Write-Host '重启完成。刷新浏览器页面（http://127.0.0.1:3080）后，按复核任务书 §4 验收。'

