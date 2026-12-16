@echo off
cd /d "%~dp0"
if not exist "dist\index.html" (
  echo [ERROR] dist\index.html not found. Please run: npm run build
  pause
  exit /b 1
)
echo Starting Taiwan Workday Calculator at http://localhost:4173 ...
echo Close this window to stop the local server.
start "" "http://localhost:4173"
python -m http.server 4173 --directory dist
