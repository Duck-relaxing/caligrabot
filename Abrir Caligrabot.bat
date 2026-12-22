@echo off
title Caligrabot
cd /d "%~dp0"
where node >nul 2>nul || (echo Falta Node.js: https://nodejs.org & pause & exit /b 1)
start "" http://localhost:8767
node server.mjs
pause
