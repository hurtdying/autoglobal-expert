import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import api, { getApiErrorMessage } from '../api';
import { AdminCarsTab, CarPayload } from '../components/admin/AdminCarsTab';
import { AdminRequestsTab } from '../components/admin/AdminRequestsTab';
import { AdminTariffsTab } from '../components/admin/AdminTariffsTab';
import { useAppContext } from '../context/AppContext';
import { Car, SelectionRequestItem, TariffSetting } from '../types';

interface AdminStats {
  total_cars: number;
  total_users: number;
  total_requests: number;
  new_requests: number;
  in_progress_requests: number;
  completed_requests: number;
}

export const AdminPage: React.FC = () => {
  const { user, loadingAuth } = useAppContext();

  const [tab, setTab] = useState<'requests' | 'cars' | 'tariffs'>('requests');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [requests, setRequests] = useState<SelectionRequestItem[]>([]);
  const [cars, setCars] = useState<Car[]>([]);
  const [tariffs, setTariffs] = useState<TariffSetting[]>([]);
  const [infoMsg, setInfoMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const showToast = (msg: string, isError = false) => {
    if (isError) {
      setErrorMsg(msg);
      setInfoMsg('');
      setTimeout(() => setErrorMsg(''), 4500);
    } else {
      setInfoMsg(msg);
      setErrorMsg('');
      setTimeout(() => setInfoMsg(''), 3500);
    }
  };

  const refreshStats = () => {
    api
      .get<AdminStats>('/admin/stats')
      .then((r) => setStats(r.data))
      .catch(() => {
        // Если не загрузилось — не страшно, обновлю при следующем действии
      });
  };

  useEffect(() => {
    if (!user || user.role !== 'admin') return;
    Promise.all([
      api.get<AdminStats>('/admin/stats'),
      api.get<SelectionRequestItem[]>('/admin/requests'),
      api.get<Car[]>('/admin/cars'),
      api.get<TariffSetting[]>('/calculator/tariffs'),
    ])
      .then(([sRes, rRes, cRes, tRes]) => {
        setStats(sRes.data);
        setRequests(rRes.data);
        setCars(cRes.data);
        setTariffs(tRes.data);
      })
      .catch(() => showToast('Не удалось загрузить данные панели администратора', true));
  }, [user]);

  if (loadingAuth) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-primary"></div>
      </div>
    );
  }

  if (!user || user.role !== 'admin') {
    return <Navigate to="/login" replace />;
  }

  const handleUpdateRequest = async (
    id: number,
    newStatus: string,
    managerComment: string
  ) => {
    try {
      const res = await api.patch<SelectionRequestItem>(`/admin/requests/${id}`, {
        status: newStatus,
        manager_comment: managerComment,
      });
      setRequests((prev) => prev.map((r) => (r.id === id ? res.data : r)));
      refreshStats();
      showToast(`Заявка №${id} обновлена`);
    } catch (err: any) {
      showToast(getApiErrorMessage(err, `Не удалось обновить заявку №${id}`), true);
    }
  };

  const handleDeleteRequest = async (id: number) => {
    if (!window.confirm(`Удалить заявку №${id}?`)) return;
    try {
      await api.delete(`/admin/requests/${id}`);
      setRequests((prev) => prev.filter((r) => r.id !== id));
      refreshStats();
      showToast(`Заявка №${id} удалена`);
    } catch (err: any) {
      showToast(getApiErrorMessage(err, `Не удалось удалить заявку №${id}`), true);
    }
  };

  const handleCreateCar = async (payload: CarPayload): Promise<boolean> => {
    try {
      const res = await api.post<Car>('/admin/cars', payload);
      setCars((prev) => [res.data, ...prev]);
      refreshStats();
      showToast(`Автомобиль ${res.data.brand} ${res.data.model} добавлен в каталог`);
      return true;
    } catch (err: any) {
      showToast(getApiErrorMessage(err, 'Не удалось добавить автомобиль'), true);
      return false;
    }
  };

  const handleUpdateCar = async (
    carId: number,
    payload: CarPayload
  ): Promise<boolean> => {
    try {
      const res = await api.put<Car>(`/admin/cars/${carId}`, payload);
      setCars((prev) => prev.map((c) => (c.id === carId ? res.data : c)));
      showToast(`Карточка ${res.data.brand} ${res.data.model} обновлена`);
      return true;
    } catch (err: any) {
      showToast(getApiErrorMessage(err, 'Не удалось обновить автомобиль'), true);
      return false;
    }
  };

  const handleDeleteCar = async (carId: number) => {
    if (!window.confirm('Удалить эту карточку автомобиля из каталога?')) return;
    try {
      await api.delete(`/admin/cars/${carId}`);
      setCars((prev) => prev.filter((c) => c.id !== carId));
      refreshStats();
      showToast('Карточка автомобиля удалена');
    } catch (err: any) {
      showToast(getApiErrorMessage(err, 'Не удалось удалить автомобиль'), true);
    }
  };

  const handleTariffSave = async (key: string, value: number) => {
    try {
      const res = await api.put<TariffSetting>(`/admin/tariffs/${key}`, { value });
      setTariffs((prev) => prev.map((t) => (t.key === key ? res.data : t)));
      showToast(`Тариф «${res.data.name}» сохранён`);
    } catch (err: any) {
      showToast(getApiErrorMessage(err, 'Не удалось сохранить тариф'), true);
    }
  };

  const handleSyncCbr = async () => {
    try {
      await api.post('/calculator/sync-cbr');
      const r = await api.get<TariffSetting[]>('/calculator/tariffs');
      setTariffs(r.data);
      showToast('Курсы валют успешно синхронизированы с ЦБ РФ');
    } catch {
      showToast('Не удалось связаться с сервером ЦБ РФ (проверьте интернет-соединение)', true);
    }
  };

  return (
    <div className="container py-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <h2 className="fw-bold mb-0">Панель администратора и менеджера</h2>
        {infoMsg && <span className="badge bg-success fs-6">{infoMsg}</span>}
        {errorMsg && <span className="badge bg-danger fs-6">{errorMsg}</span>}
      </div>

      {/* Верхние карточки со статистикой */}
      {stats && (
        <div className="row g-3 mb-4">
          <div className="col-6 col-md-3">
            <div className="card border-0 shadow-sm p-3">
              <div className="text-muted small">Автомобилей в базе</div>
              <div className="fs-3 fw-bold">{stats.total_cars}</div>
            </div>
          </div>
          <div className="col-6 col-md-3">
            <div className="card border-0 shadow-sm p-3">
              <div className="text-muted small">Новых заявок</div>
              <div className="fs-3 fw-bold text-primary">{stats.new_requests}</div>
            </div>
          </div>
          <div className="col-6 col-md-3">
            <div className="card border-0 shadow-sm p-3">
              <div className="text-muted small">Заявок в работе</div>
              <div className="fs-3 fw-bold text-warning">{stats.in_progress_requests}</div>
            </div>
          </div>
          <div className="col-6 col-md-3">
            <div className="card border-0 shadow-sm p-3">
              <div className="text-muted small">Пользователей</div>
              <div className="fs-3 fw-bold">{stats.total_users}</div>
            </div>
          </div>
        </div>
      )}

      {/* Переключение разделов админки */}
      <ul className="nav nav-tabs mb-4">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === 'requests' ? 'active fw-bold' : ''}`}
            onClick={() => setTab('requests')}
          >
            Заявки клиентов ({requests.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === 'cars' ? 'active fw-bold' : ''}`}
            onClick={() => setTab('cars')}
          >
            Управление каталогом ({cars.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === 'tariffs' ? 'active fw-bold' : ''}`}
            onClick={() => setTab('tariffs')}
          >
            Тарифы и курсы валют ({tariffs.length})
          </button>
        </li>
      </ul>

      {tab === 'requests' && (
        <AdminRequestsTab
          requests={requests}
          onSave={handleUpdateRequest}
          onDelete={handleDeleteRequest}
        />
      )}

      {tab === 'cars' && (
        <AdminCarsTab
          cars={cars}
          onCreate={handleCreateCar}
          onUpdate={handleUpdateCar}
          onDelete={handleDeleteCar}
        />
      )}

      {tab === 'tariffs' && (
        <AdminTariffsTab
          tariffs={tariffs}
          onSave={handleTariffSave}
          onSyncCbr={handleSyncCbr}
        />
      )}
    </div>
  );
};
