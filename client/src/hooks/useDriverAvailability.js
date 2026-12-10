import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'dro_driver_availability_v1';
const STATUSES = [
  { id: 'available', label: 'Available', color: 'emerald', bg: 'bg-emerald-500/20', text: 'text-emerald-300', border: 'border-emerald-500/40' },
  { id: 'on_break', label: 'On Break', color: 'amber', bg: 'bg-amber-500/20', text: 'text-amber-300', border: 'border-amber-500/40' },
  { id: 'off_duty', label: 'Off Duty', color: 'slate', bg: 'bg-slate-500/20', text: 'text-slate-300', border: 'border-slate-500/40' },
  { id: 'vehicle_issue', label: 'Vehicle Issue', color: 'rose', bg: 'bg-rose-500/20', text: 'text-rose-300', border: 'border-rose-500/40' },
];

const STATUS_ORDER = ['available', 'on_break', 'off_duty', 'vehicle_issue'];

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

export function useDriverAvailability() {
  const [statuses, setStatuses] = useState(() => loadFromStorage());

  const getStatus = useCallback((driverId) => {
    return statuses[driverId] || 'available';
  }, [statuses]);

  const setStatus = useCallback((driverId, status) => {
    if (!STATUS_ORDER.includes(status)) return;
    setStatuses((prev) => {
      const next = { ...prev, [driverId]: status };
      saveToStorage(next);
      return next;
    });
  }, []);

  const cycleStatus = useCallback((driverId) => {
    const current = getStatus(driverId);
    const currentIndex = STATUS_ORDER.indexOf(current);
    const nextIndex = (currentIndex + 1) % STATUS_ORDER.length;
    const nextStatus = STATUS_ORDER[nextIndex];
    setStatus(driverId, nextStatus);
  }, [getStatus, setStatus]);

  const getAvailableCount = useCallback((drivers) => {
    if (!drivers || !drivers.length) return 0;
    return drivers.filter((d) => getStatus(d.driverIndex) === 'available').length;
  }, [getStatus]);

  const resetStatuses = useCallback(() => {
    setStatuses({});
    saveToStorage({});
  }, []);

  const getStatusConfig = useCallback((statusId) => {
    return STATUSES.find((s) => s.id === statusId) || STATUSES[0];
  }, []);

  return {
    statuses,
    getStatus,
    setStatus,
    cycleStatus,
    getAvailableCount,
    resetStatuses,
    getStatusConfig,
    STATUSES,
    STATUS_ORDER,
  };
}