from datetime import datetime, timezone
import re
from typing import Literal
from pydantic import BaseModel, Field, field_validator, model_validator

CountryCode = Literal["USA", "Japan", "Korea", "China", "Russia"]
CurrencyCode = Literal["USD", "JPY", "KRW", "CNY", "RUB"]
RequestType = Literal["import", "inspection_rf"]
RequestStatus = Literal["new", "in_progress", "completed", "rejected"]
SelectionMode = Literal["wizard", "weights"]
ScenarioCode = Literal["city", "family", "highway", "crossover", "eco"]

EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")
PHONE_CHARS_RE = re.compile(r"^\+?[\d\s\-()]{10,20}$")
PASSWORD_RE = re.compile(r"^(?=.*[A-Za-zА-Яа-яЁё])(?=.*\d)\S{6,64}$")

MAX_PRICE_BY_CURRENCY: dict[str, int] = {
    "USD": 2_000_000,
    "CNY": 15_000_000,
    "RUB": 200_000_000,
    "JPY": 200_000_000,
    "KRW": 1_000_000_000,
}
MAX_BUDGET_RUB = 500_000_000
MAX_REPAIR_RUB = 50_000_000
MAX_MILEAGE_KM = 2_000_000


def _validate_phone(v: str, *, required: bool) -> str:
    s = v.strip()
    if not s:
        if required:
            raise ValueError("Укажите номер телефона")
        return ""
    if not PHONE_CHARS_RE.match(s):
        raise ValueError(
            "Некорректный формат телефона (допустимы +, цифры, пробелы, дефисы и скобки, до 20 символов)"
        )
    digits = re.sub(r"\D", "", s)
    if not (10 <= len(digits) <= 15):
        raise ValueError("Номер телефона должен содержать от 10 до 15 цифр")
    return s


def _validate_price_for_currency(price: float, currency: str) -> None:
    max_val = MAX_PRICE_BY_CURRENCY.get(currency, 200_000_000)
    if price > max_val:
        raise ValueError(f"Максимальная цена для {currency}: {max_val:,}".replace(",", " "))


# Схемы для пользователей и входа

class UserCreate(BaseModel):
    email: str = Field(min_length=5, max_length=120)
    full_name: str = Field(min_length=1, max_length=120)
    phone: str = Field(default="", max_length=20)
    password: str = Field(min_length=6, max_length=64)

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        s = v.strip().lower()
        if ".." in s or not EMAIL_RE.match(s):
            raise ValueError("Некорректный email")
        return s

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        return _validate_phone(v, required=False)

    @field_validator("password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        if not PASSWORD_RE.match(v):
            raise ValueError(
                "Пароль должен быть от 6 до 64 символов без пробелов и содержать буквы и цифры"
            )
        return v

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, v: str) -> str:
        s = v.strip()
        if not s:
            raise ValueError("Укажите имя и фамилию")
        return s


class UserLogin(BaseModel):
    email: str = Field(min_length=1, max_length=120)
    password: str = Field(min_length=1, max_length=128)


class UserOut(BaseModel):
    id: int
    email: str
    full_name: str
    phone: str
    role: str
    created_at: datetime

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# Схемы для калькулятора «под ключ»

class PriceBreakdown(BaseModel):
    car_price_rub: float
    customs_duty_rub: float
    util_fee_rub: float
    logistics_rub: float
    docs_and_commission_rub: float
    repair_estimate_rub: float
    total_price_rub: float
    currency_rate_used: float
    util_note: str


class CalculatorInput(BaseModel):
    country: CountryCode = "Japan"
    currency: CurrencyCode = "JPY"
    price_original: float = Field(default=2000000, gt=0, le=1_000_000_000)
    year: int = Field(default=2022, ge=1990, le=2027)
    engine_type: str = "Бензин"
    engine_volume_cc: int = Field(default=1500, ge=0, le=12000)
    power_hp: int = Field(default=120, ge=1, le=2500)
    repair_estimate_rub: float = Field(default=0.0, ge=0, le=MAX_REPAIR_RUB)

    @model_validator(mode="after")
    def validate_price_limit(self) -> "CalculatorInput":
        _validate_price_for_currency(self.price_original, self.currency)
        return self


class SavedCalculationCreate(CalculatorInput):
    title: str


class SavedCalculationOut(BaseModel):
    id: int
    title: str
    country: str
    currency: str
    price_original: float
    year: int
    engine_type: str
    engine_volume_cc: int
    power_hp: int
    repair_estimate_rub: float
    car_price_rub: float
    customs_duty_rub: float
    util_fee_rub: float
    logistics_rub: float
    docs_and_commission_rub: float
    total_price_rub: float
    created_at: datetime

    model_config = {"from_attributes": True}


# Схемы для каталога машин

class CarPhotoItem(BaseModel):
    url: str
    label: str = "Фото"
    angle: str = "other"


class CarBase(BaseModel):
    brand: str
    model: str
    generation: str = ""
    year: int = Field(ge=1980, le=2030)
    country: CountryCode
    source_platform: str = ""
    price_original: float = Field(gt=0, le=1_000_000_000)
    currency: CurrencyCode
    mileage_km: int = Field(ge=0, le=MAX_MILEAGE_KM)
    engine_type: str
    engine_volume_cc: int = Field(default=0, ge=0, le=12000)
    power_hp: int = Field(ge=1, le=2500)
    transmission: str
    drive_type: str
    body_type: str
    steering_wheel: str = "Левый"
    color: str = "Белый"
    condition_note: str = "Без ДТП, заводской окрас"
    auction_grade: str = ""
    estimated_repair_rub: float = Field(default=0.0, ge=0, le=MAX_REPAIR_RUB)
    delivery_days: int = Field(default=30, ge=1, le=365)
    image_url: str = ""
    gallery: list[CarPhotoItem] = Field(default_factory=list)
    description: str = ""
    is_available: bool = True

    @model_validator(mode="after")
    def validate_price_limit(self) -> "CarBase":
        _validate_price_for_currency(self.price_original, self.currency)
        return self


class CarCreate(CarBase):
    slug: str | None = None


class CarOut(CarBase):
    id: int
    slug: str
    turnkey_price_rub: float
    price_breakdown: PriceBreakdown
    created_at: datetime

    model_config = {"from_attributes": True}


# Схемы для подбора авто (два режима)

class SelectionInput(BaseModel):
    mode: SelectionMode = "wizard"  # wizard | weights
    scenario: ScenarioCode = "city"  # city | family | highway | crossover | eco
    budget_rub: float = Field(default=2600000, gt=0, le=MAX_BUDGET_RUB)
    allow_right_hand: bool = True
    max_delivery_days: int = Field(default=75, ge=1, le=365)
    min_year: int = Field(default=2019, ge=1980, le=2030)
    countries: list[str] = []
    body_types: list[str] = []
    engine_types: list[str] = []
    w_price: int = Field(default=5, ge=1, le=5)
    w_year: int = Field(default=4, ge=1, le=5)
    w_mileage: int = Field(default=4, ge=1, le=5)
    w_power: int = Field(default=3, ge=1, le=5)
    w_delivery: int = Field(default=3, ge=1, le=5)


class MatchedCarOut(BaseModel):
    car: CarOut
    match_percent: float
    reasons: list[str]


# Схемы для заявок клиентов

class SelectionRequestCreate(BaseModel):
    request_type: RequestType = "import"  # import | inspection_rf
    contact_name: str = Field(min_length=1, max_length=120)
    contact_phone: str = Field(min_length=10, max_length=20)
    city_rf: str = "Белгород"
    car_id: int | None = None
    target_car_text: str = ""
    budget_rub: float = Field(default=0.0, ge=0, le=MAX_BUDGET_RUB)
    requirements_summary: str = ""

    @field_validator("contact_name")
    @classmethod
    def validate_not_blank(cls, v: str) -> str:
        s = v.strip()
        if not s:
            raise ValueError("Поле не должно быть пустым")
        return s

    @field_validator("contact_phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        return _validate_phone(v, required=True)


class SelectionRequestUpdate(BaseModel):
    request_type: RequestType = "import"  # import | inspection_rf
    contact_phone: str = Field(min_length=10, max_length=20)
    city_rf: str = "Белгород"
    target_car_text: str = ""
    budget_rub: float = Field(default=0.0, ge=0, le=MAX_BUDGET_RUB)
    requirements_summary: str = ""

    @field_validator("contact_phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        return _validate_phone(v, required=True)


class SelectionRequestStatusUpdate(BaseModel):
    status: RequestStatus  # new | in_progress | completed | rejected
    manager_comment: str = ""


class SelectionRequestOut(BaseModel):
    id: int
    user_id: int | None
    car_id: int | None
    request_type: str
    contact_name: str
    contact_phone: str
    city_rf: str
    target_car_text: str
    budget_rub: float
    requirements_summary: str
    status: str
    manager_comment: str
    created_at: datetime

    model_config = {"from_attributes": True}


# Схемы для тарифов в админке

class TariffSettingOut(BaseModel):
    id: int
    key: str
    name: str
    value: float
    unit: str
    updated_at: datetime

    model_config = {"from_attributes": True}


class TariffSettingUpdate(BaseModel):
    value: float = Field(gt=0, le=50_000_000)
