@echo off
setlocal
call "%~dp0PLAY-INTEGRATION-PREVIEW.cmd" --combined-c02 %*
exit /b %errorlevel%
