import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useSearchParams } from 'react-router-dom';
import api from '../api';
import { CarCard } from '../components/CarCard';
import { Car, COUNTRY_LABELS, MAX_BUDGET_RUB, MAX_MILEAGE_KM } from '../types';

interface FiltersMeta {
  brands: string[];
  body_types: string[];
  engine_types: string[];
  transmissions: string[];
  drive_types: string[];
}

export const CatalogPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [country, setCountry] = useState(searchParams.get('country') || '');
  const [brand, setBrand] = useState('');
  const [bodyType, setBodyType] = useState('');
  const [engineType, setEngineType] = useState('');
  const [transmission, setTransmission] = useState('');
  const [driveType, setDriveType] = useState('');
  const [steeringWheel, setSteeringWheel] = useState('');
  const [yearMin, setYearMin] = useState('');
  const [mileageMax, setMileageMax] = useState('');
  const [budgetMax, setBudgetMax] = useState('');
  const [sortBy, setSortBy] = useState('price_asc');

  const [meta, setMeta] = useState<FiltersMeta>({
    brands: [],
    body_types: [],
    engine_types: [],
    transmissions: [],
    drive_types: [],
  });

  const [cars, setCars] = useState<Car[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setCountry(searchParams.get('country') || '');
  }, [searchParams]);

  useEffect(() => {
    api
      .get<FiltersMeta>('/cars/filters-meta')
      .then((res) => setMeta(res.data))
      .catch(() => {
        // Если бэкенд не ответил, просто оставляю списки фильтров пустыми
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    const params: Record<string, string | number> = { sort_by: sortBy };
    if (search.trim()) params.search = search.trim();
    if (country) params.country = country;
    if (brand) params.brand = brand;
    if (bodyType) params.body_type = bodyType;
    if (engineType) params.engine_type = engineType;
    if (transmission) params.transmission = transmission;
    if (driveType) params.drive_type = driveType;
    if (steeringWheel) params.steering_wheel = steeringWheel;
    if (yearMin) params.year_min = Number(yearMin);
    if (mileageMax) params.mileage_max = Number(mileageMax);
    if (budgetMax.trim() !== '') params.budget_max = Number(budgetMax);

    const timer = setTimeout(() => {
      api
        .get<Car[]>('/cars', { params, signal: controller.signal })
        .then((res) => setCars(res.data))
        .catch((err) => {
          if (axios.isCancel(err)) return;
          setError('Не удалось загрузить каталог. Проверьте подключение к серверу.');
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setLoading(false);
          }
        });
    }, 150);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    search,
    country,
    brand,
    bodyType,
    engineType,
    transmission,
    driveType,
    steeringWheel,
    yearMin,
    mileageMax,
    budgetMax,
    sortBy,
  ]);

  const handleReset = () => {
    setSearch('');
    setCountry('');
    setBrand('');
    setBodyType('');
    setEngineType('');
    setTransmission('');
    setDriveType('');
    setSteeringWheel('');
    setYearMin('');
    setMileageMax('');
    setBudgetMax('');
    setSortBy('price_asc');
    setSearchParams({});
  };

  return (
    <div className="container py-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <div>
          <h2 className="fw-bold mb-0">Каталог автомобилей</h2>
          <p className="text-muted mb-0">
            Цены указаны «под ключ» в РФ с учётом пошлины, утильсбора и доставки
          </p>
        </div>
        <span className="badge bg-dark fs-6">Найдено авто: {cars.length}</span>
      </div>

      {/* Блок фильтров */}
      <div className="card shadow-sm border-0 p-3 mb-4">
        <div className="row g-2">
          <div className="col-md-4">
            <label className="form-label small text-muted mb-1">Поиск по марке или модели</label>
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder="Например: Sportage, Camry, Гибрид..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="col-6 col-md-2">
            <label className="form-label small text-muted mb-1">Страна / рынок</label>
            <select
              className="form-select form-select-sm"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
            >
              <option value="">Все рынки</option>
              {Object.entries(COUNTRY_LABELS).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="col-6 col-md-2">
            <label className="form-label small text-muted mb-1">Марка</label>
            <select
              className="form-select form-select-sm"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
            >
              <option value="">Любая</option>
              {meta.brands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div className="col-6 col-md-2">
            <label className="form-label small text-muted mb-1">Тип кузова</label>
            <select
              className="form-select form-select-sm"
              value={bodyType}
              onChange={(e) => setBodyType(e.target.value)}
            >
              <option value="">Любой</option>
              {meta.body_types.map((bt) => (
                <option key={bt} value={bt}>
                  {bt}
                </option>
              ))}
            </select>
          </div>

          <div className="col-6 col-md-2">
            <label className="form-label small text-muted mb-1">Двигатель</label>
            <select
              className="form-select form-select-sm"
              value={engineType}
              onChange={(e) => setEngineType(e.target.value)}
            >
              <option value="">Любой</option>
              {meta.engine_types.map((et) => (
                <option key={et} value={et}>
                  {et}
                </option>
              ))}
            </select>
          </div>

          <div className="col-6 col-md-2">
            <label className="form-label small text-muted mb-1">КПП</label>
            <select
              className="form-select form-select-sm"
              value={transmission}
              onChange={(e) => setTransmission(e.target.value)}
            >
              <option value="">Любая</option>
              {meta.transmissions.map((tr) => (
                <option key={tr} value={tr}>
                  {tr}
                </option>
              ))}
            </select>
          </div>

          <div className="col-6 col-md-2">
            <label className="form-label small text-muted mb-1">Привод</label>
            <select
              className="form-select form-select-sm"
              value={driveType}
              onChange={(e) => setDriveType(e.target.value)}
            >
              <option value="">Любой</option>
              {meta.drive_types.map((dt) => (
                <option key={dt} value={dt}>
                  {dt}
                </option>
              ))}
            </select>
          </div>

          <div className="col-6 col-md-2">
            <label className="form-label small text-muted mb-1">Руль</label>
            <select
              className="form-select form-select-sm"
              value={steeringWheel}
              onChange={(e) => setSteeringWheel(e.target.value)}
            >
              <option value="">Любой</option>
              <option value="Левый">Левый</option>
              <option value="Правый">Правый</option>
            </select>
          </div>

          <div className="col-6 col-md-2">
            <label className="form-label small text-muted mb-1">Год от</label>
            <input
              type="number"
              className="form-control form-control-sm"
              placeholder="2020"
              value={yearMin}
              onChange={(e) => setYearMin(e.target.value)}
            />
          </div>

          <div className="col-6 col-md-2">
            <label className="form-label small text-muted mb-1">Пробег до, км</label>
            <input
              type="number"
              className="form-control form-control-sm"
              placeholder="60000"
              min={0}
              max={MAX_MILEAGE_KM}
              value={mileageMax}
              onChange={(e) => {
                const raw = e.target.value;
                if (raw === '') setMileageMax('');
                else setMileageMax(String(Math.min(MAX_MILEAGE_KM, Math.max(0, Number(raw) || 0))));
              }}
            />
          </div>

          <div className="col-6 col-md-2">
            <label className="form-label small text-muted mb-1">Бюджет до, ₽</label>
            <input
              type="number"
              className="form-control form-control-sm"
              placeholder="3000000"
              min={0}
              max={MAX_BUDGET_RUB}
              step={50000}
              value={budgetMax}
              onChange={(e) => {
                const raw = e.target.value;
                if (raw === '') setBudgetMax('');
                else setBudgetMax(String(Math.min(MAX_BUDGET_RUB, Math.max(0, Number(raw) || 0))));
              }}
            />
          </div>
        </div>

        <div className="d-flex flex-wrap justify-content-between align-items-center mt-3 pt-2 border-top gap-2">
          <div className="d-flex align-items-center gap-2">
            <span className="small text-muted">Сортировка:</span>
            <select
              className="form-select form-select-sm w-auto"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="price_asc">Сначала дешевле («под ключ»)</option>
              <option value="price_desc">Сначала дороже</option>
              <option value="year_desc">Сначала новее по году</option>
              <option value="mileage_asc">С минимальным пробегом</option>
              <option value="newest">По дате добавления</option>
            </select>
          </div>

          <button type="button" onClick={handleReset} className="btn btn-outline-secondary btn-sm">
            Сбросить фильтры
          </button>
        </div>
      </div>

      {/* Список карточек машин */}
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary"></div>
        </div>
      ) : error ? (
        <div className="alert alert-danger">{error}</div>
      ) : cars.length === 0 ? (
        <div className="alert alert-secondary text-center py-4">
          По заданным фильтрам автомобили не найдены. Попробуйте расширить параметры поиска.
        </div>
      ) : (
        <div className="row g-4">
          {cars.map((car) => (
            <div key={car.id} className="col-md-6 col-lg-4">
              <CarCard car={car} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
