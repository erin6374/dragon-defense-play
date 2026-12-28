param([string]$UnityExe="",[switch]$BuildOnly,[switch]$Preflight,[switch]$Workstation)
$ErrorActionPreference="Stop"
$runner=Join-Path $PSScriptRoot "native_acceptance.py"
$RunnerArgs=@($runner)
if ($UnityExe) {$RunnerArgs+=@("--unity",$UnityExe)}
if ($BuildOnly) {$RunnerArgs+="--build-only"}
if ($Preflight) {$RunnerArgs+="--preflight"}
if ($Workstation) {$RunnerArgs+="--workstation"}
if (Get-Command py -ErrorAction SilentlyContinue) {
  & py -3 @RunnerArgs
} elseif (Get-Command python -ErrorAction SilentlyContinue) {
  & python @RunnerArgs
} else {throw "Install Python 3.11+ (standard library only) before running this wrapper."}
if ($LASTEXITCODE -ne 0) {throw "DD40 workflow stopped with exit $LASTEXITCODE. See printed evidence path."}
