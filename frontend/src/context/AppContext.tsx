import React, { createContext, useContext, useEffect, useState } from 'react';
import api from '../api';
import { User } from '../types';

interface AppContextType {
  user: User | null;
  loadingAuth: boolean;
  favoriteIds: number[];
  compareIds: number[];
  setAuthData: (token: string, user: User) => void;
  logout: () => void;
  toggleFavorite: (carId: number) => Promise<boolean>;
  toggleCompare: (carId: number) => void;
  clearCompare: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loadingAuth, setLoadingAuth] = useState<boolean>(true);
  const [favoriteIds, setFavoriteIds] = useState<number[]>([]);
  const [compareIds, setCompareIds] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem('autoselect_compare');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const token = localStorage.getItem('autoselect_token');
    if (!token) {
      setLoadingAuth(false);
      return;
    }
    api
      .get<User>('/auth/me')
      .then((res) => {
        setUser(res.data);
        return api.get<number[]>('/cabinet/favorite-ids');
      })
      .then((favRes) => {
        setFavoriteIds(favRes.data);
      })
      .catch(() => {
        localStorage.removeItem('autoselect_token');
        setUser(null);
      })
      .finally(() => {
        setLoadingAuth(false);
      });
  }, []);

  const setAuthData = (token: string, loggedUser: User) => {
    localStorage.setItem('autoselect_token', token);
    setUser(loggedUser);
    api
      .get<number[]>('/cabinet/favorite-ids')
      .then((res) => setFavoriteIds(res.data))
      .catch(() => setFavoriteIds([]));
  };

  const logout = () => {
    localStorage.removeItem('autoselect_token');
    setUser(null);
    setFavoriteIds([]);
  };

  const toggleFavorite = async (carId: number): Promise<boolean> => {
    if (!user) {
      return false;
    }
    const res = await api.post<{ favorited: boolean; car_id: number }>(
      `/cabinet/favorites/${carId}`
    );
    if (res.data.favorited) {
      setFavoriteIds((prev) => (prev.includes(carId) ? prev : [...prev, carId]));
    } else {
      setFavoriteIds((prev) => prev.filter((id) => id !== carId));
    }
    return true;
  };

  const toggleCompare = (carId: number) => {
    setCompareIds((prev) => {
      let next: number[];
      if (prev.includes(carId)) {
        next = prev.filter((id) => id !== carId);
      } else {
        if (prev.length >= 4) {
          alert('В таблицу сравнения можно добавить не более 4 автомобилей одновременно.');
          return prev;
        }
        next = [...prev, carId];
      }
      localStorage.setItem('autoselect_compare', JSON.stringify(next));
      return next;
    });
  };

  const clearCompare = () => {
    localStorage.removeItem('autoselect_compare');
    setCompareIds([]);
  };

  return (
    <AppContext.Provider
      value={{
        user,
        loadingAuth,
        favoriteIds,
        compareIds,
        setAuthData,
        logout,
        toggleFavorite,
        toggleCompare,
        clearCompare,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useAppContext(): AppContextType {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used inside AppProvider');
  }
  return ctx;
}
