import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import { CarCard } from '../components/CarCard';
import { Car, COUNTRY_LABELS, formatRub } from '../types';

export const HomePage: React.FC = () => {
  const [cars, setCars] = useState<Car[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get<Car[]>('/cars?sort_by=newest')
      .then((res) => setCars(res.data))
      .catch(() => setError('Не удалось загрузить каталог автомобилей. Проверьте работу сервера.'))
      .finally(() => setLoading(false));
  }, []);

  const markets = ['Japan', 'Korea', 'China', 'USA', 'Russia'].map((code) => {
    const items = cars.filter((c) => c.country === code);
    const minPrice = items.length
      ? Math.min(...items.map((c) => c.turnkey_price_rub))
      : 0;
    return {
      code,
      label: COUNTRY_LABELS[code],
      count: items.length,
      minPrice,
    };
  });

  return (
    <div>
      {/* Первый экран (баннер) */}
      <section className="bg-dark text-white py-5 border-bottom border-secondary">
        <div className="container py-2">
          <div className="row align-items-center g-4">
            <div className="col-lg-7">
              <h1 className="display-6 fw-bold mb-3">
                Подбор автомобиля «под ключ»
              </h1>
              <p className="lead text-light opacity-75 mb-4">
                Сравните привоз авто с аукционов Японии, Южной Кореи, Китая и США с
                покупкой проверенной машины на рынке России. Система рассчитает пошлину,
                утильсбор (с учётом порога 160 л.с.) и процент совпадения с вашими критериями.
              </p>
              <div className="d-flex flex-wrap gap-2">
                <Link to="/selection" className="btn btn-light btn-lg text-dark fw-semibold">
                  <i className="bi bi-sliders me-2"></i>
                  Подбор по параметрам
                </Link>
                <Link to="/catalog" className="btn btn-outline-light btn-lg">
                  Смотреть каталог ({cars.length})
                </Link>
                <Link to="/calculator" className="btn btn-outline-secondary text-light btn-lg">
                  Калькулятор пошлин
                </Link>
              </div>
            </div>

            <div className="col-lg-5">
              <div className="card bg-secondary bg-opacity-25 text-white border-secondary p-4">
                <h5 className="fw-bold mb-3">Как работает система</h5>
                <div className="d-flex gap-3 mb-3">
                  <div className="badge bg-light text-dark rounded-circle p-2 align-self-start">1</div>
                  <div>
                    <div className="fw-semibold">Задайте требования или веса важности</div>
                    <small className="text-light opacity-75">
                      Укажите бюджет, сценарий поездок, отношение к правому рулю и сроки ожидания.
                    </small>
                  </div>
                </div>
                <div className="d-flex gap-3 mb-3">
                  <div className="badge bg-light text-dark rounded-circle p-2 align-self-start">2</div>
                  <div>
                    <div className="fw-semibold">Получите рейтинг совпадения 0–100%</div>
                    <small className="text-light opacity-75">
                      Алгоритм сопоставит машины из 5 рынков и пересчитает полную смету в рублях.
                    </small>
                  </div>
                </div>
                <div className="d-flex gap-3">
                  <div className="badge bg-light text-dark rounded-circle p-2 align-self-start">3</div>
                  <div>
                    <div className="fw-semibold">Сравните и отправьте заявку менеджеру</div>
                    <small className="text-light opacity-75">
                      Сохраните понравившиеся авто и расчёты в личном кабинете и отслеживайте статус.
                    </small>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Карточки по рынкам (странам) */}
      <section className="container py-4">
        <h4 className="fw-bold mb-3">Доступные рынки подбора</h4>
        <div className="row g-3">
          {markets.map((m) => (
            <div key={m.code} className="col-6 col-md-4 col-lg">
              <Link
                to={`/catalog?country=${m.code}`}
                className="card h-100 text-decoration-none text-dark p-3 hover-card"
              >
                <div className="fw-bold fs-5 mb-1">{m.label}</div>
                <div className="text-muted small mb-2">В каталоге: {m.count} авто</div>
                <div className="mt-auto text-primary fw-semibold small">
                  {m.minPrice > 0 ? `от ${formatRub(m.minPrice)}` : 'Смотреть'}
                </div>
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Блок с популярными машинами */}
      <section className="container py-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h4 className="fw-bold mb-0">Популярные предложения по 5 рынкам</h4>
          <Link to="/catalog" className="btn btn-outline-primary btn-sm">
            Весь каталог →
          </Link>
        </div>

        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary"></div>
          </div>
        ) : error ? (
          <div className="alert alert-danger">{error}</div>
        ) : (
          <div className="row g-4">
            {cars.slice(0, 6).map((car) => (
              <div key={car.id} className="col-md-6 col-lg-4">
                <CarCard car={car} />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
