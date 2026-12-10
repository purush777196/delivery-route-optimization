import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUp,
  Check,
  Copy,
  History,
  Loader2,
  Navigation,
  RefreshCw,
  RotateCcw,
  Route,
  Scale,
  Truck,
  User,
  Users,
  Wrench,
  Zap,
} from 'lucide-react';
import MapView from './components/MapView';
import StopList from './components/StopList';
import RouteStats from './components/RouteStats';
import HistoryDrawer from './components/HistoryDrawer';
import DriverPanel from './components/DriverPanel';
import JsonBackupButtons from './components/JsonBackupButtons';
import UndoRedoControls from './components/UndoRedoControls';
import DraftRecoveryBanner from './components/DraftRecoveryBanner';
import useStopHistory from './hooks/useStopHistory';
import useDraftRecovery from './hooks/useDraftRecovery';
import useDriverRoster from './hooks/useDriverRoster';
import { mergeDuplicateStops } from './utils/geoUtils';
import { calculateHaversineKm } from './utils/routeSavings';
import { validateRouteStops } from './utils/stopValidator';
import PreFlightCheckCard from './components/PreFlightCheckCard';
import VehicleProfileSelector from './components/VehicleProfileSelector';
import DriverRosterModal from './components/DriverRosterModal';
import MaintenanceTrackerModal from './components/MaintenanceTrackerModal';
import FleetReadinessBar from './components/FleetReadinessBar';
import FleetSummaryModal from './components/FleetSummaryModal';
import useVehicleMaintenance from './hooks/useVehicleMaintenance';
import { useDriverAvailability } from './hooks/useDriverAvailability';
import { usePreTripChecklist } from './hooks/usePreTripChecklist';
import { VEHICLE_PROFILES, getVehicleProfile } from './utils/vehicleProfiles';
import {
  deleteDepot as apiDeleteDepot,
  deleteRoute,
  fetchDepots,
  fetchRouteById,
  fetchRoutes,
  optimizeRoute,
  reverseGeocode,
  saveDepot,
  saveRoute,
  setDefaultDepot as apiSetDefaultDepot,
  updateStopStatus as apiUpdateStopStatus,
} from './services/api';

const DEMO_STOPS = [
  {
    id: 'demo-1',
    label: 'Ferry Building Depot',
    address: '1 Ferry Building, San Francisco, CA',
    lat: 37.7955,
    lng: -122.3937,
    isDepot: true,
    weightKg: 0,
    timeWindow: 'Anytime',
    status: 'Pending',
    priority: 'normal',
  },
  {
    id: 'demo-2',
    label: 'Golden Gate Overlook',
    address: 'Langdon Ct, San Francisco, CA',
    lat: 37.8016,
    lng: -122.4754,
    isDepot: false,
    weightKg: 8.5,
    timeWindow: 'Morning (9-12)',
    status: 'Pending',
    priority: 'high',
  },
  {
    id: 'demo-3',
    label: 'Mission Dolores Park',
    address: '19th & Dolores St, San Francisco, CA',
    lat: 37.7596,
    lng: -122.4269,
    isDepot: false,
    weightKg: 6.0,
    timeWindow: 'Afternoon (12-4)',
    status: 'Pending',
    priority: 'normal',
  },
  {
    id: 'demo-4',
    label: 'Fisherman’s Wharf',
    address: 'Jefferson St, San Francisco, CA',
    lat: 37.808,
    lng: -122.4177,
    isDepot: false,
    weightKg: 11.0,
    timeWindow: 'Morning (9-12)',
    status: 'Pending',
    priority: 'normal',
  },
  {
    id: 'demo-5',
    label: 'Chase Center',
    address: '1 Warriors Way, San Francisco, CA',
    lat: 37.768,
    lng: -122.3877,
    isDepot: false,
    weightKg: 9.5,
    timeWindow: 'Afternoon (12-4)',
    status: 'Pending',
    priority: 'high',
  },
  {
    id: 'demo-6',
    label: 'Twin Peaks Hub',
    address: '501 Twin Peaks Blvd, San Francisco, CA',
    lat: 37.7544,
    lng: -122.4477,
    isDepot: false,
    weightKg: 7.0,
    timeWindow: 'Evening (4-8)',
    status: 'Pending',
    priority: 'normal',
  },
  {
    id: 'demo-7',
    label: 'Sunset District Market',
    address: '19th Ave & Irving St, San Francisco, CA',
    lat: 37.7636,
    lng: -122.4776,
    isDepot: false,
    weightKg: 5.5,
    timeWindow: 'Anytime',
    status: 'Pending',
    priority: 'normal',
  },
  {
    id: 'demo-8',
    label: 'Bayview Logistics Annex',
    address: '3rd St & Evans Ave, San Francisco, CA',
    lat: 37.7435,
    lng: -122.3881,
    isDepot: false,
    weightKg: 12.0,
    timeWindow: 'Evening (4-8)',
    status: 'Pending',
    priority: 'normal',
  },
];

function makeId() {
  return `stop-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function buildDeliveryStop(stopInput, isDepot = false) {
  const fields = { ...stopInput };
  [
    'id',
    'dbId',
    'driverIndex',
    'stopOrder',
    'isDepot',
    'status',
    'legDistanceKm',
    'legDurationMin',
  ].forEach((key) => delete fields[key]);

  return {
    ...fields,
    id: makeId(),
    label: String(stopInput.label || ''),
    address: String(stopInput.address || ''),
    lat: Number(stopInput.lat),
    lng: Number(stopInput.lng),
    isDepot,
    weightKg: isDepot ? 0 : Number(stopInput.weightKg) || 2.0,
    timeWindow: stopInput.timeWindow || 'Anytime',
    status: 'Pending',
    priority: stopInput.priority || 'normal',
    legDistanceKm: 0,
    legDurationMin: 0,
    ...(Array.isArray(fields.tags) ? { tags: [...fields.tags] } : {}),
  };
}

function buildDepotStop(depot) {
  return {
    id: makeId(),
    label: depot.name,
    address: depot.address || '',
    lat: Number(depot.lat),
    lng: Number(depot.lng),
    isDepot: true,
    weightKg: 0,
    timeWindow: 'Anytime',
    status: 'Pending',
    priority: 'normal',
    legDistanceKm: 0,
    legDurationMin: 0,
  };
}

function buildPolylineMetrics(geometry) {
  if (!Array.isArray(geometry) || geometry.length < 2) {
    return { points: [], cumDist: [0], totalDist: 0 };
  }

  const cumDist = [0];
  let total = 0;

  for (let i = 1; i < geometry.length; i += 1) {
    const [lat1, lng1] = geometry[i - 1];
    const [lat2, lng2] = geometry[i];
    const dLat = lat2 - lat1;
    const dLng = lng2 - lng1;
    total += Math.hypot(dLat, dLng);
    cumDist.push(total);
  }

  return { points: geometry, cumDist, totalDist: total };
}

function samplePolylineAtProgress(metrics, progress) {
  const { points, cumDist, totalDist } = metrics;
  if (points.length === 0) return null;
  if (points.length === 1 || totalDist === 0) {
    return { lat: points[0][0], lng: points[0][1], bearing: 0 };
  }

  const clamped = Math.max(0, Math.min(1, progress));
  const target = clamped * totalDist;

  let segIdx = 0;
  for (let i = 1; i < cumDist.length; i += 1) {
    if (cumDist[i] >= target) {
      segIdx = i - 1;
      break;
    }
    segIdx = i - 1;
  }

  const segStart = cumDist[segIdx];
  const segEnd = cumDist[segIdx + 1] ?? segStart;
  const segLen = segEnd - segStart;
  const t = segLen > 0 ? (target - segStart) / segLen : 0;

  const [lat1, lng1] = points[segIdx];
  const [lat2, lng2] = points[segIdx + 1] || points[segIdx];

  const lat = lat1 + (lat2 - lat1) * t;
  const lng = lng1 + (lng2 - lng1) * t;

  // Bearing in degrees from North (0 = up, 90 = east)
  const rad = Math.atan2(lng2 - lng1, lat2 - lat1);
  const bearing = ((rad * 180) / Math.PI + 360) % 360;

  return { lat, lng, bearing };
}

function findClosestProgress(metrics, lat, lng) {
  const { points, cumDist, totalDist } = metrics;
  if (points.length < 2 || totalDist === 0) return 0;

  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < points.length; i += 1) {
    const d = Math.hypot(points[i][0] - lat, points[i][1] - lng);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return cumDist[bestIdx] / totalDist;
}

export default function App() {
  const [stops, setStops] = useState(DEMO_STOPS);
  const [showScrollToTop, setShowScrollToTop] = useState(false);
  const planningScrollRef = useRef(null);
  const [originalStopsSnapshot, setOriginalStopsSnapshot] = useState(DEMO_STOPS);
  const [optimizedRoute, setOptimizedRoute] = useState(null);
  const [routeDistanceCopyStatus, setRouteDistanceCopyStatus] = useState(null);
  const routeDistanceCopyTimeoutRef = useRef(null);
  const [focusedStop, setFocusedStop] = useState(null);

  const [roundTrip, setRoundTrip] = useState(true);
  const [optimizeBy, setOptimizeBy] = useState('duration');
  const [numDrivers, setNumDrivers] = useState(1);
  const [maxCapacityKg, setMaxCapacityKg] = useState(500);
  const [vehicleProfileId, setVehicleProfileId] = useState('van');
  const [pinMode, setPinMode] = useState(false);

  const [optimizing, setOptimizing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [orderChanged, setOrderChanged] = useState(false);
  const [error, setError] = useState('');

  const [historyOpen, setHistoryOpen] = useState(false);
  const [savedRoutes, setSavedRoutes] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [savedDepots, setSavedDepots] = useState([]);
  const [depotsLoading, setDepotsLoading] = useState(false);
  const [dashboardRefreshing, setDashboardRefreshing] = useState(false);
  const stopsRef = useRef(stops);
  const autoAppliedDefaultDepotRef = useRef(false);

  useEffect(() => {
    stopsRef.current = stops;
  }, [stops]);

  useEffect(
    () => () => {
      if (routeDistanceCopyTimeoutRef.current) {
        clearTimeout(routeDistanceCopyTimeoutRef.current);
      }
    },
    []
  );

  // Phase 5 Driver Mode & Live Truck Simulation State
  const [driverMode, setDriverMode] = useState(false);
  const [selectedDriverIndex, setSelectedDriverIndex] = useState(0);
  const [simPlaying, setSimPlaying] = useState(false);
  const [simProgress, setSimProgress] = useState(0);
  const [simSpeed, setSimSpeed] = useState(1);
  const animFrameRef = useRef(null);
  const lastTickRef = useRef(null);

  // Undo/Redo history for stops
  const { pushSnapshot, undo, redo, canUndo, canRedo } = useStopHistory(stops);

  // Autosave Draft Recovery
  const {
    draftExists,
    draftTimestamp,
    showRecoveryBanner,
    restoreDraft,
    clearDraft,
    dismissBanner,
  } = useDraftRecovery(stops, optimizedRoute);

  // Driver Roster
  const {
    drivers: driverRoster,
    loaded: rosterLoaded,
    updateDriver,
    addDriver,
    removeDriver,
    resetRoster,
    getDriverByIndex,
  } = useDriverRoster();

  const {
    records: maintenanceRecords,
    updateRecord,
    logRouteMileage,
    markServiced,
    getMaintenanceStatus,
  } = useVehicleMaintenance(driverRoster);

  const {
    getStatus,
    setStatus,
    cycleStatus,
    getAvailableCount,
    getStatusConfig,
    STATUS_ORDER,
  } = useDriverAvailability();

  const { isCleared: isPreTripCleared } = usePreTripChecklist();

  const [showDriverRoster, setShowDriverRoster] = useState(false);

  const handleRestoreDraft = useCallback(() => {
    const draftStops = restoreDraft();
    if (draftStops) {
      setStops(draftStops);
      setOriginalStopsSnapshot(draftStops);
      pushSnapshot(draftStops);
    }
  }, [restoreDraft, pushSnapshot]);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const list = await fetchRoutes();
      setSavedRoutes(list);
    } catch {
      // Ignore silent background history error until drawer is opened
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  const loadDepots = useCallback(async () => {
    setDepotsLoading(true);
    try {
      const list = await fetchDepots();
      setSavedDepots(list);
      if (!autoAppliedDefaultDepotRef.current) {
        autoAppliedDefaultDepotRef.current = true;
        if (stopsRef.current.length === 0) {
          const defaultDepot = list.find((d) => d.isDefault);
          if (defaultDepot) {
            const newDepot = buildDepotStop(defaultDepot);
            setStops([newDepot]);
            setOriginalStopsSnapshot([newDepot]);
          }
        }
      }
    } catch {
      // Ignore silent background depot load error
    } finally {
      setDepotsLoading(false);
    }
  }, []);

  const handleDashboardRefresh = useCallback(async () => {
    if (dashboardRefreshing) return;
    setDashboardRefreshing(true);
    try {
      await Promise.all([loadHistory(), loadDepots()]);
    } finally {
      setDashboardRefreshing(false);
    }
  }, [dashboardRefreshing, loadHistory, loadDepots]);

  useEffect(() => {
    loadHistory();
    loadDepots();
  }, [loadHistory, loadDepots]);

  const stopSimulation = useCallback(() => {
    setSimPlaying(false);
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    lastTickRef.current = null;
  }, []);

  const invalidateOptimization = useCallback(() => {
    stopSimulation();
    setSimProgress(0);
    setDriverMode(false);
    setOptimizedRoute(null);
    setJustSaved(false);
    setError('');
  }, [stopSimulation]);

  const handleSelectVehicleProfile = useCallback(
    (profile) => {
      setVehicleProfileId(profile.id);
      setMaxCapacityKg(profile.maxCapacityKg);
      invalidateOptimization();
    },
    [invalidateOptimization]
  );

  // Active driver polyline & stop milestones for Driver Mode simulation
  const activeDriver = useMemo(() => {
    if (!optimizedRoute) return null;
    if (optimizedRoute.drivers?.length) {
      return (
        optimizedRoute.drivers.find((d) => d.driverIndex === selectedDriverIndex) ||
        optimizedRoute.drivers[0]
      );
    }
    return {
      driverIndex: 0,
      name: 'Driver 1',
      geometry: optimizedRoute.geometry || [],
      stops: optimizedRoute.stops || [],
    };
  }, [optimizedRoute, selectedDriverIndex]);

  const polylineMetrics = useMemo(
    () => buildPolylineMetrics(activeDriver?.geometry || []),
    [activeDriver?.geometry]
  );

  const driverStopMilestones = useMemo(() => {
    if (!activeDriver?.stops?.length || polylineMetrics.points.length < 2) return [];
    const deliveryStops = activeDriver.stops.filter((s) => !s.isDepot);
    return deliveryStops.map((s) => ({
      key: `${s.lat}-${s.lng}-${s.label}`,
      progress: findClosestProgress(polylineMetrics, s.lat, s.lng),
      status: s.status || 'Pending',
    }));
  }, [activeDriver?.stops, polylineMetrics]);

  const truckPosition = useMemo(() => {
    if (!driverMode || polylineMetrics.points.length === 0) return null;
    return samplePolylineAtProgress(polylineMetrics, simProgress);
  }, [driverMode, polylineMetrics, simProgress]);

  const upcomingStopKey = useMemo(() => {
    if (!driverMode || driverStopMilestones.length === 0) return null;
    if (!simPlaying && simProgress === 0) {
      const firstPending = driverStopMilestones.find((m) => m.status === 'Pending');
      return firstPending ? firstPending.key : null;
    }
    const ahead = driverStopMilestones.find(
      (m) => m.progress >= simProgress - 0.01 && m.status !== 'Delivered'
    );
    return ahead ? ahead.key : null;
  }, [driverMode, driverStopMilestones, simPlaying, simProgress]);

  useEffect(() => {
    if (!simPlaying || !driverMode) {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
      lastTickRef.current = null;
      return undefined;
    }

    const DURATION_MS = 18000;

    const tick = (now) => {
      if (lastTickRef.current == null) {
        lastTickRef.current = now;
      }
      const deltaMs = now - lastTickRef.current;
      lastTickRef.current = now;

      setSimProgress((prev) => {
        const next = prev + (deltaMs * simSpeed) / DURATION_MS;
        if (next >= 1) {
          setSimPlaying(false);
          return 1;
        }
        return next;
      });

      animFrameRef.current = requestAnimationFrame(tick);
    };

    animFrameRef.current = requestAnimationFrame(tick);
    return () => {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
    };
  }, [simPlaying, driverMode, simSpeed]);

  const handleAddStop = (stopInput) => {
    invalidateOptimization();
    setStops((prev) => {
      const isFirst = prev.length === 0;
      const next = [
        ...prev.map((s) => ({ ...s, legDistanceKm: 0, legDurationMin: 0 })),
        buildDeliveryStop(stopInput, isFirst),
      ];
      setOriginalStopsSnapshot(next);
      pushSnapshot(next);
      return next;
    });
  };

  const handleDuplicateStops = (sourceStops) => {
    const deliveryStops = sourceStops.filter((stop) => !stop.isDepot);
    if (deliveryStops.length === 0) return;

    invalidateOptimization();
    setStops((prev) => {
      const ids = new Set(prev.map((stop) => stop.id));
      const duplicates = deliveryStops.map((stop) => {
        const duplicate = buildDeliveryStop(stop);
        while (ids.has(duplicate.id)) duplicate.id = makeId();
        ids.add(duplicate.id);
        return duplicate;
      });
      const next = [...prev, ...duplicates];
      setOriginalStopsSnapshot(next);
      pushSnapshot(next);
      return next;
    });
  };

  const handleUpdateStop = (id, patch) => {
    invalidateOptimization();
    setStops((prev) => {
      const next = prev.map((s) => (s.id === id ? { ...s, ...patch } : s));
      setOriginalStopsSnapshot(next);
      pushSnapshot(next);
      return next;
    });
  };

  const handleBatchUpdateStops = (ids, patch) => {
    const idSet = new Set(ids);
    invalidateOptimization();
    setStops((prev) => {
      const next = prev.map((s) =>
        !s.isDepot && idSet.has(s.id)
          ? { ...s, ...patch, legDistanceKm: 0, legDurationMin: 0 }
          : s
      );
      setOriginalStopsSnapshot(next);
      pushSnapshot(next);
      return next;
    });
  };

  const handleBatchRemoveStops = (ids) => {
    const idSet = new Set(ids);
    invalidateOptimization();
    setStops((prev) => {
      const filtered = prev
        .filter((s) => s.isDepot || !idSet.has(s.id))
        .map((s) => ({ ...s, legDistanceKm: 0, legDurationMin: 0 }));
      setOriginalStopsSnapshot(filtered);
      pushSnapshot(filtered);
      return filtered;
    });
  };

  const handleMapClick = async (lat, lng) => {
    const tempId = makeId();
    const fallbackLabel = `Map Pin (${lat.toFixed(4)}, ${lng.toFixed(4)})`;

    invalidateOptimization();
    setStops((prev) => {
      const isFirst = prev.length === 0;
      const next = [
        ...prev.map((s) => ({ ...s, legDistanceKm: 0, legDurationMin: 0 })),
        {
          id: tempId,
          label: fallbackLabel,
          address: 'Resolving street address...',
          lat,
          lng,
          isDepot: isFirst,
          weightKg: isFirst ? 0 : 2.0,
          timeWindow: 'Anytime',
          status: 'Pending',
          priority: 'normal',
          legDistanceKm: 0,
          legDurationMin: 0,
        },
      ];
      setOriginalStopsSnapshot(next);
      pushSnapshot(next);
      return next;
    });

    try {
      const info = await reverseGeocode(lat, lng);
      setStops((prev) =>
        prev.map((s) =>
          s.id === tempId
            ? { ...s, label: info.label || fallbackLabel, address: info.address || '' }
            : s
        )
      );
    } catch {
      setStops((prev) =>
        prev.map((s) =>
          s.id === tempId ? { ...s, address: `${lat.toFixed(5)}, ${lng.toFixed(5)}` } : s
        )
      );
    }
  };

  const handleRemoveStop = (id) => {
    invalidateOptimization();
    setStops((prev) => {
      const filtered = prev
        .filter((s) => s.id !== id)
        .map((s) => ({ ...s, legDistanceKm: 0, legDurationMin: 0 }));
      if (filtered.length > 0 && !filtered.some((s) => s.isDepot)) {
        filtered[0].isDepot = true;
        filtered[0].weightKg = 0;
      }
      setOriginalStopsSnapshot(filtered);
      pushSnapshot(filtered);
      return filtered;
    });
  };

  const handleSetDepot = (id) => {
    invalidateOptimization();
    setStops((prev) => {
      const target = prev.find((s) => s.id === id);
      if (!target) return prev;
      const reordered = [
        { ...target, isDepot: true, weightKg: 0, legDistanceKm: 0, legDurationMin: 0 },
        ...prev
          .filter((s) => s.id !== id)
          .map((s) => ({
            ...s,
            isDepot: false,
            weightKg: s.weightKg > 0 ? s.weightKg : 2.0,
            legDistanceKm: 0,
            legDurationMin: 0,
          })),
      ];
      setOriginalStopsSnapshot(reordered);
      pushSnapshot(reordered);
      return reordered;
    });
  };

  const handleReorderStop = useCallback(
    (fromIndex, toIndex) => {
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= stops.length ||
        toIndex >= stops.length
      ) {
        return;
      }
      if (stops[fromIndex]?.isDepot || stops[toIndex]?.isDepot) return;

      if (optimizedRoute) {
        setOrderChanged(true);
      }
      invalidateOptimization();
      setStops((prev) => {
        if (
          fromIndex === toIndex ||
          fromIndex < 0 ||
          toIndex < 0 ||
          fromIndex >= prev.length ||
          toIndex >= prev.length ||
          prev[fromIndex]?.isDepot ||
          prev[toIndex]?.isDepot
        ) {
          return prev;
        }
        const copy = prev.map((s) => ({ ...s, legDistanceKm: 0, legDurationMin: 0 }));
        const [moved] = copy.splice(fromIndex, 1);
        copy.splice(toIndex, 0, moved);
        setOriginalStopsSnapshot(copy);
        pushSnapshot(copy);
        return copy;
      });
    },
    [invalidateOptimization, optimizedRoute, pushSnapshot, stops]
  );

  const handleMoveStop = useCallback(
    (index, direction) => {
      handleReorderStop(index, index + direction);
    },
    [handleReorderStop]
  );

  const handleSelectSavedDepot = useCallback(
    (depot) => {
      if (!depot) return;
      invalidateOptimization();
      setOrderChanged(false);
      const newDepot = buildDepotStop(depot);
      setStops((prev) => {
        const rest =
          prev.length > 0
            ? prev.slice(1).map((s) => ({
                ...s,
                isDepot: false,
                weightKg: s.weightKg > 0 ? s.weightKg : 2.0,
                legDistanceKm: 0,
                legDurationMin: 0,
              }))
            : [];
        const next = [newDepot, ...rest];
        setOriginalStopsSnapshot(next);
        pushSnapshot(next);
        return next;
      });
      setFocusedStop(newDepot);
    },
    [invalidateOptimization, pushSnapshot]
  );

  const handleSaveDepot = useCallback(
    async (depotInput) => {
      setError('');
      const created = await saveDepot(depotInput);
      await loadDepots();
      return created;
    },
    [loadDepots]
  );

  const handleSaveCurrentDepot = useCallback(
    async (depotStop) => {
      const target =
        depotStop || stopsRef.current.find((s) => s.isDepot) || stopsRef.current[0];
      if (!target) return null;
      try {
        return await handleSaveDepot({
          name: target.label,
          address: target.address || '',
          lat: target.lat,
          lng: target.lng,
          isDefault: false,
        });
      } catch (err) {
        setError(err.message || 'Failed to save depot.');
        return null;
      }
    },
    [handleSaveDepot]
  );

  const handleSetDefaultDepot = useCallback(
    async (depotId) => {
      setError('');
      try {
        await apiSetDefaultDepot(depotId);
        await loadDepots();
      } catch (err) {
        setError(err.message || 'Failed to update default depot.');
      }
    },
    [loadDepots]
  );

  const handleDeleteDepot = useCallback(async (depotId) => {
    setError('');
    try {
      await apiDeleteDepot(depotId);
      setSavedDepots((prev) => prev.filter((d) => d.id !== depotId));
    } catch (err) {
      setError(err.message || 'Failed to delete depot.');
    }
  }, []);

  const handleLoadDemo = () => {
    invalidateOptimization();
    setOrderChanged(false);
    clearDraft();
    const freshDemo = DEMO_STOPS.map((s) => ({ ...s, id: makeId() }));
    setStops(freshDemo);
    setOriginalStopsSnapshot(freshDemo);
    pushSnapshot(freshDemo);
  };

  const handleClearStops = () => {
    invalidateOptimization();
    setOrderChanged(false);
    clearDraft();
    setStops([]);
    setOriginalStopsSnapshot([]);
    pushSnapshot([]);
  };

  const handleApplySort = (sortedStops) => {
    if (optimizedRoute) {
      setOrderChanged(true);
    }
    invalidateOptimization();
    setStops(sortedStops);
    setOriginalStopsSnapshot(sortedStops);
    pushSnapshot(sortedStops);
  };

  const handleImportJsonRoute = ({ stops: importedStops, settings: importedSettings }) => {
    invalidateOptimization();
    clearDraft();
    setStops(importedStops);
    setOriginalStopsSnapshot(importedStops);
    pushSnapshot(importedStops);
    if (typeof importedSettings?.roundTrip === 'boolean') setRoundTrip(importedSettings.roundTrip);
    if (importedSettings?.optimizeBy) setOptimizeBy(importedSettings.optimizeBy);
    if (importedSettings?.numDrivers) setNumDrivers(importedSettings.numDrivers);
    if (importedSettings?.maxCapacityKg) setMaxCapacityKg(importedSettings.maxCapacityKg);
    if (importedSettings?.vehicleProfileId) {
      const profile = getVehicleProfile(importedSettings.vehicleProfileId);
      setVehicleProfileId(profile.id);
      setMaxCapacityKg(profile.maxCapacityKg);
    }
  };

  const handleImportCsv = (importedStops) => {
    invalidateOptimization();
    clearDraft();
    setStops((prev) => {
      const next = [
        ...prev.map((s) => ({ ...s, legDistanceKm: 0, legDurationMin: 0 })),
        ...importedStops.map((stop) => ({
          id: makeId(),
          label: stop.label,
          address: stop.address || `${stop.lat.toFixed(4)}, ${stop.lng.toFixed(4)}`,
          lat: Number(stop.lat),
          lng: Number(stop.lng),
          isDepot: false,
          weightKg: Number(stop.weightKg) || 2.0,
          timeWindow: stop.timeWindow || 'Anytime',
          status: 'Pending',
          priority: stop.priority || 'normal',
          ...(stop.deliveryNotes ? { deliveryNotes: stop.deliveryNotes } : {}),
          legDistanceKm: 0,
          legDurationMin: 0,
        })),
      ];
      setOriginalStopsSnapshot(next);
      pushSnapshot(next);
      return next;
    });
    // Trigger map fit by updating fitNonce via MapView
    setTimeout(() => {
      // The MapController in MapView will auto-fit when stops.length changes
    }, 0);
  };

  const handleMergeDuplicates = useCallback(() => {
    invalidateOptimization();
    setStops((prev) => {
      const merged = mergeDuplicateStops(prev);
      setOriginalStopsSnapshot(merged);
      pushSnapshot(merged);
      return merged;
    });
  }, [invalidateOptimization, pushSnapshot]);

  const handleOptimize = async () => {
    if (stops.length < 2) {
      setError('Add at least 2 stops (1 Depot and 1 Delivery) to optimize.');
      return;
    }

    setError('');
    setOptimizing(true);
    setJustSaved(false);
    stopSimulation();
    setSimProgress(0);
    setOriginalStopsSnapshot(stops);

    try {
      const result = await optimizeRoute({
        stops,
        roundTrip,
        useRoadMatrix: true,
        optimizeBy,
        numDrivers,
        maxCapacityKg,
      });

      const hydrateStops = (arr) =>
        arr.map((s) => ({
          ...s,
          id: s.id || makeId(),
          status: s.status || 'Pending',
        }));

      const updatedStops = hydrateStops(result.stops);
      const updatedDrivers = (result.drivers || []).map((d) => ({
        ...d,
        stops: hydrateStops(d.stops || []),
      }));

      setStops(updatedStops);
      setOriginalStopsSnapshot(updatedStops);
      pushSnapshot(updatedStops);
      setSelectedDriverIndex(0);
      setOrderChanged(false);
      setOptimizedRoute({
        ...result,
        stops: updatedStops,
        drivers: updatedDrivers,
      });
    } catch (err) {
      setError(err.message || 'Optimization failed.');
    } finally {
      setOptimizing(false);
    }
  };

  const persistCurrentRoute = async (customName) => {
    const saved = await saveRoute({
      ...optimizedRoute,
      name: customName || optimizedRoute.name,
    });

    const mergeDbIds = (list) =>
      list.map((s) => {
        const match = saved.stops.find(
          (dbStop) =>
            dbStop.stopOrder === s.stopOrder &&
            dbStop.label === s.label &&
            Math.abs(dbStop.lat - s.lat) < 1e-6
        );
        return match ? { ...s, dbId: match.dbId, status: match.status } : s;
      });

    const syncedStops = mergeDbIds(optimizedRoute.stops);
    const syncedDrivers = (optimizedRoute.drivers || []).map((d) => ({
      ...d,
      stops: d.stops.map((s) => {
        if (s.isDepot) {
          const depotMatch = saved.stops.find((ds) => ds.isDepot);
          return depotMatch ? { ...s, dbId: depotMatch.dbId } : s;
        }
        const match = saved.stops.find(
          (ds) =>
            !ds.isDepot &&
            ds.label === s.label &&
            Math.abs(ds.lat - s.lat) < 1e-6 &&
            Math.abs(ds.lng - s.lng) < 1e-6
        );
        return match ? { ...s, dbId: match.dbId, status: match.status } : s;
      }),
    }));

    setStops(syncedStops);
    setOptimizedRoute((prev) =>
      prev
        ? {
            ...prev,
            id: saved.id,
            stops: syncedStops,
            drivers: syncedDrivers,
          }
        : prev
    );
    setJustSaved(true);
    await loadHistory();
    return { saved, syncedDrivers };
  };

  const handleSaveRoute = async (customName) => {
    if (!optimizedRoute) return;
    setSaving(true);
    setError('');
    try {
      await persistCurrentRoute(customName);
    } catch (err) {
      setError(err.message || 'Failed to save route.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateStopStatus = async (targetStop, newStatus) => {
    setError('');
    const previousStatus = targetStop.status || 'Pending';

    const applyLocalStatus = (prevStops, dbIdMatch, status = newStatus) =>
      prevStops.map((s) => {
        const same =
          (dbIdMatch && s.dbId === dbIdMatch) ||
          s.id === targetStop.id ||
          (!s.isDepot &&
            s.label === targetStop.label &&
            Math.abs(s.lat - targetStop.lat) < 1e-6 &&
            Math.abs(s.lng - targetStop.lng) < 1e-6);
        return same ? { ...s, status } : s;
      });

    setStops((prev) => applyLocalStatus(prev, targetStop.dbId));
    setOptimizedRoute((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        stops: applyLocalStatus(prev.stops, targetStop.dbId),
        drivers: (prev.drivers || []).map((driver) => ({
          ...driver,
          stops: applyLocalStatus(driver.stops || [], targetStop.dbId),
        })),
      };
    });

    try {
      let dbId = targetStop.dbId;
      if (!dbId && optimizedRoute) {
        const { saved } = await persistCurrentRoute(optimizedRoute.name);
        const matched = saved.stops.find(
          (ds) =>
            !ds.isDepot &&
            ds.label === targetStop.label &&
            Math.abs(ds.lat - targetStop.lat) < 1e-6 &&
            Math.abs(ds.lng - targetStop.lng) < 1e-6
        );
        dbId = matched?.dbId;
      }

      if (dbId) {
        await apiUpdateStopStatus(dbId, newStatus);
      }
      return true;
    } catch (err) {
      setStops((prev) => applyLocalStatus(prev, targetStop.dbId, previousStatus));
      setOptimizedRoute((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          stops: applyLocalStatus(prev.stops, targetStop.dbId, previousStatus),
          drivers: (prev.drivers || []).map((driver) => ({
            ...driver,
            stops: applyLocalStatus(driver.stops || [], targetStop.dbId, previousStatus),
          })),
        };
      });
      setError(err.message || 'Failed to persist stop status.');
      return false;
    }
  };

  const handleLoadSavedRoute = async (id) => {
    setError('');
    stopSimulation();
    setSimProgress(0);
    setDriverMode(false);

    try {
      const loaded = await fetchRouteById(id);
      if (!loaded) return;

      const hydratedStops = loaded.stops.map((s) => ({
        ...s,
        id: String(s.id || makeId()),
        dbId: s.dbId || s.id,
      }));

      const depotStop = hydratedStops.find((s) => s.isDepot);
      const hydratedDrivers = (loaded.drivers || []).map((d) => {
        const assignedStops = hydratedStops.filter(
          (s) => !s.isDepot && (s.driverIndex ?? 0) === d.driverIndex
        );
        return {
          ...d,
          stops: depotStop ? [depotStop, ...assignedStops] : assignedStops,
        };
      });

      clearDraft();
      setStops(hydratedStops);
      setOriginalStopsSnapshot(hydratedStops);
      pushSnapshot(hydratedStops);
      setRoundTrip(loaded.roundTrip);
      setNumDrivers(loaded.numDrivers || 1);
      if (loaded.vehicleProfileId) {
        const profile = getVehicleProfile(loaded.vehicleProfileId);
        setVehicleProfileId(profile.id);
        setMaxCapacityKg(profile.maxCapacityKg);
      } else {
        setMaxCapacityKg(loaded.maxCapacityKg || 500);
      }
      setSelectedDriverIndex(0);
      setOrderChanged(false);
      setOptimizedRoute({
        ...loaded,
        stops: hydratedStops,
        drivers: hydratedDrivers,
      });
      setJustSaved(true);
      setHistoryOpen(false);
    } catch (err) {
      setError(err.message || 'Failed to load route.');
    }
  };

  const handleDeleteSavedRoute = async (id) => {
    try {
      await deleteRoute(id);
      setSavedRoutes((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setError(err.message || 'Failed to delete route.');
    }
  };

  const handleToggleDriverMode = () => {
    if (!optimizedRoute) {
      setError('Optimize a route first to launch Driver Mode.');
      return;
    }
    setError('');
    setDriverMode((prev) => {
      if (prev) {
        stopSimulation();
      } else {
        setPinMode(false);
      }
      return !prev;
    });
  };

  // Pre-optimization live weight estimate for warning badge
  const totalPendingWeight = useMemo(
    () =>
      Number(
        stops
          .filter((s) => !s.isDepot)
          .reduce((sum, s) => sum + (Number(s.weightKg) || 0), 0)
          .toFixed(1)
      ),
    [stops]
  );

  const deliveryStops = stops.filter((stop) => !stop.isDepot);
  const deliveryStatusCounts = deliveryStops.reduce(
    (counts, stop) => {
      const status = stop.status || 'Pending';
      if (status in counts) counts[status] += 1;
      return counts;
    },
    { Pending: 0, Delivered: 0, Skipped: 0 }
  );
  const deliveryStatusPercent = (count) =>
    deliveryStops.length ? (count / deliveryStops.length) * 100 : 0;
  const deliveryCompletionPercent = deliveryStops.length
    ? Math.round(
        (deliveryStatusCounts.Delivered / deliveryStops.length) * 100
      )
    : 0;
  const totalRouteDistanceKm = Number(optimizedRoute?.totalDistanceKm);
  const hasRouteDistance = Number.isFinite(totalRouteDistanceKm);
  const optimizationMethod = optimizedRoute?.optimizationMethod || 'Not available';
  const formattedTotalRouteDistance = hasRouteDistance
    ? `${totalRouteDistanceKm.toFixed(1)} km`
    : null;

  const handleCopyRouteDistance = async () => {
    if (!formattedTotalRouteDistance) return;
    try {
      await navigator.clipboard.writeText(formattedTotalRouteDistance);
      setRouteDistanceCopyStatus('success');
    } catch {
      setRouteDistanceCopyStatus('error');
    }

    if (routeDistanceCopyTimeoutRef.current) {
      clearTimeout(routeDistanceCopyTimeoutRef.current);
    }
    routeDistanceCopyTimeoutRef.current = setTimeout(
      () => setRouteDistanceCopyStatus(null),
      1800
    );
  };
  const optimizedDriverStops = optimizedRoute?.drivers?.length
    ? optimizedRoute.drivers.map((driver) => driver.stops || [])
    : optimizedRoute?.stops
      ? [optimizedRoute.stops]
      : [];
  const consecutiveDeliveryLegDistances = optimizedDriverStops.flatMap((routeStops) =>
    routeStops.slice(1).flatMap((toStop, index) => {
      const fromStop = routeStops[index];
      if (!fromStop || fromStop.isDepot || toStop.isDepot) return [];

      const routeDistanceKm = Number(toStop.legDistanceKm);
      if (Number.isFinite(routeDistanceKm) && routeDistanceKm > 0) return [routeDistanceKm];

      const hasCoordinates = [fromStop.lat, fromStop.lng, toStop.lat, toStop.lng]
        .every((coordinate) => Number.isFinite(Number(coordinate)));
      return hasCoordinates ? [calculateHaversineKm(fromStop, toStop)] : [];
    })
  );
  const averageStopDistanceKm = consecutiveDeliveryLegDistances.length
    ? consecutiveDeliveryLegDistances.reduce((sum, distance) => sum + distance, 0) /
      consecutiveDeliveryLegDistances.length
    : null;

  const fleetCapacityLimit = Number((numDrivers * (Number(maxCapacityKg) || 50)).toFixed(1));
  const showCapacityBadge = optimizedRoute
    ? optimizedRoute.capacityWarning
    : totalPendingWeight > fleetCapacityLimit;

  // Pre-flight stop validation
  const preflight = useMemo(
    () => validateRouteStops(stops, { numDrivers, maxCapacityKg }),
    [stops, numDrivers, maxCapacityKg]
  );

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col lg:flex-row bg-slate-950 text-slate-100">
      {/* Left Control Sidebar */}
      <aside className="relative w-full lg:w-[440px] xl:w-[470px] shrink-0 h-[54vh] lg:h-full flex flex-col border-b lg:border-b-0 lg:border-r border-slate-800/90 bg-slate-950 z-10">
        {/* Brand Header */}
        <header className="px-4 py-3 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-2 bg-slate-900/40">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 shrink-0 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <Truck className="w-5 h-5 text-slate-950" />
            </div>
            <div className="flex min-w-0 items-start gap-2">
              <div className="min-w-0">
                <h1 className="text-sm font-extrabold tracking-tight text-slate-100 truncate">
                  Fleet Manager Dashboard
                </h1>
                <p className="text-[11px] text-slate-400 truncate">
                  Monitor vehicles, drivers, and fleet operations.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDashboardRefresh}
                disabled={dashboardRefreshing}
                aria-label="Refresh dashboard data"
                aria-busy={dashboardRefreshing}
                title="Refresh dashboard data"
                className="mt-0.5 inline-flex shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-950/70 p-1.5 text-slate-400 transition-colors hover:text-emerald-300 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${dashboardRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <JsonBackupButtons stops={stops} settings={{ roundTrip, optimizeBy, numDrivers, maxCapacityKg, vehicleProfileId }} onImportRoute={handleImportJsonRoute} />
            <button
              type="button"
              onClick={() => setShowDriverRoster(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:border-slate-700 hover:text-slate-100 transition-colors cursor-pointer"
              aria-label="Manage driver roster"
            >
              <User className="w-3.5 h-3.5 text-emerald-400" />
              Drivers
            </button>
            <MaintenanceTrackerModal
              driverRoster={driverRoster}
              optimizedRoute={optimizedRoute}
              getMaintenanceStatus={getMaintenanceStatus}
              updateRecord={updateRecord}
              logRouteMileage={logRouteMileage}
              markServiced={markServiced}
            />
            <FleetSummaryModal
              drivers={driverRoster}
              driverRoutes={optimizedRoute?.drivers || []}
              getVehicleProfile={getVehicleProfile}
              getDriverStatus={getStatus}
              getMaintenanceStatus={getMaintenanceStatus}
              isPreTripCleared={isPreTripCleared}
            />
            <button
              type="button"
              onClick={handleToggleDriverMode}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                driverMode
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-md shadow-emerald-500/25'
                  : 'border-slate-700/80 bg-slate-900 hover:bg-slate-800 text-slate-200'
              }`}
              title="Toggle Driver Checklist & Route Simulation"
            >
              <Navigation className="w-3.5 h-3.5" />
              Driver Mode
            </button>

            <UndoRedoControls
              canUndo={canUndo}
              canRedo={canRedo}
              onUndo={undo}
              onRedo={redo}
            />

            <button
              type="button"
              onClick={() => {
                setHistoryOpen(true);
                loadHistory();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900 hover:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
            >
              <History className="w-3.5 h-3.5 text-emerald-400" />
              {savedRoutes.length > 0 && (
                <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                  {savedRoutes.length}
                </span>
              )}
            </button>
          </div>
        </header>

        <section
          aria-label="Fleet overview"
          className="mx-4 mt-4 grid gap-3"
        >
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
                <Truck className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="text-sm font-medium text-slate-300">Total Vehicles</span>
            </div>
            <span
              className="text-2xl font-bold tracking-tight text-slate-100"
              aria-label="Vehicle count unavailable"
            >
              —
            </span>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <Truck className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="text-sm font-medium text-slate-300">Active Vehicles</span>
          </div>
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <span className="text-sm font-medium text-slate-300">Total Delivery Stops</span>
            <span className="text-2xl font-bold tracking-tight text-slate-100">
              {stops.filter((stop) => !stop.isDepot).length}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <span className="text-sm font-medium text-slate-300">Total Route Distance</span>
            <div className="flex items-center gap-1.5">
              <span className="text-2xl font-bold tracking-tight text-slate-100">
                {formattedTotalRouteDistance || '—'}
              </span>
              {formattedTotalRouteDistance && (
                <>
                  {routeDistanceCopyStatus && (
                    <span
                      role={routeDistanceCopyStatus === 'error' ? 'alert' : 'status'}
                      className={`text-[10px] ${
                        routeDistanceCopyStatus === 'error' ? 'text-rose-300' : 'text-emerald-300'
                      }`}
                    >
                      {routeDistanceCopyStatus === 'error' ? 'Copy failed' : 'Copied!'}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleCopyRouteDistance}
                    aria-label="Copy total route distance"
                    title="Copy total route distance"
                    className="rounded p-1.5 text-slate-500 transition-colors hover:bg-slate-800 hover:text-slate-200 cursor-pointer"
                  >
                    {routeDistanceCopyStatus === 'success' ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </>
              )}
            </div>
          </div>
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <span className="text-sm font-medium text-slate-300">Optimization Method</span>
            <span className="max-w-[60%] text-right text-sm font-semibold leading-snug text-slate-100">
              {optimizationMethod}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <span className="text-sm font-medium text-slate-300">Average Stop Distance</span>
            <span className="text-2xl font-bold tracking-tight text-slate-100">
              {averageStopDistanceKm === null ? '—' : `${averageStopDistanceKm.toFixed(1)} km`}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <span className="text-sm font-medium text-slate-300">Delivered Stops</span>
            <span className="text-2xl font-bold tracking-tight text-slate-100">
              {deliveryStatusCounts.Delivered}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <span className="text-sm font-medium text-slate-300">Delivery Completion</span>
            <span className="text-2xl font-bold tracking-tight text-slate-100">
              {deliveryCompletionPercent}%
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <span className="text-sm font-medium text-slate-300">Pending Deliveries</span>
            <span className="text-2xl font-bold tracking-tight text-slate-100">
              {deliveryStatusCounts.Pending}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <span className="text-sm font-medium text-slate-300">Skipped Stops</span>
            <span className="text-2xl font-bold tracking-tight text-slate-100">
              {deliveryStatusCounts.Skipped}
            </span>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <h2 className="text-sm font-medium text-slate-300">Delivery Status Distribution</h2>
            <div
              className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-800"
              role="img"
              aria-label={`Delivery status distribution: ${deliveryStatusCounts.Pending} pending, ${deliveryStatusCounts.Delivered} delivered, ${deliveryStatusCounts.Skipped} skipped`}
            >
              <div
                className="h-full bg-slate-500 transition-[width]"
                style={{ width: `${deliveryStatusPercent(deliveryStatusCounts.Pending)}%` }}
              />
              <div
                className="h-full bg-emerald-500 transition-[width]"
                style={{ width: `${deliveryStatusPercent(deliveryStatusCounts.Delivered)}%` }}
              />
              <div
                className="h-full bg-amber-500 transition-[width]"
                style={{ width: `${deliveryStatusPercent(deliveryStatusCounts.Skipped)}%` }}
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-slate-500" aria-hidden="true" />
                Pending <span className="font-semibold text-slate-200">{deliveryStatusCounts.Pending}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                Delivered <span className="font-semibold text-slate-200">{deliveryStatusCounts.Delivered}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
                Skipped <span className="font-semibold text-slate-200">{deliveryStatusCounts.Skipped}</span>
              </span>
            </div>
          </div>
        </section>

        {driverMode && optimizedRoute ? (
          <DriverPanel
            optimizedRoute={optimizedRoute}
            selectedDriverIndex={selectedDriverIndex}
            onSelectDriver={(idx) => {
              stopSimulation();
              setSimProgress(0);
              setSelectedDriverIndex(idx);
            }}
            onUpdateStopStatus={handleUpdateStopStatus}
            onFocusStop={setFocusedStop}
            simPlaying={simPlaying}
            simProgress={simProgress}
            simSpeed={simSpeed}
            upcomingStopKey={upcomingStopKey}
            onToggleSimPlay={() => {
              if (simProgress >= 1) setSimProgress(0);
              setSimPlaying((p) => !p);
            }}
            onResetSim={() => {
              stopSimulation();
              setSimProgress(0);
            }}
            onChangeSimSpeed={setSimSpeed}
            onExitDriverMode={() => {
              stopSimulation();
              setDriverMode(false);
            }}
            driverRoster={driverRoster}
            getDriverByIndex={getDriverByIndex}
          />
        ) : (
          /* Scrollable Planning Workspace */
          <div
            ref={planningScrollRef}
            className="flex-1 overflow-y-auto p-4 space-y-4"
            onScroll={(event) => setShowScrollToTop(event.currentTarget.scrollTop > 120)}
          >
            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <DraftRecoveryBanner
              draftTimestamp={showRecoveryBanner ? draftTimestamp : null}
              onRestore={handleRestoreDraft}
              onDismiss={dismissBanner}
            />

            {/* Fleet Readiness Status Board */}
            <FleetReadinessBar
              drivers={driverRoster}
              numDrivers={numDrivers}
              getStatus={getStatus}
              setStatus={setStatus}
              cycleStatus={cycleStatus}
              getAvailableCount={getAvailableCount}
              getStatusConfig={getStatusConfig}
              STATUS_ORDER={STATUS_ORDER}
            />

            {/* Fleet & Optimization Settings + Primary CTA */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-3.5 space-y-3">
              {/* Drivers + Max Capacity Row */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-2.5 py-2">
                  <span className="inline-flex items-center gap-1.5 text-slate-300 font-medium">
                    <Users className="w-3.5 h-3.5 text-emerald-400" />
                    Drivers
                  </span>
                  <select
                    value={numDrivers}
                    onChange={(e) => {
                      setNumDrivers(Number(e.target.value) || 1);
                      invalidateOptimization();
                    }}
                    aria-label="Number of Drivers"
                    className="bg-slate-900 rounded-md border border-slate-700 px-1.5 py-0.5 text-xs font-bold text-slate-100 focus:outline-none cursor-pointer"
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex items-center justify-between gap-1.5 rounded-xl border border-slate-800 bg-slate-950/70 px-2.5 py-2">
                  <span className="inline-flex items-center gap-1 text-slate-300 font-medium">
                    <Scale className="w-3.5 h-3.5 text-sky-400" />
                    Max kg
                  </span>
                  <input
                    type="number"
                    min="5"
                    max="2000"
                    step="5"
                    value={maxCapacityKg}
                    onChange={(e) => {
                      setMaxCapacityKg(Math.max(1, Number(e.target.value) || 50));
                      invalidateOptimization();
                    }}
                    aria-label="Max Vehicle Capacity (kg)"
                    className="w-14 rounded-md border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-right text-xs font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                  />
                </label>
              </div>

              {/* Live Capacity Summary / Red Warning Badge */}
              <div className="flex items-center justify-between text-[11px] px-0.5">
                <span className="text-slate-400">
                  Total Cargo: <strong className="text-slate-200">{totalPendingWeight} kg</strong>{' '}
                  (Fleet cap: {fleetCapacityLimit} kg)
                </span>
                {showCapacityBadge && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 border border-rose-500/50 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                    <AlertTriangle className="w-3 h-3" />
                    Over Capacity
                  </span>
                )}
              </div>

              {/* Vehicle Profile Selector */}
              <VehicleProfileSelector
                profiles={VEHICLE_PROFILES}
                activeProfileId={vehicleProfileId}
                onSelectProfile={handleSelectVehicleProfile}
              />

              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setRoundTrip((prev) => !prev);
                    invalidateOptimization();
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 font-medium border transition-colors cursor-pointer ${
                    roundTrip
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {roundTrip ? 'Round Trip: On' : 'One-Way Route'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setOptimizeBy((prev) => (prev === 'duration' ? 'distance' : 'duration'));
                    invalidateOptimization();
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 font-medium border bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700 transition-colors cursor-pointer"
                >
                  <Route className="w-3.5 h-3.5 text-sky-400" />
                  {optimizeBy === 'duration' ? 'Goal: Fastest ETA' : 'Goal: Shortest Km'}
                </button>
              </div>

              <PreFlightCheckCard
                errors={preflight.errors}
                warnings={preflight.warnings}
                summary={preflight.summary}
              />

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleOptimize}
                  disabled={optimizing || stops.length < 2}
                  className="flex-1 min-w-[180px] rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 disabled:opacity-45 disabled:pointer-events-none py-2.5 px-4 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  {optimizing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Optimizing Fleet Routes...
                    </>
                  ) : (
                    <>
                      <Zap className="w-4 h-4" />
                      Optimize {numDrivers > 1 ? `${numDrivers}-Driver Fleet` : 'Route'} ({stops.length} Stops)
                    </>
                  )}
                </button>
                {orderChanged && (
                  <span
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-amber-300 shrink-0"
                    role="status"
                  >
                    Order changed — re-optimize
                  </span>
                )}
              </div>
            </div>

            {/* Route Stats, Fuel & CO2 Savings */}
            <RouteStats
              optimizedRoute={optimizedRoute}
              onSaveRoute={handleSaveRoute}
              saving={saving}
              justSaved={justSaved}
            />

            {/* Stop Search, Constraints & Sequence List */}
            <div
              role="group"
              aria-label="Delivery status legend"
              className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2 text-[10px] font-medium text-slate-300"
            >
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-slate-500" aria-hidden="true" />
                Pending
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                Delivered
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden="true" />
                Skipped
              </span>
            </div>
            <StopList
              stops={stops}
              optimizedStopOrder={Boolean(optimizedRoute)}
              numDrivers={optimizedRoute?.numDrivers || numDrivers}
              onAddStop={handleAddStop}
              onUpdateStop={handleUpdateStop}
              onRemoveStop={handleRemoveStop}
              onSetDepot={handleSetDepot}
              onMoveStop={handleMoveStop}
              onReorderStop={handleReorderStop}
              onFocusStop={setFocusedStop}
              onLoadDemo={handleLoadDemo}
              onClearStops={handleClearStops}
              onImportCsv={handleImportCsv}
              onApplySort={handleApplySort}
              onBatchUpdateStops={handleBatchUpdateStops}
              onBatchRemoveStops={handleBatchRemoveStops}
              onDuplicateStops={handleDuplicateStops}
              onMergeDuplicates={handleMergeDuplicates}
              savedDepots={savedDepots}
              depotsLoading={depotsLoading}
              onSelectSavedDepot={handleSelectSavedDepot}
              onSaveCurrentDepot={handleSaveCurrentDepot}
              onSaveDepot={handleSaveDepot}
              onSetDefaultDepot={handleSetDefaultDepot}
              onDeleteDepot={handleDeleteDepot}
              onUpdateStopStatus={handleUpdateStopStatus}
            />
          </div>
        )}
        {showScrollToTop && (
          <button
            type="button"
            onClick={() => planningScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="Scroll to top"
            className="absolute bottom-4 right-4 z-30 flex h-10 w-10 items-center justify-center rounded-full border border-slate-700 bg-slate-900/95 text-slate-200 shadow-lg shadow-black/30 transition-colors hover:bg-slate-800 hover:text-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <ArrowUp className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </aside>

      {/* Right Interactive Map Pane */}
      <main className="flex-1 h-[46vh] lg:h-full relative">
        <MapView
          stops={stops}
          originalStops={originalStopsSnapshot}
          optimizedRoute={optimizedRoute}
          roundTrip={roundTrip}
          focusedStop={focusedStop}
          pinMode={pinMode}
          driverMode={driverMode}
          selectedDriverIndex={selectedDriverIndex}
          truckPosition={truckPosition}
          upcomingStopKey={upcomingStopKey}
          onTogglePinMode={() => setPinMode((prev) => !prev)}
          onMapClick={handleMapClick}
          onSetDepot={handleSetDepot}
          onRemoveStop={handleRemoveStop}
        />
      </main>

      {/* Saved Routes History Drawer */}
      <HistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        routes={savedRoutes}
        loading={historyLoading}
        onLoadRoute={handleLoadSavedRoute}
        onDeleteRoute={handleDeleteSavedRoute}
      />

      {/* Driver Roster Modal */}
      <DriverRosterModal
        drivers={driverRoster}
        onUpdateDriver={updateDriver}
        onAddDriver={addDriver}
        onRemoveDriver={removeDriver}
        onResetRoster={resetRoster}
        isOpen={showDriverRoster}
        onClose={() => setShowDriverRoster(false)}
      />
    </div>
  );
}
