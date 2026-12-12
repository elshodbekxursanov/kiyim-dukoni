@echo off
REM VELORA - starts backend (8000), admin (5174) and site (5175). Close the windows to stop.
setlocal
set ROOT=%~dp0

if not exist "%ROOT%backend\.venv\Scripts\python.exe" (
  echo [!] backend\.venv not found. Create it first:
  echo     cd backend ^&^& python -m venv .venv ^&^& .venv\Scripts\pip install -r requirements.txt
  pause & exit /b 1
)
if not exist "%ROOT%site\node_modules" (echo Installing site packages... & pushd "%ROOT%site" & call npm install & popd)
if not exist "%ROOT%admin\node_modules" (echo Installing admin packages... & pushd "%ROOT%admin" & call npm install & popd)

echo Applying database migrations...
pushd "%ROOT%backend"
"%ROOT%backend\.venv\Scripts\python.exe" manage.py migrate --noinput
popd

start "VELORA backend :8000" /D "%ROOT%backend" cmd /k ".venv\Scripts\python.exe manage.py runserver 8000 --noreload"
start "VELORA admin :5174"   /D "%ROOT%admin"   cmd /k "npm run dev"
start "VELORA site :5175"    /D "%ROOT%site"    cmd /k "npm run dev"

timeout /t 8 /nobreak >nul
start "" http://localhost:5175
start "" http://localhost:5174
echo.
echo Site:  http://localhost:5175
echo Admin: http://localhost:5174
echo API:   http://localhost:8000/api/docs/
