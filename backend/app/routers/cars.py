from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Car
from app.schemas import CarOut
from app.services.calculator import TurnkeyCalculator

router = APIRouter(prefix="/api/cars", tags=["Каталог автомобилей"])


@router.get("", response_model=list[CarOut])
def list_cars(
    search: str = Query(default=""),
    country: str = Query(default=""),
    brand: str = Query(default=""),
    body_type: str = Query(default=""),
    engine_type: str = Query(default=""),
    transmission: str = Query(default=""),
    drive_type: str = Query(default=""),
    steering_wheel: str = Query(default=""),
    year_min: int | None = Query(default=None),
    year_max: int | None = Query(default=None),
    mileage_max: int | None = Query(default=None),
    budget_max: float | None = Query(default=None),
    sort_by: str = Query(default="price_asc"),
    db: Session = Depends(get_db),
):
    query = db.query(Car).filter(Car.is_available.is_(True))

    if search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Car.brand.ilike(pattern),
                Car.model.ilike(pattern),
                Car.generation.ilike(pattern),
                Car.description.ilike(pattern),
            )
        )
    if country:
        query = query.filter(Car.country == country)
    if brand:
        query = query.filter(Car.brand == brand)
    if body_type:
        query = query.filter(Car.body_type == body_type)
    if engine_type:
        query = query.filter(Car.engine_type == engine_type)
    if transmission:
        query = query.filter(Car.transmission == transmission)
    if drive_type:
        query = query.filter(Car.drive_type == drive_type)
    if steering_wheel:
        query = query.filter(Car.steering_wheel == steering_wheel)
    if year_min is not None:
        query = query.filter(Car.year >= year_min)
    if year_max is not None:
        query = query.filter(Car.year <= year_max)
    if mileage_max is not None:
        query = query.filter(Car.mileage_km <= mileage_max)

    rows = query.all()
    calc = TurnkeyCalculator(db)
    cars_out = [calc.to_car_out(car) for car in rows]

    # Фильтрую уже по итоговой цене «под ключ» в рублях
    if budget_max is not None and budget_max >= 0:
        cars_out = [c for c in cars_out if c.turnkey_price_rub <= budget_max]

    # Сортирую выдачу по выбранному полю
    if sort_by == "price_asc":
        cars_out.sort(key=lambda c: c.turnkey_price_rub)
    elif sort_by == "price_desc":
        cars_out.sort(key=lambda c: -c.turnkey_price_rub)
    elif sort_by == "year_desc":
        cars_out.sort(key=lambda c: (-c.year, c.turnkey_price_rub))
    elif sort_by == "mileage_asc":
        cars_out.sort(key=lambda c: (c.mileage_km, c.turnkey_price_rub))
    else:
        cars_out.sort(key=lambda c: -c.id)

    return cars_out


@router.get("/filters-meta")
def get_filters_meta(db: Session = Depends(get_db)):
    rows = db.query(Car).filter(Car.is_available.is_(True)).all()
    brands = sorted({r.brand for r in rows})
    body_types = sorted({r.body_type for r in rows})
    engine_types = sorted({r.engine_type for r in rows})
    transmissions = sorted({r.transmission for r in rows})
    drive_types = sorted({r.drive_type for r in rows})
    return {
        "brands": brands,
        "body_types": body_types,
        "engine_types": engine_types,
        "transmissions": transmissions,
        "drive_types": drive_types,
    }


@router.get("/by-ids", response_model=list[CarOut])
def get_cars_by_ids(ids: str = Query(default=""), db: Session = Depends(get_db)):
    if not ids.strip():
        return []
    parsed_ids: list[int] = []
    for part in ids.split(","):
        part = part.strip()
        if part.isdigit():
            parsed_ids.append(int(part))
    if not parsed_ids:
        return []

    rows = db.query(Car).filter(Car.id.in_(parsed_ids)).all()
    calc = TurnkeyCalculator(db)
    by_id = {car.id: calc.to_car_out(car) for car in rows}
    return [by_id[cid] for cid in parsed_ids if cid in by_id]


@router.get("/{slug_or_id}", response_model=CarOut)
def get_car_detail(slug_or_id: str, db: Session = Depends(get_db)):
    car = db.query(Car).filter(Car.slug == slug_or_id).first()
    if not car and slug_or_id.isdigit():
        car = db.query(Car).filter(Car.id == int(slug_or_id)).first()
    if not car:
        raise HTTPException(status_code=404, detail="Автомобиль не найден")
    calc = TurnkeyCalculator(db)
    return calc.to_car_out(car)
