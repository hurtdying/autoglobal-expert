import React, { useEffect, useState } from 'react';
import { COUNTRY_LABELS } from '../types';

interface CarImageProps {
  src: string;
  brand: string;
  model: string;
  year: number;
  country: string;
  height?: number;
  alt?: string;
  className?: string;
  fit?: 'cover' | 'contain';
}

export const CarImage: React.FC<CarImageProps> = ({
  src,
  brand,
  model,
  year,
  country,
  height = 200,
  alt,
  className = '',
  fit = 'cover',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`d-flex flex-column justify-content-center align-items-center text-white px-3 text-center ${className}`}
        style={{
          height: `${height}px`,
          backgroundColor: '#1e293b',
        }}
      >
        <i className="bi bi-car-front-fill fs-1 mb-1 text-light opacity-75"></i>
        <div className="fw-bold">
          {brand} {model} ({year})
        </div>
        <small className="text-light opacity-75">
          {COUNTRY_LABELS[country] || country}
        </small>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt || `${brand} ${model}`}
      className={className}
      onError={() => setFailed(true)}
      style={{ height: `${height}px`, width: '100%', objectFit: fit }}
    />
  );
};
