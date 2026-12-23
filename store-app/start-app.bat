@echo off
rem Starts the ScrollMyMenu owner app with your settings (.env). Open the address it prints on your phone (same Wi-Fi).
cd /d "%~dp0"
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /R /C:"IPv4.*192\.168\."') do set IP=%%a
set IP=%IP: =%
if "%IP%"=="" set IP=localhost
set PORT=3000
set BASE_URL=http://%IP%:3000
echo.
echo  ScrollMyMenu is starting.  On this PC: http://localhost:3000   On your phone: http://%IP%:3000
echo  (Keep this window open. Close it to stop the app.)
if not exist .env (
  echo  WARNING: the file .env is missing, so no keys are loaded and only a SAMPLE menu can be made.
)
findstr /R /C:"^ANTHROPIC_API_KEY=..*" .env >nul 2>nul
if errorlevel 1 echo  WARNING: ANTHROPIC_API_KEY is empty in .env, so only a SAMPLE menu can be made.
findstr /R /C:"^GOOGLE_VISION_API_KEY=..*" .env >nul 2>nul
if errorlevel 1 echo  WARNING: GOOGLE_VISION_API_KEY is empty in .env, so photos cannot be read.
echo.
node --env-file=.env server.js
pause
