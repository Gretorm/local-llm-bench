@echo off
title Minecraft Clone - Local Launch
echo Starting Minecraft clone server on http://localhost:8080
echo.
start cmd /c "node server.js 8080 ."
timeout 2 >nul 2>nul
start http://localhost:8080/
echo.
echo To stop the server, close the server window or press Ctrl+C in it.
