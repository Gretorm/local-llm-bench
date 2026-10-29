@echo off
REM Minecraft Clone - Launch script for Windows 11
REM Starts a local static server (WebGL games require served files, not file:// URLs)

set PORT=8000
echo "=========================================="
echo "  Minecraft Clone - Local Server"
echo "=========================================="
echo.
echo "Server starting on: http://localhost:%PORT%"
echo "If nothing opens, check that port %PORT% is not in use."
echo.
echo "Press Ctrl+C to stop the server."
echo.

python -m http.server %PORT% --bind 127.0.0.1
