from app.schemas import CarOut, MatchedCarOut, SelectionInput


SCENARIO_PRESETS: dict[str, dict] = {
    "city": {
        "weights": (5, 4, 4, 2, 4),
        "preferred_bodies": {"Хэтчбек", "Седан", "Кроссовер"},
        "preferred_engines": {"Гибрид", "Бензин", "Электро"},
        "label": "городской эксплуатации и экономии топлива",
    },
    "family": {
        "weights": (4, 4, 4, 3, 3),
        "preferred_bodies": {"Кроссовер", "Минивэн", "Универсал"},
        "preferred_engines": {"Бензин", "Гибрид", "Дизель"},
        "label": "семейных поездок и вместительного салона",
    },
    "highway": {
        "weights": (3, 4, 4, 5, 3),
        "preferred_bodies": {"Седан", "Кроссовер", "Универсал"},
        "preferred_engines": {"Бензин", "Дизель", "Гибрид"},
        "label": "дальних трассовых поездок и запаса мощности",
    },
    "crossover": {
        "weights": (4, 4, 4, 4, 3),
        "preferred_bodies": {"Кроссовер"},
        "preferred_engines": {"Бензин", "Дизель", "Гибрид"},
        "label": "высокого клиренса и уверенности зимой",
    },
    "eco": {
        "weights": (4, 5, 4, 3, 3),
        "preferred_bodies": {"Кроссовер", "Седан", "Хэтчбек"},
        "preferred_engines": {"Гибрид", "Электро"},
        "label": "современных гибридных и электрических технологий",
    },
}


class UserRequirementsMatcher:
    """
    Мой алгоритм подбора машин в двух режимах (считаю совпадение от 0 до 100%).
    В режиме wizard веса ставлю сам по выбранному сценарию,
    а в режиме weights пользователь крутит важность критериев вручную от 1 до 5.
    """

    def rank_cars(self, cars: list[CarOut], params: SelectionInput) -> list[MatchedCarOut]:
        preset = SCENARIO_PRESETS.get(params.scenario, SCENARIO_PRESETS["city"])

        if params.mode == "wizard":
            w_price, w_year, w_mileage, w_power, w_delivery = preset["weights"]
        else:
            w_price = params.w_price
            w_year = params.w_year
            w_mileage = params.w_mileage
            w_power = params.w_power
            w_delivery = params.w_delivery

        total_weight = float(w_price + w_year + w_mileage + w_power + w_delivery)
        results: list[MatchedCarOut] = []

        budget = max(1.0, float(params.budget_rub))

        for car in cars:
            # Сначала проверяю жёсткие фильтры пользователя
            if not params.allow_right_hand and car.steering_wheel == "Правый":
                continue
            if car.year < params.min_year:
                continue
            if params.countries and car.country not in params.countries:
                continue
            if params.body_types and car.body_type not in params.body_types:
                continue
            if params.engine_types and car.engine_type not in params.engine_types:
                continue
            # Если машина дороже бюджета больше чем на 25%, сразу её отсекаю
            if car.turnkey_price_rub > budget * 1.25:
                continue

            reasons: list[str] = []

            # 1. Считаю балл за попадание в бюджет (от 0 до 1)
            if car.turnkey_price_rub <= budget:
                saving = round((budget - car.turnkey_price_rub) / 1000)
                q_price = 1.0
                if saving >= 50:
                    saving_str = f"{saving:,}".replace(",", " ")
                    reasons.append(f"Укладывается в бюджет с запасом {saving_str} тыс. ₽")
                else:
                    reasons.append("Точно попадает в заданный бюджет «под ключ»")
            else:
                over_ratio = (car.turnkey_price_rub - budget) / (budget * 0.25)
                q_price = max(0.15, 1.0 - over_ratio * 0.85)

            # 2. Считаю балл за год выпуска (привожу к шкале 2017..2026)
            q_year = min(1.0, max(0.0, (car.year - 2017) / 9.0))
            if car.year >= 2022:
                reasons.append(f"Свежий {car.year} год выпуска")

            # 3. Считаю балл за пробег (чем меньше пробег, тем выше оценка)
            q_mileage = min(1.0, max(0.05, 1.0 - (car.mileage_km / 160000.0)))
            if car.mileage_km <= 45000:
                reasons.append(f"Малый подтверждённый пробег ({car.mileage_km:,} км)".replace(",", " "))

            # 4. Оцениваю двигатель и сценарий (бонус за сценарий даю только в режиме wizard)
            q_power = min(1.0, max(0.2, (car.power_hp - 80) / 170.0))
            if params.mode == "wizard":
                scenario_bonus = 0.0
                if car.body_type in preset["preferred_bodies"]:
                    scenario_bonus += 0.15
                if car.engine_type in preset["preferred_engines"]:
                    scenario_bonus += 0.10
                if (
                    params.scenario == "crossover"
                    and car.body_type == "Кроссовер"
                    and car.drive_type == "Полный"
                ):
                    scenario_bonus += 0.15
                    reasons.append("Полный привод и высокий клиренс для сложных дорог")
                elif car.body_type in preset["preferred_bodies"]:
                    reasons.append(f"Кузов «{car.body_type.lower()}» оптимален для {preset['label']}")

                q_power = min(1.0, q_power * 0.75 + scenario_bonus)

            # 5. Оцениваю срок доставки
            if car.delivery_days <= params.max_delivery_days:
                q_delivery = min(1.0, max(0.4, 1.0 - (car.delivery_days / 90.0) * 0.5))
                if car.country == "Russia":
                    q_delivery = 1.0
                    reasons.append(f"Быстрая покупка в РФ с проверкой ({car.delivery_days} дн.)")
            else:
                q_delivery = 0.2

            if car.power_hp <= 160 and car.country != "Russia":
                reasons.append(f"Льготный утильсбор (мощность {car.power_hp} л.с. до порога 160 л.с.)")

            weighted_sum = (
                w_price * q_price
                + w_year * q_year
                + w_mileage * q_mileage
                + w_power * q_power
                + w_delivery * q_delivery
            )
            match_percent = round((weighted_sum / total_weight) * 100.0, 1)
            match_percent = min(99.5, max(15.0, match_percent))

            results.append(
                MatchedCarOut(
                    car=car,
                    match_percent=match_percent,
                    reasons=reasons[:4],
                )
            )

        results.sort(key=lambda item: (-item.match_percent, item.car.turnkey_price_rub))
        return results
