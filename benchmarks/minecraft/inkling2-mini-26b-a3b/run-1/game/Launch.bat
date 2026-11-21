@echo off
REM VoxelCraft - double-click to launch. Requires Python 3 on PATH (or see README.md).
cd /d "%~dp0"

echo Starting VoxelCraft...
start "" python -m http.server 8000
timeout /t 2 /nobreak >nul
start "" "http://localhost:8000/"
exit /b 0
