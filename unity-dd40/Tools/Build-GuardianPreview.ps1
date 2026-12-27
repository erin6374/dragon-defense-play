param([string]$UnityExe="",[switch]$SkipPlayMode)
$ErrorActionPreference="Stop"
$root=(Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Set-Location $root
if (!$UnityExe) {
  $expected=Join-Path ${env:ProgramFiles} "Unity\Hub\Editor\6000.0.35f1\Editor\Unity.exe"
  if (Test-Path $expected) {$UnityExe=$expected} else {throw "Pass -UnityExe 'C:\...\Unity.exe' for Unity 6.0 LTS; install Windows Build Support."}
}
if (!(Test-Path $UnityExe)) {throw "Unity editor not found: $UnityExe"}
$logs=Join-Path $root "Builds\Validation"
New-Item -ItemType Directory -Path $logs -Force | Out-Null
function Invoke-Unity([string[]]$UnityArgs,[string]$Log) {
  $all=@("-batchmode","-projectPath",'"'+$root+'"',"-logFile",'"'+$Log+'"')+$UnityArgs
  $process=Start-Process -FilePath $UnityExe -ArgumentList $all -Wait -PassThru
  if ($process.ExitCode -ne 0) {throw "Unity exit $($process.ExitCode). Review $Log"}
}
Invoke-Unity -UnityArgs @("-quit","-executeMethod","DD40.Editor.PreviewBuilder.Prepare") -Log (Join-Path $logs "prepare.log")
function Test-Mode([string]$Mode) {
  $result=Join-Path $logs "$Mode.xml"
  Remove-Item $result -Force -ErrorAction SilentlyContinue
  Invoke-Unity -UnityArgs @("-runTests","-testPlatform",$Mode,"-testResults",'"'+$result+'"') -Log (Join-Path $logs "$Mode.log")
  if (!(Test-Path $result)) {throw "$Mode produced no XML test result"}
  [xml]$xml=Get-Content $result
  $run=$xml.'test-run'
  if ([int]$run.total -le 0 -or [int]$run.failed -ne 0 -or [int]$run.passed -ne [int]$run.total -or $run.result -ne "Passed") {throw "$Mode tests did not all pass: $result"}
  Write-Host "${Mode}: $($run.passed) passed"
}
Test-Mode "EditMode"
if (!$SkipPlayMode) {Test-Mode "PlayMode"} else {Write-Warning "PlayMode explicitly skipped; not a native acceptance run."}
Invoke-Unity -UnityArgs @("-quit","-buildTarget","Win64","-executeMethod","DD40.Editor.PreviewBuilder.Build") -Log (Join-Path $logs "build.log")
$exe=Join-Path $root "Builds\Windows\DD40-GuardianPreview02.exe"
if (!(Test-Path $exe)) {throw "Player executable missing"}
Get-FileHash -Algorithm SHA256 $exe | Format-List
Write-Host "Player and accompanying files: Builds\Windows"
