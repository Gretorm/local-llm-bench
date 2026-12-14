@echo off
rem ============================================================
rem  VoxelCraft launcher — starts a local server and opens the
rem  game in your default browser. Nothing to install.
rem
rem  (No Node.js? No problem: you can also just double-click
rem   index.html — the game runs without a server too.)
rem ============================================================
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [VoxelCraft] Node.js was not found on PATH.
  echo [VoxelCraft] Opening index.html directly instead...
  start "" "%~dp0index.html"
  pause
  exit /b 0
)

rem Start the server in a minimized window, give it a moment,
rem then open the browser.
start "" /min cmd /c "node server.js 8123"
timeout /t 1 /nobreak >nul
start "" http://localhost:8123

echo [VoxelCraft] Server running at http://localhost:8123
echo [VoxelCraft] Close the minimized node window to stop the server.
pause