const STORAGE_KEY = 'dro_delivery_status_v1';

function loadStatusMap() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function getStopKey(stop) {
  return `${stop.lat}-${stop.lng}-${stop.label}`;
}

export function buildEndOfDayReport(driverRoutes, drivers, statusMap = {}, { dateStr, costPerKm = 12 } = {}) {
  const today = dateStr || new Date().toISOString().split('T')[0];
  const status = { ...loadStatusMap(), ...statusMap };

  let totalStops = 0;
  let deliveredCount = 0;
  let failedCount = 0;
  let pendingCount = 0;
  let totalDistanceKm = 0;
  const perDriver = [];

  (driverRoutes || []).forEach((route) => {
    const driverStops = (route.stops || []).filter((s) => !s.isDepot);
    totalDistanceKm += route.totalDistanceKm || 0;

    const driver = drivers?.find((d) => d.driverIndex === route.driverIndex);
    const driverName = driver?.name || route.name || `Driver ${route.driverIndex + 1}`;

    let delivered = 0;
    let failed = 0;
    let pending = 0;

    driverStops.forEach((stop) => {
      totalStops++;
      const key = getStopKey(stop);
      const s = status[key];
      const st = s?.status || stop.status || 'Pending';

      if (st === 'Delivered') {
        delivered++;
        deliveredCount++;
      } else if (st === 'Failed') {
        failed++;
        failedCount++;
      } else {
        pending++;
        pendingCount++;
      }
    });

    const assignedStops = driverStops.length;
    const completionPct = assignedStops > 0 ? Math.round((delivered / assignedStops) * 100) : 0;
    const distanceKm = route.totalDistanceKm || 0;
    const estimatedCost = Math.round(distanceKm * costPerKm);

    perDriver.push({
      driverIndex: route.driverIndex,
      driverName,
      assignedStops,
      delivered,
      failed,
      pending,
      completionPct,
      distanceKm,
      estimatedCost,
    });
  });

  const activeDrivers = perDriver.filter((d) => d.assignedStops > 0).length;
  const successRatePct = totalStops > 0 ? Math.round((deliveredCount / totalStops) * 100) : 0;
  const totalEstimatedCost = perDriver.reduce((sum, d) => sum + d.estimatedCost, 0);

  const exceptions = [];
  (driverRoutes || []).forEach((route) => {
    const driverStops = (route.stops || []).filter((s) => !s.isDepot);
    const driver = drivers?.find((d) => d.driverIndex === route.driverIndex);
    const driverName = driver?.name || route.name || `Driver ${route.driverIndex + 1}`;

    driverStops.forEach((stop) => {
      const key = getStopKey(stop);
      const s = status[key];
      const st = s?.status || stop.status || 'Pending';

      if (st === 'Failed') {
        exceptions.push({
          driverName,
          stopLabel: stop.label,
          failureReason: s?.failureReason || s?.note || 'No reason provided',
          updatedAt: s?.updatedAt || new Date().toISOString(),
        });
      }
    });
  });

  return {
    dateStr: today,
    activeDrivers,
    totalStops,
    deliveredCount,
    failedCount,
    pendingCount,
    successRatePct,
    totalDistanceKm: Math.round(totalDistanceKm * 10) / 10,
    totalEstimatedCost,
    perDriver,
    exceptions,
  };
}

export function exportEodReportCsv(report) {
  const headers = [
    'Driver',
    'Assigned Stops',
    'Delivered',
    'Failed',
    'Pending',
    'Completion %',
    'Distance (km)',
    'Estimated Cost (₹)',
  ];

  const rows = report.perDriver.map((d) => [
    d.driverName,
    d.assignedStops,
    d.delivered,
    d.failed,
    d.pending,
    d.completionPct,
    d.distanceKm,
    d.estimatedCost,
  ]);

  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const filename = `eod-dispatch-report-${report.dateStr}.csv`;
  triggerFileDownload(csv, filename, 'text/csv');
  return { csv, filename };
}

export function formatEodPlainText(report) {
  const lines = [];
  lines.push(`📋 End-of-Day Dispatch Summary — ${report.dateStr}`);
  lines.push('═'.repeat(42));
  lines.push('');
  lines.push(`✅ Delivered: ${report.deliveredCount}  |  ❌ Failed: ${report.failedCount}  |  ⏳ Pending: ${report.pendingCount}`);
  lines.push(`📊 Success Rate: ${report.successRatePct}%  |  🚚 Active Drivers: ${report.activeDrivers}`);
  lines.push(`🛣️ Total Distance: ${report.totalDistanceKm} km  |  💰 Est. Fleet Cost: ₹${report.totalEstimatedCost.toLocaleString()}`);
  lines.push('');
  lines.push('─'.repeat(42));
  lines.push('PER-DRIVER SCORECARD');
  lines.push('─'.repeat(42));

  report.perDriver.forEach((d) => {
    const statusIcon = d.completionPct === 100 ? '✅' : d.completionPct >= 75 ? '🟡' : '🔴';
    lines.push(`${statusIcon} ${d.driverName}: ${d.delivered}/${d.assignedStops} (${d.completionPct}%) — ${d.distanceKm} km — ₹${d.estimatedCost.toLocaleString()}`);
  });

  if (report.exceptions.length > 0) {
    lines.push('');
    lines.push('─'.repeat(42));
    lines.push('⚠️ EXCEPTIONS / FAILED DELIVERIES');
    lines.push('─'.repeat(42));
    report.exceptions.forEach((ex, i) => {
      lines.push(`${i + 1}. ${ex.driverName} — ${ex.stopLabel}`);
      lines.push(`   Reason: ${ex.failureReason}`);
      lines.push(`   Time: ${new Date(ex.updatedAt).toLocaleString()}`);
      lines.push('');
    });
  } else {
    lines.push('');
    lines.push('─'.repeat(42));
    lines.push('✅ Zero delivery exceptions recorded.');
    lines.push('─'.repeat(42));
  }

  lines.push('');
  lines.push(`Generated: ${new Date().toLocaleString()}`);
  return lines.join('\n');
}

function triggerFileDownload(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}