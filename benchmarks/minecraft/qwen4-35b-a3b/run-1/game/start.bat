@echo off
rem VoxelCraft launcher - serves the game locally and opens your browser.
rem Requires Python 3 (any recent version) on PATH.
cd /d "%~dp0"

rem Test by actually running them: a PATH hit can be a non-working stub.
python --version >nul 2>nul
if %errorlevel%==0 (set "PY=python" & goto serve)
py --version >nul 2>nul
if %errorlevel%==0 (set "PY=py" & goto serve)

echo.
echo Python 3 was not found on this PC.
echo Install it from https://www.python.org/downloads/ (check "Add to PATH"),
echo then double-click this file again.
echo.
echo Alternative: any static file server works, e.g.:
echo   npx serve .
echo.
pause
exit /b 1

:serve
rem Start the server first (minimized window), give it a moment to bind,
rem then open the browser - avoids a race on first launch.
echo Starting VoxelCraft on http://localhost:8000 ...
echo Leave the minimized "VoxelCraft server" window open while playing.
if exist server.py (
  start "VoxelCraft server" /min %PY% server.py 8000
) else (
  start "VoxelCraft server" /min %PY% -m http.server 8000
)
ping -n 2 127.0.0.1 >nul
start "" http://localhost:8000
echo.
echo If the browser shows "can't reach this page", press F5 to retry.
echo To stop the game, close the "VoxelCraft server" window.
pause