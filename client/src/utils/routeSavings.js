export function calculateHaversineKm(a, b) {
  if (!a || !b) return 0;
  const lat1 = Number(a.lat);
  const lng1 = Number(a.lng);
  const lat2 = Number(b.lat);
  const lng2 = Number(b.lng);
  if (!Number.isFinite(lat1) || !Number.isFinite(lng1) || !Number.isFinite(lat2) || !Number.isFinite(lng2)) return 0;

  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * sinDLng * sinDLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function calculateOptimizationSavings(originalStops, driverRoutes, { avgSpeedKmh = 35, costPerKm = 12 } = {}) {
  if (!originalStops || !originalStops.length || !driverRoutes || !driverRoutes.length) {
    return {
      baselineKm: 0,
      optimizedKm: 0,
      distanceSavedKm: 0,
      savingsPct: 0,
      timeSavedMin: 0,
      costSaved: 0,
      hasSavings: false,
    };
  }

  // Find depot from original stops
  const depot = originalStops.find((s) => s.isDepot);
  const nonDepotStops = originalStops.filter((s) => !s.isDepot);

  if (!depot || !depot.lat || !depot.lng) {
    return {
      baselineKm: 0,
      optimizedKm: 0,
      distanceSavedKm: 0,
      savingsPct: 0,
      timeSavedMin: 0,
      costSaved: 0,
      hasSavings: false,
    };
  }

  // Compute baseline distance: Depot → stops in original order → (optional) Depot
  let baselineKm = 0;
  let prev = depot;
  for (const stop of nonDepotStops) {
    if (Number.isFinite(stop.lat) && Number.isFinite(stop.lng)) {
      baselineKm += calculateHaversineKm(prev, stop);
      prev = stop;
    }
  }
  // Return to depot (round-trip assumed)
  baselineKm += calculateHaversineKm(prev, depot);

  // Sum optimized distances from all driver routes
  let optimizedKm = 0;
  for (const driver of driverRoutes) {
    const driverDistance = Number(driver.totalDistanceKm) || 0;
    if (driverDistance > 0) {
      optimizedKm += driverDistance;
    }
  }

  const distanceSavedKm = Math.max(0, baselineKm - optimizedKm);
  const savingsPct = baselineKm > 0 ? Math.round((distanceSavedKm / baselineKm) * 1000) / 10 : 0;
  const timeSavedMin = Math.round((distanceSavedKm / avgSpeedKmh) * 60);
  const costSaved = Math.round(distanceSavedKm * costPerKm * 100) / 100;
  const hasSavings = distanceSavedKm >= 0.1;

  return {
    baselineKm: Math.round(baselineKm * 100) / 100,
    optimizedKm: Math.round(optimizedKm * 100) / 100,
    distanceSavedKm: Math.round(distanceSavedKm * 100) / 100,
    savingsPct,
    timeSavedMin,
    costSaved,
    hasSavings,
  };
}