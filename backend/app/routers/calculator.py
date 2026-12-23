from datetime import datetime, timezone
import httpx
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.auth import get_current_admin
from app.database import get_db
from app.models import TariffSetting, User
from app.schemas import CalculatorInput, PriceBreakdown, TariffSettingOut
from app.services.calculator import TurnkeyCalculator

router = APIRouter(prefix="/api/calculator", tags=["Калькулятор стоимости"])


@router.get("/tariffs", response_model=list[TariffSettingOut])
def get_tariffs(db: Session = Depends(get_db)):
    rows = db.query(TariffSetting).order_by(TariffSetting.id.asc()).all()
    return [TariffSettingOut.model_validate(r) for r in rows]


@router.post("/calculate", response_model=PriceBreakdown)
def calculate_turnkey_price(
    payload: CalculatorInput, db: Session = Depends(get_db)
):
    calc = TurnkeyCalculator(db)
    return calc.calculate(payload)


@router.post("/sync-cbr")
def sync_cbr_rates(
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
):
    """Подтягиваю свежие курсы валют с сайта ЦБ РФ (USD, EUR, JPY, KRW, CNY)."""
    try:
        resp = httpx.get("https://www.cbr-xml-daily.ru/daily_json.js", timeout=8.0)
        resp.raise_for_status()
        valutes = resp.json().get("Valute", {})
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Не удалось получить курсы ЦБ РФ: {exc}",
        )

    mapping = {
        "rate_usd": ("USD", 1.0),
        "rate_eur": ("EUR", 1.0),
        "rate_jpy_100": ("JPY", 100.0),
        "rate_krw_1000": ("KRW", 1000.0),
        "rate_cny": ("CNY", 1.0),
    }

    updated: dict[str, float] = {}
    for key, (code, target_nominal) in mapping.items():
        if code in valutes:
            v = valutes[code]
            per_one = float(v["Value"]) / float(v["Nominal"])
            new_val = round(per_one * target_nominal, 2)
            row = db.query(TariffSetting).filter(TariffSetting.key == key).first()
            if row:
                row.value = new_val
                row.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
                updated[key] = new_val

    db.commit()
    return {"message": "Курсы валют ЦБ РФ успешно обновлены", "updated": updated}
