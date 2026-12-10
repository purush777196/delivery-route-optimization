import { parseTimeToMinutes, formatMinutesToTime } from './shiftCalculator';

export function scheduleDriverBreaks(
  driverRoutes,
  drivers,
  { workThresholdMin = 240, breakDurationMin = 30, serviceMinutesPerStop = 5 } = {}
) {
  if (!driverRoutes || !Array.isArray(driverRoutes) || driverRoutes.length === 0) {
    return [];
  }

  return driverRoutes.map((driverRoute, index) => {
    const driver = drivers?.[index] || {};
    const driverName = driver.name || `Driver ${index + 1}`;

    const stops = driverRoute?.stops || [];
    const deliveryStops = stops.filter((s) => !s.isDepot);
    const stopCount = deliveryStops.length;

    const totalDistanceKm = driverRoute?.totalDistanceKm || 0;
    const totalDurationMin = driverRoute?.totalDurationMin || 0;
    const avgSpeedKmh = driver.avgSpeedKmh || 40;

    const drivingMin = totalDurationMin > 0 ? totalDurationMin : totalDistanceKm / avgSpeedKmh * 60;
    const serviceMin = stopCount * serviceMinutesPerStop;
    const totalWorkMin = Math.round(drivingMin + serviceMin);

    const requiredBreaks = Math.floor(totalWorkMin / workThresholdMin);
    const totalBreakMin = requiredBreaks * breakDurationMin;

    // Calculate suggested stop indices for breaks (evenly distributed)
    const suggestedAfterStops = [];
    if (requiredBreaks > 0 && stopCount > 0) {
      for (let i = 1; i <= requiredBreaks; i++) {
        const stopIndex = Math.round((stopCount * i) / (requiredBreaks + 1));
        suggestedAfterStops.push(Math.max(1, Math.min(stopIndex, stopCount)));
      }
    }

    // Calculate adjusted finish time
    const shiftStartStr = driver.shiftStart || '09:00';
    const shiftStartMin = parseTimeToMinutes(shiftStartStr);
    const adjustedFinishMin = shiftStartMin + totalWorkMin + totalBreakMin;
    const adjustedFinishTime = formatMinutesToTime(adjustedFinishMin);

    return {
      driverName,
      totalWorkMin,
      requiredBreaks,
      breakDurationMin,
      totalBreakMin,
      suggestedAfterStops,
      adjustedFinishTime,
      shiftStart: shiftStartStr,
    };
  });
}