export function estimateEvFleetRange(driverRoutes, drivers, { fullRangeKm = 220, reserveBufferPct = 20 } = {}) {
  const evDrivers = (driverRoutes || []).filter((driverRoute) => {
    const driver = drivers?.find((d) => d.driverIndex === driverRoute.driverIndex);
    const vehicleProfileId = driver?.vehicleProfileId || 'van';
    return vehicleProfileId === 'ev_van';
  });

  if (evDrivers.length === 0) {
    return { evDrivers: [], hasEvs: false };
  }

  const evResults = evDrivers.map((driverRoute) => {
    const driver = drivers?.find((d) => d.driverIndex === driverRoute.driverIndex);
    const driverName = driver?.name || `Driver ${driverRoute.driverIndex + 1}`;
    const maxCapacityKg = driverRoute.maxCapacityKg || 50;
    const totalWeightKg = driverRoute.totalWeightKg || 0;
    const totalDistanceKm = driverRoute.totalDistanceKm || 0;
    const stops = driverRoute.stops || [];

    const loadFactor = maxCapacityKg > 0 ? Math.min(1, totalWeightKg / maxCapacityKm) : 0;
    const payloadReductionPct = loadFactor * 10;
    const effectiveRangeKm = fullRangeKm * (1 - payloadReductionPct / 100);
    const reserveRangeKm = effectiveRangeKm * (reserveBufferPct / 100);
    const usableRangeKm = effectiveRangeKm - reserveRangeKm;

    let cumulativeDistance = 0;
    let suggestedChargeAfterStop = null;
    let chargeRequired = false;

    const deliveryStops = stops.filter((s) => !s.isDepot);

    deliveryStops.forEach((stop, idx) => {
      const legDistance = stop.legDistanceKm || 0;
      cumulativeDistance += legDistance;

      if (suggestedChargeAfterStop === null && cumulativeDistance >= usableRangeKm) {
        suggestedChargeAfterStop = idx + 1;
      }

      if (cumulativeDistance >= effectiveRangeKm) {
        chargeRequired = true;
      }
    });

    const estimatedBatteryUsedPct = effectiveRangeKm > 0 ? Math.min(100, (cumulativeDistance / effectiveRangeKm) * 100) : 0;
    const remainingBatteryPct = Math.max(0, 100 - estimatedBatteryUsedPct);
    const needsCharge = remainingBatteryPct < reserveBufferPct;

    let status = 'ok';
    if (remainingBatteryPct < reserveBufferPct) {
      status = 'charge_required';
    } else if (remainingBatteryPct < reserveBufferPct + 10) {
      status = 'low_reserve';
    }

    return {
      driverIndex: driverRoute.driverIndex,
      driverName,
      vehicleName: driver?.vehicleProfileId === 'ev_van' ? 'Electric Box Van' : 'EV',
      totalDistanceKm: cumulativeDistance,
      effectiveRangeKm: Math.round(effectiveRangeKm),
      usableRangeKm: Math.round(usableRangeKm),
      estimatedBatteryUsedPct: Math.round(estimatedBatteryUsedPct),
      remainingBatteryPct: Math.round(remainingBatteryPct),
      needsCharge,
      suggestedChargeAfterStop,
      status,
      maxCapacityKg,
      totalWeightKg,
      loadFactor: Math.round(loadFactor * 100),
      payloadReductionPct: Math.round(payloadReductionPct),
    };
  });

  return {
    evDrivers: evResults,
    hasEvs: true,
  };
}