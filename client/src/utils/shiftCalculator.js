export function parseTimeToMinutes(timeStr) {
  if (!timeStr) return 540; // 09:00 default
  const [hours, minutes] = timeStr.split(':').map(Number);
  return (hours || 0) * 60 + (minutes || 0);
}

export function formatMinutesToTime(totalMinutes) {
  const hours = Math.floor(totalMinutes / 60) % 24;
  const minutes = totalMinutes % 60;
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

export function calculateDriverShiftStatus(driverRoute, driverProfile, serviceMinutesPerStop = 5) {
  const shiftStartStr = driverProfile?.shiftStart || '09:00';
  const shiftEndStr = driverProfile?.shiftEnd || '18:00';
  const shiftStartMin = parseTimeToMinutes(shiftStartStr);
  const shiftEndMin = parseTimeToMinutes(shiftEndStr);
  const shiftDurationMin = shiftEndMin - shiftStartMin;

  const stops = driverRoute?.stops || [];
  const deliveryStops = stops.filter((s) => !s.isDepot);
  const stopCount = deliveryStops.length;

  const totalDistanceKm = driverRoute?.totalDistanceKm || 0;
  const totalDurationMin = driverRoute?.totalDurationMin || 0;
  const avgSpeedKmh = driverProfile?.avgSpeedKmh || 40;

  // Use provided duration if available, otherwise estimate from distance
  const drivingMin = totalDurationMin > 0 ? totalDurationMin : totalDistanceKm / avgSpeedKmh * 60;
  const serviceMin = stopCount * serviceMinutesPerStop;
  const totalRouteMin = drivingMin + serviceMin;

  const estimatedFinishMin = shiftStartMin + totalRouteMin;
  const estimatedFinishTime = formatMinutesToTime(estimatedFinishMin);

  const overtimeMin = Math.max(0, estimatedFinishMin - shiftEndMin);

  let status = 'within_shift';
  if (overtimeMin > 0) {
    status = 'overtime';
  } else if (shiftEndMin - estimatedFinishMin <= 30) {
    status = 'tight';
  }

  return {
    shiftStart: shiftStartStr,
    shiftEnd: shiftEndStr,
    shiftDurationMin,
    shiftStartMin,
    shiftEndMin,
    stopCount,
    drivingMin: Math.round(drivingMin),
    serviceMin,
    totalRouteMin: Math.round(totalRouteMin),
    estimatedFinishMin,
    estimatedFinishTime,
    overtimeMin: Math.round(overtimeMin),
    status,
  };
}

export function calculateAllDriversShiftStatus(driverRoutes, driverRoster, serviceMinutesPerStop = 5) {
  if (!driverRoutes || !Array.isArray(driverRoutes)) return [];

  return driverRoutes.map((driverRoute, index) => {
    const driverProfile = driverRoster?.[index] || {};
    return calculateDriverShiftStatus(driverRoute, driverProfile, serviceMinutesPerStop);
  });
}