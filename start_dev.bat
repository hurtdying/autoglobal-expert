@echo off
chcp 65001 >nul
echo ==========================================================
echo   Запуск в режиме разработки (FastAPI :8000 + Vite :5173)
echo ==========================================================

set "PG_ROOT=%LOCALAPPDATA%\Programs\PostgreSQL\17"
set "PG_BIN=%PG_ROOT%\pgsql\bin"
set "PG_DATA=%PG_ROOT%\data"

netstat -ano | findstr ":5432 " | findstr "LISTENING" >nul
if not errorlevel 1 goto pg_ready

if not exist "%PG_BIN%\pg_ctl.exe" goto pg_done
echo [1/3] Запуск СУБД PostgreSQL 17...
"%PG_BIN%\pg_ctl.exe" -D "%PG_DATA%" -l "%PG_ROOT%\postgresql.log" start
if exist "%PG_BIN%\pg_isready.exe" "%PG_BIN%\pg_isready.exe" -h 127.0.0.1 -p 5432 -t 5 >nul
goto pg_done

:pg_ready
echo [1/3] СУБД PostgreSQL уже запущена на порту 5432.

:pg_done
echo [2/3] Запуск бэкенда FastAPI (порт 8000)...
start "AutoSelect Backend (FastAPI)" cmd /k "cd /d "%~dp0backend" && .venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000"

echo [3/3] Запуск фронтенда React + Vite (порт 5173)...
start "AutoSelect Frontend (React)" cmd /k "cd /d "%~dp0frontend" && npm run dev"

timeout /t 3 >nul
start "" "http://localhost:5173"
