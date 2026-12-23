import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import { CarImage } from '../components/CarImage';
import { useAppContext } from '../context/AppContext';
import {
  Car,
  COUNTRY_LABELS,
  formatNumber,
  formatOriginalPrice,
  formatRub,
} from '../types';

export const ComparePage: React.FC = () => {
  const { compareIds, toggleCompare, clearCompare } = useAppContext();
  const [cars, setCars] = useState<Car[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (compareIds.length === 0) {
      setCars([]);
      return;
    }
    setLoading(true);
    setError('');
    api
      .get<Car[]>(`/cars/by-ids?ids=${compareIds.join(',')}`)
      .then((res) => setCars(res.data))
      .catch(() => setError('Не удалось загрузить автомобили для сравнения.'))
      .finally(() => setLoading(false));
  }, [compareIds]);

  const minPrice = cars.length ? Math.min(...cars.map((c) => c.turnkey_price_rub)) : 0;
  const minDays = cars.length ? Math.min(...cars.map((c) => c.delivery_days)) : 0;

  return (
    <div className="container py-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <div>
          <h2 className="fw-bold mb-0">Сравнение выбранных автомобилей</h2>
          <p className="text-muted mb-0">
            Наглядное сопоставление сценариев «Привоз из-за рубежа» и «Покупка в РФ»
          </p>
        </div>

        {cars.length > 0 && (
          <button type="button" onClick={clearCompare} className="btn btn-outline-danger btn-sm">
            Очистить список сравнения
          </button>
        )}
      </div>

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary"></div>
        </div>
      ) : error ? (
        <div className="alert alert-danger">{error}</div>
      ) : cars.length === 0 ? (
        <div className="card shadow-sm border-0 p-5 text-center">
          <i className="bi bi-arrow-left-right fs-1 text-muted mb-2"></i>
          <h5>Список сравнения пока пуст</h5>
          <p className="text-muted mb-3">
            Нажмите кнопку со стрелками на любых карточках автомобилей (до 4 шт.), чтобы сравнить их по цене, характеристикам и срокам.
          </p>
          <div>
            <Link to="/catalog" className="btn btn-primary me-2">
              Перейти в каталог
            </Link>
            <Link to="/selection" className="btn btn-outline-primary">
              Подбор по параметрам
            </Link>
          </div>
        </div>
      ) : (
        <div className="card shadow-sm border-0 overflow-hidden">
          <div className="table-responsive">
            <table className="table table-bordered align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th style={{ minWidth: '190px' }}>Параметр</th>
                  {cars.map((car) => (
                    <th key={car.id} style={{ minWidth: '230px' }}>
                      <div className="mb-2 rounded overflow-hidden">
                        <CarImage
                          src={car.image_url}
                          brand={car.brand}
                          model={car.model}
                          year={car.year}
                          country={car.country}
                          height={130}
                        />
                      </div>
                      <div className="d-flex justify-content-between align-items-start gap-2">
                        <Link
                          to={`/cars/${car.slug}`}
                          className="fw-bold text-decoration-none text-dark"
                        >
                          {car.brand} {car.model} ({car.year})
                        </Link>
                        <button
                          type="button"
                          onClick={() => toggleCompare(car.id)}
                          className="btn btn-outline-danger btn-sm py-0 px-1"
                          title="Удалить из сравнения"
                        >
                          ×
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="text-muted fw-semibold">Страна и способ покупки</td>
                  {cars.map((car) => (
                    <td key={car.id}>
                      <strong>{COUNTRY_LABELS[car.country]}</strong>
                      <div className="small text-muted">{car.source_platform}</div>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="text-muted fw-semibold">Итоговая цена «под ключ»</td>
                  {cars.map((car) => (
                    <td
                      key={car.id}
                      className={
                        car.turnkey_price_rub === minPrice && cars.length > 1
                          ? 'table-success fw-bold text-success'
                          : 'fw-bold text-primary'
                      }
                    >
                      {formatRub(car.turnkey_price_rub)}
                      {car.turnkey_price_rub === minPrice && cars.length > 1 && (
                        <div className="small fw-normal">Лучшая цена</div>
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="text-muted fw-semibold">Цена на площадке</td>
                  {cars.map((car) => (
                    <td key={car.id}>{formatOriginalPrice(car.price_original, car.currency)}</td>
                  ))}
                </tr>
                <tr>
                  <td className="text-muted fw-semibold">Пошлина + утильсбор + логистика</td>
                  {cars.map((car) => {
                    const bd = car.price_breakdown;
                    const overhead =
                      bd.customs_duty_rub +
                      bd.util_fee_rub +
                      bd.logistics_rub +
                      bd.docs_and_commission_rub +
                      bd.repair_estimate_rub;
                    return <td key={car.id}>{formatRub(overhead)}</td>;
                  })}
                </tr>
                <tr>
                  <td className="text-muted fw-semibold">Срок поставки / проверки</td>
                  {cars.map((car) => (
                    <td
                      key={car.id}
                      className={
                        car.delivery_days === minDays && cars.length > 1 ? 'table-secondary fw-semibold' : ''
                      }
                    >
                      {car.delivery_days} дн.
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="text-muted fw-semibold">Год выпуска и пробег</td>
                  {cars.map((car) => (
                    <td key={car.id}>
                      {car.year} г. • {formatNumber(car.mileage_km)} км
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="text-muted fw-semibold">Двигатель и мощность</td>
                  {cars.map((car) => (
                    <td key={car.id}>
                      {car.engine_type}
                      {car.engine_volume_cc > 0 ? ` ${(car.engine_volume_cc / 1000).toFixed(1)} л` : ''} ({car.power_hp} л.с.)
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="text-muted fw-semibold">КПП / привод / кузов</td>
                  {cars.map((car) => (
                    <td key={car.id}>
                      {car.transmission} / {car.drive_type} / {car.body_type}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="text-muted fw-semibold">Расположение руля</td>
                  {cars.map((car) => (
                    <td key={car.id}>{car.steering_wheel}</td>
                  ))}
                </tr>
                <tr>
                  <td className="text-muted fw-semibold">Состояние / оценка</td>
                  {cars.map((car) => (
                    <td key={car.id} className="small">
                      <strong>{car.auction_grade}</strong> — {car.condition_note}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
