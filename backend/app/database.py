from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.config import settings

engine = create_engine(
    settings.DATABASE_URL,
    pool_pre_ping=True,
    connect_args={"connect_timeout": 5},
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    """Базовый класс для всех ORM-моделей базы данных."""
    pass


def get_db():
    """Зависимость FastAPI для получения сессии БД на время HTTP-запроса."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
