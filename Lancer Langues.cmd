@echo off
cd /d "%~dp0"
set "PATH=%ProgramFiles%\nodejs;%PATH%"
if not exist node_modules call npm install
call npm run build
if errorlevel 1 (
  echo.
  echo La construction a echoue. Le message ci-dessus dit pourquoi.
  pause
  exit /b 1
)
echo.
rem Deja lance : la nouvelle version est servie par la fenetre deja ouverte.
curl -s -f -o nul http://localhost:4173/langues-ok && (start "" http://localhost:4173/ & exit /b 0)
echo Laisse cette fenetre ouverte pendant que tu utilises l'app.
node serveur.mjs 4173 --ouvrir
pause
