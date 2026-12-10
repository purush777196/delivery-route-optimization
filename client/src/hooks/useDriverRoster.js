import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'dro_driver_roster_v1';
const DEFAULT_DRIVERS = [
  { id: 'driver-1', name: 'Driver 1', phone: '', vehicleProfileId: 'van', shiftStart: '09:00', shiftEnd: '18:00', active: true },
  { id: 'driver-2', name: 'Driver 2', phone: '', vehicleProfileId: 'van', shiftStart: '09:00', shiftEnd: '18:00', active: true },
  { id: 'driver-3', name: 'Driver 3', phone: '', vehicleProfileId: 'van', shiftStart: '09:00', shiftEnd: '18:00', active: true },
  { id: 'driver-4', name: 'Driver 4', phone: '', vehicleProfileId: 'van', shiftStart: '09:00', shiftEnd: '18:00', active: true },
];

function generateId() {
  return `driver-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function useDriverRoster() {
  const [drivers, setDrivers] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setDrivers(parsed);
        } else {
          setDrivers(DEFAULT_DRIVERS);
        }
      } else {
        setDrivers(DEFAULT_DRIVERS);
      }
    } catch {
      setDrivers(DEFAULT_DRIVERS);
    }
    setLoaded(true);
  }, []);

  const persist = useCallback((nextDrivers) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextDrivers));
    } catch {
      // Ignore quota errors
    }
  }, []);

  const updateDriver = useCallback((id, patch) => {
    setDrivers((prev) => {
      const next = prev.map((d) => (d.id === id ? { ...d, ...patch } : d));
      persist(next);
      return next;
    });
  }, [persist]);

  const addDriver = useCallback(() => {
    const newDriver = {
      id: generateId(),
      name: `Driver ${Date.now().toString().slice(-4)}`,
      phone: '',
      vehicleProfileId: 'van',
      shiftStart: '09:00',
      shiftEnd: '18:00',
      active: true,
    };
    setDrivers((prev) => {
      const next = [...prev, newDriver];
      persist(next);
      return next;
    });
  }, [persist]);

  const removeDriver = useCallback((id) => {
    setDrivers((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((d) => d.id !== id);
      persist(next);
      return next;
    });
  }, [persist]);

  const resetRoster = useCallback(() => {
    setDrivers(DEFAULT_DRIVERS);
    persist(DEFAULT_DRIVERS);
  }, [persist]);

  const getDriverByIndex = useCallback(
    (index) => {
      return drivers[index] || DEFAULT_DRIVERS[index % DEFAULT_DRIVERS.length];
    },
    [drivers]
  );

  return {
    drivers,
    loaded,
    updateDriver,
    addDriver,
    removeDriver,
    resetRoster,
    getDriverByIndex,
  };
}