@echo off
setlocal
cd /d "%~dp0\..\.."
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
set "BIND=127.0.0.1"
if /i "%~1"=="lan" set "BIND=0.0.0.0"
echo Open http://127.0.0.1:8778/experiments/live-street-explorer/
echo Keep this window open. Ctrl+C stops the server.
if "%BIND%"=="0.0.0.0" (
  echo LAN mode exposes this checkout on port 8778 to your local network.
  echo On Android, use http://YOUR-PC-LAN-IP:8778/experiments/live-street-explorer/
  echo Use only a trusted private network. Do not forward this port to the internet.
)
%PY% -m http.server 8778 --bind %BIND%
pause
