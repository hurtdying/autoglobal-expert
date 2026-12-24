import sys
import unittest
from datetime import datetime
from pathlib import Path

from fastapi import HTTPException
from pydantic import ValidationError

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.config import normalize_database_url  # noqa: E402
from app.main import FRONTEND_DIST, serve_react_spa  # noqa: E402
from app.models import Car, SelectionRequest, TariffSetting, User  # noqa: E402
from app.routers.admin import admin_delete_request, admin_update_car  # noqa: E402
from app.routers.cabinet import delete_my_request, update_my_request  # noqa: E402
from app.schemas import (  # noqa: E402
    CalculatorInput,
    CarBase,
    CarOut,
    PriceBreakdown,
    SelectionInput,
    SelectionRequestCreate,
    SelectionRequestStatusUpdate,
    SelectionRequestUpdate,
    TariffSettingUpdate,
    UserCreate,
)
from app.services.calculator import DEFAULT_TARIFFS, TurnkeyCalculator  # noqa: E402
from app.services.matcher import UserRequirementsMatcher  # noqa: E402


class _EmptyQuery:
    def all(self):
        return []


class _FakeDB:
    def query(self, _model):
        return _EmptyQuery()


def _make_car(
    *,
    car_id: int,
    brand: str,
    model: str,
    year: int = 2022,
    country: str = "Korea",
    body_type: str = "Кроссовер",
    drive_type: str = "Полный",
    steering_wheel: str = "Левый",
    engine_type: str = "Бензин",
    power_hp: int = 150,
    mileage_km: int = 30000,
    delivery_days: int = 35,
    turnkey_price_rub: float = 2_500_000.0,
) -> CarOut:
    bd = PriceBreakdown(
        car_price_rub=turnkey_price_rub,
        customs_duty_rub=0,
        util_fee_rub=0,
        logistics_rub=0,
        docs_and_commission_rub=0,
        repair_estimate_rub=0,
        total_price_rub=turnkey_price_rub,
        currency_rate_used=1.0,
        util_note="",
    )
    return CarOut(
        id=car_id,
        slug=f"{brand.lower()}-{model.lower()}-{car_id}",
        brand=brand,
        model=model,
        year=year,
        country=country,
        price_original=turnkey_price_rub,
        currency="RUB",
        mileage_km=mileage_km,
        engine_type=engine_type,
        engine_volume_cc=1600,
        power_hp=power_hp,
        transmission="АКПП",
        drive_type=drive_type,
        body_type=body_type,
        steering_wheel=steering_wheel,
        delivery_days=delivery_days,
        turnkey_price_rub=turnkey_price_rub,
        price_breakdown=bd,
        created_at=datetime(2026, 1, 1),
    )


class TestTurnkeyCalculator(unittest.TestCase):
    def setUp(self):
        self.calc = TurnkeyCalculator(_FakeDB())
        self.cur_year = datetime.now().year

    def test_russia_car_has_no_customs_or_freight(self):
        bd = self.calc.calculate(
            CalculatorInput(
                country="Russia",
                currency="RUB",
                price_original=2_000_000,
                year=self.cur_year - 3,
                engine_type="Бензин",
                engine_volume_cc=2000,
                power_hp=150,
            )
        )
        self.assertEqual(bd.customs_duty_rub, 0.0)
        self.assertEqual(bd.util_fee_rub, 0.0)
        self.assertEqual(bd.logistics_rub, 0.0)
        self.assertEqual(bd.docs_and_commission_rub, DEFAULT_TARIFFS["rf_inspection_fee_rub"][1])
        self.assertEqual(bd.total_price_rub, 2_000_000 + bd.docs_and_commission_rub)

    def test_electric_car_duty_is_15_percent(self):
        bd = self.calc.calculate(
            CalculatorInput(
                country="China",
                currency="CNY",
                price_original=100_000,
                year=self.cur_year - 2,
                engine_type="Электро",
                engine_volume_cc=0,
                power_hp=150,
            )
        )
        expected_car = round(100_000 * DEFAULT_TARIFFS["rate_cny"][1])
        self.assertEqual(bd.car_price_rub, expected_car)
        self.assertEqual(bd.customs_duty_rub, round(expected_car * 0.15))

    def test_age_duty_brackets(self):
        eur = DEFAULT_TARIFFS["rate_eur"][1]
        # Машина младше 3 лет: беру максимум из 48% и 3.5 евро за см3
        bd_new = self.calc.calculate(
            CalculatorInput(
                country="Korea",
                currency="RUB",
                price_original=1_000_000,
                year=self.cur_year - 2,
                engine_type="Бензин",
                engine_volume_cc=1500,
                power_hp=150,
            )
        )
        self.assertEqual(bd_new.customs_duty_rub, round(max(1_000_000 * 0.48, 1500 * 3.5 * eur)))

        # От 3 до 5 лет включительно: 1.7 евро за см3 для 1500 кубиков
        bd_mid = self.calc.calculate(
            CalculatorInput(
                country="Korea",
                currency="RUB",
                price_original=1_000_000,
                year=self.cur_year - 4,
                engine_type="Бензин",
                engine_volume_cc=1500,
                power_hp=150,
            )
        )
        self.assertEqual(bd_mid.customs_duty_rub, round(1500 * 1.7 * eur))

        # Старше 5 лет: 3.2 евро за см3 для 1500 кубиков
        bd_old = self.calc.calculate(
            CalculatorInput(
                country="Korea",
                currency="RUB",
                price_original=1_000_000,
                year=self.cur_year - 6,
                engine_type="Бензин",
                engine_volume_cc=1500,
                power_hp=150,
            )
        )
        self.assertEqual(bd_old.customs_duty_rub, round(1500 * 3.2 * eur))

    def test_util_fee_160_hp_threshold(self):
        bd_160 = self.calc.calculate(
            CalculatorInput(
                country="Korea",
                currency="RUB",
                price_original=2_000_000,
                year=self.cur_year - 4,
                power_hp=160,
            )
        )
        bd_161 = self.calc.calculate(
            CalculatorInput(
                country="Korea",
                currency="RUB",
                price_original=2_000_000,
                year=self.cur_year - 4,
                power_hp=161,
            )
        )
        self.assertEqual(bd_160.util_fee_rub, DEFAULT_TARIFFS["util_under_160_used"][1])
        self.assertEqual(bd_161.util_fee_rub, DEFAULT_TARIFFS["util_over_160"][1])

    def test_invalid_currency_and_negative_amount_raise(self):
        with self.assertRaises(ValueError):
            self.calc.convert_to_rub(1000, "EUR")
        with self.assertRaises(ValueError):
            self.calc.convert_to_rub(-1, "USD")


class TestMatcher(unittest.TestCase):
    def setUp(self):
        self.matcher = UserRequirementsMatcher()

    def test_rhd_and_budget_cutoff(self):
        cars = [
            _make_car(car_id=1, brand="Toyota", model="Corolla", steering_wheel="Правый", turnkey_price_rub=1_800_000),
            _make_car(car_id=2, brand="Kia", model="Sportage", steering_wheel="Левый", turnkey_price_rub=2_400_000),
            _make_car(car_id=3, brand="BMW", model="X5", steering_wheel="Левый", turnkey_price_rub=3_500_000),
        ]
        params = SelectionInput(budget_rub=2_500_000, allow_right_hand=False)
        ranked = self.matcher.rank_cars(cars, params)
        self.assertEqual([r.car.id for r in ranked], [2])

    def test_porsche_cabriolet_does_not_get_crossover_clearance_reason(self):
        porsche = _make_car(
            car_id=1,
            brand="Porsche",
            model="911",
            body_type="Кабриолет",
            drive_type="Полный",
            power_hp=650,
            turnkey_price_rub=25_000_000,
        )
        suv = _make_car(
            car_id=2,
            brand="Hyundai",
            model="Santa Fe",
            body_type="Кроссовер",
            drive_type="Полный",
            power_hp=280,
            turnkey_price_rub=4_000_000,
        )
        params = SelectionInput(mode="wizard", scenario="crossover", budget_rub=30_000_000)
        ranked = {r.car.id: r for r in self.matcher.rank_cars([porsche, suv], params)}
        self.assertFalse(any("клиренс" in reason for reason in ranked[1].reasons))
        self.assertTrue(any("клиренс" in reason for reason in ranked[2].reasons))

    def test_weights_mode_ignores_scenario_bonus(self):
        sedan = _make_car(
            car_id=1,
            brand="Kia",
            model="K5",
            body_type="Седан",
            drive_type="Передний",
            power_hp=160,
            turnkey_price_rub=2_400_000,
        )
        p_city = SelectionInput(mode="weights", scenario="city", budget_rub=3_000_000, w_price=1, w_year=1, w_mileage=1, w_power=5, w_delivery=1)
        p_eco = SelectionInput(mode="weights", scenario="eco", budget_rub=3_000_000, w_price=1, w_year=1, w_mileage=1, w_power=5, w_delivery=1)
        r_city = self.matcher.rank_cars([sedan], p_city)[0]
        r_eco = self.matcher.rank_cars([sedan], p_eco)[0]
        self.assertEqual(r_city.match_percent, r_eco.match_percent)
        self.assertEqual(r_city.reasons, r_eco.reasons)


class TestSchemasAndSpaSecurity(unittest.TestCase):
    def test_schema_validation_rejects_bad_inputs(self):
        with self.assertRaises(ValidationError):
            CalculatorInput(price_original=-100)
        with self.assertRaises(ValidationError):
            CalculatorInput(price_original=0)
        with self.assertRaises(ValidationError):
            CalculatorInput(year=2030)
        with self.assertRaises(ValidationError):
            SelectionRequestStatusUpdate(status="unknown")
        with self.assertRaises(ValidationError):
            TariffSettingUpdate(value=0)
        with self.assertRaises(ValidationError):
            UserCreate(email="not-an-email", full_name="Test", password="secret1")
        with self.assertRaises(ValidationError):
            SelectionRequestCreate(contact_name="   ", contact_phone="+79001112233")

    def test_phone_email_password_and_numeric_limits(self):
        # Телефон: валидные форматы и пустой при регистрации
        u_ok = UserCreate(
            email="user.one@sub.example.ru",
            full_name="Иван",
            phone="+7 (900) 111-22-33",
            password="user123",
        )
        self.assertEqual(u_ok.phone, "+7 (900) 111-22-33")
        self.assertEqual(
            UserCreate(email="a@b.ru", full_name="Иван", phone="", password="user123").phone, ""
        )
        req_ok = SelectionRequestCreate(contact_name="Иван", contact_phone="89001112233")
        self.assertEqual(req_ok.contact_phone, "89001112233")
        self.assertEqual(
            SelectionRequestCreate(contact_name="Иван", contact_phone="+7 (472) 211-22-33").contact_phone,
            "+7 (472) 211-22-33",
        )

        for bad_phone in ("123213123123123", "+7 (123) 213-12-31", "12345", "+7abc1234567", ""):
            with self.assertRaises(ValidationError):
                SelectionRequestCreate(contact_name="Иван", contact_phone=bad_phone)
        with self.assertRaises(ValidationError):
            UserCreate(email="a@b.ru", full_name="Иван", phone="123213123123123", password="user123")
        with self.assertRaises(ValidationError):
            SelectionRequestUpdate(contact_phone="123456789")

        # Email: пробелы, двойная точка и цифровой TLD
        for bad_email in ("a b@example.ru", "a..b@example.ru", "a@example.123"):
            with self.assertRaises(ValidationError):
                UserCreate(email=bad_email, full_name="Иван", password="user123")

        # Пароль: <6, только буквы, только цифры, пробел, >64
        for bad_pwd in ("ab123", "abcdef", "123456", "abc 123", "a1" * 33):
            with self.assertRaises(ValidationError):
                UserCreate(email="a@b.ru", full_name="Иван", password=bad_pwd)

        # Верхние границы цены, бюджета, ремонта и пробега
        self.assertEqual(
            CalculatorInput(country="Korea", currency="KRW", price_original=219_900_000).price_original,
            219_900_000,
        )
        with self.assertRaises(ValidationError):
            CalculatorInput(country="USA", currency="USD", price_original=2_000_001)
        with self.assertRaises(ValidationError):
            CalculatorInput(country="Korea", currency="KRW", price_original=1_000_000_001)
        with self.assertRaises(ValidationError):
            CalculatorInput(repair_estimate_rub=50_000_001)
        with self.assertRaises(ValidationError):
            SelectionInput(budget_rub=500_000_001)
        with self.assertRaises(ValidationError):
            SelectionRequestCreate(contact_name="Иван", contact_phone="+79001112233", budget_rub=500_000_001)
        with self.assertRaises(ValidationError):
            CarBase(
                brand="Kia",
                model="K5",
                year=2022,
                country="Korea",
                price_original=20_000_000,
                currency="KRW",
                mileage_km=2_000_001,
                engine_type="Бензин",
                power_hp=150,
                transmission="АКПП",
                drive_type="Передний",
                body_type="Седан",
            )

    def test_normalize_database_url(self):
        self.assertEqual(
            normalize_database_url("postgres://u:p@host/db"),
            "postgresql+psycopg://u:p@host/db",
        )
        self.assertEqual(
            normalize_database_url("postgresql://u:p@host/db"),
            "postgresql+psycopg://u:p@host/db",
        )
        self.assertEqual(
            normalize_database_url("postgresql+psycopg://u:p@host/db"),
            "postgresql+psycopg://u:p@host/db",
        )

    @unittest.skipUnless((FRONTEND_DIST / "index.html").exists(), "frontend/dist not built")
    def test_spa_blocks_path_traversal_and_unknown_api(self):
        resp = serve_react_spa("../../backend/.env")
        self.assertEqual(Path(resp.path).resolve(), (FRONTEND_DIST / "index.html").resolve())
        with self.assertRaises(HTTPException) as ctx:
            serve_react_spa("api/does-not-exist")
        self.assertEqual(ctx.exception.status_code, 404)


class _CarFakeQuery:
    def __init__(self, car):
        self._car = car

    def filter(self, *_args, **_kwargs):
        return self

    def first(self):
        return self._car

    def all(self):
        return []


class _CarFakeDB:
    def __init__(self, car):
        self.car = car
        self.committed = False
        self.refreshed = False

    def query(self, model):
        if model is TariffSetting:
            return _EmptyQuery()
        return _CarFakeQuery(self.car)

    def commit(self):
        self.committed = True

    def refresh(self, _obj):
        self.refreshed = True


class TestAdminUpdateCar(unittest.TestCase):
    def _make_orm_car(self) -> Car:
        return Car(
            id=7,
            slug="kia-sportage-2022-korea",
            brand="Kia",
            model="Sportage",
            generation="NQ5 Signature",
            year=2022,
            country="Korea",
            source_platform="Encar",
            price_original=25_000_000,
            currency="KRW",
            mileage_km=31_000,
            engine_type="Бензин",
            engine_volume_cc=1600,
            power_hp=150,
            transmission="Робот",
            drive_type="Передний",
            body_type="Кроссовер",
            steering_wheel="Левый",
            color="Серый",
            condition_note="Без ДТП",
            auction_grade="Encar Диагностика",
            estimated_repair_rub=0,
            delivery_days=38,
            image_url="/car-photos/kia-sportage-2022-korea/01.jpg",
            gallery=[{"url": "/car-photos/kia-sportage-2022-korea/01.jpg", "label": "Вид спереди", "angle": "front"}],
            description="Исходное описание",
            is_available=True,
            created_at=datetime(2026, 1, 1),
        )

    def test_update_preserves_slug_and_gallery_and_recalculates_price(self):
        car = self._make_orm_car()
        old_turnkey = TurnkeyCalculator(_FakeDB()).to_car_out(car).turnkey_price_rub
        db = _CarFakeDB(car)
        payload = CarBase(
            brand="Kia",
            model="Sportage",
            generation="NQ5 Prestige",
            year=2022,
            country="Korea",
            source_platform="Encar",
            price_original=27_000_000,
            currency="KRW",
            mileage_km=35_000,
            engine_type="Бензин",
            engine_volume_cc=1600,
            power_hp=180,
            transmission="Робот",
            drive_type="Полный",
            body_type="Кроссовер",
            steering_wheel="Левый",
            color="Чёрный",
            condition_note="Окрашено крыло",
            auction_grade="Encar",
            estimated_repair_rub=50_000,
            delivery_days=40,
            image_url="/car-photos/kia-sportage-2022-korea/01.jpg",
            description="Обновлённое описание",
            is_available=False,
        )

        out = admin_update_car(car_id=7, payload=payload, db=db, _admin=None)

        self.assertTrue(db.committed)
        self.assertTrue(db.refreshed)
        self.assertEqual(car.slug, "kia-sportage-2022-korea")
        self.assertEqual(len(car.gallery), 1)
        self.assertEqual(out.price_original, 27_000_000)
        self.assertEqual(out.power_hp, 180)
        self.assertEqual(out.color, "Чёрный")
        self.assertEqual(out.estimated_repair_rub, 50_000)
        self.assertFalse(out.is_available)
        self.assertGreater(out.turnkey_price_rub, old_turnkey)

    def test_update_missing_car_raises_404(self):
        db = _CarFakeDB(None)
        payload = CarBase(
            brand="Kia",
            model="K5",
            year=2021,
            country="Korea",
            price_original=20_000_000,
            currency="KRW",
            mileage_km=40_000,
            engine_type="Бензин",
            engine_volume_cc=2000,
            power_hp=160,
            transmission="АКПП",
            drive_type="Передний",
            body_type="Седан",
        )
        with self.assertRaises(HTTPException) as ctx:
            admin_update_car(car_id=999, payload=payload, db=db, _admin=None)
        self.assertEqual(ctx.exception.status_code, 404)


class _RequestFakeDB:
    def __init__(self, req):
        self.req = req
        self.deleted = None
        self.committed = False
        self.refreshed = False

    def query(self, _model):
        return _CarFakeQuery(self.req)

    def delete(self, obj):
        self.deleted = obj

    def commit(self):
        self.committed = True

    def refresh(self, _obj):
        self.refreshed = True


class TestCabinetRequests(unittest.TestCase):
    def _make_user(self) -> User:
        return User(
            id=5,
            email="student@autoselect.ru",
            full_name="Тестовый Клиент",
            phone="+7 (900) 000-00-00",
            password_hash="hash",
            role="user",
            created_at=datetime(2026, 1, 1),
        )

    def _make_request(self, status: str = "new") -> SelectionRequest:
        return SelectionRequest(
            id=12,
            user_id=5,
            car_id=None,
            request_type="import",
            contact_name="Тестовый Клиент",
            contact_phone="+7 (900) 000-00-00",
            city_rf="Белгород",
            target_car_text="Kia Sportage",
            budget_rub=2_500_000,
            requirements_summary="До 50 тыс. км",
            status=status,
            manager_comment="",
            created_at=datetime(2026, 1, 2),
        )

    def test_update_new_request_succeeds(self):
        req = self._make_request(status="new")
        db = _RequestFakeDB(req)
        payload = SelectionRequestUpdate(
            request_type="inspection_rf",
            contact_phone="+7 (900) 111-22-33",
            city_rf="Воронеж",
            target_car_text="Toyota Camry",
            budget_rub=3_000_000,
            requirements_summary="Полный привод, не старше 2021",
        )

        out = update_my_request(req_id=12, payload=payload, current_user=self._make_user(), db=db)

        self.assertTrue(db.committed)
        self.assertTrue(db.refreshed)
        self.assertEqual(out.request_type, "inspection_rf")
        self.assertEqual(out.contact_phone, "+7 (900) 111-22-33")
        self.assertEqual(out.city_rf, "Воронеж")
        self.assertEqual(out.target_car_text, "Toyota Camry")
        self.assertEqual(out.budget_rub, 3_000_000)

    def test_update_in_progress_request_raises_400(self):
        req = self._make_request(status="in_progress")
        db = _RequestFakeDB(req)
        payload = SelectionRequestUpdate(
            contact_phone="+7 (900) 111-22-33",
            target_car_text="Mazda CX-5",
        )
        with self.assertRaises(HTTPException) as ctx:
            update_my_request(req_id=12, payload=payload, current_user=self._make_user(), db=db)
        self.assertEqual(ctx.exception.status_code, 400)
        self.assertFalse(db.committed)

    def test_delete_new_request_succeeds(self):
        req = self._make_request(status="new")
        db = _RequestFakeDB(req)

        res = delete_my_request(req_id=12, current_user=self._make_user(), db=db)

        self.assertEqual(res, {"deleted": True, "id": 12})
        self.assertIs(db.deleted, req)
        self.assertTrue(db.committed)

    def test_delete_non_new_or_missing_request_raises(self):
        in_progress_db = _RequestFakeDB(self._make_request(status="in_progress"))
        with self.assertRaises(HTTPException) as ctx:
            delete_my_request(req_id=12, current_user=self._make_user(), db=in_progress_db)
        self.assertEqual(ctx.exception.status_code, 400)
        self.assertFalse(in_progress_db.committed)

        missing_db = _RequestFakeDB(None)
        with self.assertRaises(HTTPException) as ctx_missing:
            delete_my_request(req_id=999, current_user=self._make_user(), db=missing_db)
        self.assertEqual(ctx_missing.exception.status_code, 404)

    def test_admin_delete_request_succeeds(self):
        req = self._make_request(status="in_progress")
        db = _RequestFakeDB(req)

        res = admin_delete_request(req_id=12, db=db, _admin=None)

        self.assertEqual(res, {"deleted": True, "id": 12})
        self.assertIs(db.deleted, req)
        self.assertTrue(db.committed)

    def test_admin_delete_missing_request_raises_404(self):
        missing_db = _RequestFakeDB(None)
        with self.assertRaises(HTTPException) as ctx:
            admin_delete_request(req_id=999, db=missing_db, _admin=None)
        self.assertEqual(ctx.exception.status_code, 404)
        self.assertFalse(missing_db.committed)


if __name__ == "__main__":
    unittest.main()
