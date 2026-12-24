import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';

export const Navbar: React.FC = () => {
  const { user, compareIds, favoriteIds, logout } = useAppContext();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <nav className="navbar navbar-expand-xl navbar-dark bg-dark sticky-top shadow-sm">
      <div className="container">
        <Link className="navbar-brand fw-bold d-flex align-items-center gap-2 text-nowrap" to="/">
          <i className="bi bi-car-front-fill text-light opacity-75"></i>
          <span>АвтоГлобал Эксперт</span>
        </Link>

        <button
          className="navbar-toggler"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#mainNav"
        >
          <span className="navbar-toggler-icon"></span>
        </button>

        <div className="collapse navbar-collapse" id="mainNav">
          <ul className="navbar-nav me-auto mb-2 mb-xl-0">
            <li className="nav-item">
              <NavLink className="nav-link text-nowrap" to="/catalog">
                Каталог авто
              </NavLink>
            </li>
            <li className="nav-item">
              <NavLink className="nav-link text-nowrap" to="/selection">
                Подбор по параметрам
              </NavLink>
            </li>
            <li className="nav-item">
              <NavLink className="nav-link text-nowrap" to="/calculator">
                Калькулятор «под ключ»
              </NavLink>
            </li>
            <li className="nav-item">
              <NavLink className="nav-link text-nowrap" to="/compare">
                Сравнение{' '}
                {compareIds.length > 0 && (
                  <span className="badge bg-light text-dark ms-1">{compareIds.length}</span>
                )}
              </NavLink>
            </li>
            {user?.role === 'admin' && (
              <li className="nav-item">
                <NavLink className="nav-link text-warning fw-semibold text-nowrap" to="/admin">
                  <i className="bi bi-gear-fill me-1"></i>
                  Админ-панель
                </NavLink>
              </li>
            )}
          </ul>

          <div className="d-flex align-items-center gap-2">
            {user ? (
              <>
                <Link to="/cabinet" className="btn btn-outline-light btn-sm text-nowrap">
                  <i className="bi bi-person-circle me-1"></i>
                  {user.full_name}
                  {favoriteIds.length > 0 && (
                    <span className="badge bg-danger ms-2">{favoriteIds.length}</span>
                  )}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="btn btn-secondary btn-sm text-nowrap"
                >
                  Выйти
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-outline-light btn-sm text-nowrap">
                  Войти
                </Link>
                <Link to="/register" className="btn btn-light btn-sm text-dark fw-semibold text-nowrap">
                  Регистрация
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};
