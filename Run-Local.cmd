@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || goto :missing
where npm >nul 2>nul || goto :missing
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>=23||a===22&&b>=18?0:1)" || goto :missing
if not exist ".env.local" (
  copy /y ".env.example" ".env.local" >nul || goto :fail
)
node --env-file=.env.local -e "process.exit(process.env.OPENAI_API_KEY?.trim()?0:1)"
if errorlevel 1 (
  echo Set OPENAI_API_KEY in .env.local. Save the file, then close Notepad.
  start /wait "" notepad.exe "%CD%\.env.local"
)
node --env-file=.env.local -e "process.exit(process.env.OPENAI_API_KEY?.trim()?0:1)"
if errorlevel 1 (
  echo No API key found. Save .env.local and run this file again.
  goto :fail
)
if not exist "node_modules\.bin\next.cmd" (
  call npm ci || goto :fail
)
echo Open http://localhost:3000 when the server is ready. Stop with Ctrl+C.
call npm run dev -- --hostname 127.0.0.1 --port 3000
if errorlevel 1 goto :fail
exit /b 0
:missing
echo Install Node.js 24 LTS with npm, then open this file again.
:fail
pause
exit /b 1
