import logging
import os
import secrets
from pathlib import Path

logger = logging.getLogger(__name__)

_DEFAULT_CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:8000",
    "http://localhost:8000",
]


def normalize_database_url(url: str) -> str:
    """Привожу ссылку на PostgreSQL к драйверу psycopg (облачные хостинги обычно отдают postgresql://)."""
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://"):]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url[len("postgresql://"):]
    return url


class Settings:
    """Мои настройки проекта — подгружаю их из .env или переменных окружения."""

    def __init__(self) -> None:
        env_path = Path(__file__).resolve().parent.parent / ".env"
        if env_path.exists():
            for raw_line in env_path.read_text(encoding="utf-8").splitlines():
                line = raw_line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, value = line.split("=", 1)
                os.environ.setdefault(key.strip(), value.strip())

        self.DATABASE_URL: str = normalize_database_url(
            os.getenv(
                "DATABASE_URL",
                "postgresql+psycopg://postgres@127.0.0.1:5432/autoselect_db",
            )
        )
        jwt_secret = os.getenv("JWT_SECRET", "").strip()
        if not jwt_secret:
            jwt_secret = secrets.token_urlsafe(32)
            logger.warning(
                "JWT_SECRET не задан в окружении — сгенерирован временный секрет (токены сбросятся при перезапуске)."
            )
        self.JWT_SECRET: str = jwt_secret
        self.JWT_ALGORITHM: str = os.getenv("JWT_ALGORITHM", "HS256")
        self.ACCESS_TOKEN_EXPIRE_MINUTES: int = int(
            os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "1440")
        )
        raw_origins = os.getenv("CORS_ORIGINS", "").strip()
        self.CORS_ORIGINS: list[str] = (
            [o.strip() for o in raw_origins.split(",") if o.strip()]
            if raw_origins
            else list(_DEFAULT_CORS_ORIGINS)
        )


settings = Settings()
