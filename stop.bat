@echo off
REM Stops the VELORA windows opened by start.bat
taskkill /FI "WINDOWTITLE eq VELORA backend*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq VELORA admin*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq VELORA site*" /T /F >nul 2>&1
echo Stopped.
