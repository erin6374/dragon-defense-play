@echo off
setlocal
title Dragon Defense - DD40 Native Windows Build
pushd "%~dp0" || (echo Cannot open the extracted project folder. & pause & exit /b 1)
set "DD40_CLICK="
if "%~1"=="" set "DD40_CLICK=--workstation"
echo.
echo Dragon Defense Guardian Preview 08-R2 - Windows native build
echo Requires Unity 6000.6.10f1 with Windows standalone Mono support
echo and Python 3.11 or newer. No software or license is installed automatically.
echo.
where py >nul 2>nul
if errorlevel 1 goto try_python
py -3 -c "import sys;sys.exit(0 if sys.version_info >= (3,11) else 1)" >nul 2>nul
if errorlevel 1 goto try_python
py -3 "%~dp0Tools\native_acceptance.py" %DD40_CLICK% %*
set "DD40_RC=%errorlevel%"
goto finish
:try_python
where python >nul 2>nul
if errorlevel 1 goto no_python
python -c "import sys;sys.exit(0 if sys.version_info >= (3,11) else 1)" >nul 2>nul
if errorlevel 1 goto no_python
python "%~dp0Tools\native_acceptance.py" %DD40_CLICK% %*
set "DD40_RC=%errorlevel%"
goto finish
:no_python
echo Python 3.11+ was not found. Install from https://www.python.org/downloads/windows/
echo Select Add python.exe to PATH during setup, then close and rerun this launcher.
if not exist "Builds" mkdir "Builds"
> "Builds\Launcher-Error.txt" echo Python 3.11+ missing or unavailable. Install Python, then rerun.
set "DD40_RC=2"
:finish
echo.
echo DD40 runner exit code: %DD40_RC%
echo The fresh results are under Builds\Acceptance; see READ-RESULT.txt and DD40-Native-Evidence.zip.
if defined DD40_CLICK pause
popd
exit /b %DD40_RC%
