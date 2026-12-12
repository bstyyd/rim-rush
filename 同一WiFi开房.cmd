@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 (
  echo 请安装 Node.js 18 或更高版本，也可以直接打开 index.html 游玩。
  pause
  exit /b 1
)
node tools\lan.cjs --wifi --show
pause
