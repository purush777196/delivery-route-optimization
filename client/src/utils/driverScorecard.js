const STORAGE_KEY = 'dro_delivery_status_v1';

function loadStatusMap() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function getStopKey(stop) {
  return `${stop.lat}-${stop.lng}-${stop.label}`;
}

export function buildDriverLeaderboard(driverRoutes, drivers, statusMap = {}, { sortBy = 'score' } = {}) {
  const routes = driverRoutes || [];
  const roster = drivers || [];
  const status = { ...loadStatusMap(), ...statusMap };

  if (routes.length === 0) {
    return {
      drivers: [],
      avgScore: 0,
      avgCompletionPct: 0,
      topDriverName: '—',
    };
  }

  const driverStats = routes.map((route) => {
    const driverStops = (route.stops || []).filter((s) => !s.isDepot);
    const stopCount = driverStops.length;

    let deliveredCount = 0;
    let failedCount = 0;

    driverStops.forEach((stop) => {
      const key = getStopKey(stop);
      const s = status[key];
      const st = s?.status || stop.status || 'Pending';

      if (st === 'Delivered') deliveredCount++;
      else if (st === 'Failed') failedCount++;
    });

    const completionPct = stopCount > 0 ? Math.round((deliveredCount / stopCount) * 100) : 0;
    const distanceKm = route.totalDistanceKm || 0;
    const totalWeightKg = driverStops.reduce((sum, s) => sum + (s.weightKg || 0), 0);
    const stopsPerKm = distanceKm > 0.5 ? stopCount / distanceKm : stopCount / 0.5;

    const driver = roster.find((d) => d.driverIndex === route.driverIndex);
    const driverName = driver?.name || route.name || `Driver ${route.driverIndex + 1}`;

    return {
      driverIndex: route.driverIndex,
      driverName,
      stopCount,
      deliveredCount,
      failedCount,
      completionPct,
      distanceKm: Math.round(distanceKm * 10) / 10,
      stopsPerKm: Math.round(stopsPerKm * 100) / 100,
      totalWeightKg,
    };
  }).filter((d) => d.stopCount > 0);

  // Calculate fleet averages for scoring
  const fleetBestDensity = driverStats.length > 0
    ? Math.max(...driverStats.map((d) => d.stopsPerKm))
    : 1;

  const totalStops = driverStats.reduce((sum, d) => sum + d.stopCount, 0);
  const totalDelivered = driverStats.reduce((sum, d) => sum + d.deliveredCount, 0);
  const fleetAvgCompletion = totalStops > 0 ? (totalDelivered / totalStops) * 100 : 0;

  // Calculate composite efficiency score for each driver
  driverStats.forEach((d) => {
    // 1. Completion Rate (50% weight) - neutral 75 if no PODs logged
    const hasPods = d.deliveredCount + d.failedCount > 0;
    const completionScore = hasPods ? d.completionPct : 75;

    // 2. Route Density relative to fleet best (30% weight)
    const densityScore = fleetBestDensity > 0 ? Math.min(100, (d.stopsPerKm / fleetBestDensity) * 100) : 50;

    // 3. Zero-Exception bonus (20% weight) - minus penalty per failed stop
    const exceptionPenalty = d.failedCount * 10;
    const exceptionScore = Math.max(0, 100 - exceptionPenalty);

    // Weighted composite
    const score = Math.round(
      completionScore * 0.5 + densityScore * 0.3 + exceptionScore * 0.2
    );

    d.score = Math.max(0, Math.min(100, score));

    // Performance tier
    if (d.score >= 80) d.tier = 'top';
    else if (d.score >= 60) d.tier = 'steady';
    else d.tier = 'review';
  });

  // Sort drivers
  const sortedDrivers = [...driverStats].sort((a, b) => {
    switch (sortBy) {
      case 'completion':
        return b.completionPct - a.completionPct;
      case 'density':
        return b.stopsPerKm - a.stopsPerKm;
      case 'score':
      default:
        return b.score - a.score;
    }
  });

  // Add ranks
  sortedDrivers.forEach((d, i) => {
    d.rank = i + 1;
  });

  // Fleet-level averages
  const avgScore = sortedDrivers.length > 0
    ? Math.round(sortedDrivers.reduce((sum, d) => sum + d.score, 0) / sortedDrivers.length)
    : 0;

  const avgCompletionPct = totalStops > 0
    ? Math.round((totalDelivered / totalStops) * 100)
    : 0;

  const topDriverName = sortedDrivers.length > 0 ? sortedDrivers[0].driverName : '—';

  return {
    drivers: sortedDrivers,
    avgScore,
    avgCompletionPct,
    topDriverName,
  };
}