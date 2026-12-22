@echo off
echo Starting Voice Feminization Trainer...
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo Node.js was not found. Please install it from https://nodejs.org
  echo Download the LTS version, run the installer, then try again.
  pause
  exit /b 1
)

start "" "http://localhost:8766"
npx --yes serve . --listen 8766

pause
