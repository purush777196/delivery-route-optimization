export function analyzePriorityFulfillment(driverRoutes, drivers, statusMap = {}) {
  if (!driverRoutes || !driverRoutes.length) {
    return {
      priority: {
        totalStops: 0,
        deliveredCount: 0,
        inTransitCount: 0,
        failedCount: 0,
        pendingCount: 0,
        completionPct: 0,
        avgSequencePosition: 0,
        totalWeightKg: 0,
      },
      standard: {
        totalStops: 0,
        deliveredCount: 0,
        inTransitCount: 0,
        failedCount: 0,
        pendingCount: 0,
        completionPct: 0,
        avgSequencePosition: 0,
        totalWeightKg: 0,
      },
      firstHalfPriorityPct: 0,
      openPriorityAlerts: [],
    };
  }

  const priorityStops = [];
  const standardStops = [];
  let priorityFirstHalfCount = 0;
  let priorityTotalInFirstHalf = 0;

  driverRoutes.forEach((route) => {
    if (!route?.stops) return;
    const deliveryStops = route.stops.filter((s) => !s.isDepot);
    const routeStopCount = deliveryStops.length;
    const firstHalfThreshold = Math.ceil(routeStopCount / 2);

    deliveryStops.forEach((stop, seqIndex) => {
      const stopSeq = seqIndex + 1; // 1-based
      const isPriority = Boolean(stop.isPriority) || stop.priority === 'high';
      const stopKey = `${route.driverIndex}-${stop.label}`;
      const status = statusMap[stopKey]?.status || 'pending';
      const driverName = route.name || `Driver ${route.driverIndex + 1}`;
      const stopData = {
        stopId: stopKey,
        stopLabel: stop.label || `Stop ${stopSeq}`,
        driverName,
        stopSeq,
        totalDriverStops: routeStopCount,
        timeWindow: stop.timeWindow || 'Anytime',
        status,
        failureReason: statusMap[stopKey]?.failureReason || '',
        weightKg: stop.weightKg || 0,
      };

      if (isPriority) {
        priorityStops.push(stopData);
        if (stopSeq <= firstHalfThreshold) {
          priorityFirstHalfCount++;
        }
        priorityTotalInFirstHalf++;
      } else {
        standardStops.push(stopData);
      }
    });
  });

  const firstHalfPriorityPct = priorityTotalInFirstHalf > 0
    ? Math.round((priorityFirstHalfCount / priorityTotalInFirstHalf) * 100)
    : 0;

  const openPriorityAlerts = priorityStops
    .filter((s) => ['failed', 'in_transit', 'pending'].includes(s.status))
    .sort((a, b) => {
      const statusOrder = { failed: 0, in_transit: 1, pending: 2 };
      return (statusOrder[a.status] ?? 3) - (statusOrder[b.status] ?? 3);
    });

  function computeTierStats(stops) {
    const totalStops = stops.length;
    const deliveredCount = stops.filter((s) => s.status === 'delivered').length;
    const inTransitCount = stops.filter((s) => s.status === 'in_transit').length;
    const failedCount = stops.filter((s) => s.status === 'failed').length;
    const pendingCount = stops.filter((s) => s.status === 'pending').length;
    const completionPct = totalStops > 0 ? Math.round((deliveredCount / totalStops) * 100) : 0;
    const avgSequencePosition = totalStops > 0
      ? Math.round((stops.reduce((sum, s) => sum + s.stopSeq, 0) / totalStops) * 10) / 10
      : 0;
    const totalWeightKg = Math.round(stops.reduce((sum, s) => sum + s.weightKg, 0) * 10) / 10;

    return {
      totalStops,
      deliveredCount,
      inTransitCount,
      failedCount,
      pendingCount,
      completionPct,
      avgSequencePosition,
      totalWeightKg,
    };
  }

  return {
    priority: computeTierStats(priorityStops),
    standard: computeTierStats(standardStops),
    firstHalfPriorityPct,
    openPriorityAlerts,
  };
}