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
    """Базовый класс, от которого наследую все таблицы БД."""
    pass


def get_db():
    """Открываю сессию к базе на время запроса и потом обязательно закрываю."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
