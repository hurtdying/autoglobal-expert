# ВИС «АвтоГлобал Эксперт»

Веб-ориентированная информационная система подбора автомобиля на основе пользовательских требований и расчёта стоимости импорта «под ключ» (курсовая работа).

## Подсистемы

1. **Каталог автомобилей** по 5 рынкам (Япония, Корея, Китай, США, РФ) — 19 автомобилей с локальными фотогалереями.
2. **Двухрежимный скоринговый подбор** (0–100%) по параметрам и приоритетам пользователя.
3. **Таможенно-логистический калькулятор «под ключ»** — актуальные курсы ЦБ РФ и расчёт утильсбора с учётом порога 160 л.с.
4. **Личный кабинет клиента** — избранное, сохранённые сметы и заявки.
5. **Панель менеджера / администратора** — управление каталогом, тарифами и заявками.

## Стек

- **Backend:** Python 3.11+, FastAPI, SQLAlchemy ORM, Pydantic, JWT, PostgreSQL 15+
- **Frontend:** React 18, TypeScript, Vite, Bootstrap 5, Axios, React Router

## Структура

- `backend/` — API на FastAPI, модели БД, сервисы (`calculator.py`, `matcher.py`), сидинг, тесты
- `frontend/` — SPA на React + Vite, локальные фотографии автомобилей (`frontend/public/car-photos/`)
- `start_site.bat` — запуск собранной версии (`http://127.0.0.1:8000`)
- `start_dev.bat` — запуск в режиме разработки (FastAPI `:8000` + Vite `:5173`)
- `stop_site.bat` — остановка локального PostgreSQL

## Быстрый запуск

1. Создайте базу данных PostgreSQL с именем `autoselect_db`.
2. Скопируйте `backend/.env.example` в `backend/.env` и укажите `DATABASE_URL` и `JWT_SECRET`.
3. Установите зависимости бэкенда:
   ```powershell
   cd backend
   python -m venv .venv
   .venv\Scripts\pip install -r requirements.txt
   ```
4. Установите зависимости и соберите фронтенд:
   ```powershell
   cd frontend
   npm install
   npm run build
   ```
5. Запустите `start_site.bat` (приложение откроется на `http://127.0.0.1:8000`, Swagger API — на `http://127.0.0.1:8000/docs`).
   Для разработки используйте `start_dev.bat` (FastAPI на `:8000`, Vite на `:5173`).

## Демо-аккаунты

Создаются автоматически при первом запуске (`backend/app/seed.py`):

- Клиент: `student@autoselect.ru` / `user123`
- Администратор: `admin@autoselect.ru` / `admin123`

## Тесты

Из каталога `backend/`:

```powershell
.venv\Scripts\pytest
```
