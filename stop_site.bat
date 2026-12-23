@echo off
chcp 65001 >nul
echo Остановка сервисов ВИС "АвтоГлобал Эксперт"...

set "PG_ROOT=%LOCALAPPDATA%\Programs\PostgreSQL\17"
set "PG_BIN=%PG_ROOT%\pgsql\bin"
set "PG_DATA=%PG_ROOT%\data"

if not exist "%PG_BIN%\pg_ctl.exe" goto done
"%PG_BIN%\pg_ctl.exe" -D "%PG_DATA%" stop -m fast

:done
echo Готово.
pause
