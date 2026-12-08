@echo off
setlocal EnableExtensions
title VoxelCraft
cd /d "%~dp0"

rem ---------- if a VoxelCraft server is already running, just open it ----------
netstat -ano | findstr /r /c:":8091 .*LISTENING" >nul 2>nul
if not errorlevel 1 (
    echo [VoxelCraft] A server is already running on port 8091.
    start http://localhost:8091/
    exit /b 0
)

rem ---------- find a usable Python (test by running it, not by "where") ----------
set "PYCMD="
python -c "import http.server" >nul 2>nul && set "PYCMD=python"
if not defined PYCMD py -c "import http.server" >nul 2>nul && set "PYCMD=py"
if not defined PYCMD goto nopy

echo [VoxelCraft] Serving at http://localhost:8091/
echo [VoxelCraft] Keep this window open while you play. Close it to stop the server.
echo.

rem ---------- open the browser a moment after the server starts ----------
start "" /b cmd /c "ping -n 2 127.0.0.1 >nul & start http://localhost:8091/"

%PYCMD% -m http.server 8091 --bind 127.0.0.1
echo.
echo [VoxelCraft] The server stopped. If this was unexpected, port 8091 may be
echo blocked by another program, or Python may have failed to start.
pause
exit /b 1

:nopy
echo [VoxelCraft] Python 3 was not found on this PC.
echo.
echo   Option 1: install Python from https://www.python.org/downloads/
echo             then run this file again.
echo   Option 2: upload this folder to any static web host
echo             (GitHub Pages, Netlify, itch.io, ...) and open the link.
echo.
pause
exit /b 1