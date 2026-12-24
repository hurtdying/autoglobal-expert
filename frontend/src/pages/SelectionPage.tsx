import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import api, { getApiErrorMessage } from '../api';
import { CarCard } from '../components/CarCard';
import { useAppContext } from '../context/AppContext';
import {
  COUNTRY_LABELS,
  formatNumber,
  formatRub,
  MatchedCar,
  PHONE_PATTERN,
  PHONE_TITLE,
  sanitizePhoneInput,
} from '../types';

const BUDGET_SLIDER_MIN = 1_000_000;
const BUDGET_SLIDER_MAX = 30_000_000;
const BUDGET_SLIDER_STEP = 100_000;
const BUDGET_MIN_ALLOWED = 100_000;
const BUDGET_MAX_INPUT = 500_000_000;

export const SelectionPage: React.FC = () => {
  const { user } = useAppContext();

  const [mode, setMode] = useState<'wizard' | 'weights'>('wizard');
  const [scenario, setScenario] = useState('city');
  const [budgetRub, setBudgetRub] = useState(2750000);
  const [budgetInput, setBudgetInput] = useState(() => formatNumber(2750000));
  const [allowRightHand, setAllowRightHand] = useState(true);
  const [maxDeliveryDays, setMaxDeliveryDays] = useState(65);
  const [minYear, setMinYear] = useState(2020);
  const [selectedCountries, setSelectedCountries] = useState<string[]>([]);

  const [wPrice, setWPrice] = useState(5);
  const [wYear, setWYear] = useState(4);
  const [wMileage, setWMileage] = useState(4);
  const [wPower, setWPower] = useState(3);
  const [wDelivery, setWDelivery] = useState(3);

  const [results, setResults] = useState<MatchedCar[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const matchAbortRef = useRef<AbortController | null>(null);

  const [reqOpen, setReqOpen] = useState(false);
  const [contactName, setContactName] = useState(user?.full_name || '');
  const [contactPhone, setContactPhone] = useState(user?.phone || '');
  const [cityRf, setCityRf] = useState('Белгород');
  const [reqSuccess, setReqSuccess] = useState(false);
  const [reqError, setReqError] = useState('');

  useEffect(() => {
    if (user) {
      setContactName((prev) => prev || user.full_name);
      setContactPhone((prev) => prev || user.phone);
    }
  }, [user]);

  const handleBudgetSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    setBudgetRub(val);
    setBudgetInput(formatNumber(val));
  };

  const handleBudgetInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, '');
    if (!digits) {
      setBudgetInput('');
      return;
    }
    const parsed = Math.min(BUDGET_MAX_INPUT, Number(digits));
    setBudgetRub(parsed);
    setBudgetInput(formatNumber(parsed));
  };

  const normalizeBudget = (): number => {
    const normalized = Math.max(BUDGET_MIN_ALLOWED, budgetRub || BUDGET_SLIDER_MIN);
    setBudgetRub(normalized);
    setBudgetInput(formatNumber(normalized));
    return normalized;
  };

  const runSelection = (overrideBudget?: number) => {
    matchAbortRef.current?.abort();
    const controller = new AbortController();
    matchAbortRef.current = controller;

    const activeBudget = Math.max(BUDGET_MIN_ALLOWED, overrideBudget ?? budgetRub);
    setLoading(true);
    setError('');
    api
      .post<MatchedCar[]>(
        '/selection/match',
        {
          mode,
          scenario,
          budget_rub: activeBudget,
          allow_right_hand: allowRightHand,
          max_delivery_days: maxDeliveryDays,
          min_year: minYear,
          countries: selectedCountries,
          body_types: [],
          engine_types: [],
          w_price: wPrice,
          w_year: wYear,
          w_mileage: wMileage,
          w_power: wPower,
          w_delivery: wDelivery,
        },
        { signal: controller.signal }
      )
      .then((res) => setResults(res.data))
      .catch((err) => {
        if (axios.isCancel(err)) return;
        setError('Не удалось выполнить подбор. Проверьте подключение к серверу.');
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
  };

  useEffect(() => {
    runSelection();
    return () => {
      matchAbortRef.current?.abort();
    };
  }, []);

  const toggleCountry = (code: string) => {
    setSelectedCountries((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const handleCreateCustomRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setReqError('');
    const summary =
      mode === 'wizard'
        ? `Сценарий: ${scenario}, бюджет до ${formatRub(budgetRub)}, год от ${minYear}, правый руль: ${allowRightHand ? 'допустим' : 'нет'}.`
        : `Веса (цена/год/пробег/мощность/срок): ${wPrice}/${wYear}/${wMileage}/${wPower}/${wDelivery}, бюджет до ${formatRub(budgetRub)}, год от ${minYear}, правый руль: ${allowRightHand ? 'допустим' : 'нет'}.`;
    try {
      await api.post('/requests', {
        request_type: 'import',
        contact_name: contactName,
        contact_phone: contactPhone,
        city_rf: cityRf,
        target_car_text: 'Индивидуальный подбор по анкете требований',
        budget_rub: budgetRub,
        requirements_summary: summary,
      });
      setReqSuccess(true);
    } catch (err: any) {
      setReqError(getApiErrorMessage(err, 'Не удалось отправить анкету. Попробуйте позже.'));
    }
  };

  return (
    <div className="container py-4">
      <h2 className="fw-bold mb-1">Подбор автомобиля по требованиям пользователя</h2>
      <p className="text-muted mb-4">
        Выберите жизненный сценарий в простом опроснике или настройте веса важности критериев вручную —
        система рассчитает процент совпадения (0–100%) по 5 рынкам
      </p>

      <div className="row g-4">
        {/* Слева настройки подбора */}
        <div className="col-lg-4">
          <div className="card shadow-sm border-0 p-3">
            <div className="btn-group w-100 mb-3" role="group">
              <button
                type="button"
                className={`btn btn-sm ${mode === 'wizard' ? 'btn-primary' : 'btn-outline-primary'}`}
                onClick={() => setMode('wizard')}
              >
                1. Простой опросник
              </button>
              <button
                type="button"
                className={`btn btn-sm ${mode === 'weights' ? 'btn-primary' : 'btn-outline-primary'}`}
                onClick={() => setMode('weights')}
              >
                2. Веса критериев
              </button>
            </div>

            {mode === 'wizard' && (
              <div className="mb-3">
                <label className="form-label fw-semibold small mb-1">
                  Основной сценарий эксплуатации
                </label>
                <select
                  className="form-select form-select-sm"
                  value={scenario}
                  onChange={(e) => setScenario(e.target.value)}
                >
                  <option value="city">Город и экономия топлива</option>
                  <option value="family">Семья, дети и вместительный багажник</option>
                  <option value="crossover">Кроссовер, клиренс и зимние дороги</option>
                  <option value="highway">Дальние трассы и динамика</option>
                  <option value="eco">Современный гибрид или электромобиль</option>
                </select>
              </div>
            )}

            <div className="mb-3">
              <label className="form-label fw-semibold small d-flex justify-content-between mb-1">
                <span>Ваш бюджет «под ключ»:</span>
                <span className="text-primary">{formatRub(budgetRub)}</span>
              </label>
              <div className="input-group input-group-sm mb-2">
                <input
                  type="text"
                  inputMode="numeric"
                  className="form-control"
                  value={budgetInput}
                  onChange={handleBudgetInputChange}
                  onBlur={normalizeBudget}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const valid = normalizeBudget();
                      runSelection(valid);
                    }
                  }}
                  placeholder="Например: 2 750 000"
                  aria-label="Бюджет под ключ в рублях"
                />
                <span className="input-group-text">₽</span>
              </div>
              <input
                type="range"
                className="form-range"
                min={BUDGET_SLIDER_MIN}
                max={BUDGET_SLIDER_MAX}
                step={BUDGET_SLIDER_STEP}
                value={Math.min(Math.max(budgetRub, BUDGET_SLIDER_MIN), BUDGET_SLIDER_MAX)}
                onChange={handleBudgetSliderChange}
              />
              <div className="d-flex justify-content-between text-muted" style={{ fontSize: '0.75rem' }}>
                <span>1 млн ₽</span>
                <span>15 млн ₽</span>
                <span>30+ млн ₽</span>
              </div>
            </div>

            <div className="row g-2 mb-3">
              <div className="col-6">
                <label className="form-label small mb-1">Год выпуска от</label>
                <input
                  type="number"
                  className="form-control form-control-sm"
                  min={2017}
                  max={2026}
                  value={minYear}
                  onChange={(e) => setMinYear(Number(e.target.value))}
                />
              </div>
              <div className="col-6">
                <label className="form-label small mb-1">Ожидание до (дн.)</label>
                <input
                  type="number"
                  className="form-control form-control-sm"
                  min={3}
                  max={120}
                  value={maxDeliveryDays}
                  onChange={(e) => setMaxDeliveryDays(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="form-check form-switch mb-3">
              <input
                className="form-check-input"
                type="checkbox"
                id="rhSwitch"
                checked={allowRightHand}
                onChange={(e) => setAllowRightHand(e.target.checked)}
              />
              <label className="form-check-label small" htmlFor="rhSwitch">
                Рассматривать правый руль (Япония)
              </label>
            </div>

            <div className="mb-3">
              <label className="form-label small fw-semibold mb-1">
                Рынки поиска (пусто = все 5 рынков)
              </label>
              <div className="d-flex flex-wrap gap-1">
                {Object.entries(COUNTRY_LABELS).map(([code, label]) => {
                  const active = selectedCountries.includes(code);
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => toggleCountry(code)}
                      className={`btn btn-sm ${
                        active ? 'btn-dark' : 'btn-outline-secondary'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {mode === 'weights' && (
              <div className="pt-3 mt-1 mb-3 border-top">
                <div className="small fw-bold mb-2">Важность критериев (от 1 до 5):</div>

                <label className="small d-flex justify-content-between">
                  <span>Выгода по цене / бюджету</span>
                  <strong>{wPrice}</strong>
                </label>
                <input
                  type="range"
                  className="form-range"
                  min={1}
                  max={5}
                  value={wPrice}
                  onChange={(e) => setWPrice(Number(e.target.value))}
                />

                <label className="small d-flex justify-content-between">
                  <span>Свежесть года выпуска</span>
                  <strong>{wYear}</strong>
                </label>
                <input
                  type="range"
                  className="form-range"
                  min={1}
                  max={5}
                  value={wYear}
                  onChange={(e) => setWYear(Number(e.target.value))}
                />

                <label className="small d-flex justify-content-between">
                  <span>Минимальный пробег</span>
                  <strong>{wMileage}</strong>
                </label>
                <input
                  type="range"
                  className="form-range"
                  min={1}
                  max={5}
                  value={wMileage}
                  onChange={(e) => setWMileage(Number(e.target.value))}
                />

                <label className="small d-flex justify-content-between">
                  <span>Мощность и оснащение</span>
                  <strong>{wPower}</strong>
                </label>
                <input
                  type="range"
                  className="form-range"
                  min={1}
                  max={5}
                  value={wPower}
                  onChange={(e) => setWPower(Number(e.target.value))}
                />

                <label className="small d-flex justify-content-between">
                  <span>Быстрота поставки</span>
                  <strong>{wDelivery}</strong>
                </label>
                <input
                  type="range"
                  className="form-range"
                  min={1}
                  max={5}
                  value={wDelivery}
                  onChange={(e) => setWDelivery(Number(e.target.value))}
                />
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                const valid = normalizeBudget();
                runSelection(valid);
              }}
              className="btn btn-primary w-100 mb-2"
            >
              <i className="bi bi-sliders me-1"></i>
              Рассчитать подбор
            </button>

            <button
              type="button"
              onClick={() => setReqOpen((v) => !v)}
              className="btn btn-outline-dark btn-sm w-100"
            >
              Не нашли идеальный вариант? Оставить заявку
            </button>

            {reqOpen && (
              <div className="mt-3 pt-3 border-top">
                {reqSuccess ? (
                  <div className="alert alert-success small mb-0">
                    Заявка по вашим параметрам сохранена! Проверьте статус в{' '}
                    <Link to="/cabinet">личном кабинете</Link>.
                  </div>
                ) : (
                  <form onSubmit={handleCreateCustomRequest}>
                    {reqError && <div className="alert alert-danger small py-2 mb-2">{reqError}</div>}
                    <div className="mb-2">
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Ваше имя"
                        required
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                      />
                    </div>
                    <div className="mb-2">
                      <input
                        type="tel"
                        className="form-control form-control-sm"
                        placeholder="Телефон (+7 900 000-00-00)"
                        maxLength={20}
                        pattern={PHONE_PATTERN}
                        title={PHONE_TITLE}
                        required
                        value={contactPhone}
                        onChange={(e) => setContactPhone(sanitizePhoneInput(e.target.value))}
                      />
                    </div>
                    <div className="mb-2">
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Город РФ"
                        required
                        value={cityRf}
                        onChange={(e) => setCityRf(e.target.value)}
                      />
                    </div>
                    <button type="submit" className="btn btn-success btn-sm w-100">
                      Отправить анкету менеджеру
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Справа вывожу подобранные варианты по рейтингу */}
        <div className="col-lg-8">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="fw-bold mb-0">
              Рекомендованные варианты ({results.length})
            </h5>
            <span className="small text-muted">
              Отсортировано по убыванию процента совпадения
            </span>
          </div>

          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary"></div>
            </div>
          ) : error ? (
            <div className="alert alert-danger">{error}</div>
          ) : results.length === 0 ? (
            <div className="alert alert-warning">
              Под заданные жёсткие ограничения (бюджет или тип руля) не подошёл ни один автомобиль.
              Попробуйте немного увеличить бюджет или разрешить больше рынков.
            </div>
          ) : (
            <div className="row g-4">
              {results.map((item) => (
                <div key={item.car.id} className="col-md-6">
                  <CarCard
                    car={item.car}
                    matchPercent={item.match_percent}
                    reasons={item.reasons}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
