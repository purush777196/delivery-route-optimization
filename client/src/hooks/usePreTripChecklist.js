import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'dro_pretrip_v1';
const ITEMS = [
  { id: 'tires', label: 'Tires & Pressure', icon: '🛞' },
  { id: 'brakes', label: 'Brakes & Lights', icon: '💡' },
  { id: 'fuel_battery', label: 'Fuel / Battery Level', icon: '⛽' },
  { id: 'mirrors', label: 'Mirrors & Windshield', icon: '🔍' },
  { id: 'cargo_securing', label: 'Cargo Straps & Door Locks', icon: '🔒' },
  { id: 'safety_kit', label: 'First-Aid & Emergency Kit', icon: '🩹' },
];

function getTodayKey() {
  return new Date().toISOString().split('T')[0];
}

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveToStorage(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function usePreTripChecklist() {
  const [storage, setStorage] = useState(() => loadFromStorage());

  const getChecklist = useCallback((driverId) => {
    const today = getTodayKey();
    const driverData = storage[driverId] || {};
    const dayData = driverData[today] || { items: {}, notes: '' };

    const items = ITEMS.map((item) => ({
      ...item,
      checked: !!dayData.items[item.id],
    }));

    const checkedCount = items.filter((i) => i.checked).length;
    const cleared = checkedCount === ITEMS.length;

    return { items, notes: dayData.notes || '', checkedCount, cleared, total: ITEMS.length };
  }, [storage]);

  const toggleItem = useCallback((driverId, itemId) => {
    setStorage((prev) => {
      const today = getTodayKey();
      const driverData = prev[driverId] || {};
      const dayData = driverData[today] || { items: {}, notes: '' };
      const newItems = { ...dayData.items, [itemId]: !dayData.items[itemId] };
      return {
        ...prev,
        [driverId]: {
          ...driverData,
          [today]: { ...dayData, items: newItems },
        },
      };
    });
  }, []);

  const setNotes = useCallback((driverId, notes) => {
    setStorage((prev) => {
      const today = getTodayKey();
      const driverData = prev[driverId] || {};
      const dayData = driverData[today] || { items: {}, notes: '' };
      return {
        ...prev,
        [driverId]: {
          ...driverData,
          [today]: { ...dayData, notes },
        },
      };
    });
  }, []);

  const resetChecklist = useCallback((driverId) => {
    setStorage((prev) => {
      const today = getTodayKey();
      const driverData = prev[driverId] || {};
      const { [today]: _, ...restDays } = driverData;
      return {
        ...prev,
        [driverId]: restDays,
      };
    });
  }, []);

  const isCleared = useCallback((driverId) => {
    const today = getTodayKey();
    const driverData = storage[driverId] || {};
    const dayData = driverData[today] || { items: {} };
    return ITEMS.every((item) => dayData.items[item.id]);
  }, [storage]);

  return { getChecklist, toggleItem, setNotes, resetChecklist, isCleared, ITEMS };
}