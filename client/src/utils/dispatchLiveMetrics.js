export function computeLiveDispatchMetrics(driverRoutes, drivers, statusMap = {}) {
  if (!driverRoutes || !driverRoutes.length) {
    return {
      totalStops: 0,
      deliveredCount: 0,
      inTransitCount: 0,
      failedCount: 0,
      pendingCount: 0,
      overallCompletionPct: 0,
      perDriverProgress: [],
      exceptionFeed: [],
    };
  }

  const driverMap = new Map();
  if (drivers && drivers.length) {
    drivers.forEach((d) => driverMap.set(d.driverIndex, d));
  }

  let totalStops = 0;
  let deliveredCount = 0;
  let inTransitCount = 0;
  let failedCount = 0;
  let pendingCount = 0;
  const perDriverProgress = [];
  const exceptionFeed = [];

  driverRoutes.forEach((route) => {
    const driverIndex = route.driverIndex ?? 0;
    const driverInfo = driverMap.get(driverIndex) || { name: `Driver ${driverIndex + 1}` };
    const driverName = driverInfo.name || `Driver ${driverIndex + 1}`;

    const stops = (route.stops || []).filter((s) => !s.isDepot);
    const driverTotal = stops.length;
    let driverDelivered = 0;
    let driverInTransit = 0;
    let driverFailed = 0;
    let driverPending = 0;
    let currentStopLabel = 'Route Complete';
    let lastUpdatedAt = null;

    stops.forEach((stop) => {
      const stopId = stop.id;
      const statusRecord = statusMap[stopId] || { status: 'pending' };
      const status = statusRecord.status;

      totalStops++;
      if (status === 'delivered') {
        deliveredCount++;
        driverDelivered++;
      } else if (status === 'in_transit') {
        inTransitCount++;
        driverInTransit++;
        if (!currentStopLabel || currentStopLabel === 'Route Complete') {
          currentStopLabel = stop.label;
        }
      } else if (status === 'failed') {
        failedCount++;
        driverFailed++;
        exceptionFeed.push({
          stopId,
          driverName,
          stopLabel: stop.label,
          failureReason: statusRecord.failureReason || 'Unknown',
          updatedAt: statusRecord.updatedAt || null,
        });
      } else {
        pendingCount++;
        driverPending++;
        if (currentStopLabel === 'Route Complete' && !driverInTransit) {
          currentStopLabel = stop.label;
        }
      }

      if (statusRecord.updatedAt && (!lastUpdatedAt || statusRecord.updatedAt > lastUpdatedAt)) {
        lastUpdatedAt = statusRecord.updatedAt;
      }
    });

    const driverCompletionPct = driverTotal > 0 ? Math.round(((driverDelivered + driverFailed) / driverTotal) * 100) : 0;

    perDriverProgress.push({
      driverIndex,
      driverName,
      totalStops: driverTotal,
      delivered: driverDelivered,
      inTransit: driverInTransit,
      failed: driverFailed,
      pending: driverPending,
      completionPct: driverCompletionPct,
      currentStopLabel: driverTotal > 0 ? currentStopLabel : 'No Stops',
      lastUpdatedAt,
    });
  });

  const overallCompletionPct = totalStops > 0 ? Math.round(((deliveredCount + failedCount) / totalStops) * 100) : 0;

  return {
    totalStops,
    deliveredCount,
    inTransitCount,
    failedCount,
    pendingCount,
    overallCompletionPct,
    perDriverProgress,
    exceptionFeed,
  };
}