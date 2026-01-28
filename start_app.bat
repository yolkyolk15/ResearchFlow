@echo off
echo Starting ScholarTrack App...
echo ===============================
echo [INFO] Starting Backend Server (Port 3001) and Frontend Client (Port 5174)...
echo.
echo Please wait... The browser will open automatically when ready.
echo.
echo If the browser does not open, please visit:
echo http://localhost:5174
echo ===============================

cd /d "%~dp0"
call npm run dev

pause
