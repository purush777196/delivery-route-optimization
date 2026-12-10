export function calculateUnitEconomics(driverRoutes, drivers, { costPerKm = 12, fixedDriverCost = 300, avgSpeedKmh = 35, serviceMinutesPerStop = 5 } = {}) {
  const routes = driverRoutes || [];
  const roster = drivers || [];

  let totalStops = 0;
  let totalDistanceKm = 0;
  let totalWeightKg = 0;
  let activeDrivers = 0;

  const perDriver = [];

  routes.forEach((route) => {
    const driverStops = (route.stops || []).filter((s) => !s.isDepot);
    const stopCount = driverStops.length;

    if (stopCount === 0) return;

    activeDrivers++;
    const distanceKm = route.totalDistanceKm || 0;
    const weightKg = driverStops.reduce((sum, s) => sum + (s.weightKg || 0), 0);
    const estimatedCost = distanceKm * costPerKm + fixedDriverCost;
    const costPerStop = stopCount > 0 ? estimatedCost / stopCount : 0;
    const kmPerStop = stopCount > 0 ? distanceKm / stopCount : 0;

    const driveTimeHours = distanceKm / avgSpeedKmh;
    const serviceTimeHours = (stopCount * serviceMinutesPerStop) / 60;
    const totalTimeHours = driveTimeHours + serviceTimeHours;
    const stopsPerHour = totalTimeHours > 0 ? stopCount / totalTimeHours : 0;

    const driver = roster.find((d) => d.driverIndex === route.driverIndex);
    const driverName = driver?.name || route.name || `Driver ${route.driverIndex + 1}`;

    totalStops += stopCount;
    totalDistanceKm += distanceKm;
    totalWeightKg += weightKg;

    perDriver.push({
      driverIndex: route.driverIndex,
      driverName,
      stopCount,
      distanceKm: Math.round(distanceKm * 10) / 10,
      weightKg,
      estimatedCost: Math.round(estimatedCost),
      costPerStop: Math.round(costPerStop * 100) / 100,
      kmPerStop: Math.round(kmPerStop * 100) / 100,
      stopsPerHour: Math.round(stopsPerHour * 100) / 100,
      efficiencyTier: 'average',
    });
  });

  if (activeDrivers === 0) {
    return {
      totalStops: 0,
      totalDistanceKm: 0,
      totalWeightKg: 0,
      totalRouteCost: 0,
      costPerStop: 0,
      costPerKg: null,
      avgKmPerStop: 0,
      stopsPerHour: 0,
      perDriver: [],
    };
  }

  const totalRouteCost = Math.round(totalDistanceKm * costPerKm + activeDrivers * fixedDriverCost);
  const fleetAvgCostPerStop = totalStops > 0 ? totalRouteCost / totalStops : 0;
  const avgKmPerStop = totalStops > 0 ? totalDistanceKm / totalStops : 0;

  const totalDriveTimeHours = totalDistanceKm / avgSpeedKmh;
  const totalServiceTimeHours = (totalStops * serviceMinutesPerStop) / 60;
  const totalTimeHours = totalDriveTimeHours + totalServiceTimeHours;
  const stopsPerHour = totalTimeHours > 0 ? totalStops / totalTimeHours : 0;

  perDriver.forEach((d) => {
    if (d.costPerStop <= 0.9 * fleetAvgCostPerStop) d.efficiencyTier = 'high';
    else if (d.costPerStop >= 1.2 * fleetAvgCostPerStop) d.efficiencyTier = 'review';
    else d.efficiencyTier = 'average';
  });

  perDriver.sort((a, b) => a.costPerStop - b.costPerStop);

  return {
    totalStops,
    totalDistanceKm: Math.round(totalDistanceKm * 10) / 10,
    totalWeightKg,
    totalRouteCost,
    costPerStop: Math.round(fleetAvgCostPerStop * 100) / 100,
    costPerKg: totalWeightKg > 0 ? Math.round((totalRouteCost / totalWeightKg) * 100) / 100 : null,
    avgKmPerStop: Math.round(avgKmPerStop * 100) / 100,
    stopsPerHour: Math.round(stopsPerHour * 100) / 100,
    perDriver,
  };
}