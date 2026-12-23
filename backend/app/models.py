from datetime import datetime, timezone


def _utcnow() -> datetime:
    """Беру текущее время в UTC без таймзоны, чтобы нормально писалось в TIMESTAMP."""
    return datetime.now(timezone.utc).replace(tzinfo=None)
from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class User(Base):
    """Таблица пользователей — обычные клиенты и админ."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(120), unique=True, index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    phone: Mapped[str] = mapped_column(String(40), default="", nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(20), default="user", nullable=False)  # user | admin
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow)

    favorites: Mapped[list["Favorite"]] = relationship(
        "Favorite", back_populates="user", cascade="all, delete-orphan"
    )
    calculations: Mapped[list["SavedCalculation"]] = relationship(
        "SavedCalculation", back_populates="user", cascade="all, delete-orphan"
    )
    requests: Mapped[list["SelectionRequest"]] = relationship(
        "SelectionRequest", back_populates="user", cascade="all, delete-orphan"
    )


class Car(Base):
    """Таблица машин в каталоге (у меня 5 рынков: США, Япония, Корея, Китай, РФ)."""

    __tablename__ = "cars"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    slug: Mapped[str] = mapped_column(String(160), unique=True, index=True, nullable=False)
    brand: Mapped[str] = mapped_column(String(60), index=True, nullable=False)
    model: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    generation: Mapped[str] = mapped_column(String(80), default="", nullable=False)
    year: Mapped[int] = mapped_column(Integer, index=True, nullable=False)

    # Откуда машина: USA, Japan, Korea, China или Russia
    country: Mapped[str] = mapped_column(String(30), index=True, nullable=False)
    source_platform: Mapped[str] = mapped_column(String(80), default="", nullable=False)

    # Цена на аукционе / площадке
    price_original: Mapped[float] = mapped_column(Float, nullable=False)
    currency: Mapped[str] = mapped_column(String(10), nullable=False)  # USD | JPY | KRW | CNY | RUB

    # Основные характеристики
    mileage_km: Mapped[int] = mapped_column(Integer, index=True, nullable=False)
    engine_type: Mapped[str] = mapped_column(String(30), index=True, nullable=False)  # Бензин | Дизель | Гибрид | Электро
    engine_volume_cc: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    power_hp: Mapped[int] = mapped_column(Integer, nullable=False)
    transmission: Mapped[str] = mapped_column(String(30), nullable=False)  # АКПП | Вариатор | Робот | МКПП | Редуктор
    drive_type: Mapped[str] = mapped_column(String(30), nullable=False)  # Передний | Задний | Полный
    body_type: Mapped[str] = mapped_column(String(40), index=True, nullable=False)  # Седан | Кроссовер | Хэтчбек | Минивэн | Универсал
    steering_wheel: Mapped[str] = mapped_column(String(20), default="Левый", nullable=False)  # Левый | Правый
    color: Mapped[str] = mapped_column(String(40), default="Белый", nullable=False)

    # Состояние, примерный ремонт (для США) и срок доставки
    condition_note: Mapped[str] = mapped_column(String(160), default="Без ДТП, заводской окрас", nullable=False)
    auction_grade: Mapped[str] = mapped_column(String(40), default="", nullable=False)
    estimated_repair_rub: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    delivery_days: Mapped[int] = mapped_column(Integer, default=30, nullable=False)

    image_url: Mapped[str] = mapped_column(String(500), default="", nullable=False)
    gallery: Mapped[list[dict[str, str]]] = mapped_column(JSON, default=list, nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    is_available: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow)

    favorites: Mapped[list["Favorite"]] = relationship(
        "Favorite", back_populates="car", cascade="all, delete-orphan"
    )


class TariffSetting(Base):
    """Справочник тарифов для калькулятора (курсы, доставка, утильсбор, комиссия)."""

    __tablename__ = "tariff_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    key: Mapped[str] = mapped_column(String(60), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(140), nullable=False)
    value: Mapped[float] = mapped_column(Float, nullable=False)
    unit: Mapped[str] = mapped_column(String(30), default="₽", nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow)


class Favorite(Base):
    """Избранные машины, которые пользователь сохранил себе."""

    __tablename__ = "favorites"
    __table_args__ = (UniqueConstraint("user_id", "car_id", name="uq_user_car_fav"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    car_id: Mapped[int] = mapped_column(Integer, ForeignKey("cars.id", ondelete="CASCADE"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow)

    user: Mapped["User"] = relationship("User", back_populates="favorites")
    car: Mapped["Car"] = relationship("Car", back_populates="favorites")


class SavedCalculation(Base):
    """Сохранённые расчёты цены — показываю их в личном кабинете."""

    __tablename__ = "saved_calculations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    country: Mapped[str] = mapped_column(String(30), nullable=False)
    currency: Mapped[str] = mapped_column(String(10), nullable=False)
    price_original: Mapped[float] = mapped_column(Float, nullable=False)
    year: Mapped[int] = mapped_column(Integer, nullable=False)
    engine_type: Mapped[str] = mapped_column(String(30), nullable=False)
    engine_volume_cc: Mapped[int] = mapped_column(Integer, nullable=False)
    power_hp: Mapped[int] = mapped_column(Integer, nullable=False)
    repair_estimate_rub: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)

    car_price_rub: Mapped[float] = mapped_column(Float, nullable=False)
    customs_duty_rub: Mapped[float] = mapped_column(Float, nullable=False)
    util_fee_rub: Mapped[float] = mapped_column(Float, nullable=False)
    logistics_rub: Mapped[float] = mapped_column(Float, nullable=False)
    docs_and_commission_rub: Mapped[float] = mapped_column(Float, nullable=False)
    total_price_rub: Mapped[float] = mapped_column(Float, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow)

    user: Mapped["User"] = relationship("User", back_populates="calculations")


class SelectionRequest(Base):
    """Заявки от клиентов на привоз авто или осмотр по РФ."""

    __tablename__ = "selection_requests"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    car_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("cars.id", ondelete="SET NULL"), nullable=True
    )
    request_type: Mapped[str] = mapped_column(String(30), default="import", nullable=False)  # import | inspection_rf
    contact_name: Mapped[str] = mapped_column(String(120), nullable=False)
    contact_phone: Mapped[str] = mapped_column(String(50), nullable=False)
    city_rf: Mapped[str] = mapped_column(String(80), default="Белгород", nullable=False)
    target_car_text: Mapped[str] = mapped_column(String(200), default="", nullable=False)
    budget_rub: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    requirements_summary: Mapped[str] = mapped_column(Text, default="", nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="new", nullable=False)  # new | in_progress | completed | rejected
    manager_comment: Mapped[str] = mapped_column(Text, default="", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow)

    user: Mapped["User | None"] = relationship("User", back_populates="requests")
