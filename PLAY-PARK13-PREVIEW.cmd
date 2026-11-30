@echo off
setlocal
cd /d "%~dp0"
call "%~dp0PLAY-INTEGRATION-PREVIEW.cmd" --park13 %*
exit /b %ERRORLEVEL%
