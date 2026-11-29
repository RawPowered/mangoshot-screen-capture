@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Install-Windows.ps1"
if errorlevel 1 (
 echo.
 echo Installation did not complete. Review the error above. No Rust is required.
)
pause
