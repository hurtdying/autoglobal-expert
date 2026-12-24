import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import api, { getApiErrorMessage } from '../api';
import { CarCard } from '../components/CarCard';
import { useAppContext } from '../context/AppContext';
import {
  Car,
  clampNumber,
  COUNTRY_LABELS,
  formatOriginalPrice,
  formatRub,
  MAX_BUDGET_RUB,
  PHONE_PATTERN,
  PHONE_TITLE,
  sanitizePhoneInput,
  SavedCalculation,
  SelectionRequestItem,
  STATUS_LABELS,
} from '../types';

export const CabinetPage: React.FC = () => {
  const { user, loadingAuth, favoriteIds } = useAppContext();

  const [tab, setTab] = useState<'favorites' | 'calculations' | 'requests'>('favorites');
  const [favCars, setFavCars] = useState<Car[]>([]);
  const [calculations, setCalculations] = useState<SavedCalculation[]>([]);
  const [requests, setRequests] = useState<SelectionRequestItem[]>([]);

  const [reqType, setReqType] = useState('import');
  const [contactPhone, setContactPhone] = useState(user?.phone || '');
  const [cityRf, setCityRf] = useState('Белгород');
  const [targetCar, setTargetCar] = useState('');
  const [budgetRub, setBudgetRub] = useState(2500000);
  const [reqSummary, setReqSummary] = useState('');
  const [createdAlert, setCreatedAlert] = useState(false);
  const [error, setError] = useState('');
  const [reqError, setReqError] = useState('');
  const [reqActionError, setReqActionError] = useState('');
  const [editingReqId, setEditingReqId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState({
    request_type: 'import',
    contact_phone: '',
    city_rf: 'Белгород',
    target_car_text: '',
    budget_rub: 0,
    requirements_summary: '',
  });

  useEffect(() => {
    if (!user) return;
    setContactPhone((prev) => prev || user.phone);
    setError('');
    Promise.all([
      api.get<SavedCalculation[]>('/cabinet/calculations'),
      api.get<SelectionRequestItem[]>('/cabinet/requests'),
    ])
      .then(([calcRes, reqRes]) => {
        setCalculations(calcRes.data);
        setRequests(reqRes.data);
      })
      .catch(() => setError('Не удалось загрузить данные личного кабинета.'));
  }, [user]);

  useEffect(() => {
    if (!user) return;
    api
      .get<Car[]>('/cabinet/favorites')
      .then((res) => setFavCars(res.data))
      .catch(() => setError('Не удалось загрузить избранные автомобили.'));
  }, [user, favoriteIds.length]);

  if (loadingAuth) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-primary"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const handleDeleteCalc = async (id: number) => {
    setError('');
    try {
      await api.delete(`/cabinet/calculations/${id}`);
      setCalculations((prev) => prev.filter((c) => c.id !== id));
    } catch {
      setError('Не удалось удалить расчёт.');
    }
  };

  const handleNewRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setReqError('');
    try {
      const res = await api.post<SelectionRequestItem>('/requests', {
        request_type: reqType,
        contact_name: user.full_name,
        contact_phone: contactPhone,
        city_rf: cityRf,
        target_car_text: targetCar,
        budget_rub: budgetRub,
        requirements_summary: reqSummary,
      });
      setRequests((prev) => [res.data, ...prev]);
      setTargetCar('');
      setReqSummary('');
      setCreatedAlert(true);
      setTimeout(() => setCreatedAlert(false), 3500);
    } catch (err: any) {
      setReqError(getApiErrorMessage(err, 'Не удалось отправить заявку.'));
    }
  };

  const startEditRequest = (r: SelectionRequestItem) => {
    setReqActionError('');
    setEditingReqId(r.id);
    setEditForm({
      request_type: r.request_type,
      contact_phone: r.contact_phone,
      city_rf: r.city_rf,
      target_car_text: r.target_car_text,
      budget_rub: r.budget_rub,
      requirements_summary: r.requirements_summary,
    });
  };

  const cancelEditRequest = () => {
    setEditingReqId(null);
    setReqActionError('');
  };

  const handleSaveRequest = async (e: React.FormEvent, id: number) => {
    e.preventDefault();
    setReqActionError('');
    try {
      const res = await api.put<SelectionRequestItem>(`/cabinet/requests/${id}`, editForm);
      setRequests((prev) => prev.map((item) => (item.id === id ? res.data : item)));
      setEditingReqId(null);
    } catch (err: any) {
      setReqActionError(getApiErrorMessage(err, 'Не удалось сохранить изменения.'));
    }
  };

  const handleDeleteRequest = async (id: number) => {
    setReqActionError('');
    try {
      await api.delete(`/cabinet/requests/${id}`);
      setRequests((prev) => prev.filter((item) => item.id !== id));
      if (editingReqId === id) {
        setEditingReqId(null);
      }
    } catch (err: any) {
      setReqActionError(getApiErrorMessage(err, 'Не удалось удалить заявку.'));
    }
  };

  return (
    <div className="container py-4">
      <div className="card shadow-sm border-0 p-4 mb-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div>
            <h3 className="fw-bold mb-1">Личный кабинет пользователя</h3>
            <div className="text-muted">
              {user.full_name} • {user.email}{' '}
              {user.phone ? `• ${user.phone}` : ''}
            </div>
          </div>
          <span className="badge bg-dark fs-6">
            Роль: {user.role === 'admin' ? 'Администратор' : 'Клиент'}
          </span>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {/* Вкладки личного кабинета */}
      <ul className="nav nav-pills mb-4 gap-2">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === 'favorites' ? 'active' : 'bg-white text-dark border'}`}
            onClick={() => setTab('favorites')}
          >
            <i className="bi bi-heart-fill me-1 text-danger"></i>
            Избранные авто ({favCars.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === 'calculations' ? 'active' : 'bg-white text-dark border'}`}
            onClick={() => setTab('calculations')}
          >
            <i className="bi bi-calculator me-1"></i>
            Сохранённые расчёты ({calculations.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === 'requests' ? 'active' : 'bg-white text-dark border'}`}
            onClick={() => setTab('requests')}
          >
            <i className="bi bi-card-checklist me-1"></i>
            Мои заявки ({requests.length})
          </button>
        </li>
      </ul>

      {/* Избранные машины */}
      {tab === 'favorites' && (
        <div>
          {favCars.length === 0 ? (
            <div className="alert alert-secondary">
              У вас пока нет автомобилей в избранном. Нажмите на иконку сердечка на любой карточке в каталоге.
            </div>
          ) : (
            <div className="row g-4">
              {favCars.map((car) => (
                <div key={car.id} className="col-md-6 col-lg-4">
                  <CarCard car={car} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Сохранённые расчёты */}
      {tab === 'calculations' && (
        <div className="card shadow-sm border-0 p-3">
          {calculations.length === 0 ? (
            <div className="alert alert-secondary mb-0">
              Сохранённых расчётов пока нет. Рассчитайте любой автомобиль на странице калькулятора и нажмите «Сохранить».
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Название</th>
                    <th>Параметры</th>
                    <th>Цена лота</th>
                    <th>Пошлина + утиль</th>
                    <th>Итого «под ключ»</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {calculations.map((c) => (
                    <tr key={c.id}>
                      <td className="fw-semibold">{c.title}</td>
                      <td className="small text-muted">
                        {COUNTRY_LABELS[c.country]}, {c.year} г., {c.engine_type} ({c.power_hp} л.с.)
                      </td>
                      <td>{formatOriginalPrice(c.price_original, c.currency)}</td>
                      <td>{formatRub(c.customs_duty_rub + c.util_fee_rub)}</td>
                      <td className="fw-bold text-primary">{formatRub(c.total_price_rub)}</td>
                      <td className="text-end">
                        <button
                          type="button"
                          onClick={() => handleDeleteCalc(c.id)}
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
          )}
        </div>
      )}

      {/* Мои заявки на подбор и осмотр */}
      {tab === 'requests' && (
        <div className="row g-4">
          <div className="col-lg-7">
            <div className="card shadow-sm border-0 p-3">
              <h5 className="fw-bold mb-3">История моих заявок</h5>
              {reqActionError && (
                <div className="alert alert-danger small">{reqActionError}</div>
              )}
              {requests.length === 0 ? (
                <div className="alert alert-secondary mb-0">
                  Вы ещё не отправляли заявок на подбор или выездной осмотр.
                </div>
              ) : (
                <div>
                  {requests.map((r, idx) => {
                    const st = STATUS_LABELS[r.status] || {
                      text: r.status,
                      badge: 'bg-secondary',
                    };
                    const isEditing = editingReqId === r.id;
                    return (
                      <div
                        key={r.id}
                        className={`py-3 ${idx < requests.length - 1 ? 'border-bottom' : ''}`}
                      >
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <span className="fw-bold">
                            Заявка №{r.id} ·{' '}
                            {r.request_type === 'inspection_rf'
                              ? 'Выездной осмотр в РФ'
                              : 'Импорт авто под ключ'}
                          </span>
                          <span className={`badge ${st.badge}`}>{st.text}</span>
                        </div>
                        {isEditing ? (
                          <form onSubmit={(e) => handleSaveRequest(e, r.id)} className="mt-2">
                            <div className="row g-2 mb-2">
                              <div className="col-sm-6">
                                <label className="form-label small fw-semibold mb-1">Тип услуги</label>
                                <select
                                  className="form-select form-select-sm"
                                  value={editForm.request_type}
                                  onChange={(e) =>
                                    setEditForm((prev) => ({
                                      ...prev,
                                      request_type: e.target.value,
                                    }))
                                  }
                                >
                                  <option value="import">Импорт авто под ключ</option>
                                  <option value="inspection_rf">Выездной осмотр в РФ</option>
                                </select>
                              </div>
                              <div className="col-sm-6">
                                <label className="form-label small fw-semibold mb-1">Телефон</label>
                                <input
                                  type="tel"
                                  className="form-control form-control-sm"
                                  maxLength={18}
                                  pattern={PHONE_PATTERN}
                                  title={PHONE_TITLE}
                                  required
                                  value={editForm.contact_phone}
                                  onChange={(e) =>
                                    setEditForm((prev) => ({
                                      ...prev,
                                      contact_phone: sanitizePhoneInput(e.target.value),
                                    }))
                                  }
                                />
                              </div>
                              <div className="col-sm-6">
                                <label className="form-label small fw-semibold mb-1">Город РФ</label>
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  required
                                  value={editForm.city_rf}
                                  onChange={(e) =>
                                    setEditForm((prev) => ({
                                      ...prev,
                                      city_rf: e.target.value,
                                    }))
                                  }
                                />
                              </div>
                              <div className="col-sm-6">
                                <label className="form-label small fw-semibold mb-1">Бюджет, ₽</label>
                                <input
                                  type="number"
                                  className="form-control form-control-sm"
                                  min={0}
                                  max={MAX_BUDGET_RUB}
                                  step={50000}
                                  value={editForm.budget_rub}
                                  onChange={(e) =>
                                    setEditForm((prev) => ({
                                      ...prev,
                                      budget_rub: clampNumber(e.target.value, MAX_BUDGET_RUB),
                                    }))
                                  }
                                />
                              </div>
                            </div>
                            <div className="mb-2">
                              <label className="form-label small fw-semibold mb-1">Желаемый авто</label>
                              <input
                                type="text"
                                className="form-control form-control-sm"
                                value={editForm.target_car_text}
                                onChange={(e) =>
                                  setEditForm((prev) => ({
                                    ...prev,
                                    target_car_text: e.target.value,
                                  }))
                                }
                              />
                            </div>
                            <div className="mb-2">
                              <label className="form-label small fw-semibold mb-1">Требования</label>
                              <textarea
                                className="form-control form-control-sm"
                                rows={2}
                                value={editForm.requirements_summary}
                                onChange={(e) =>
                                  setEditForm((prev) => ({
                                    ...prev,
                                    requirements_summary: e.target.value,
                                  }))
                                }
                              />
                            </div>
                            <div className="d-flex gap-2">
                              <button type="submit" className="btn btn-primary btn-sm">
                                Сохранить
                              </button>
                              <button
                                type="button"
                                onClick={cancelEditRequest}
                                className="btn btn-outline-secondary btn-sm"
                              >
                                Отмена
                              </button>
                            </div>
                          </form>
                        ) : (
                          <>
                            <div className="small mb-1">
                              <strong>Желаемый авто:</strong> {r.target_car_text || 'По анкете требований'}
                            </div>
                            <div className="small mb-1">
                              <strong>Город:</strong> {r.city_rf} · <strong>Бюджет:</strong>{' '}
                              {r.budget_rub > 0 ? formatRub(r.budget_rub) : 'Не указан'}
                            </div>
                            {r.requirements_summary && (
                              <div className="small text-muted mb-1">{r.requirements_summary}</div>
                            )}
                            {r.manager_comment && (
                              <div className="mt-2 ps-3 border-start border-2 small text-dark">
                                <strong>Ответ менеджера:</strong> {r.manager_comment}
                              </div>
                            )}
                            {/* Показываю правку и удаление только пока заявку ещё не взяли в работу */}
                            {r.status === 'new' && (
                              <div className="d-flex gap-2 mt-2">
                                <button
                                  type="button"
                                  onClick={() => startEditRequest(r)}
                                  className="btn btn-outline-primary btn-sm"
                                >
                                  Редактировать
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteRequest(r.id)}
                                  className="btn btn-outline-danger btn-sm"
                                >
                                  Удалить
                                </button>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="col-lg-5">
            <div className="card shadow-sm border-0 p-4">
              <h5 className="fw-bold mb-3">Подать новую заявку</h5>
              {createdAlert && (
                <div className="alert alert-success small">
                  Заявка отправлена менеджеру!
                </div>
              )}
              {reqError && <div className="alert alert-danger small">{reqError}</div>}
              <form onSubmit={handleNewRequest}>
                <div className="mb-2">
                  <label className="form-label small fw-semibold">Тип услуги</label>
                  <select
                    className="form-select form-select-sm"
                    value={reqType}
                    onChange={(e) => setReqType(e.target.value)}
                  >
                    <option value="import">Привоз автомобиля под ключ из-за рубежа</option>
                    <option value="inspection_rf">Выездной осмотр автомобиля в городе РФ</option>
                  </select>
                </div>
                <div className="mb-2">
                  <label className="form-label small fw-semibold">Телефон для связи</label>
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
                  <label className="form-label small fw-semibold">Город РФ</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    required
                    value={cityRf}
                    onChange={(e) => setCityRf(e.target.value)}
                  />
                </div>
                <div className="mb-2">
                  <label className="form-label small fw-semibold">
                    Интересующая марка/модель или ссылка на объявление
                  </label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Например: Kia Sportage / Geely Coolray"
                    required
                    value={targetCar}
                    onChange={(e) => setTargetCar(e.target.value)}
                  />
                </div>
                <div className="mb-2">
                  <label className="form-label small fw-semibold">Ориентировочный бюджет, ₽</label>
                  <input
                    type="number"
                    className="form-control form-control-sm"
                    min={0}
                    max={MAX_BUDGET_RUB}
                    step={50000}
                    value={budgetRub}
                    onChange={(e) => setBudgetRub(clampNumber(e.target.value, MAX_BUDGET_RUB))}
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label small fw-semibold">Требования к автомобилю</label>
                  <textarea
                    className="form-control form-control-sm"
                    rows={3}
                    placeholder="Год, пробег, комплектация, цвет..."
                    value={reqSummary}
                    onChange={(e) => setReqSummary(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn btn-primary w-100">
                  Отправить заявку
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
