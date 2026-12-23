import React, { useEffect, useState } from 'react';
import { TariffSetting } from '../../types';

interface AdminTariffsTabProps {
  tariffs: TariffSetting[];
  onSave: (key: string, val: number) => void;
  onSyncCbr: () => void;
}

export const AdminTariffsTab: React.FC<AdminTariffsTabProps> = ({
  tariffs,
  onSave,
  onSyncCbr,
}) => {
  return (
    <div className="card shadow-sm border-0 p-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <h5 className="fw-bold mb-0">Справочник курсов валют и тарифов калькулятора</h5>
        <button
          type="button"
          onClick={onSyncCbr}
          className="btn btn-outline-primary btn-sm"
        >
          <i className="bi bi-arrow-repeat me-1"></i>
          Обновить курсы с сайта ЦБ РФ
        </button>
      </div>

      <div className="table-responsive">
        <table className="table align-middle mb-0">
          <thead className="table-light">
            <tr>
              <th>Код параметра</th>
              <th>Наименование</th>
              <th style={{ width: '240px' }}>Значение</th>
            </tr>
          </thead>
          <tbody>
            {tariffs.map((t) => (
              <TariffRowEditor key={t.key} tariff={t} onSave={onSave} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const TariffRowEditor: React.FC<{
  tariff: TariffSetting;
  onSave: (key: string, val: number) => void;
}> = ({ tariff, onSave }) => {
  const [val, setVal] = useState(tariff.value);

  useEffect(() => {
    setVal(tariff.value);
  }, [tariff.value]);

  const invalid = !Number.isFinite(val) || val <= 0;

  return (
    <tr>
      <td>
        <code>{tariff.key}</code>
      </td>
      <td>{tariff.name}</td>
      <td>
        <div className="input-group input-group-sm">
          <input
            type="number"
            step="0.1"
            min="0.01"
            className="form-control"
            value={val}
            onChange={(e) => setVal(Number(e.target.value))}
          />
          <span className="input-group-text">{tariff.unit}</span>
          <button
            type="button"
            disabled={invalid}
            onClick={() => onSave(tariff.key, val)}
            className="btn btn-primary"
          >
            ОК
          </button>
        </div>
      </td>
    </tr>
  );
};
