import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'dro_vehicle_maintenance_v1';
const DEFAULT_INTERVAL_KM = 5000;

function readStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeStorage(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota/serialization errors
  }
}

export default function useVehicleMaintenance(driverRoster = []) {
  const [records, setRecords] = useState(() => readStorage());

  useEffect(() => {
    writeStorage(records);
  }, [records]);

  const updateRecord = useCallback((driverId, updates) => {
    setRecords((prev) => ({
      ...prev,
      [driverId]: {
        ...(prev[driverId] || { driverId, currentOdometerKm: 0, serviceIntervalKm: DEFAULT_INTERVAL_KM, lastServiceKm: 0, lastServiceDate: null }),
        ...updates,
      },
    }));
  }, []);

  const logRouteMileage = useCallback((driverId, distanceKm) => {
    setRecords((prev) => {
      const existing = prev[driverId] || { driverId, currentOdometerKm: 0, serviceIntervalKm: DEFAULT_INTERVAL_KM, lastServiceKm: 0, lastServiceDate: null };
      return {
        ...prev,
        [driverId]: {
          ...existing,
          currentOdometerKm: Math.round((existing.currentOdometerKm || 0) + distanceKm),
        },
      };
    });
  }, []);

  const markServiced = useCallback((driverId) => {
    setRecords((prev) => {
      const existing = prev[driverId] || { driverId, currentOdometerKm: 0, serviceIntervalKm: DEFAULT_INTERVAL_KM, lastServiceKm: 0, lastServiceDate: null };
      return {
        ...prev,
        [driverId]: {
          ...existing,
          lastServiceKm: existing.currentOdometerKm || 0,
          lastServiceDate: new Date().toISOString().split('T')[0],
        },
      };
    });
  }, []);

  const getMaintenanceStatus = useCallback((driverId) => {
    const record = records[driverId] || { currentOdometerKm: 0, serviceIntervalKm: DEFAULT_INTERVAL_KM, lastServiceKm: 0 };
    const current = record.currentOdometerKm || 0;
    const lastService = record.lastServiceKm || 0;
    const interval = record.serviceIntervalKm || DEFAULT_INTERVAL_KM;
    const kmSinceService = current - lastService;
    const kmUntilService = interval - kmSinceService;
    let status = 'ok';
    if (kmUntilService <= 0) status = 'overdue';
    else if (kmUntilService <= 500) status = 'due_soon';
    return { kmSinceService, kmUntilService, status };
  }, [records]);

  return { records, updateRecord, logRouteMileage, markServiced, getMaintenanceStatus };
}