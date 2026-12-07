@echo off
chcp 65001 >nul
cd /d "%~dp0.."
where node >nul 2>nul || (echo Node.js not found. Install the LTS version from https://nodejs.org and run this file again. & pause & exit /b 1)
node local-server\server.js
pause
