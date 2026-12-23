from datetime import datetime
from sqlalchemy.orm import Session

from app.models import Car, TariffSetting
from app.schemas import CalculatorInput, CarOut, CarPhotoItem, PriceBreakdown


DEFAULT_TARIFFS: dict[str, tuple[str, float, str]] = {
    "rate_usd": ("Курс доллара США (1 USD)", 96.5, "₽"),
    "rate_eur": ("Курс евро для расчёта пошлин (1 EUR)", 103.0, "₽"),
    "rate_jpy_100": ("Курс японской иены (за 100 JPY)", 63.5, "₽"),
    "rate_krw_1000": ("Курс корейской воны (за 1000 KRW)", 69.0, "₽"),
    "rate_cny": ("Курс китайского юаня (1 CNY)", 13.4, "₽"),
    "freight_usa_rub": ("Фрахт и логистика из США до РФ", 320000.0, "₽"),
    "freight_japan_rub": ("Фрахт и доставка из Японии до РФ", 165000.0, "₽"),
    "freight_korea_rub": ("Фрахт и доставка из Южной Кореи до РФ", 175000.0, "₽"),
    "freight_china_rub": ("Логистика и доставка из Китая до РФ", 185000.0, "₽"),
    "sbkts_epts_rub": ("Оформление СБКТС, ЭПТС и услуги брокера", 75000.0, "₽"),
    "company_commission_rub": ("Комиссия компании за подбор и сопровождение", 60000.0, "₽"),
    "rf_inspection_fee_rub": ("Выездной подбор и полная диагностика в РФ", 35000.0, "₽"),
    "util_under_160_new": ("Льготный утильсбор (до 3 лет, до 160 л.с.)", 3400.0, "₽"),
    "util_under_160_used": ("Льготный утильсбор (старше 3 лет, до 160 л.с.)", 5200.0, "₽"),
    "util_over_160": ("Повышенный утильсбор (свыше 160 л.с.)", 667400.0, "₽"),
}


class TurnkeyCalculator:
    """
    Класс расчёта полной стоимости автомобиля «под ключ» в РФ.
    Учитывает курсы валют, возрастные коридоры пошлин, порог мощности 160 л.с.
    для утилизационного сбора, доставку, оформление СБКТС/ЭПТС и ремонт.
    """

    def __init__(self, db: Session) -> None:
        rows = db.query(TariffSetting).all()
        self.tariffs: dict[str, float] = {
            key: val for key, (_, val, _) in DEFAULT_TARIFFS.items()
        }
        for row in rows:
            self.tariffs[row.key] = row.value

    def convert_to_rub(self, amount: float, currency: str) -> tuple[float, float]:
        """Переводит стоимость лота в рубли и возвращает (сумма_в_рублях, курс_за_1_ед)."""
        if amount < 0:
            raise ValueError("Стоимость не может быть отрицательной")
        cur = currency.upper()
        if cur == "RUB":
            return round(amount), 1.0
        if cur == "USD":
            rate = self.tariffs["rate_usd"]
            return round(amount * rate), rate
        if cur == "JPY":
            rate = self.tariffs["rate_jpy_100"] / 100.0
            return round(amount * rate), round(rate, 4)
        if cur == "KRW":
            rate = self.tariffs["rate_krw_1000"] / 1000.0
            return round(amount * rate), round(rate, 4)
        if cur == "CNY":
            rate = self.tariffs["rate_cny"]
            return round(amount * rate), rate
        raise ValueError(f"Неподдерживаемая валюта: {currency}")

    def _calc_customs_duty_rub(
        self, car_price_rub: float, age_years: int, engine_type: str, volume_cc: int
    ) -> float:
        """Расчёт таможенной пошлины в зависимости от возраста и объёма двигателя."""
        eur_rate = self.tariffs["rate_eur"]

        # Для электромобилей пошлина составляет 15% от таможенной стоимости
        if engine_type == "Электро":
            return round(car_price_rub * 0.15)

        vol = max(volume_cc, 1000)
        if age_years < 3:
            # Авто младше 3 лет: 48% от стоимости, но не менее 3.5 евро/см3
            by_percent = car_price_rub * 0.48
            by_volume = vol * 3.5 * eur_rate
            return round(max(by_percent, by_volume))

        if 3 <= age_years <= 5:
            # Проходной возраст 3–5 лет (наиболее выгодная ставка за см3)
            if vol <= 1000:
                eur_per_cc = 1.5
            elif vol <= 1500:
                eur_per_cc = 1.7
            elif vol <= 1800:
                eur_per_cc = 2.5
            elif vol <= 2300:
                eur_per_cc = 2.7
            elif vol <= 3000:
                eur_per_cc = 3.0
            else:
                eur_per_cc = 3.6
            return round(vol * eur_per_cc * eur_rate)

        # Авто старше 5 лет
        if vol <= 1000:
            eur_per_cc = 3.0
        elif vol <= 1500:
            eur_per_cc = 3.2
        elif vol <= 1800:
            eur_per_cc = 3.5
        elif vol <= 2300:
            eur_per_cc = 4.8
        elif vol <= 3000:
            eur_per_cc = 5.0
        else:
            eur_per_cc = 5.7
        return round(vol * eur_per_cc * eur_rate)

    def calculate(self, data: CalculatorInput) -> PriceBreakdown:
        """Выполняет постатейный расчёт итоговой цены «под ключ»."""
        current_year = datetime.now().year
        age = max(0, current_year - data.year)

        car_price_rub, rate_used = self.convert_to_rub(data.price_original, data.currency)

        # Если автомобиль уже находится на внутреннем рынке РФ
        if data.country == "Russia":
            docs_fee = round(self.tariffs["rf_inspection_fee_rub"])
            repair_rub = round(max(0.0, data.repair_estimate_rub))
            total = car_price_rub + docs_fee + repair_rub
            return PriceBreakdown(
                car_price_rub=car_price_rub,
                customs_duty_rub=0.0,
                util_fee_rub=0.0,
                logistics_rub=0.0,
                docs_and_commission_rub=docs_fee,
                repair_estimate_rub=repair_rub,
                total_price_rub=total,
                currency_rate_used=rate_used,
                util_note="Автомобиль уже растаможен в РФ (включён выездной подбор и проверка)",
            )

        customs_duty_rub = self._calc_customs_duty_rub(
            car_price_rub=car_price_rub,
            age_years=age,
            engine_type=data.engine_type,
            volume_cc=data.engine_volume_cc,
        )

        # Проверка порога мощности 160 л.с. для утилизационного сбора
        if data.power_hp <= 160:
            if age < 3:
                util_fee_rub = round(self.tariffs["util_under_160_new"])
            else:
                util_fee_rub = round(self.tariffs["util_under_160_used"])
            util_note = f"Льготный утильсбор (мощность {data.power_hp} л.с. <= 160 л.с.)"
        else:
            util_fee_rub = round(self.tariffs["util_over_160"])
            util_note = f"Повышенный утильсбор (мощность {data.power_hp} л.с. > 160 л.с.)"

        freight_map = {
            "USA": self.tariffs["freight_usa_rub"],
            "Japan": self.tariffs["freight_japan_rub"],
            "Korea": self.tariffs["freight_korea_rub"],
            "China": self.tariffs["freight_china_rub"],
        }
        logistics_rub = round(freight_map.get(data.country, 180000.0))
        docs_and_commission_rub = round(
            self.tariffs["sbkts_epts_rub"] + self.tariffs["company_commission_rub"]
        )
        repair_rub = round(max(0.0, data.repair_estimate_rub))

        total_price_rub = (
            car_price_rub
            + customs_duty_rub
            + util_fee_rub
            + logistics_rub
            + docs_and_commission_rub
            + repair_rub
        )

        return PriceBreakdown(
            car_price_rub=car_price_rub,
            customs_duty_rub=customs_duty_rub,
            util_fee_rub=util_fee_rub,
            logistics_rub=logistics_rub,
            docs_and_commission_rub=docs_and_commission_rub,
            repair_estimate_rub=repair_rub,
            total_price_rub=total_price_rub,
            currency_rate_used=rate_used,
            util_note=util_note,
        )

    def to_car_out(self, car: Car) -> CarOut:
        """Обогащает ORM-объект автомобиля расчётом стоимости «под ключ»."""
        breakdown = self.calculate(
            CalculatorInput(
                country=car.country,
                currency=car.currency,
                price_original=car.price_original,
                year=car.year,
                engine_type=car.engine_type,
                engine_volume_cc=car.engine_volume_cc,
                power_hp=car.power_hp,
                repair_estimate_rub=car.estimated_repair_rub,
            )
        )
        raw_gallery = car.gallery if isinstance(car.gallery, list) else []
        gallery_items = [
            CarPhotoItem(**item)
            for item in raw_gallery
            if isinstance(item, dict) and item.get("url")
        ]
        if not gallery_items and car.image_url:
            gallery_items = [
                CarPhotoItem(url=car.image_url, label="Основное фото", angle="front")
            ]

        return CarOut(
            id=car.id,
            slug=car.slug,
            brand=car.brand,
            model=car.model,
            generation=car.generation,
            year=car.year,
            country=car.country,
            source_platform=car.source_platform,
            price_original=car.price_original,
            currency=car.currency,
            mileage_km=car.mileage_km,
            engine_type=car.engine_type,
            engine_volume_cc=car.engine_volume_cc,
            power_hp=car.power_hp,
            transmission=car.transmission,
            drive_type=car.drive_type,
            body_type=car.body_type,
            steering_wheel=car.steering_wheel,
            color=car.color,
            condition_note=car.condition_note,
            auction_grade=car.auction_grade,
            estimated_repair_rub=car.estimated_repair_rub,
            delivery_days=car.delivery_days,
            image_url=car.image_url,
            gallery=gallery_items,
            description=car.description,
            is_available=car.is_available,
            turnkey_price_rub=breakdown.total_price_rub,
            price_breakdown=breakdown,
            created_at=car.created_at,
        )
