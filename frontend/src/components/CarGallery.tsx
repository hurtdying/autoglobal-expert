import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CarPhoto, COUNTRY_BADGE_CLASS, COUNTRY_LABELS } from '../types';
import { CarImage } from './CarImage';

interface CarGalleryProps {
  photos: CarPhoto[];
  fallbackUrl: string;
  brand: string;
  model: string;
  year: number;
  country: string;
  sourcePlatform: string;
  auctionGrade?: string;
}

export const CarGallery: React.FC<CarGalleryProps> = ({
  photos,
  fallbackUrl,
  brand,
  model,
  year,
  country,
  sourcePlatform,
  auctionGrade,
}) => {
  const items = useMemo<CarPhoto[]>(() => {
    if (photos && photos.length > 0) {
      return photos;
    }
    if (fallbackUrl) {
      return [{ url: fallbackUrl, label: 'Основное фото', angle: 'front' }];
    }
    return [];
  }, [photos, fallbackUrl]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const thumbRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    setActiveIndex(0);
    setLightboxOpen(false);
  }, [items, fallbackUrl]);

  useEffect(() => {
    if (items.length > 5) {
      thumbRefs.current[activeIndex]?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'nearest',
      });
    }
  }, [activeIndex, items.length]);

  useEffect(() => {
    if (!lightboxOpen || items.length === 0) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxOpen(false);
      } else if (e.key === 'ArrowLeft') {
        setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
      } else if (e.key === 'ArrowRight') {
        setActiveIndex((prev) => (prev + 1) % items.length);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxOpen, items.length]);

  const safeIndex = items.length > 0 ? Math.min(activeIndex, items.length - 1) : 0;
  const current = items[safeIndex];

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (items.length <= 1) return;
    setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (items.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % items.length);
  };

  return (
    <div>
      {/* Главное фото машины */}
      <div
        className="car-gallery-main position-relative"
        onClick={() => items.length > 0 && setLightboxOpen(true)}
        role={items.length > 0 ? 'button' : undefined}
        title={items.length > 0 ? 'Нажмите, чтобы открыть фото на весь экран' : undefined}
      >
        <CarImage
          src={current?.url || ''}
          brand={brand}
          model={model}
          year={year}
          country={country}
          height={420}
          alt={`${brand} ${model} — ${current?.label || 'Фото'}`}
        />

        <div className="position-absolute top-0 start-0 end-0 p-2 p-sm-3 d-flex justify-content-between align-items-start gap-2">
          <span
            className={`badge text-truncate fs-6 ${
              COUNTRY_BADGE_CLASS[country] || 'bg-secondary'
            }`}
            style={{ maxWidth: '65%' }}
            title={`${COUNTRY_LABELS[country] || country} • ${sourcePlatform}`}
          >
            {COUNTRY_LABELS[country] || country} • {sourcePlatform}
          </span>

          <div className="d-flex align-items-center gap-1 gap-sm-2 flex-shrink-0">
            {auctionGrade && (
              <span className="badge bg-dark bg-opacity-75 fs-6 border border-secondary d-none d-sm-inline-flex align-items-center">
                <i className="bi bi-award me-1 text-warning"></i>
                {auctionGrade}
              </span>
            )}
            {items.length > 0 && (
              <button
                type="button"
                className="btn btn-dark btn-sm bg-opacity-75 border-secondary"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxOpen(true);
                }}
                aria-label="Открыть на весь экран"
                title="Увеличить фото"
              >
                <i className="bi bi-arrows-fullscreen"></i>
              </button>
            )}
          </div>
        </div>

        {items.length > 1 && (
          <>
            <button
              type="button"
              className="car-gallery-nav-btn start-0 ms-2"
              onClick={handlePrev}
              aria-label="Предыдущее фото"
            >
              <i className="bi bi-chevron-left"></i>
            </button>
            <button
              type="button"
              className="car-gallery-nav-btn end-0 me-2"
              onClick={handleNext}
              aria-label="Следующее фото"
            >
              <i className="bi bi-chevron-right"></i>
            </button>
          </>
        )}

        {current && (
          <div className="position-absolute bottom-0 start-0 m-3 px-2 py-1 rounded bg-dark bg-opacity-75 text-white small d-flex align-items-center gap-2">
            <i className="bi bi-camera"></i>
            <span>
              {safeIndex + 1} / {items.length} • {current.label}
            </span>
          </div>
        )}
      </div>

      {/* Лента миниатюр под фото, сделал по примеру аукционов */}
      {items.length > 1 && (
        <div
          className={`car-gallery-thumbs ${
            items.length > 5 ? 'car-gallery-thumbs-scroll' : ''
          } bg-light border-bottom p-2`}
        >
          {items.map((photo, idx) => {
            const isActive = idx === safeIndex;
            return (
              <button
                key={`${photo.angle}-${idx}`}
                ref={(el) => {
                  thumbRefs.current[idx] = el;
                }}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`car-gallery-thumb ${isActive ? 'active' : ''}`}
                title={photo.label}
              >
                <div className="car-gallery-thumb-img">
                  <CarImage
                    src={photo.url}
                    brand={brand}
                    model={model}
                    year={year}
                    country={country}
                    height={68}
                    alt={`${brand} ${model} — ${photo.label}`}
                  />
                </div>
                <div className="car-gallery-thumb-label text-truncate">
                  {photo.label}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Просмотр фото на весь экран */}
      {lightboxOpen && current && (
        <div
          className="car-lightbox-backdrop"
          onClick={() => setLightboxOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={`${brand} ${model} — галерея`}
        >
          <div
            className="car-lightbox-topbar"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-white fw-semibold">
              {brand} {model} ({year}) — {current.label}{' '}
              <span className="text-white-50 ms-2">
                {safeIndex + 1} / {items.length}
              </span>
            </div>
            <button
              type="button"
              className="btn btn-outline-light btn-sm"
              onClick={() => setLightboxOpen(false)}
              aria-label="Закрыть просмотр"
            >
              <i className="bi bi-x-lg"></i>
            </button>
          </div>

          <div
            className="car-lightbox-stage"
            onClick={(e) => e.stopPropagation()}
          >
            {items.length > 1 && (
              <button
                type="button"
                className="car-gallery-nav-btn start-0 ms-3"
                onClick={handlePrev}
                aria-label="Предыдущее фото"
              >
                <i className="bi bi-chevron-left"></i>
              </button>
            )}

            <img
              src={current.url}
              alt={`${brand} ${model} — ${current.label}`}
              className="car-lightbox-img"
            />

            {items.length > 1 && (
              <button
                type="button"
                className="car-gallery-nav-btn end-0 me-3"
                onClick={handleNext}
                aria-label="Следующее фото"
              >
                <i className="bi bi-chevron-right"></i>
              </button>
            )}
          </div>

          {items.length > 1 && (
            <div
              className="car-lightbox-thumbs"
              onClick={(e) => e.stopPropagation()}
            >
              {items.map((photo, idx) => (
                <button
                  key={`lb-${photo.angle}-${idx}`}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`car-gallery-thumb ${idx === safeIndex ? 'active' : ''}`}
                >
                  <div className="car-gallery-thumb-img">
                    <CarImage
                      src={photo.url}
                      brand={brand}
                      model={model}
                      year={year}
                      country={country}
                      height={54}
                      alt={photo.label}
                    />
                  </div>
                  <div className="car-gallery-thumb-label text-truncate">
                    {photo.label}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
