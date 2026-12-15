@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 24 and try again.
  pause
  exit /b 1
)
if not exist "node_modules\sharp\package.json" (
  echo Installing FindIt dependencies. Please stay connected to the internet.
  call npm.cmd ci --no-audit --no-fund
  if errorlevel 1 (
    echo Installation failed. Check the messages above.
    pause
    exit /b 1
  )
)
echo Keep this window open. Open http://127.0.0.1:3110/ when the server is ready.
node server.js --local
if errorlevel 1 pause
