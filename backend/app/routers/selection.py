from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Car
from app.schemas import MatchedCarOut, SelectionInput
from app.services.calculator import TurnkeyCalculator
from app.services.matcher import UserRequirementsMatcher

router = APIRouter(prefix="/api/selection", tags=["Подбор по требованиям"])


@router.post("/match", response_model=list[MatchedCarOut])
def match_cars_by_requirements(
    params: SelectionInput, db: Session = Depends(get_db)
):
    rows = db.query(Car).filter(Car.is_available.is_(True)).all()
    calc = TurnkeyCalculator(db)
    cars_out = [calc.to_car_out(car) for car in rows]

    matcher = UserRequirementsMatcher()
    return matcher.rank_cars(cars_out, params)
