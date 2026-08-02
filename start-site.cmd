@echo off
chcp 65001 >nul
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-site.ps1" %*
echo.
echo (启动脚本已结束,服务器仍在后台运行。按任意键关闭本窗口)
pause >nul
