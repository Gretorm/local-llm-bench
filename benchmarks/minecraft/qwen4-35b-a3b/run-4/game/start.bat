@echo off
rem ============================================================
rem  WebCraft launcher — double-click this file to play.
rem  Tries, in order:
rem    1. Node.js  -> http://localhost:8080
rem    2. Python   -> http://localhost:8000
rem    3. No server -> opens index.html directly (file:// mode)
rem ============================================================
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if %errorlevel%==0 (
  echo Starting WebCraft on http://localhost:8080 ...
  start "" cmd /c "ping -n 2 127.0.0.1 >nul & start http://localhost:8080/"
  node server.js
  goto :end
)

where python >nul 2>nul
if %errorlevel%==0 (
  echo Starting WebCraft on http://localhost:8000 ...
  start "" cmd /c "ping -n 2 127.0.0.1 >nul & start http://localhost:8000/"
  python -m http.server 8000
  goto :end
)

echo Node.js and Python were not found.
echo Opening the game directly from disk (file:// mode) instead.
start "" "%~dp0index.html"

:end
endlocal
