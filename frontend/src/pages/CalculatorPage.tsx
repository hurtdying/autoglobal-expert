import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Link, useNavigate } from 'react-router-dom';
import api, { getApiErrorMessage } from '../api';
import { useAppContext } from '../context/AppContext';
import {
  clampNumber,
  COUNTRY_LABELS,
  formatOriginalPrice,
  formatRub,
  MAX_PRICE_BY_CURRENCY,
  MAX_REPAIR_RUB,
  PriceBreakdown,
  TariffSetting,
} from '../types';

const COUNTRY_DEFAULT_CURRENCY: Record<string, { currency: string; defaultPrice: number }> = {
  Japan: { currency: 'JPY', defaultPrice: 2150000 },
  Korea: { currency: 'KRW', defaultPrice: 24500000 },
  China: { currency: 'CNY', defaultPrice: 115000 },
  USA: { currency: 'USD', defaultPrice: 13500 },
  Russia: { currency: 'RUB', defaultPrice: 2450000 },
};

export const CalculatorPage: React.FC = () => {
  const { user } = useAppContext();
  const navigate = useNavigate();

  const [country, setCountry] = useState('Japan');
  const [currency, setCurrency] = useState('JPY');
  const [priceOriginal, setPriceOriginal] = useState(2150000);
  const [year, setYear] = useState(2022);
  const [engineType, setEngineType] = useState('Бензин');
  const [engineVolumeCc, setEngineVolumeCc] = useState(1500);
  const [powerHp, setPowerHp] = useState(140);
  const [repairEstimateRub, setRepairEstimateRub] = useState(0);

  const [saveTitle, setSaveTitle] = useState('');
  const [savedMsg, setSavedMsg] = useState(false);
  const [saveError, setSaveError] = useState('');

  const [breakdown, setBreakdown] = useState<PriceBreakdown | null>(null);
  const [calcError, setCalcError] = useState('');
  const [tariffs, setTariffs] = useState<TariffSetting[]>([]);

  useEffect(() => {
    api
      .get<TariffSetting[]>('/calculator/tariffs')
      .then((res) => setTariffs(res.data))
      .catch(() => {
        // Если курсы не пришли — просто скрываю этот блок
      });
  }, []);

  const handleCountryChange = (newCountry: string) => {
    setCountry(newCountry);
    const preset = COUNTRY_DEFAULT_CURRENCY[newCountry];
    if (preset) {
      setCurrency(preset.currency);
      setPriceOriginal(preset.defaultPrice);
    }
    if (newCountry !== 'USA') {
      setRepairEstimateRub(0);
    } else {
      setRepairEstimateRub(150000);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    const maxPrice = MAX_PRICE_BY_CURRENCY[currency] ?? 200_000_000;
    if (!Number.isFinite(priceOriginal) || priceOriginal <= 0) {
      setCalcError('Укажите положительную стоимость автомобиля.');
      return;
    }
    if (priceOriginal > maxPrice) {
      setCalcError(`Максимальная стоимость для ${currency}: ${formatOriginalPrice(maxPrice, currency)}.`);
      return;
    }
    if (!Number.isFinite(year) || year < 1990 || year > 2027) {
      setCalcError('Укажите год выпуска от 1990 до 2027.');
      return;
    }
    if (!Number.isFinite(powerHp) || powerHp < 1 || powerHp > 2500) {
      setCalcError('Укажите мощность двигателя от 1 до 2500 л.с.');
      return;
    }
    if (!Number.isFinite(repairEstimateRub) || repairEstimateRub < 0) {
      setCalcError('Резерв на ремонт не может быть отрицательным.');
      return;
    }
    if (repairEstimateRub > MAX_REPAIR_RUB) {
      setCalcError(`Максимальный резерв на ремонт: ${formatRub(MAX_REPAIR_RUB)}.`);
      return;
    }
    setCalcError('');
    const timer = setTimeout(() => {
      api
        .post<PriceBreakdown>(
          '/calculator/calculate',
          {
            country,
            currency,
            price_original: priceOriginal,
            year,
            engine_type: engineType,
            engine_volume_cc: engineType === 'Электро' ? 0 : engineVolumeCc,
            power_hp: powerHp,
            repair_estimate_rub: repairEstimateRub,
          },
          { signal: controller.signal }
        )
        .then((res) => setBreakdown(res.data))
        .catch((err) => {
          if (axios.isCancel(err)) return;
          setCalcError(getApiErrorMessage(err, 'Не удалось выполнить расчёт.'));
        });
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    country,
    currency,
    priceOriginal,
    year,
    engineType,
    engineVolumeCc,
    powerHp,
    repairEstimateRub,
  ]);

  const handleSaveCalculation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    setSaveError('');
    try {
      await api.post('/cabinet/calculations', {
        title:
          saveTitle.trim() ||
          `${COUNTRY_LABELS[country]} (${year} г., ${powerHp} л.с.)`,
        country,
        currency,
        price_original: priceOriginal,
        year,
        engine_type: engineType,
        engine_volume_cc: engineType === 'Электро' ? 0 : engineVolumeCc,
        power_hp: powerHp,
        repair_estimate_rub: repairEstimateRub,
      });
      setSavedMsg(true);
      setTimeout(() => setSavedMsg(false), 4000);
    } catch (err: any) {
      setSaveError(getApiErrorMessage(err, 'Не удалось сохранить расчёт.'));
    }
  };

  const currencyRates = tariffs.filter((t) => t.key.startsWith('rate_'));

  return (
    <div className="container py-4">
      <h2 className="fw-bold mb-1">Калькулятор стоимости автомобиля «под ключ»</h2>
      <p className="text-muted mb-4">
        Расчёт итоговой цены с учётом курсов валют, возрастных ставок таможенной пошлины,
        порога мощности 160 л.с. для утилизационного сбора и доставки
      </p>

      {/* Блок с курсами валют */}
      {currencyRates.length > 0 && (
        <div className="bg-white border rounded px-3 py-2 mb-4 d-flex flex-wrap gap-3 small">
          {currencyRates.map((r) => (
            <span key={r.key} className="text-muted">
              {r.name}: <strong className="text-dark text-nowrap">{r.value} {r.unit}</strong>
            </span>
          ))}
        </div>
      )}

      <div className="row g-4">
        {/* Форма с параметрами расчёта */}
        <div className="col-lg-6">
          <div className="card shadow-sm border-0 p-4">
            <h5 className="fw-bold mb-3">Параметры автомобиля</h5>

            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Страна приобретения</label>
                <select
                  className="form-select"
                  value={country}
                  onChange={(e) => handleCountryChange(e.target.value)}
                >
                  {Object.entries(COUNTRY_LABELS).map(([code, label]) => (
                    <option key={code} value={code}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-md-6">
                <label className="form-label small fw-semibold">Валюта цены</label>
                <select
                  className="form-select"
                  value={currency}
                  onChange={(e) => {
                    const nextCur = e.target.value;
                    setCurrency(nextCur);
                    const nextMax = MAX_PRICE_BY_CURRENCY[nextCur] ?? 200_000_000;
                    setPriceOriginal((prev) => Math.min(prev, nextMax));
                  }}
                >
                  <option value="JPY">JPY (Японская иена)</option>
                  <option value="KRW">KRW (Корейская вона)</option>
                  <option value="CNY">CNY (Китайский юань)</option>
                  <option value="USD">USD (Доллар США)</option>
                  <option value="RUB">RUB (Российский рубль)</option>
                </select>
              </div>

              <div className="col-md-6">
                <label className="form-label small fw-semibold">
                  Стоимость авто ({currency})
                </label>
                <input
                  type="number"
                  className="form-control"
                  min={1}
                  max={MAX_PRICE_BY_CURRENCY[currency] ?? 200_000_000}
                  value={priceOriginal}
                  onChange={(e) =>
                    setPriceOriginal(
                      clampNumber(e.target.value, MAX_PRICE_BY_CURRENCY[currency] ?? 200_000_000)
                    )
                  }
                />
              </div>

              <div className="col-md-6">
                <label className="form-label small fw-semibold">Год выпуска</label>
                <input
                  type="number"
                  className="form-control"
                  min={1990}
                  max={2027}
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                />
              </div>

              <div className="col-md-4">
                <label className="form-label small fw-semibold">Тип двигателя</label>
                <select
                  className="form-select"
                  value={engineType}
                  onChange={(e) => setEngineType(e.target.value)}
                >
                  <option value="Бензин">Бензин</option>
                  <option value="Дизель">Дизель</option>
                  <option value="Гибрид">Гибрид</option>
                  <option value="Электро">Электро</option>
                </select>
              </div>

              <div className="col-md-4">
                <label className="form-label small fw-semibold">Объём, см³</label>
                <input
                  type="number"
                  className="form-control"
                  disabled={engineType === 'Электро'}
                  min={0}
                  max={12000}
                  step={100}
                  value={engineType === 'Электро' ? 0 : engineVolumeCc}
                  onChange={(e) => setEngineVolumeCc(clampNumber(e.target.value, 12000))}
                />
              </div>

              <div className="col-md-4">
                <label className="form-label small fw-semibold">Мощность, л.с.</label>
                <input
                  type="number"
                  className="form-control"
                  min={40}
                  max={1000}
                  value={powerHp}
                  onChange={(e) => setPowerHp(Number(e.target.value))}
                />
              </div>

              <div className="col-12">
                <label className="form-label small fw-semibold">
                  Резерв на кузовной ремонт / ТО в РФ, ₽ (для страховых аукционов США)
                </label>
                <input
                  type="number"
                  className="form-control"
                  min={0}
                  max={MAX_REPAIR_RUB}
                  step={10000}
                  value={repairEstimateRub}
                  onChange={(e) =>
                    setRepairEstimateRub(clampNumber(e.target.value, MAX_REPAIR_RUB))
                  }
                />
              </div>
            </div>

            <div className="alert alert-light border text-dark small mt-3 mb-0">
              <strong>Подсказка по возрасту и мощности:</strong> самая выгодная таможенная ставка
              действует на проходные авто возрастом <strong>3–5 лет</strong>, а при мощности до{' '}
              <strong>160 л.с.</strong> применяется льготный утилизационный сбор для физлиц.
            </div>
          </div>
        </div>

        {/* Итоговый расчёт справа */}
        <div className="col-lg-6">
          <div className="card shadow-sm border-0 p-4">
            <h5 className="fw-bold mb-3">Постатейная смета расходов</h5>

            {calcError ? (
              <div className="alert alert-danger mb-0">{calcError}</div>
            ) : breakdown ? (
              <>
                <div className="bg-primary-subtle rounded p-3 mb-3">
                  <div className="small text-muted">Ориентировочная цена «под ключ» в РФ:</div>
                  <div className="display-6 fw-bold text-primary">
                    {formatRub(breakdown.total_price_rub)}
                  </div>
                  <div className="small text-dark mt-1">{breakdown.util_note}</div>
                </div>

                <table className="table table-sm align-middle">
                  <tbody>
                    <tr>
                      <td>
                        Цена лота ({formatOriginalPrice(priceOriginal, currency)}) в рублях
                      </td>
                      <td className="text-end fw-semibold">
                        {formatRub(breakdown.car_price_rub)}
                      </td>
                    </tr>
                    <tr>
                      <td>Таможенная пошлина РФ</td>
                      <td className="text-end fw-semibold">
                        {formatRub(breakdown.customs_duty_rub)}
                      </td>
                    </tr>
                    <tr>
                      <td>Утилизационный сбор</td>
                      <td className="text-end fw-semibold">
                        {formatRub(breakdown.util_fee_rub)}
                      </td>
                    </tr>
                    <tr>
                      <td>Международная логистика и фрахт</td>
                      <td className="text-end fw-semibold">
                        {formatRub(breakdown.logistics_rub)}
                      </td>
                    </tr>
                    <tr>
                      <td>СБКТС, ЭПТС, услуги брокера и сопровождение</td>
                      <td className="text-end fw-semibold">
                        {formatRub(breakdown.docs_and_commission_rub)}
                      </td>
                    </tr>
                    {breakdown.repair_estimate_rub > 0 && (
                      <tr>
                        <td>Резерв на ремонт / обслуживание</td>
                        <td className="text-end fw-semibold">
                          {formatRub(breakdown.repair_estimate_rub)}
                        </td>
                      </tr>
                    )}
                    <tr className="table-dark fw-bold">
                      <td>ИТОГО «ПОД КЛЮЧ»</td>
                      <td className="text-end">{formatRub(breakdown.total_price_rub)}</td>
                    </tr>
                  </tbody>
                </table>

                <form onSubmit={handleSaveCalculation} className="mt-3 pt-3 border-top">
                  <label className="form-label small fw-semibold">
                    Сохранить смету в личном кабинете
                  </label>
                  <div className="input-group">
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Название расчёта (например, Honda Vezel 2022)"
                      value={saveTitle}
                      onChange={(e) => setSaveTitle(e.target.value)}
                    />
                    <button type="submit" className="btn btn-success">
                      <i className="bi bi-bookmark-check me-1"></i>
                      Сохранить
                    </button>
                  </div>
                  {savedMsg && (
                    <div className="text-success small mt-2">
                      Расчёт успешно сохранён в <Link to="/cabinet">личном кабинете</Link>!
                    </div>
                  )}
                  {saveError && <div className="text-danger small mt-2">{saveError}</div>}
                </form>
              </>
            ) : (
              <div className="text-center py-4">
                <div className="spinner-border text-primary"></div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
