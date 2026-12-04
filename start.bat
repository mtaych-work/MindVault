@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>&1
if errorlevel 1 (
  echo Node.js is not installed. Run install.bat after installing Node 22.13 or newer.
  pause
  exit /b 1
)

if not exist node_modules (
  echo Dependencies not found. Installing first...
  call npm install
  if errorlevel 1 (
    echo Install failed. Run install.bat to see details.
    pause
    exit /b 1
  )
)

echo Starting Deepstash API on http://localhost:3001 and UI on http://localhost:5173
echo Close this window to stop the app.
start "" cmd /c "timeout /t 6 /nobreak >nul && start http://localhost:5173"
call npm run dev
pause
