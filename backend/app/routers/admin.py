from datetime import datetime, timezone
import re
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth import get_current_admin
from app.database import get_db
from app.models import Car, SelectionRequest, TariffSetting, User
from app.schemas import (
    CarBase,
    CarCreate,
    CarOut,
    SelectionRequestOut,
    SelectionRequestStatusUpdate,
    TariffSettingOut,
    TariffSettingUpdate,
)
from app.services.calculator import TurnkeyCalculator

router = APIRouter(prefix="/api/admin", tags=["Панель администратора"])


def make_unique_slug(db: Session, brand: str, model: str, year: int, country: str) -> str:
    raw = f"{brand}-{model}-{year}-{country}".lower()
    slug_base = re.sub(r"[^a-z0-9]+", "-", raw).strip("-") or "car-item"
    slug = slug_base
    idx = 2
    while db.query(Car).filter(Car.slug == slug).first() is not None:
        slug = f"{slug_base}-{idx}"
        idx += 1
    return slug


@router.get("/stats")
def get_admin_stats(
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
):
    total_cars = db.query(func.count(Car.id)).scalar() or 0
    total_users = db.query(func.count(User.id)).scalar() or 0
    status_counts = dict(
        db.query(SelectionRequest.status, func.count(SelectionRequest.id))
        .group_by(SelectionRequest.status)
        .all()
    )
    return {
        "total_cars": total_cars,
        "total_users": total_users,
        "total_requests": sum(status_counts.values()),
        "new_requests": status_counts.get("new", 0),
        "in_progress_requests": status_counts.get("in_progress", 0),
        "completed_requests": status_counts.get("completed", 0),
    }


@router.get("/cars", response_model=list[CarOut])
def admin_list_cars(
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
):
    rows = db.query(Car).order_by(Car.id.desc()).all()
    calc = TurnkeyCalculator(db)
    return [calc.to_car_out(c) for c in rows]


@router.post("/cars", response_model=CarOut)
def admin_create_car(
    payload: CarCreate,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
):
    slug = (
        payload.slug.strip()
        if payload.slug and payload.slug.strip()
        else make_unique_slug(db, payload.brand, payload.model, payload.year, payload.country)
    )
    data = payload.model_dump(exclude={"slug"})
    car = Car(slug=slug, **data)
    db.add(car)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Автомобиль с таким slug уже существует",
        )
    db.refresh(car)
    calc = TurnkeyCalculator(db)
    return calc.to_car_out(car)


@router.put("/cars/{car_id}", response_model=CarOut)
def admin_update_car(
    car_id: int,
    payload: CarBase,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
):
    car = db.query(Car).filter(Car.id == car_id).first()
    if not car:
        raise HTTPException(status_code=404, detail="Автомобиль не найден")
    # Использую exclude_unset=True, чтобы не затереть галерею и поля, которых нет в форме
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(car, field, value)
    db.commit()
    db.refresh(car)
    calc = TurnkeyCalculator(db)
    return calc.to_car_out(car)


@router.delete("/cars/{car_id}")
def admin_delete_car(
    car_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
):
    car = db.query(Car).filter(Car.id == car_id).first()
    if not car:
        raise HTTPException(status_code=404, detail="Автомобиль не найден")
    db.delete(car)
    db.commit()
    return {"deleted": True, "id": car_id}


@router.put("/tariffs/{tariff_key}", response_model=TariffSettingOut)
def admin_update_tariff(
    tariff_key: str,
    payload: TariffSettingUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
):
    row = db.query(TariffSetting).filter(TariffSetting.key == tariff_key).first()
    if not row:
        raise HTTPException(status_code=404, detail="Тариф не найден")
    row.value = payload.value
    row.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.commit()
    db.refresh(row)
    return TariffSettingOut.model_validate(row)


@router.get("/requests", response_model=list[SelectionRequestOut])
def admin_list_requests(
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
):
    rows = db.query(SelectionRequest).order_by(SelectionRequest.created_at.desc()).all()
    return [SelectionRequestOut.model_validate(r) for r in rows]


@router.patch("/requests/{req_id}", response_model=SelectionRequestOut)
def admin_update_request_status(
    req_id: int,
    payload: SelectionRequestStatusUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
):
    row = db.query(SelectionRequest).filter(SelectionRequest.id == req_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Заявка не найдена")
    row.status = payload.status
    row.manager_comment = payload.manager_comment.strip()
    db.commit()
    db.refresh(row)
    return SelectionRequestOut.model_validate(row)


@router.delete("/requests/{req_id}")
def admin_delete_request(
    req_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
):
    row = db.query(SelectionRequest).filter(SelectionRequest.id == req_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Заявка не найдена")
    db.delete(row)
    db.commit()
    return {"deleted": True, "id": req_id}
