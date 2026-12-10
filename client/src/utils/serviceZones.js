import { calculateHaversineKm } from './routeSavings';

export const DEFAULT_SERVICE_RADII_KM = [5, 10, 20];

export const ZONE_COLORS = {
  0: '#10b981',   // Zone A: 0-5km - emerald
  1: '#0ea5e9',   // Zone B: 5-10km - sky
  2: '#f59e0b',   // Zone C: 10-20km - amber
  out: '#64748b', // Out of range - slate
};

export function classifyStopsByRadius(depot, stops, radiiKm = DEFAULT_SERVICE_RADII_KM) {
  if (!depot || !Number.isFinite(depot.lat) || !Number.isFinite(depot.lng) || !stops || !stops.length) {
    return {
      zones: radiiKm.map((r, i) => ({
        label: `Zone ${String.fromCharCode(65 + i)} (0-${r}km)`,
        radiusKm: r,
        count: 0,
        color: ZONE_COLORS[i] || ZONE_COLORS.out,
      })),
      outOfRangeCount: 0,
      maxStopDistanceKm: 0,
    };
  }

  const sortedRadii = [...radiiKm].sort((a, b) => a - b);
  const zoneCounts = new Array(sortedRadii.length).fill(0);
  let outOfRangeCount = 0;
  let maxStopDistanceKm = 0;

  for (const stop of stops) {
    if (stop.isDepot) continue;
    if (!Number.isFinite(stop.lat) || !Number.isFinite(stop.lng)) continue;

    const distKm = calculateHaversineKm(depot, stop);
    if (distKm > maxStopDistanceKm) maxStopDistanceKm = distKm;

    let classified = false;
    for (let i = 0; i < sortedRadii.length; i++) {
      if (distKm <= sortedRadii[i]) {
        zoneCounts[i]++;
        classified = true;
        break;
      }
    }
    if (!classified) outOfRangeCount++;
  }

  const zones = sortedRadii.map((r, i) => ({
    label: i === 0 ? `0-${r}km` : `${sortedRadii[i - 1]}-${r}km`,
    radiusKm: r,
    count: zoneCounts[i],
    color: ZONE_COLORS[i] || ZONE_COLORS.out,
  }));

  return {
    zones,
    outOfRangeCount,
    maxStopDistanceKm: Math.round(maxStopDistanceKm * 100) / 100,
  };
}