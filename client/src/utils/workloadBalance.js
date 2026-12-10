export function analyzeWorkloadBalance(driverRoutes, drivers) {
  if (!driverRoutes || driverRoutes.length === 0) {
    return {
      isSingleDriver: true,
      score: 100,
      status: 'balanced',
      metrics: [],
      fleetAverage: {},
      minMax: {},
      heaviestDriver: null,
      lightestDriver: null,
      callout: null,
    };
  }

  if (driverRoutes.length === 1) {
    const single = driverRoutes[0];
    const driver = drivers?.find((d) => d.driverIndex === single.driverIndex);
    const driverName = driver?.name || `Driver ${single.driverIndex + 1}`;
    return {
      isSingleDriver: true,
      score: 100,
      status: 'balanced',
      metrics: [{
        driverIndex: single.driverIndex,
        driverName,
        stopCount: (single.stops || []).filter((s) => !s.isDepot).length,
        distanceKm: single.totalDistanceKm || 0,
        totalWeightKg: single.totalWeightKg || 0,
        estimatedDurationMin: single.totalDurationMin || 0,
        stopBar: 100,
        distanceBar: 100,
        weightBar: 100,
        durationBar: 100,
      }],
      fleetAverage: {
        stopCount: (single.stops || []).filter((s) => !s.isDepot).length,
        distanceKm: single.totalDistanceKm || 0,
        totalWeightKg: single.totalWeightKg || 0,
        estimatedDurationMin: single.totalDurationMin || 0,
      },
      minMax: {
        stopCount: { min: (single.stops || []).filter((s) => !s.isDepot).length, max: (single.stops || []).filter((s) => !s.isDepot).length },
        distanceKm: { min: single.totalDistanceKm || 0, max: single.totalDistanceKm || 0 },
        totalWeightKg: { min: single.totalWeightKg || 0, max: single.totalWeightKg || 0 },
        estimatedDurationMin: { min: single.totalDurationMin || 0, max: single.totalDurationMin || 0 },
      },
      heaviestDriver: driverName,
      lightestDriver: driverName,
      callout: null,
    };
  }

  const driverMetrics = driverRoutes.map((route) => {
    const driver = drivers?.find((d) => d.driverIndex === route.driverIndex);
    const driverName = driver?.name || `Driver ${route.driverIndex + 1}`;
    const deliveryStops = (route.stops || []).filter((s) => !s.isDepot);
    return {
      driverIndex: route.driverIndex,
      driverName,
      stopCount: deliveryStops.length,
      distanceKm: route.totalDistanceKm || 0,
      totalWeightKg: route.totalWeightKg || 0,
      estimatedDurationMin: route.totalDurationMin || 0,
    };
  });

  const metricsKeys = ['stopCount', 'distanceKm', 'totalWeightKg', 'estimatedDurationMin'];
  const fleetAverage = {};
  const minMax = {};

  metricsKeys.forEach((key) => {
    const values = driverMetrics.map((m) => m[key]);
    const sum = values.reduce((a, b) => a + b, 0);
    fleetAverage[key] = sum / values.length;
    minMax[key] = { min: Math.min(...values), max: Math.max(...values) };
  });

  const maxStops = minMax.stopCount.max;
  const maxDuration = minMax.estimatedDurationMin.max;

  const metricsWithBars = driverMetrics.map((m) => ({
    ...m,
    stopBar: maxStops > 0 ? Math.round((m.stopCount / maxStops) * 100) : 0,
    distanceBar: minMax.distanceKm.max > 0 ? Math.round((m.distanceKm / minMax.distanceKm.max) * 100) : 0,
    weightBar: minMax.totalWeightKg.max > 0 ? Math.round((m.totalWeightKg / minMax.totalWeightKg.max) * 100) : 0,
    durationBar: maxDuration > 0 ? Math.round((m.estimatedDurationMin / maxDuration) * 100) : 0,
  }));

  const stopVariance = metricsKeys
    .filter((k) => k === 'stopCount' || k === 'estimatedDurationMin')
    .map((key) => {
      const values = driverMetrics.map((m) => m[key]);
      const mean = fleetAverage[key];
      if (mean === 0) return 0;
      const variance = values.reduce((sum, v) => sum + Math.pow((v - mean) / mean, 2), 0) / values.length;
      return variance;
    });

  const avgVariance = stopVariance.reduce((a, b) => a + b, 0) / stopVariance.length;
  const score = Math.max(0, Math.round(100 - avgVariance * 100));

  let status = 'balanced';
  if (score < 60) status = 'imbalanced';
  else if (score < 80) status = 'moderate_skew';

  const heaviestDriver = metricsWithBars.reduce((max, m) => (m.stopCount > max.stopCount ? m : max), metricsWithBars[0]);
  const lightestDriver = metricsWithBars.reduce((min, m) => (m.stopCount < min.stopCount ? m : min), metricsWithBars[0]);

  let callout = null;
  if (status !== 'balanced' && heaviestDriver.driverIndex !== lightestDriver.driverIndex) {
    const stopDiff = heaviestDriver.stopCount - lightestDriver.stopCount;
    const durationDiff = heaviestDriver.estimatedDurationMin - lightestDriver.estimatedDurationMin;
    const parts = [];
    if (stopDiff > 0) parts.push(`${stopDiff} more stop${stopDiff > 1 ? 's' : ''}`);
    if (durationDiff > 0) parts.push(`${durationDiff} min longer`);
    callout = `${heaviestDriver.driverName} has ${parts.join(' and ')} than ${lightestDriver.driverName} — consider adjusting driver count or rebalancing`;
  }

  return {
    isSingleDriver: false,
    score,
    status,
    metrics: metricsWithBars,
    fleetAverage,
    minMax,
    heaviestDriver: heaviestDriver.driverName,
    lightestDriver: lightestDriver.driverName,
    callout,
  };
}

export function getStatusConfig(status) {
  switch (status) {
    case 'balanced':
      return { label: 'Balanced', color: 'text-emerald-400', bg: 'bg-emerald-500/20', border: 'border-emerald-500/40', iconColor: 'text-emerald-400' };
    case 'moderate_skew':
      return { label: 'Moderate Skew', color: 'text-amber-400', bg: 'bg-amber-500/20', border: 'border-amber-500/40', iconColor: 'text-amber-400' };
    case 'imbalanced':
      return { label: 'Imbalanced', color: 'text-rose-400', bg: 'bg-rose-500/20', border: 'border-rose-500/40', iconColor: 'text-rose-400' };
    default:
      return { label: 'Balanced', color: 'text-emerald-400', bg: 'bg-emerald-500/20', border: 'border-emerald-500/40', iconColor: 'text-emerald-400' };
  }
}