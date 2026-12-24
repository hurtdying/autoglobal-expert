import React, { useEffect, useState } from 'react';
import {
  Car,
  clampNumber,
  COUNTRY_LABELS,
  formatOriginalPrice,
  formatRub,
  MAX_MILEAGE_KM,
  MAX_PRICE_BY_CURRENCY,
  MAX_REPAIR_RUB,
} from '../../types';

export interface CarPayload {
  brand: string;
  model: string;
  generation: string;
  year: number;
  country: string;
  source_platform: string;
  price_original: number;
  currency: string;
  mileage_km: number;
  engine_type: string;
  engine_volume_cc: number;
  power_hp: number;
  transmission: string;
  drive_type: string;
  body_type: string;
  steering_wheel: string;
  color: string;
  condition_note: string;
  auction_grade: string;
  estimated_repair_rub: number;
  delivery_days: number;
  image_url: string;
  description: string;
  is_available: boolean;
}

const DEFAULT_CAR_FORM: CarPayload = {
  brand: '',
  model: '',
  generation: '',
  year: 2022,
  country: 'Korea',
  source_platform: 'Площадка Encar',
  price_original: 23500000,
  currency: 'KRW',
  mileage_km: 32000,
  engine_type: 'Бензин',
  engine_volume_cc: 1600,
  power_hp: 150,
  transmission: 'АКПП',
  drive_type: 'Передний',
  body_type: 'Кроссовер',
  steering_wheel: 'Левый',
  color: 'Белый',
  condition_note: 'Без ДТП, заводской окрас',
  auction_grade: '',
  estimated_repair_rub: 0,
  delivery_days: 35,
  image_url: '',
  description: '',
  is_available: true,
};

interface AdminCarsTabProps {
  cars: Car[];
  onCreate: (payload: CarPayload) => Promise<boolean>;
  onUpdate: (carId: number, payload: CarPayload) => Promise<boolean>;
  onDelete: (carId: number) => void;
}

export const AdminCarsTab: React.FC<AdminCarsTabProps> = ({
  cars,
  onCreate,
  onUpdate,
  onDelete,
}) => {
  const [form, setForm] = useState<CarPayload>(DEFAULT_CAR_FORM);
  const [editingCarId, setEditingCarId] = useState<number | null>(null);

  const cancelEdit = () => {
    setEditingCarId(null);
    setForm(DEFAULT_CAR_FORM);
  };

  useEffect(() => {
    if (editingCarId !== null && !cars.some((c) => c.id === editingCarId)) {
      cancelEdit();
    }
  }, [cars, editingCarId]);

  const startEdit = (car: Car) => {
    setEditingCarId(car.id);
    setForm({
      brand: car.brand,
      model: car.model,
      generation: car.generation,
      year: car.year,
      country: car.country,
      source_platform: car.source_platform,
      price_original: car.price_original,
      currency: car.currency,
      mileage_km: car.mileage_km,
      engine_type: car.engine_type,
      engine_volume_cc: car.engine_volume_cc,
      power_hp: car.power_hp,
      transmission: car.transmission,
      drive_type: car.drive_type,
      body_type: car.body_type,
      steering_wheel: car.steering_wheel,
      color: car.color,
      condition_note: car.condition_note,
      auction_grade: car.auction_grade,
      estimated_repair_rub: car.estimated_repair_rub,
      delivery_days: car.delivery_days,
      image_url: car.image_url,
      description: car.description,
      is_available: car.is_available,
    });
  };

  const setField = <K extends keyof CarPayload>(key: K, value: CarPayload[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: CarPayload = {
      ...form,
      engine_volume_cc: form.engine_type === 'Электро' ? 0 : form.engine_volume_cc,
    };
    if (editingCarId !== null) {
      const ok = await onUpdate(editingCarId, payload);
      if (ok) cancelEdit();
    } else {
      const ok = await onCreate(payload);
      if (ok) setForm(DEFAULT_CAR_FORM);
    }
  };

  return (
    <div className="row g-4">
      <div className="col-lg-4">
        <div className="card shadow-sm border-0 p-3">
          <h5 className="fw-bold mb-3">
            {editingCarId !== null
              ? `Редактировать авто #${editingCarId}`
              : 'Добавить автомобиль'}
          </h5>
          <form onSubmit={handleSubmit}>
            <div className="row g-2">
              <div className="col-6">
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="Марка (Toyota)"
                  required
                  value={form.brand}
                  onChange={(e) => setField('brand', e.target.value)}
                />
              </div>
              <div className="col-6">
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="Модель (RAV4)"
                  required
                  value={form.model}
                  onChange={(e) => setField('model', e.target.value)}
                />
              </div>
              <div className="col-8">
                <label className="form-label small text-muted mb-0">
                  Комплектация / поколение
                </label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="Например: XLE / NQ5"
                  value={form.generation}
                  onChange={(e) => setField('generation', e.target.value)}
                />
              </div>
              <div className="col-4">
                <label className="form-label small text-muted mb-0">Год</label>
                <input
                  type="number"
                  className="form-control form-control-sm"
                  min={1980}
                  max={2030}
                  required
                  value={form.year}
                  onChange={(e) => setField('year', Number(e.target.value))}
                />
              </div>
              <div className="col-6">
                <select
                  className="form-select form-select-sm"
                  value={form.country}
                  onChange={(e) => setField('country', e.target.value)}
                >
                  {Object.entries(COUNTRY_LABELS).map(([c, l]) => (
                    <option key={c} value={c}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-6">
                <select
                  className="form-select form-select-sm"
                  value={form.currency}
                  onChange={(e) => {
                    const nextCur = e.target.value;
                    const nextMax = MAX_PRICE_BY_CURRENCY[nextCur] ?? 200_000_000;
                    setForm((prev) => ({
                      ...prev,
                      currency: nextCur,
                      price_original: Math.min(prev.price_original, nextMax),
                    }));
                  }}
                >
                  <option value="KRW">KRW</option>
                  <option value="JPY">JPY</option>
                  <option value="CNY">CNY</option>
                  <option value="USD">USD</option>
                  <option value="RUB">RUB</option>
                </select>
              </div>
              <div className="col-6">
                <label className="form-label small text-muted mb-0">Цена в валюте</label>
                <input
                  type="number"
                  className="form-control form-control-sm"
                  min={1}
                  max={MAX_PRICE_BY_CURRENCY[form.currency] ?? 200_000_000}
                  required
                  value={form.price_original}
                  onChange={(e) =>
                    setField(
                      'price_original',
                      clampNumber(
                        e.target.value,
                        MAX_PRICE_BY_CURRENCY[form.currency] ?? 200_000_000
                      )
                    )
                  }
                />
              </div>
              <div className="col-6">
                <label className="form-label small text-muted mb-0">Пробег, км</label>
                <input
                  type="number"
                  className="form-control form-control-sm"
                  min={0}
                  max={MAX_MILEAGE_KM}
                  required
                  value={form.mileage_km}
                  onChange={(e) =>
                    setField('mileage_km', clampNumber(e.target.value, MAX_MILEAGE_KM))
                  }
                />
              </div>
              <div className="col-4">
                <label className="form-label small text-muted mb-0">Двигатель</label>
                <select
                  className="form-select form-select-sm"
                  value={form.engine_type}
                  onChange={(e) => setField('engine_type', e.target.value)}
                >
                  <option value="Бензин">Бензин</option>
                  <option value="Дизель">Дизель</option>
                  <option value="Гибрид">Гибрид</option>
                  <option value="Электро">Электро</option>
                </select>
              </div>
              <div className="col-4">
                <label className="form-label small text-muted mb-0">Объём, см³</label>
                <input
                  type="number"
                  className="form-control form-control-sm"
                  min={0}
                  value={form.engine_volume_cc}
                  onChange={(e) => setField('engine_volume_cc', Number(e.target.value))}
                />
              </div>
              <div className="col-4">
                <label className="form-label small text-muted mb-0">Мощность, л.с.</label>
                <input
                  type="number"
                  className="form-control form-control-sm"
                  min={1}
                  required
                  value={form.power_hp}
                  onChange={(e) => setField('power_hp', Number(e.target.value))}
                />
              </div>
              <div className="col-4">
                <select
                  className="form-select form-select-sm"
                  value={form.transmission}
                  onChange={(e) => setField('transmission', e.target.value)}
                >
                  <option value="АКПП">АКПП</option>
                  <option value="Робот">Робот</option>
                  <option value="Вариатор">Вариатор</option>
                  <option value="МКПП">МКПП</option>
                  <option value="Редуктор">Редуктор</option>
                </select>
              </div>
              <div className="col-4">
                <select
                  className="form-select form-select-sm"
                  value={form.drive_type}
                  onChange={(e) => setField('drive_type', e.target.value)}
                >
                  <option value="Передний">Передний</option>
                  <option value="Полный">Полный</option>
                  <option value="Задний">Задний</option>
                </select>
              </div>
              <div className="col-4">
                <select
                  className="form-select form-select-sm"
                  value={form.body_type}
                  onChange={(e) => setField('body_type', e.target.value)}
                >
                  <option value="Кроссовер">Кроссовер</option>
                  <option value="Седан">Седан</option>
                  <option value="Универсал">Универсал</option>
                  <option value="Минивэн">Минивэн</option>
                  <option value="Хэтчбек">Хэтчбек</option>
                  <option value="Кабриолет">Кабриолет</option>
                </select>
              </div>
              <div className="col-6">
                <label className="form-label small text-muted mb-0">Руль</label>
                <select
                  className="form-select form-select-sm"
                  value={form.steering_wheel}
                  onChange={(e) => setField('steering_wheel', e.target.value)}
                >
                  <option value="Левый">Левый руль</option>
                  <option value="Правый">Правый руль</option>
                </select>
              </div>
              <div className="col-6">
                <label className="form-label small text-muted mb-0">Срок (дней)</label>
                <input
                  type="number"
                  className="form-control form-control-sm"
                  min={1}
                  value={form.delivery_days}
                  onChange={(e) => setField('delivery_days', Number(e.target.value))}
                />
              </div>
              <div className="col-6">
                <label className="form-label small text-muted mb-0">Цвет</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="Белый"
                  value={form.color}
                  onChange={(e) => setField('color', e.target.value)}
                />
              </div>
              <div className="col-6">
                <label className="form-label small text-muted mb-0">Оценка / аукцион</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="4.5 B"
                  value={form.auction_grade}
                  onChange={(e) => setField('auction_grade', e.target.value)}
                />
              </div>
              <div className="col-6">
                <label className="form-label small text-muted mb-0">Состояние</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="Без ДТП, заводской окрас"
                  value={form.condition_note}
                  onChange={(e) => setField('condition_note', e.target.value)}
                />
              </div>
              <div className="col-6">
                <label className="form-label small text-muted mb-0">Оценка ремонта, ₽</label>
                <input
                  type="number"
                  className="form-control form-control-sm"
                  min={0}
                  max={MAX_REPAIR_RUB}
                  value={form.estimated_repair_rub}
                  onChange={(e) =>
                    setField('estimated_repair_rub', clampNumber(e.target.value, MAX_REPAIR_RUB))
                  }
                />
              </div>
              <div className="col-12">
                <label className="form-label small text-muted mb-0">Площадка</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="Encar / USS Tokyo"
                  value={form.source_platform}
                  onChange={(e) => setField('source_platform', e.target.value)}
                />
              </div>
              <div className="col-12">
                <label className="form-label small text-muted mb-0">
                  URL фотографии (необязательно)
                </label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="URL фотографии"
                  value={form.image_url}
                  onChange={(e) => setField('image_url', e.target.value)}
                />
              </div>
              <div className="col-12">
                <label className="form-label small text-muted mb-0">Описание</label>
                <textarea
                  className="form-control form-control-sm"
                  rows={2}
                  placeholder="Краткое описание автомобиля..."
                  value={form.description}
                  onChange={(e) => setField('description', e.target.value)}
                />
              </div>
              <div className="col-12">
                <div className="form-check">
                  <input
                    id="car-is-available"
                    type="checkbox"
                    className="form-check-input"
                    checked={form.is_available}
                    onChange={(e) => setField('is_available', e.target.checked)}
                  />
                  <label htmlFor="car-is-available" className="form-check-label small">
                    Показывать в каталоге
                  </label>
                </div>
              </div>
              <div className="col-12">
                {editingCarId !== null ? (
                  <div className="d-flex gap-2">
                    <button type="submit" className="btn btn-success btn-sm flex-grow-1">
                      Сохранить изменения
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm"
                      onClick={cancelEdit}
                    >
                      Отмена
                    </button>
                  </div>
                ) : (
                  <button type="submit" className="btn btn-primary btn-sm w-100">
                    Добавить карточку в каталог
                  </button>
                )}
              </div>
            </div>
          </form>
        </div>
      </div>

      <div className="col-lg-8">
        <div className="card shadow-sm border-0 p-3">
          <div className="table-responsive">
            <table className="table table-sm table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>ID</th>
                  <th>Автомобиль</th>
                  <th>Рынок</th>
                  <th>Цена лота</th>
                  <th>Под ключ</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {cars.map((car) => (
                  <tr
                    key={car.id}
                    className={editingCarId === car.id ? 'table-primary' : ''}
                  >
                    <td>{car.id}</td>
                    <td>
                      <div className="fw-semibold">
                        {car.brand} {car.model} ({car.year})
                        {!car.is_available && (
                          <span className="badge bg-secondary ms-1">Скрыт</span>
                        )}
                      </div>
                      <small className="text-muted">
                        {car.engine_type}, {car.power_hp} л.с., {car.steering_wheel} руль
                      </small>
                    </td>
                    <td>{COUNTRY_LABELS[car.country]}</td>
                    <td className="text-nowrap">{formatOriginalPrice(car.price_original, car.currency)}</td>
                    <td className="fw-bold text-primary text-nowrap">
                      {formatRub(car.turnkey_price_rub)}
                    </td>
                    <td className="text-end text-nowrap">
                      <button
                        type="button"
                        onClick={() => startEdit(car)}
                        className="btn btn-outline-primary btn-sm me-1"
                      >
                        Изменить
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(car.id)}
                        className="btn btn-outline-danger btn-sm"
                      >
                        Удалить
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
