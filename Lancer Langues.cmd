@echo off
cd /d "%~dp0"
set "PATH=%ProgramFiles%\nodejs;%PATH%"
curl -s -o nul http://localhost:4173/ && (start "" http://localhost:4173/ & exit /b 0)
if not exist node_modules call npm install
call npm run build
if errorlevel 1 (
  echo.
  echo La construction a echoue. Le message ci-dessus dit pourquoi.
  pause
  exit /b 1
)
echo.
echo Laisse cette fenetre ouverte pendant que tu utilises l'app.
call npx vite preview --port 4173 --strictPort --open
pause
