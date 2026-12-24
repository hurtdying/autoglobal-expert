import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import {
  Car,
  CarPhoto,
  COUNTRY_BADGE_CLASS,
  COUNTRY_LABELS,
  formatNumber,
  formatOriginalPrice,
  formatRub,
} from '../types';
import { CarImage } from './CarImage';

interface CarCardProps {
  car: Car;
  matchPercent?: number;
  reasons?: string[];
}

export const CarCard: React.FC<CarCardProps> = ({ car, matchPercent, reasons }) => {
  const { user, favoriteIds, compareIds, toggleFavorite, toggleCompare } = useAppContext();
  const navigate = useNavigate();

  const photos = useMemo<CarPhoto[]>(() => {
    if (car.gallery && car.gallery.length > 0) {
      return car.gallery;
    }
    if (car.image_url) {
      return [{ url: car.image_url, label: 'Основное фото', angle: 'front' }];
    }
    return [];
  }, [car.gallery, car.image_url]);

  const totalPhotos = photos.length;
  const previewPhotos = useMemo<CarPhoto[]>(() => photos.slice(0, 8), [photos]);

  const [activeIdx, setActiveIdx] = useState(0);
  const [hovered, setHovered] = useState(false);

  const safeIdx = previewPhotos.length > 0 ? Math.min(activeIdx, previewPhotos.length - 1) : 0;
  const activePhoto = previewPhotos[safeIdx];

  const isFav = favoriteIds.includes(car.id);
  const isCompared = compareIds.includes(car.id);

  const handleFavClick = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    try {
      await toggleFavorite(car.id);
    } catch {
      // Если сеть моргнула — просто не меняю состояние кнопки
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (previewPhotos.length <= 1) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const relX = Math.max(0, Math.min(rect.width - 1, e.clientX - rect.left));
    const zone = Math.min(
      previewPhotos.length - 1,
      Math.floor((relX / rect.width) * previewPhotos.length)
    );
    if (zone !== activeIdx) {
      setActiveIdx(zone);
    }
  };

  const handlePrev = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (previewPhotos.length <= 1) return;
    setActiveIdx((prev) => (prev - 1 + previewPhotos.length) % previewPhotos.length);
  };

  const handleNext = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (previewPhotos.length <= 1) return;
    setActiveIdx((prev) => (prev + 1) % previewPhotos.length);
  };

  return (
    <div className="card h-100 shadow-sm border-0 overflow-hidden">
      <div
        className="car-card-photo-wrap position-relative"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => {
          setHovered(false);
          setActiveIdx(0);
        }}
        onMouseMove={handleMouseMove}
      >
        <Link to={`/cars/${car.slug}`} className="d-block text-decoration-none">
          <CarImage
            src={activePhoto?.url || ''}
            brand={car.brand}
            model={car.model}
            year={car.year}
            country={car.country}
            height={195}
            alt={`${car.brand} ${car.model} — ${activePhoto?.label || 'Фото'}`}
          />
        </Link>

        <span
          className={`badge position-absolute top-0 start-0 m-2 ${
            COUNTRY_BADGE_CLASS[car.country] || 'bg-secondary'
          }`}
        >
          {COUNTRY_LABELS[car.country] || car.country}
        </span>

        {matchPercent !== undefined && (
          <span
            className={`badge position-absolute top-0 end-0 m-2 fs-6 ${
              matchPercent >= 80
                ? 'bg-success'
                : matchPercent >= 65
                ? 'bg-primary'
                : 'bg-warning text-dark'
            }`}
          >
            Совпадение: {matchPercent}%
          </span>
        )}

        {previewPhotos.length > 1 && (
          <>
            <button
              type="button"
              className="car-card-nav-btn start-0 ms-1"
              onClick={handlePrev}
              aria-label="Предыдущее фото"
            >
              <i className="bi bi-chevron-left"></i>
            </button>
            <button
              type="button"
              className="car-card-nav-btn end-0 me-1"
              onClick={handleNext}
              aria-label="Следующее фото"
            >
              <i className="bi bi-chevron-right"></i>
            </button>

            <div className="car-card-photo-badge">
              <i className="bi bi-camera me-1"></i>
              {hovered || safeIdx > 0
                ? `${activePhoto.label} • ${safeIdx + 1}/${totalPhotos}`
                : `${totalPhotos} фото`}
            </div>

            <div className="car-card-bars">
              {previewPhotos.map((p, idx) => (
                <span
                  key={`${p.angle}-${idx}`}
                  className={`car-card-bar ${idx === safeIdx ? 'active' : ''}`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      <div className="card-body d-flex flex-column">
        <div className="d-flex justify-content-between align-items-start mb-1">
          <h5 className="card-title mb-0 fw-bold">
            <Link to={`/cars/${car.slug}`} className="text-decoration-none text-dark">
              {car.brand} {car.model}
            </Link>
          </h5>
          <span className="text-muted small fw-semibold text-nowrap ms-2">{car.year} г.</span>
        </div>

        <p className="text-muted small mb-2">{car.generation || car.source_platform}</p>

        <div className="small text-muted mb-3">
          <div>
            {formatNumber(car.mileage_km)} км · {car.engine_type}
            {car.engine_volume_cc > 0 ? ` ${(car.engine_volume_cc / 1000).toFixed(1)} л` : ''} ·{' '}
            {car.power_hp} л.с.
          </div>
          <div>
            {car.transmission} · {car.drive_type} привод · {car.steering_wheel.toLowerCase()} руль
          </div>
        </div>

        {reasons && reasons.length > 0 && (
          <ul className="list-unstyled small bg-success-subtle text-dark rounded p-2 mb-3">
            {reasons.map((r, i) => (
              <li key={i} className="mb-1">
                <i className="bi bi-check2-circle text-success me-1"></i>
                {r}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-auto pt-2 border-top">
          <div className="d-flex justify-content-between align-items-baseline mb-2">
            <div>
              <div className="small text-muted">Итого «под ключ» в РФ:</div>
              <div className="fs-5 fw-bold text-primary">
                {formatRub(car.turnkey_price_rub)}
              </div>
            </div>
            <div className="text-end">
              <div className="small text-muted">Цена лота:</div>
              <div className="small fw-semibold">
                {formatOriginalPrice(car.price_original, car.currency)}
              </div>
            </div>
          </div>

          <div className="d-flex gap-2">
            <Link to={`/cars/${car.slug}`} className="btn btn-primary btn-sm flex-grow-1">
              Подробнее
            </Link>
            <button
              type="button"
              onClick={handleFavClick}
              className={`btn btn-sm ${isFav ? 'btn-danger' : 'btn-outline-danger'}`}
              title={isFav ? 'Убрать из избранного' : 'Добавить в избранное'}
              aria-label={isFav ? 'Убрать из избранного' : 'Добавить в избранное'}
            >
              <i className={`bi ${isFav ? 'bi-heart-fill' : 'bi-heart'}`}></i>
            </button>
            <button
              type="button"
              onClick={() => toggleCompare(car.id)}
              className={`btn btn-sm ${isCompared ? 'btn-dark' : 'btn-outline-secondary'}`}
              title={isCompared ? 'Убрать из сравнения' : 'Добавить к сравнению'}
              aria-label={isCompared ? 'Убрать из сравнения' : 'Добавить к сравнению'}
            >
              <i className="bi bi-arrow-left-right"></i>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
