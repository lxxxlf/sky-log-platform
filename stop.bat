@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
title SkyLog Stopper

echo Stopping SkyLog services on port 8081 and 5173 ...
echo.

for %%P in (8081 5173) do (
  set FOUND=0
  for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":%%P " ^| findstr "LISTENING"') do (
    echo   Killing PID %%a on port %%P
    taskkill /PID %%a /F >nul 2>&1
    set FOUND=1
  )
  if !FOUND!==0 echo   Port %%P is not in use.
)

echo.
echo Done. You can close any leftover SkyLog windows.
echo.
pause
