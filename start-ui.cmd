@echo off
rem Xixi Growth Album - desktop launcher (Electron window)
rem Manages the same server as start-site.cmd; interchangeable.
cd /d "%~dp0"
if not exist "node_modules\electron\dist\electron.exe" (
  echo [ERROR] Electron runtime not found. Run npm install in the project directory first.
  pause
  exit /b 1
)
start "" "%~dp0node_modules\electron\dist\electron.exe" "%~dp0launcher\main.js"
