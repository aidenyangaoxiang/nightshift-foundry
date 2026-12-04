@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 18 ? 0 : 1)" >nul 2>&1
if errorlevel 1 (
  echo 请在房主电脑安装 Node.js 18 或更新版本，再打开这个启动文件。
  pause
  exit /b 1
)
node lan-server.mjs %*
if errorlevel 1 pause
