import React, { useState } from 'react';
import { formatRub, SelectionRequestItem, STATUS_LABELS } from '../../types';

interface AdminRequestsTabProps {
  requests: SelectionRequestItem[];
  onSave: (id: number, status: string, comment: string) => void;
  onDelete: (id: number) => void;
}

export const AdminRequestsTab: React.FC<AdminRequestsTabProps> = ({
  requests,
  onSave,
  onDelete,
}) => {
  if (requests.length === 0) {
    return <div className="alert alert-secondary">Заявок пока нет.</div>;
  }

  return (
    <div className="d-flex flex-column gap-3">
      {requests.map((req) => (
        <RequestRowEditor key={req.id} req={req} onSave={onSave} onDelete={onDelete} />
      ))}
    </div>
  );
};

const RequestRowEditor: React.FC<{
  req: SelectionRequestItem;
  onSave: (id: number, status: string, comment: string) => void;
  onDelete: (id: number) => void;
}> = ({ req, onSave, onDelete }) => {
  const [status, setStatus] = useState(req.status);
  const [comment, setComment] = useState(req.manager_comment || '');
  const badgeInfo = STATUS_LABELS[req.status] || { text: req.status, badge: 'bg-secondary' };

  return (
    <div className="card shadow-sm border-0 p-3">
      <div className="row g-3 align-items-center">
        <div className="col-lg-6">
          <div className="d-flex align-items-center gap-2 mb-1">
            <strong>Заявка №{req.id}</strong>
            <span className={`badge ${badgeInfo.badge}`}>{badgeInfo.text}</span>
            <span className="small text-muted">
              {req.request_type === 'inspection_rf' ? 'Выездной осмотр РФ' : 'Импорт авто'}
            </span>
          </div>
          <div className="small">
            <strong>Клиент:</strong> {req.contact_name} ({req.contact_phone}) ·{' '}
            <strong>Город:</strong> {req.city_rf}
          </div>
          <div className="small">
            <strong>Объект:</strong> {req.target_car_text || 'По анкете'} ·{' '}
            <strong>Бюджет:</strong> {req.budget_rub > 0 ? formatRub(req.budget_rub) : '—'}
          </div>
          {req.requirements_summary && (
            <div className="small text-muted mt-1">{req.requirements_summary}</div>
          )}
        </div>

        <div className="col-lg-6">
          <div className="row g-2">
            <div className="col-sm-5">
              <select
                className="form-select form-select-sm"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="new">Новая заявка</option>
                <option value="in_progress">В работе у менеджера</option>
                <option value="completed">Подбор завершён</option>
                <option value="rejected">Отклонена</option>
              </select>
            </div>
            <div className="col-sm-7">
              <div className="input-group input-group-sm">
                <input
                  type="text"
                  className="form-control"
                  placeholder="Комментарий менеджера для клиента..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => onSave(req.id, status, comment)}
                  className="btn btn-success"
                >
                  Сохранить
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(req.id)}
                  className="btn btn-outline-danger"
                  title="Удалить заявку"
                  aria-label="Удалить заявку"
                >
                  <i className="bi bi-trash" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
