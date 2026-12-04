# Dragon Defense — Consolidated Visual Showcase Launcher
# Serves the experimental consolidated showcase over 127.0.0.1 on an open port
# and opens the default browser with the full showcase flags enabled.
param(
  [switch]$NoOpen,
  [ValidateSet('balanced', 'cinematic', 'mobile')]
  [string]$Quality = 'balanced',
  [int]$Wave = 1
)

$ErrorActionPreference = 'Stop'
$ShowcaseDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Split-Path -Parent $ShowcaseDir

# Pick a free TCP port cleanly
$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
$listener.Start()
$Port = $listener.LocalEndpoint.Port
$listener.Stop()

$Url = "http://127.0.0.1:$Port/index.html?c02=1&t01=1&expansion3=1&exp3Atmos=1&disasterRealism=1&urbanLifeRealism=1&disasterQuality=$Quality"
if ($Wave -gt 1) {
  $Url += "&wave=$Wave"
}

$ServerScript = Join-Path $ShowcaseDir 'showcase-server.mjs'
$NodeCmd = Get-Command node -ErrorAction SilentlyContinue
$PythonCmd = Get-Command python -ErrorAction SilentlyContinue
if (-not $PythonCmd) { $PythonCmd = Get-Command py -ErrorAction SilentlyContinue }

Write-Host ""
Write-Host "=================================================================" -ForegroundColor Cyan
Write-Host "  DRAGON DEFENSE - CONSOLIDATED EXPERIMENTAL SHOWCASE" -ForegroundColor Yellow
Write-Host "  Branch: work/preview13-consolidated-showcase" -ForegroundColor DarkGray
Write-Host "=================================================================" -ForegroundColor Cyan
Write-Host "  Root : $RepoRoot"
Write-Host "  URL  : $Url"
Write-Host "  Press Ctrl+C or close this window to stop the local server."
Write-Host ""

if (-not $NoOpen) {
  Start-Sleep -Milliseconds 350
  Start-Process $Url | Out-Null
}

if ($NodeCmd) {
  & $NodeCmd.Source $ServerScript $RepoRoot $Port
} elseif ($PythonCmd) {
  Push-Location $RepoRoot
  try {
    & $PythonCmd.Source -m http.server $Port --bind 127.0.0.1
  } finally {
    Pop-Location
  }
} else {
  throw "Neither Node.js nor Python was found in PATH. Install Node.js 20+ or Python 3+ to serve ES modules locally."
}
