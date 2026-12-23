import React from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { AppProvider } from './context/AppContext';
import { AdminPage } from './pages/AdminPage';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { CabinetPage } from './pages/CabinetPage';
import { CalculatorPage } from './pages/CalculatorPage';
import { CarDetailPage } from './pages/CarDetailPage';
import { CatalogPage } from './pages/CatalogPage';
import { ComparePage } from './pages/ComparePage';
import { HomePage } from './pages/HomePage';
import { SelectionPage } from './pages/SelectionPage';

export const App: React.FC = () => {
  return (
    <AppProvider>
      <BrowserRouter>
        <div className="d-flex flex-column min-vh-100">
          <Navbar />
          <main className="flex-grow-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/catalog" element={<CatalogPage />} />
              <Route path="/cars/:slug" element={<CarDetailPage />} />
              <Route path="/selection" element={<SelectionPage />} />
              <Route path="/calculator" element={<CalculatorPage />} />
              <Route path="/compare" element={<ComparePage />} />
              <Route path="/cabinet" element={<CabinetPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route
                path="*"
                element={
                  <div className="container py-5">
                    <div className="card border p-5 text-center">
                      <h3 className="fw-bold mb-2">Страница не найдена</h3>
                      <p className="text-muted mb-3">
                        Проверьте адрес ссылки или вернитесь на главную страницу.
                      </p>
                      <div>
                        <Link to="/" className="btn btn-primary">
                          На главную
                        </Link>
                      </div>
                    </div>
                  </div>
                }
              />
            </Routes>
          </main>
          <footer className="bg-dark text-light py-3 mt-5">
            <div className="container d-flex flex-wrap justify-content-between align-items-center small">
              <span>
                ВИС «АвтоГлобал Эксперт» — информационная система подбора автомобиля
              </span>
            </div>
          </footer>
        </div>
      </BrowserRouter>
    </AppProvider>
  );
};

export default App;
