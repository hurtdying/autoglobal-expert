from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user, get_optional_user
from app.database import get_db
from app.models import Car, Favorite, SavedCalculation, SelectionRequest, User
from app.schemas import (
    CalculatorInput,
    CarOut,
    SavedCalculationCreate,
    SavedCalculationOut,
    SelectionRequestCreate,
    SelectionRequestOut,
    SelectionRequestUpdate,
)
from app.services.calculator import TurnkeyCalculator

router = APIRouter(prefix="/api", tags=["Личный кабинет и заявки"])


@router.get("/cabinet/favorite-ids", response_model=list[int])
def get_favorite_ids(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.query(Favorite).filter(Favorite.user_id == current_user.id).all()
    return [r.car_id for r in rows]


@router.get("/cabinet/favorites", response_model=list[CarOut])
def get_favorite_cars(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    favs = (
        db.query(Favorite)
        .options(joinedload(Favorite.car))
        .filter(Favorite.user_id == current_user.id)
        .order_by(Favorite.created_at.desc())
        .all()
    )
    calc = TurnkeyCalculator(db)
    result: list[CarOut] = []
    for fav in favs:
        if fav.car:
            result.append(calc.to_car_out(fav.car))
    return result


@router.post("/cabinet/favorites/{car_id}")
def toggle_favorite(
    car_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    car = db.query(Car).filter(Car.id == car_id).first()
    if not car:
        raise HTTPException(status_code=404, detail="Автомобиль не найден")

    existing = (
        db.query(Favorite)
        .filter(Favorite.user_id == current_user.id, Favorite.car_id == car_id)
        .first()
    )
    if existing:
        db.delete(existing)
        db.commit()
        return {"favorited": False, "car_id": car_id}

    fav = Favorite(user_id=current_user.id, car_id=car_id)
    db.add(fav)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
    return {"favorited": True, "car_id": car_id}


@router.get("/cabinet/calculations", response_model=list[SavedCalculationOut])
def list_saved_calculations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(SavedCalculation)
        .filter(SavedCalculation.user_id == current_user.id)
        .order_by(SavedCalculation.created_at.desc())
        .all()
    )
    return [SavedCalculationOut.model_validate(r) for r in rows]


@router.post("/cabinet/calculations", response_model=SavedCalculationOut)
def save_calculation(
    payload: SavedCalculationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    calc = TurnkeyCalculator(db)
    breakdown = calc.calculate(
        CalculatorInput(
            country=payload.country,
            currency=payload.currency,
            price_original=payload.price_original,
            year=payload.year,
            engine_type=payload.engine_type,
            engine_volume_cc=payload.engine_volume_cc,
            power_hp=payload.power_hp,
            repair_estimate_rub=payload.repair_estimate_rub,
        )
    )
    row = SavedCalculation(
        user_id=current_user.id,
        title=payload.title.strip() or f"Расчёт {payload.country} ({payload.year})",
        country=payload.country,
        currency=payload.currency,
        price_original=payload.price_original,
        year=payload.year,
        engine_type=payload.engine_type,
        engine_volume_cc=payload.engine_volume_cc,
        power_hp=payload.power_hp,
        repair_estimate_rub=breakdown.repair_estimate_rub,
        car_price_rub=breakdown.car_price_rub,
        customs_duty_rub=breakdown.customs_duty_rub,
        util_fee_rub=breakdown.util_fee_rub,
        logistics_rub=breakdown.logistics_rub,
        docs_and_commission_rub=breakdown.docs_and_commission_rub,
        total_price_rub=breakdown.total_price_rub,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return SavedCalculationOut.model_validate(row)


@router.delete("/cabinet/calculations/{calc_id}")
def delete_saved_calculation(
    calc_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = (
        db.query(SavedCalculation)
        .filter(
            SavedCalculation.id == calc_id,
            SavedCalculation.user_id == current_user.id,
        )
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="Расчёт не найден")
    db.delete(row)
    db.commit()
    return {"deleted": True, "id": calc_id}


@router.get("/cabinet/requests", response_model=list[SelectionRequestOut])
def list_my_requests(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(SelectionRequest)
        .filter(SelectionRequest.user_id == current_user.id)
        .order_by(SelectionRequest.created_at.desc())
        .all()
    )
    return [SelectionRequestOut.model_validate(r) for r in rows]


@router.put("/cabinet/requests/{req_id}", response_model=SelectionRequestOut)
def update_my_request(
    req_id: int,
    payload: SelectionRequestUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Даю клиенту поправить свою заявку, пока менеджер её не взял в работу."""
    row = (
        db.query(SelectionRequest)
        .filter(
            SelectionRequest.id == req_id,
            SelectionRequest.user_id == current_user.id,
        )
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="Заявка не найдена")
    if row.status != "new":
        raise HTTPException(status_code=400, detail="Редактировать можно только новую заявку")
    row.request_type = payload.request_type
    row.contact_phone = payload.contact_phone.strip()
    row.city_rf = payload.city_rf.strip() or "Белгород"
    row.target_car_text = payload.target_car_text.strip()
    row.budget_rub = payload.budget_rub
    row.requirements_summary = payload.requirements_summary.strip()
    db.commit()
    db.refresh(row)
    return SelectionRequestOut.model_validate(row)


@router.delete("/cabinet/requests/{req_id}")
def delete_my_request(
    req_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Удаляю заявку пользователя, но только если она ещё в статусе new."""
    row = (
        db.query(SelectionRequest)
        .filter(
            SelectionRequest.id == req_id,
            SelectionRequest.user_id == current_user.id,
        )
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="Заявка не найдена")
    if row.status != "new":
        raise HTTPException(status_code=400, detail="Удалить можно только новую заявку")
    db.delete(row)
    db.commit()
    return {"deleted": True, "id": req_id}


@router.post("/requests", response_model=SelectionRequestOut)
def create_selection_request(
    payload: SelectionRequestCreate,
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    if payload.car_id is not None:
        exists = db.query(Car.id).filter(Car.id == payload.car_id).first()
        if not exists:
            raise HTTPException(status_code=404, detail="Указанный автомобиль не найден")
    row = SelectionRequest(
        user_id=current_user.id if current_user else None,
        car_id=payload.car_id,
        request_type=payload.request_type,
        contact_name=payload.contact_name.strip(),
        contact_phone=payload.contact_phone.strip(),
        city_rf=payload.city_rf.strip() or "Белгород",
        target_car_text=payload.target_car_text.strip(),
        budget_rub=payload.budget_rub,
        requirements_summary=payload.requirements_summary.strip(),
        status="new",
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return SelectionRequestOut.model_validate(row)
