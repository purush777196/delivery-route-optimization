const STORAGE_KEY = 'dro_dispatch_archive_v1';
const MAX_RUNS = 30;
const POD_STORAGE_KEY = 'dro_delivery_status_v1';

function loadArchive() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveArchive(runs) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(runs.slice(0, MAX_RUNS)));
  } catch {
    // ignore quota errors
  }
}

function loadPodStatus() {
  try {
    const raw = localStorage.getItem(POD_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function getStopKey(stop) {
  return `${stop.lat}-${stop.lng}-${stop.label}`;
}

export function archiveCurrentDispatchRun(driverRoutes, drivers, statusMap = {}, { runDate, label, costPerKm = 12 } = {}) {
  const routes = driverRoutes || [];
  const roster = drivers || [];
  const today = runDate || new Date().toISOString().split('T')[0];
  const status = { ...loadPodStatus(), ...statusMap };

  let totalStops = 0;
  let deliveredCount = 0;
  let failedCount = 0;
  let totalDistanceKm = 0;

  routes.forEach((route) => {
    const driverStops = (route.stops || []).filter((s) => !s.isDepot);
    totalDistanceKm += route.totalDistanceKm || 0;

    driverStops.forEach((stop) => {
      totalStops++;
      const key = getStopKey(stop);
      const s = status[key];
      const st = s?.status || stop.status || 'Pending';

      if (st === 'Delivered') deliveredCount++;
      else if (st === 'Failed') failedCount++;
    });
  });

  const successRatePct = totalStops > 0 ? Math.round((deliveredCount / totalStops) * 100) : 0;
  const estimatedCost = Math.round(totalDistanceKm * costPerKm);
  const driverCount = routes.filter((r) => (r.stops || []).some((s) => !s.isDepot)).length;

  const defaultLabel = `Daily Dispatch · ${driverCount} Driver${driverCount !== 1 ? 's' : ''} · ${totalStops} Stops`;

  const run = {
    id: `run_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    runDate: today,
    label: label || defaultLabel,
    archivedAt: new Date().toISOString(),
    driverCount,
    totalStops,
    deliveredCount,
    failedCount,
    successRatePct,
    totalDistanceKm: Math.round(totalDistanceKm * 10) / 10,
    estimatedCost,
  };

  const archive = loadArchive();
  archive.unshift(run);
  saveArchive(archive);

  return run;
}

export function loadDispatchArchive() {
  return loadArchive();
}

export function deleteArchivedRun(id) {
  const archive = loadArchive().filter((r) => r.id !== id);
  saveArchive(archive);
}

export function clearDispatchArchive() {
  saveArchive([]);
}

export function computeMultiDayTrends(runs) {
  if (!runs || runs.length === 0) {
    return {
      totalRuns: 0,
      totalDeliveredStops: 0,
      avgSuccessRatePct: 0,
      totalDistanceKm: 0,
      totalCost: 0,
      successRateDelta: 0,
      distanceDeltaKm: 0,
    };
  }

  const totalRuns = runs.length;
  const totalDeliveredStops = runs.reduce((sum, r) => sum + r.deliveredCount, 0);
  const avgSuccessRatePct = Math.round(runs.reduce((sum, r) => sum + r.successRatePct, 0) / totalRuns);
  const totalDistanceKm = Math.round(runs.reduce((sum, r) => sum + r.totalDistanceKm, 0) * 10) / 10;
  const totalCost = runs.reduce((sum, r) => sum + r.estimatedCost, 0);

  // Compare latest (index 0) vs previous (index 1)
  let successRateDelta = 0;
  let distanceDeltaKm = 0;

  if (runs.length >= 2) {
    const latest = runs[0];
    const previous = runs[1];
    successRateDelta = Math.round((latest.successRatePct - previous.successRatePct) * 10) / 10;
    distanceDeltaKm = Math.round((latest.totalDistanceKm - previous.totalDistanceKm) * 10) / 10;
  }

  return {
    totalRuns,
    totalDeliveredStops,
    avgSuccessRatePct,
    totalDistanceKm,
    totalCost,
    successRateDelta,
    distanceDeltaKm,
  };
}

export function exportArchiveCsv(runs) {
  const headers = [
    'Run ID',
    'Date',
    'Label',
    'Drivers',
    'Total Stops',
    'Delivered',
    'Failed',
    'Success Rate %',
    'Distance (km)',
    'Est. Cost (₹)',
    'Archived At',
  ];

  const rows = runs.map((r) => [
    r.id,
    r.runDate,
    `"${r.label.replace(/"/g, '""')}"`,
    r.driverCount,
    r.totalStops,
    r.deliveredCount,
    r.failedCount,
    r.successRatePct,
    r.totalDistanceKm,
    r.estimatedCost,
    r.archivedAt,
  ]);

  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const filename = `dispatch-history-${new Date().toISOString().split('T')[0]}.csv`;
  triggerFileDownload(csv, filename, 'text/csv');
  return { csv, filename };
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