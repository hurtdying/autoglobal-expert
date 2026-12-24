import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { getApiErrorMessage } from '../api';
import { useAppContext } from '../context/AppContext';
import {
  EMAIL_PATTERN,
  PASSWORD_PATTERN,
  PHONE_PATTERN,
  PHONE_TITLE,
  sanitizePhoneInput,
  User,
} from '../types';

interface TokenResp {
  access_token: string;
  user: User;
}

export const LoginPage: React.FC = () => {
  const { setAuthData } = useAppContext();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await api.post<TokenResp>('/auth/login', { email, password });
      setAuthData(res.data.access_token, res.data.user);
      navigate(res.data.user.role === 'admin' ? '/admin' : '/cabinet');
    } catch (err: any) {
      setError(getApiErrorMessage(err, 'Ошибка входа. Проверьте логин и пароль.'));
    }
  };

  return (
    <div className="container py-5" style={{ maxWidth: '460px' }}>
      <div className="card shadow-sm border-0 p-4">
        <h3 className="fw-bold mb-3 text-center">Вход в личный кабинет</h3>

        {error && <div className="alert alert-danger small">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label small fw-semibold">Email</label>
            <input
              type="email"
              className="form-control"
              maxLength={120}
              pattern={EMAIL_PATTERN}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="mb-3">
            <label className="form-label small fw-semibold">Пароль</label>
            <input
              type="password"
              className="form-control"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary w-100 mb-3">
            Войти
          </button>
        </form>

        <div className="bg-light border rounded p-3 small mb-3">
          <div className="fw-semibold mb-2">Быстрый вход для проверки и защиты:</div>
          <div className="d-flex gap-2">
            <button
              type="button"
              className="btn btn-outline-dark btn-sm flex-grow-1"
              onClick={() => {
                setEmail('student@autoselect.ru');
                setPassword('user123');
              }}
            >
              Клиент
            </button>
            <button
              type="button"
              className="btn btn-outline-warning text-dark btn-sm flex-grow-1"
              onClick={() => {
                setEmail('admin@autoselect.ru');
                setPassword('admin123');
              }}
            >
              Администратор
            </button>
          </div>
        </div>

        <div className="text-center small">
          Нет аккаунта? <Link to="/register">Зарегистрироваться</Link>
        </div>
      </div>
    </div>
  );
};

export const RegisterPage: React.FC = () => {
  const { setAuthData } = useAppContext();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await api.post<TokenResp>('/auth/register', {
        full_name: fullName,
        email,
        phone,
        password,
      });
      setAuthData(res.data.access_token, res.data.user);
      navigate('/cabinet');
    } catch (err: any) {
      setError(getApiErrorMessage(err, 'Не удалось зарегистрировать пользователя.'));
    }
  };

  return (
    <div className="container py-5" style={{ maxWidth: '480px' }}>
      <div className="card shadow-sm border-0 p-4">
        <h3 className="fw-bold mb-3 text-center">Регистрация пользователя</h3>

        {error && <div className="alert alert-danger small">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="mb-2">
            <label className="form-label small fw-semibold">Имя и фамилия</label>
            <input
              type="text"
              className="form-control"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>
          <div className="mb-2">
            <label className="form-label small fw-semibold">Email</label>
            <input
              type="email"
              className="form-control"
              maxLength={120}
              pattern={EMAIL_PATTERN}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="mb-2">
            <label className="form-label small fw-semibold">Телефон</label>
            <input
              type="tel"
              className="form-control"
              placeholder="+7 (900) 000-00-00"
              maxLength={20}
              pattern={PHONE_PATTERN}
              title={PHONE_TITLE}
              value={phone}
              onChange={(e) => setPhone(sanitizePhoneInput(e.target.value))}
            />
          </div>
          <div className="mb-3">
            <label className="form-label small fw-semibold">
              Пароль (6–64 символа, буквы и цифры)
            </label>
            <input
              type="password"
              className="form-control"
              minLength={6}
              maxLength={64}
              pattern={PASSWORD_PATTERN}
              title="Пароль должен быть от 6 до 64 символов без пробелов и содержать буквы и цифры"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-dark fw-semibold w-100 mb-3">
            Создать аккаунт
          </button>
        </form>

        <div className="text-center small">
          Уже есть аккаунт? <Link to="/login">Войти</Link>
        </div>
      </div>
    </div>
  );
};
