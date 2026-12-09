@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>nul
if not errorlevel 1 (
  set "PY=py -3"
) else (
  where python >nul 2>nul
  if errorlevel 1 (
    echo Python 3 is required. Install Python and reopen this launcher.
    pause
    exit /b 1
  )
  set "PY=python"
)
%PY% -c "import sys; sys.exit(0 if sys.version_info >= (3,8) else 1)"
if errorlevel 1 (
  echo Python 3.8 or newer is required.
  pause
  exit /b 1
)
set "BIND=127.0.0.1"
if /i "%~1"=="lan" set "BIND=0.0.0.0"
echo Street Explorer 0.13.0
echo Keep this window open. Ctrl+C stops the server.
if "%BIND%"=="0.0.0.0" (
  echo Trusted private LAN only. Use ipconfig for PC IPv4 address.
  echo Android: http://YOUR-PC-LAN-IP:8778/experiments/live-street-explorer/
  echo Both browsers: select Join LAN events for a common synthetic timeline.
  echo Never forward port 8778 to the internet.
)
%PY% serve_explorer.py --bind %BIND% --port 8778 --scenario extended
if errorlevel 1 echo Server failed. Check Python 3 and whether port 8778 is in use.
pause
