import { calculateHaversineKm } from './routeSavings';

const DISTANCE_RINGS = [
  { key: 'core', label: 'Core (0–5 km)', minKm: 0, maxKm: 5 },
  { key: 'metro', label: 'Metro (5–10 km)', minKm: 5, maxKm: 10 },
  { key: 'suburban', label: 'Suburban (10–20 km)', minKm: 10, maxKm: 20 },
  { key: 'extended', label: 'Extended (>20 km)', minKm: 20, maxKm: Infinity },
];

const COMPASS_QUADRANTS = [
  { key: 'ne', label: 'North-East' },
  { key: 'nw', label: 'North-West' },
  { key: 'se', label: 'South-East' },
  { key: 'sw', label: 'South-West' },
];

export function classifyCompassSector(depot, stop) {
  if (!depot || !stop) return 'ne';
  const dLat = stop.lat - depot.lat;
  const dLng = stop.lng - depot.lng;
  const isNorth = dLat >= 0;
  const isEast = dLng >= 0;
  if (isNorth && isEast) return 'ne';
  if (isNorth && !isEast) return 'nw';
  if (!isNorth && isEast) return 'se';
  return 'sw';
}

export function analyzeZonePerformance(depot, driverRoutes, statusMap = {}) {
  if (!depot || !driverRoutes || !driverRoutes.length) {
    return {
      rings: DISTANCE_RINGS.map((r) => ({
        ...r,
        stopCount: 0,
        sharePct: 0,
        totalWeightKg: 0,
        avgDistanceKm: 0,
        deliveredCount: 0,
        failedCount: 0,
        completionPct: 0,
      })),
      quadrants: COMPASS_QUADRANTS.map((q) => ({
        ...q,
        stopCount: 0,
        sharePct: 0,
        totalWeightKg: 0,
        avgDistanceKm: 0,
        deliveredCount: 0,
        failedCount: 0,
        completionPct: 0,
      })),
      busiestRing: null,
      busiestQuadrant: null,
      highestFailureZone: null,
    };
  }

  const allStops = [];
  driverRoutes.forEach((route) => {
    if (!route?.stops) return;
    route.stops.forEach((stop) => {
      if (stop.isDepot) return;
      const dist = calculateHaversineKm(depot, stop);
      const quadrant = classifyCompassSector(depot, stop);
      const stopKey = `${route.driverIndex}-${stop.label}`;
      const status = statusMap[stopKey]?.status || 'pending';
      allStops.push({
        stop,
        distanceKm: dist,
        quadrant,
        status,
        weightKg: stop.weightKg || 0,
      });
    });
  });

  if (!allStops.length) {
    return {
      rings: DISTANCE_RINGS.map((r) => ({
        ...r,
        stopCount: 0,
        sharePct: 0,
        totalWeightKg: 0,
        avgDistanceKm: 0,
        deliveredCount: 0,
        failedCount: 0,
        completionPct: 0,
      })),
      quadrants: COMPASS_QUADRANTS.map((q) => ({
        ...q,
        stopCount: 0,
        sharePct: 0,
        totalWeightKg: 0,
        avgDistanceKm: 0,
        deliveredCount: 0,
        failedCount: 0,
        completionPct: 0,
      })),
      busiestRing: null,
      busiestQuadrant: null,
      highestFailureZone: null,
    };
  }

  const totalStops = allStops.length;

  const rings = DISTANCE_RINGS.map((ring) => {
    const stopsInRing = allStops.filter((s) => s.distanceKm >= ring.minKm && s.distanceKm < ring.maxKm);
    const stopCount = stopsInRing.length;
    const deliveredCount = stopsInRing.filter((s) => s.status === 'delivered').length;
    const failedCount = stopsInRing.filter((s) => s.status === 'failed').length;
    const totalWeightKg = stopsInRing.reduce((sum, s) => sum + s.weightKg, 0);
    const avgDistanceKm = stopCount > 0
      ? stopsInRing.reduce((sum, s) => sum + s.distanceKm, 0) / stopCount
      : 0;
    return {
      ...ring,
      stopCount,
      sharePct: totalStops > 0 ? Math.round((stopCount / totalStops) * 100) : 0,
      totalWeightKg: Math.round(totalWeightKg * 10) / 10,
      avgDistanceKm: Math.round(avgDistanceKm * 10) / 10,
      deliveredCount,
      failedCount,
      completionPct: stopCount > 0 ? Math.round((deliveredCount / stopCount) * 100) : 0,
    };
  });

  const quadrants = COMPASS_QUADRANTS.map((quad) => {
    const stopsInQuad = allStops.filter((s) => s.quadrant === quad.key);
    const stopCount = stopsInQuad.length;
    const deliveredCount = stopsInQuad.filter((s) => s.status === 'delivered').length;
    const failedCount = stopsInQuad.filter((s) => s.status === 'failed').length;
    const totalWeightKg = stopsInQuad.reduce((sum, s) => sum + s.weightKg, 0);
    const avgDistanceKm = stopCount > 0
      ? stopsInQuad.reduce((sum, s) => sum + s.distanceKm, 0) / stopCount
      : 0;
    return {
      ...quad,
      stopCount,
      sharePct: totalStops > 0 ? Math.round((stopCount / totalStops) * 100) : 0,
      totalWeightKg: Math.round(totalWeightKg * 10) / 10,
      avgDistanceKm: Math.round(avgDistanceKm * 10) / 10,
      deliveredCount,
      failedCount,
      completionPct: stopCount > 0 ? Math.round((deliveredCount / stopCount) * 100) : 0,
    };
  });

  const busiestRing = rings.reduce((max, r) => (r.stopCount > (max?.stopCount ?? 0) ? r : max), null);
  const busiestQuadrant = quadrants.reduce((max, q) => (q.stopCount > (max?.stopCount ?? 0) ? q : max), null);

  let highestFailureZone = null;
  let maxFailures = 0;
  [...rings, ...quadrants].forEach((zone) => {
    if (zone.failedCount > maxFailures) {
      maxFailures = zone.failedCount;
      highestFailureZone = { ...zone, type: DISTANCE_RINGS.some((r) => r.key === zone.key) ? 'ring' : 'quadrant' };
    }
  });
  if (maxFailures === 0) highestFailureZone = null;

  return {
    rings,
    quadrants,
    busiestRing,
    busiestQuadrant,
    highestFailureZone,
  };
}