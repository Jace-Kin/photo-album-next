@echo off
rem 溪溪成长影集 · 桌面启动器(窗口版)
rem 与控制台版 start-site.cmd 管理同一个服务器,可互换使用。
cd /d "%~dp0"
if not exist "node_modules\electron\dist\electron.exe" (
  echo [ERROR] 缺少 Electron 运行时,请先在项目目录执行 npm install
  pause
  exit /b 1
)
start "" "%~dp0node_modules\electron\dist\electron.exe" "%~dp0launcher\main.js"
