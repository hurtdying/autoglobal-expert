from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text

from app.config import settings
from app.database import Base, SessionLocal, engine
from app.routers import admin, auth, cabinet, calculator, cars, selection
from app.seed import seed_initial_data


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """При старте создаёт таблицы PostgreSQL (если их нет) и заполняет начальные данные."""
    Base.metadata.create_all(bind=engine)
    with engine.begin() as conn:
        conn.execute(
            text("ALTER TABLE cars ADD COLUMN IF NOT EXISTS gallery JSON NOT NULL DEFAULT '[]'::json")
        )
    db = SessionLocal()
    try:
        seed_initial_data(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="ВИС «АвтоГлобал Эксперт» — API подбора автомобилей",
    description=(
        "Серверная часть веб-ориентированной информационной системы подбора "
        "автомобиля на основе пользовательских требований."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health", tags=["Система"])
def health_check():
    return {"status": "ok", "service": "AutoGlobal Expert API"}


app.include_router(auth.router)
app.include_router(cars.router)
app.include_router(selection.router)
app.include_router(calculator.router)
app.include_router(cabinet.router)
app.include_router(admin.router)

# Раздача собранного React-приложения (frontend/dist), если сборка выполнена
FRONTEND_DIST = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
if FRONTEND_DIST.exists() and (FRONTEND_DIST / "index.html").exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")
    car_photos_dir = FRONTEND_DIST / "car-photos"
    if car_photos_dir.exists():
        app.mount(
            "/car-photos",
            StaticFiles(directory=str(car_photos_dir)),
            name="car-photos",
        )

    FRONTEND_DIST_RESOLVED = FRONTEND_DIST.resolve()

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_react_spa(full_path: str):
        if full_path == "api" or full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Эндпоинт не найден")
        if full_path:
            candidate = (FRONTEND_DIST_RESOLVED / full_path).resolve()
            if candidate.is_relative_to(FRONTEND_DIST_RESOLVED) and candidate.is_file():
                return FileResponse(str(candidate))
        return FileResponse(str(FRONTEND_DIST_RESOLVED / "index.html"))
