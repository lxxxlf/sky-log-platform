@echo off
chcp 65001 >nul
title SkyLog Launcher

echo ============================================================
echo   SkyLog - One-click Start
echo   Frontend : http://localhost:5173/
echo   Backend  : http://localhost:8081/  (API docs: /doc.html)
echo ============================================================
echo.

set ROOT=D:\Dev\sky-log-platform
set BACKEND_PORT=8081
set FRONTEND_PORT=5173

echo [CHECK] Backend port %BACKEND_PORT% ...
netstat -ano | findstr ":%BACKEND_PORT% " | findstr "LISTENING" >nul 2>&1
if %errorlevel%==0 (
  echo   [SKIP] Already running.
) else (
  echo   [START] Backend in a new window ...
  start "SkyLog-Backend" cmd /k "cd /d %ROOT%\backend && set SERVER_PORT=%BACKEND_PORT% && D:\apache-maven-3.9.16\bin\mvn.cmd spring-boot:run"
)

echo [CHECK] Frontend port %FRONTEND_PORT% ...
netstat -ano | findstr ":%FRONTEND_PORT% " | findstr "LISTENING" >nul 2>&1
if %errorlevel%==0 (
  echo   [SKIP] Already running.
) else (
  echo   [START] Frontend in a new window ...
  start "SkyLog-Frontend" cmd /k "cd /d %ROOT%\frontend && npm run dev"
)

echo.
echo Waiting for services to warm up (about 15 seconds) ...
timeout /t 15 /nobreak >nul
start "" "http://localhost:5173/"
echo.
echo Done. Browser opened.
echo To stop: run stop.bat, or close the Backend/Frontend windows.
echo.
pause
