import { calculateHaversineKm } from './routeSavings';

function parseTimeToMinutes(timeStr) {
  if (!timeStr) return 540; // 09:00 default
  const [h, m] = String(timeStr).split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 540;
  return h * 60 + m;
}

function formatMinutesToTime(totalMinutes) {
  const h = Math.floor(totalMinutes / 60) % 24;
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function buildRouteLegs(driverRoute, { startTime = '09:00', avgSpeedKmh = 35, serviceMinutesPerStop = 5 } = {}) {
  if (!driverRoute || !driverRoute.stops || !driverRoute.stops.length) {
    return { legs: [], totalDistanceKm: 0, totalDriveMin: 0, longestLegKm: 0 };
  }

  const stops = driverRoute.stops;
  const startMinutes = parseTimeToMinutes(startTime);
  let cumulativeKm = 0;
  let cumulativeDriveMin = 0;
  const legs = [];

  // Find the longest leg distance first
  let longestLegKm = 0;
  for (let i = 1; i < stops.length; i++) {
    const from = stops[i - 1];
    const to = stops[i];
    if (!from || !to) continue;
    const d = Number(to.legDistanceKm) > 0
      ? Number(to.legDistanceKm)
      : calculateHaversineKm(from, to);
    if (d > longestLegKm) longestLegKm = d;
  }

  for (let i = 1; i < stops.length; i++) {
    const from = stops[i - 1];
    const to = stops[i];
    if (!from || !to) continue;

    const distanceKm = Number(to.legDistanceKm) > 0
      ? Number(to.legDistanceKm)
      : calculateHaversineKm(from, to);

    const driveMin = Math.round((distanceKm / avgSpeedKmh) * 60);
    cumulativeKm += distanceKm;
    cumulativeDriveMin += driveMin;

    const etaMinutes = startMinutes + cumulativeDriveMin + (i - 1) * serviceMinutesPerStop;
    const isLongestLeg = Math.abs(distanceKm - longestLegKm) < 0.01;

    legs.push({
      legIndex: i,
      fromLabel: from.label || `Stop ${i - 1}`,
      toLabel: to.label || `Stop ${i}`,
      distanceKm: Math.round(distanceKm * 100) / 100,
      driveMin,
      cumulativeKm: Math.round(cumulativeKm * 100) / 100,
      eta: formatMinutesToTime(etaMinutes),
      isLongestLeg,
    });
  }

  const totalDistanceKm = Math.round(cumulativeKm * 100) / 100;
  const totalDriveMin = cumulativeDriveMin;

  return { legs, totalDistanceKm, totalDriveMin, longestLegKm };
}