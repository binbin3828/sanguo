@echo off
setlocal
cd /d "%~dp0"
set "HOST=127.0.0.1"
set "PORT=8081"
set "URL=http://127.0.0.1:8081/"
where node.exe >nul 2>&1 || (
  echo Node.js is required.
  pause
  exit /b 1
)
curl.exe -fsS --noproxy "*" --max-time 2 "%URL%src/game/GameModel.js" >nul 2>&1
if not errorlevel 1 (
  start "" "%URL%"
  exit /b 0
)
echo Keep this window open while playing. Press Ctrl+C to stop.
start "" /b powershell.exe -NoProfile -Command "for($i=0;$i -lt 20;$i++){try{Invoke-WebRequest -UseBasicParsing -TimeoutSec 1 -Uri ($env:URL+'src/game/GameModel.js') -ErrorAction Stop | Out-Null; Start-Process $env:URL; break}catch{Start-Sleep -Milliseconds 250}}"
node.exe --preserve-symlinks-main server.js
if errorlevel 1 pause
