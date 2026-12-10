import { useCallback, useEffect, useState } from 'react';

const FREQUENT_STOPS_KEY = 'delivery-route-frequent-stops';
const MAX_FREQUENT_STOPS = 50;

function normalizeStop(stop) {
  return {
    id: stop.id || `freq-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    label: stop.label,
    address: stop.address || '',
    lat: Number(stop.lat),
    lng: Number(stop.lng),
    weightKg: Number(stop.weightKg) || 2.0,
    timeWindow: stop.timeWindow || 'Anytime',
    priority: stop.priority || 'normal',
    useCount: stop.useCount || 0,
    lastUsed: stop.lastUsed || Date.now(),
    createdAt: stop.createdAt || Date.now(),
  };
}

export default function useFrequentStops() {
  const [frequentStops, setFrequentStops] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(FREQUENT_STOPS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setFrequentStops(parsed.sort((a, b) => b.lastUsed - a.lastUsed));
        }
      }
    } catch {
      // Ignore corrupt data
    } finally {
      setLoaded(true);
    }
  }, []);

  const persist = useCallback((stops) => {
    localStorage.setItem(FREQUENT_STOPS_KEY, JSON.stringify(stops));
  }, []);

  const addFrequentStop = useCallback(
    (stop) => {
      const normalized = normalizeStop(stop);
      setFrequentStops((prev) => {
        const existingIdx = prev.findIndex(
          (s) => Math.abs(s.lat - normalized.lat) < 1e-5 && Math.abs(s.lng - normalized.lng) < 1e-5
        );
        let next;
        if (existingIdx >= 0) {
          next = [...prev];
          next[existingIdx] = {
            ...next[existingIdx],
            label: normalized.label,
            address: normalized.address,
            weightKg: normalized.weightKg,
            timeWindow: normalized.timeWindow,
            priority: normalized.priority,
            useCount: next[existingIdx].useCount + 1,
            lastUsed: Date.now(),
          };
        } else {
          next = [normalized, ...prev].slice(0, MAX_FREQUENT_STOPS);
        }
        persist(next);
        return next.sort((a, b) => b.lastUsed - a.lastUsed);
      });
    },
    [persist]
  );

  const removeFrequentStop = useCallback(
    (id) => {
      setFrequentStops((prev) => {
        const next = prev.filter((s) => s.id !== id);
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const clearFrequentStops = useCallback(() => {
    setFrequentStops([]);
    localStorage.removeItem(FREQUENT_STOPS_KEY);
  }, []);

  const recordUse = useCallback(
    (stop) => {
      addFrequentStop(stop);
    },
    [addFrequentStop]
  );

  return {
    frequentStops,
    loaded,
    addFrequentStop,
    removeFrequentStop,
    clearFrequentStops,
    recordUse,
  };
}