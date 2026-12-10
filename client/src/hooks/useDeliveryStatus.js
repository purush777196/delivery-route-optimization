import { useState, useCallback, useEffect } from 'react';

const STORAGE_KEY = 'dro_delivery_status_v1';
const FAILURE_REASONS = [
  'Customer Unavailable',
  'Wrong Address',
  'Refused Delivery',
  'Access Issue',
];

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveToStorage(statusMap) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(statusMap));
  } catch {
    // ignore quota exceeded
  }
}

export function useDeliveryStatus() {
  const [statusMap, setStatusMap] = useState(() => loadFromStorage());

  useEffect(() => {
    saveToStorage(statusMap);
  }, [statusMap]);

  const getStopStatus = useCallback((stopId) => {
    return statusMap[stopId] || { status: 'pending' };
  }, [statusMap]);

  const updateStopStatus = useCallback((stopId, patch) => {
    setStatusMap((prev) => {
      const existing = prev[stopId] || { status: 'pending' };
      const updated = {
        ...existing,
        ...patch,
        updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      return { ...prev, [stopId]: updated };
    });
  }, []);

  const resetStatuses = useCallback(() => {
    setStatusMap({});
  }, []);

  const getSummary = useCallback((stops) => {
    if (!stops || !stops.length) {
      return { total: 0, delivered: 0, failed: 0, inTransit: 0, pending: 0, completionPct: 0 };
    }
    const deliveryStops = stops.filter((s) => !s.isDepot);
    const total = deliveryStops.length;
    let delivered = 0, failed = 0, inTransit = 0, pending = 0;
    deliveryStops.forEach((s) => {
      const st = statusMap[s.id]?.status || 'pending';
      if (st === 'delivered') delivered++;
      else if (st === 'failed') failed++;
      else if (st === 'in_transit') inTransit++;
      else pending++;
    });
    const completionPct = total > 0 ? Math.round(((delivered + failed) / total) * 100) : 0;
    return { total, delivered, failed, inTransit, pending, completionPct };
  }, [statusMap]);

  return {
    statusMap,
    getStopStatus,
    updateStopStatus,
    getSummary,
    resetStatuses,
    FAILURE_REASONS,
  };
}

export const DELIVERY_STATUSES = {
  pending: { label: 'Pending', color: 'slate', bg: 'bg-slate-500/20', text: 'text-slate-300', border: 'border-slate-500/30' },
  in_transit: { label: 'En Route', color: 'sky', bg: 'bg-sky-500/20', text: 'text-sky-300', border: 'border-sky-500/30' },
  delivered: { label: 'Delivered', color: 'emerald', bg: 'bg-emerald-500/20', text: 'text-emerald-300', border: 'border-emerald-500/30' },
  failed: { label: 'Failed', color: 'rose', bg: 'bg-rose-500/20', text: 'text-rose-300', border: 'border-rose-500/30' },
};