import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { getApiErrorMessage } from '../api';
import { CarGallery } from '../components/CarGallery';
import { useAppContext } from '../context/AppContext';
import {
  Car,
  COUNTRY_LABELS,
  formatNumber,
  formatOriginalPrice,
  formatRub,
  PHONE_PATTERN,
  PHONE_TITLE,
  sanitizePhoneInput,
} from '../types';

export const CarDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user, favoriteIds, compareIds, toggleFavorite, toggleCompare } = useAppContext();

  const [car, setCar] = useState<Car | null>(null);
  const [loading, setLoading] = useState(true);

  const [contactName, setContactName] = useState(user?.full_name || '');
  const [contactPhone, setContactPhone] = useState(user?.phone || '');
  const [cityRf, setCityRf] = useState('Белгород');
  const [comment, setComment] = useState('');
  const [reqSent, setReqSent] = useState(false);
  const [reqError, setReqError] = useState('');

  useEffect(() => {
    if (user) {
      setContactName(user.full_name);
      setContactPhone(user.phone);
    }
  }, [user]);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    api
      .get<Car>(`/cars/${slug}`)
      .then((res) => setCar(res.data))
      .catch(() => setCar(null))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-primary"></div>
      </div>
    );
  }

  if (!car) {
    return (
      <div className="container py-5">
        <div className="alert alert-warning">
          Автомобиль не найден. <Link to="/catalog">Вернуться в каталог</Link>
        </div>
      </div>
    );
  }

  const isFav = favoriteIds.includes(car.id);
  const isCompared = compareIds.includes(car.id);
  const bd = car.price_breakdown;

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReqError('');
    try {
      await api.post('/requests', {
        request_type: car.country === 'Russia' ? 'inspection_rf' : 'import',
        contact_name: contactName,
        contact_phone: contactPhone,
        city_rf: cityRf,
        car_id: car.id,
        target_car_text: `${car.brand} ${car.model} (${car.year}, ${COUNTRY_LABELS[car.country] || car.country})`,
        budget_rub: car.turnkey_price_rub,
        requirements_summary: comment || 'Заявка со страницы карточки автомобиля',
      });
      setReqSent(true);
    } catch (err: any) {
      setReqError(getApiErrorMessage(err, 'Не удалось отправить заявку. Попробуйте позже.'));
    }
  };

  return (
    <div className="container py-4">
      <nav aria-label="breadcrumb" className="mb-3">
        <ol className="breadcrumb mb-0">
          <li className="breadcrumb-item">
            <Link to="/">Главная</Link>
          </li>
          <li className="breadcrumb-item">
            <Link to="/catalog">Каталог</Link>
          </li>
          <li className="breadcrumb-item active">
            {car.brand} {car.model} ({car.year})
          </li>
        </ol>
      </nav>

      <div className="row g-4">
        {/* Слева вывожу фотки и характеристики */}
        <div className="col-lg-7">
          <div className="card shadow-sm border-0 overflow-hidden mb-4">
            <CarGallery
              photos={car.gallery || []}
              fallbackUrl={car.image_url}
              brand={car.brand}
              model={car.model}
              year={car.year}
              country={car.country}
              sourcePlatform={car.source_platform}
              auctionGrade={car.auction_grade}
            />

            <div className="card-body">
              <h1 className="h2 fw-bold mb-1">
                {car.brand} {car.model} ({car.year} г.)
              </h1>
              <p className="text-muted mb-3">{car.generation}</p>
              <p className="mb-4">{car.description}</p>

              <h5 className="fw-bold mb-3">Технические характеристики и состояние</h5>
              <div className="table-responsive">
                <table className="table table-sm table-striped align-middle mb-0">
                  <tbody>
                    <tr>
                      <td className="text-muted">Страна и площадка</td>
                      <td className="fw-semibold">
                        {COUNTRY_LABELS[car.country]} ({car.source_platform})
                      </td>
                    </tr>
                    <tr>
                      <td className="text-muted">Пробег</td>
                      <td className="fw-semibold">{formatNumber(car.mileage_km)} км</td>
                    </tr>
                    <tr>
                      <td className="text-muted">Двигатель и мощность</td>
                      <td className="fw-semibold">
                        {car.engine_type}
                        {car.engine_volume_cc > 0 ? `, ${car.engine_volume_cc} см³` : ''} ({car.power_hp} л.с.)
                      </td>
                    </tr>
                    <tr>
                      <td className="text-muted">Коробка передач и привод</td>
                      <td className="fw-semibold">
                        {car.transmission} / {car.drive_type}
                      </td>
                    </tr>
                    <tr>
                      <td className="text-muted">Тип кузова / цвет / руль</td>
                      <td className="fw-semibold">
                        {car.body_type} / {car.color} / {car.steering_wheel} руль
                      </td>
                    </tr>
                    <tr>
                      <td className="text-muted">Оценка / диагностика</td>
                      <td className="fw-semibold">
                        {car.auction_grade || 'Проверен'} ({car.condition_note})
                      </td>
                    </tr>
                    <tr>
                      <td className="text-muted">Ориентировочный срок</td>
                      <td className="fw-semibold">{car.delivery_days} дней</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        {/* Справа показываю цену под ключ и форму заявки */}
        <div className="col-lg-5">
          <div className="card shadow-sm border-0 p-4 mb-4">
            <div className="text-muted small">Итоговая стоимость «под ключ» в РФ:</div>
            <div className="display-6 fw-bold text-primary mb-1">
              {formatRub(car.turnkey_price_rub)}
            </div>
            <div className="small text-muted mb-3">
              Цена на площадке: <strong>{formatOriginalPrice(car.price_original, car.currency)}</strong>
            </div>

            <div className="d-flex gap-2 mb-4">
              <button
                type="button"
                onClick={async () => {
                  if (!user) {
                    navigate('/login');
                    return;
                  }
                  try {
                    await toggleFavorite(car.id);
                  } catch {
                    // Если запрос упал — оставляю кнопку как была
                  }
                }}
                className={`btn flex-grow-1 ${isFav ? 'btn-danger' : 'btn-outline-danger'}`}
              >
                <i className={`bi ${isFav ? 'bi-heart-fill' : 'bi-heart'} me-1`}></i>
                {isFav ? 'В избранном' : 'В избранное'}
              </button>

              <button
                type="button"
                onClick={() => toggleCompare(car.id)}
                className={`btn flex-grow-1 ${isCompared ? 'btn-dark' : 'btn-outline-secondary'}`}
              >
                <i className="bi bi-arrow-left-right me-1"></i>
                {isCompared ? 'В сравнении' : 'Сравнить'}
              </button>
            </div>

            <h6 className="fw-bold mb-2">Детализация расчёта стоимости</h6>
            <table className="table table-sm mb-2">
              <tbody>
                <tr>
                  <td>Стоимость авто в рублях</td>
                  <td className="text-end fw-semibold text-nowrap">{formatRub(bd.car_price_rub)}</td>
                </tr>
                {car.country !== 'Russia' && (
                  <>
                    <tr>
                      <td>Таможенная пошлина РФ</td>
                      <td className="text-end fw-semibold text-nowrap">{formatRub(bd.customs_duty_rub)}</td>
                    </tr>
                    <tr>
                      <td>Утилизационный сбор</td>
                      <td className="text-end fw-semibold text-nowrap">{formatRub(bd.util_fee_rub)}</td>
                    </tr>
                    <tr>
                      <td>Фрахт и доставка до РФ</td>
                      <td className="text-end fw-semibold text-nowrap">{formatRub(bd.logistics_rub)}</td>
                    </tr>
                  </>
                )}
                <tr>
                  <td>
                    {car.country === 'Russia'
                      ? 'Выездная диагностика и сопровождение'
                      : 'СБКТС, ЭПТС, брокер и комиссия'}
                  </td>
                  <td className="text-end fw-semibold text-nowrap">{formatRub(bd.docs_and_commission_rub)}</td>
                </tr>
                {bd.repair_estimate_rub > 0 && (
                  <tr>
                    <td>Расчётный резерв на кузовной ремонт</td>
                    <td className="text-end fw-semibold text-nowrap">{formatRub(bd.repair_estimate_rub)}</td>
                  </tr>
                )}
                <tr className="table-primary fw-bold">
                  <td>Итого «под ключ»</td>
                  <td className="text-end text-nowrap">{formatRub(bd.total_price_rub)}</td>
                </tr>
              </tbody>
            </table>
            <div className="small text-muted">{bd.util_note}</div>
          </div>

          {/* Форма отправки заявки по этой машине */}
          <div className="card shadow-sm border-0 p-4">
            <h5 className="fw-bold mb-3">
              {car.country === 'Russia'
                ? 'Заказать выездной осмотр этого авто'
                : 'Оставить заявку на выкуп и привоз'}
            </h5>

            {reqSent ? (
              <div className="alert alert-success mb-0">
                Заявка успешно отправлена! Статус обработки можно отслеживать в{' '}
                <Link to="/cabinet">личном кабинете</Link>.
              </div>
            ) : (
              <form onSubmit={handleRequestSubmit}>
                {reqError && <div className="alert alert-danger small py-2 mb-2">{reqError}</div>}
                <div className="mb-2">
                  <label className="form-label small mb-1">Ваше имя</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                  />
                </div>
                <div className="mb-2">
                  <label className="form-label small mb-1">Телефон для связи</label>
                  <input
                    type="tel"
                    className="form-control form-control-sm"
                    placeholder="+7 (900) 000-00-00"
                    maxLength={18}
                    pattern={PHONE_PATTERN}
                    title={PHONE_TITLE}
                    required
                    value={contactPhone}
                    onChange={(e) => setContactPhone(sanitizePhoneInput(e.target.value))}
                  />
                </div>
                <div className="mb-2">
                  <label className="form-label small mb-1">Город доставки / осмотра в РФ</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    required
                    value={cityRf}
                    onChange={(e) => setCityRf(e.target.value)}
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label small mb-1">Комментарий (необязательно)</label>
                  <textarea
                    className="form-control form-control-sm"
                    rows={2}
                    placeholder="Пожелания по комплектации или проверке..."
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn btn-primary w-100">
                  Отправить заявку менеджеру
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
