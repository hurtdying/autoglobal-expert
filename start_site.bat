@echo off
chcp 65001 >nul
echo ==========================================================
echo   Запуск ВИС "АвтоГлобал Эксперт" (собранная версия)
echo ==========================================================

set "PG_ROOT=%LOCALAPPDATA%\Programs\PostgreSQL\17"
set "PG_BIN=%PG_ROOT%\pgsql\bin"
set "PG_DATA=%PG_ROOT%\data"

netstat -ano | findstr ":5432 " | findstr "LISTENING" >nul
if not errorlevel 1 goto pg_ready

if not exist "%PG_BIN%\pg_ctl.exe" goto pg_missing
echo [1/2] Запуск СУБД PostgreSQL 17...
"%PG_BIN%\pg_ctl.exe" -D "%PG_DATA%" -l "%PG_ROOT%\postgresql.log" start
if exist "%PG_BIN%\pg_isready.exe" "%PG_BIN%\pg_isready.exe" -h 127.0.0.1 -p 5432 -t 5 >nul
goto pg_done

:pg_missing
echo [!] Внимание: портативный PostgreSQL не найден, ожидается системный PostgreSQL на порту 5432.
goto pg_done

:pg_ready
echo [1/2] СУБД PostgreSQL уже запущена на порту 5432.

:pg_done
echo [2/2] Запуск веб-сервера FastAPI + React на http://127.0.0.1:8000 ...
cd /d "%~dp0backend"
start "" "http://127.0.0.1:8000"
".venv\Scripts\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 8000
pause
