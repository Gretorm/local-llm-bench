@echo off
REM BlockCraft launcher — serves this folder locally and opens it in your browser.
REM Requires Python 3 (https://www.python.org). No other installation is needed.
cd /d "%~dp0"
echo Starting BlockCraft on http://localhost:8000 ...
where python >nul 2>nul && (start "" python -m http.server 8000 & goto open)
where py >nul 2>nul && (start "" py -m http.server 8000 & goto open)
echo Python was not found. Please install Python 3 from https://www.python.org
echo Then double-click launch.bat again.
pause
exit /b 1
:open
timeout /t 1 /nobreak >nul
start "" http://localhost:8000/
echo The game should open in your browser. Keep this window open while playing.
echo To stop the server, close this window.
pause
