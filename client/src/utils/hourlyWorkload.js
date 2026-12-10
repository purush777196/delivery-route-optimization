import { buildRouteLegs } from './routeLegs';

function parseTimeToMinutes(timeStr) {
  if (!timeStr) return 540; // 09:00 default
  const [h, m] = String(timeStr).split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 540;
  return h * 60 + m;
}

function formatHourLabel(hourNum) {
  const h = hourNum % 24;
  const ampm = h >= 12 ? 'PM' : 'AM';
  const displayH = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${String(displayH).padStart(2, '0')}:00 ${ampm}`;
}

export function buildHourlyWorkload(driverRoutes, drivers, { startTime = '09:00', avgSpeedKmh = 35, serviceMinutesPerStop = 5 } = {}) {
  const routes = driverRoutes || [];
  const roster = drivers || [];
  const startMinutes = parseTimeToMinutes(startTime);

  // Map to hold hourly buckets
  const hourlyMap = new Map();

  routes.forEach((route) => {
    const driver = roster.find((d) => d.driverIndex === route.driverIndex);
    const driverName = driver?.name || route.name || `Driver ${route.driverIndex + 1}`;

    const { legs } = buildRouteLegs(route, { startTime, avgSpeedKmh, serviceMinutesPerStop });

    legs.forEach((leg) => {
      const [hourStr] = leg.eta.split(':');
      const hourNum = Number(hourStr);
      const hourLabel = formatHourLabel(hourNum);

      if (!hourlyMap.has(hourNum)) {
        hourlyMap.set(hourNum, {
          hourNum,
          hourLabel,
          stopCount: 0,
          totalWeightKg: 0,
          driverBreakdown: {},
        });
      }

      const bucket = hourlyMap.get(hourNum);
      bucket.stopCount += 1;
      bucket.totalWeightKg += leg.distanceKm > 0 ? 0 : 0; // We'll add weight from the stop itself

      // We need to find the actual stop to get its weight
      const stop = route.stops?.find((s) => s.label === leg.toLabel && !s.isDepot);
      if (stop) {
        bucket.totalWeightKg += stop.weightKg || 0;
      }

      bucket.driverBreakdown[driverName] = (bucket.driverBreakdown[driverName] || 0) + 1;
    });
  });

  // Convert map to sorted array
  const sortedHours = Array.from(hourlyMap.values()).sort((a, b) => a.hourNum - b.hourNum);

  // Convert driverBreakdown object to array
  const buckets = sortedHours.map((bucket) => ({
    ...bucket,
    totalWeightKg: Math.round(bucket.totalWeightKg * 10) / 10,
    driverBreakdown: Object.entries(bucket.driverBreakdown).map(([driverName, count]) => ({
      driverName,
      count,
    })),
  }));

  // Calculate summary stats
  let peakHourLabel = '—';
  let peakStopCount = 0;
  let totalStops = 0;

  buckets.forEach((b) => {
    totalStops += b.stopCount;
    if (b.stopCount > peakStopCount) {
      peakStopCount = b.stopCount;
      peakHourLabel = b.hourLabel;
    }
  });

  const activeHoursCount = buckets.length;
  const avgStopsPerHour = activeHoursCount > 0 ? Math.round((totalStops / activeHoursCount) * 10) / 10 : 0;

  return {
    buckets,
    peakHourLabel,
    peakStopCount,
    activeHoursCount,
    avgStopsPerHour,
    totalStops,
  };
}