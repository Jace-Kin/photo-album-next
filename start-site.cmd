@echo off
chcp 65001 >nul
cd /d "%~dp0"
call powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-site.ps1" %*
if %ERRORLEVEL% NEQ 0 (
  echo.
  echo [ERROR] Launch script exited with code %ERRORLEVEL%.
  echo Check the .dev-logs folder or the error message above.
)
echo.
echo Launcher finished. Server may still run in background.
echo Press any key to close this window.
pause >nul