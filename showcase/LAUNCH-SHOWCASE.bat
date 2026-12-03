@echo off
setlocal
title Dragon Defense — Consolidated Experimental Showcase
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0launch-showcase.ps1" %*
if errorlevel 1 (
  echo.
  echo Showcase launcher exited with an error. Press any key to close...
  pause >nul
)
