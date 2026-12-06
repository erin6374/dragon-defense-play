@echo off
setlocal
call "%~dp0PLAY-INTEGRATION-PREVIEW.cmd" --showcase-c02 %*
exit /b %errorlevel%
