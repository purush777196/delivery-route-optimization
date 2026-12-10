import { buildRouteLegs } from './routeLegs';

function triggerFileDownload(content, filename, mimeType = 'text/csv;charset=utf-8;') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function parseTimeToMinutes(timeStr) {
  if (!timeStr) return null;
  const [h, m] = String(timeStr).split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

function formatMinutesToTime(totalMinutes) {
  const h = Math.floor(totalMinutes / 60) % 24;
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function parseISOToMinutes(isoStr) {
  if (!isoStr) return null;
  try {
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return null;
    return d.getHours() * 60 + d.getMinutes();
  } catch {
    return null;
  }
}

export function auditOnTimePerformance(
  driverRoutes,
  drivers,
  statusMap = {},
  { startTime = '09:00', avgSpeedKmh = 35, serviceMinutesPerStop = 5, graceBufferMin = 10 } = {}
) {
  if (!driverRoutes || !driverRoutes.length) {
    return {
      fleetKpis: {
        completedWithTimestampCount: 0,
        onTimeCount: 0,
        earlyCount: 0,
        delayedCount: 0,
        otpRatePct: null,
        avgVarianceMin: null,
        worstDelayStop: null,
      },
      driverOtpSummary: [],
      stopAuditRows: [],
    };
  }

  const allStopAuditRows = [];
  const driverOtpMap = new Map();

  driverRoutes.forEach((route) => {
    if (!route || !route.stops || !route.stops.length) return;

    const legsResult = buildRouteLegs(route, { startTime, avgSpeedKmh, serviceMinutesPerStop });
    const legs = legsResult.legs;

    const driverName = route.name || `Driver ${route.driverIndex + 1}`;

    let driverOnTime = 0;
    let driverEarly = 0;
    let driverDelayed = 0;
    let driverTimestamped = 0;
    let driverVarianceSum = 0;

    legs.forEach((leg) => {
      const stopKey = `${route.driverIndex}-${leg.toLabel}`;
      const status = statusMap[stopKey];

      if (status?.status === 'delivered' && status?.updatedAt) {
        const actualMin = parseISOToMinutes(status.updatedAt);
        const plannedMin = parseTimeToMinutes(leg.eta);

        if (actualMin !== null && plannedMin !== null) {
          const varianceMin = actualMin - plannedMin;
          let statusClass;
          if (varianceMin < -graceBufferMin) statusClass = 'early';
          else if (varianceMin > graceBufferMin) statusClass = 'delayed';
          else statusClass = 'on_time';

          if (statusClass === 'on_time') driverOnTime++;
          else if (statusClass === 'early') driverEarly++;
          else driverDelayed++;

          driverTimestamped++;
          driverVarianceSum += varianceMin;

          allStopAuditRows.push({
            driverName,
            stopLabel: leg.toLabel,
            plannedEta: leg.eta,
            actualTime: formatMinutesToTime(actualMin),
            varianceMin,
            status: statusClass,
          });
        }
      }
    });

    driverOtpMap.set(route.driverIndex, {
      driverName,
      auditedStops: driverTimestamped,
      onTimeCount: driverOnTime + driverEarly,
      delayedCount: driverDelayed,
      otpRatePct: driverTimestamped > 0 ? Math.round(((driverOnTime + driverEarly) / driverTimestamped) * 100) : null,
      avgVarianceMin: driverTimestamped > 0 ? Math.round((driverVarianceSum / driverTimestamped) * 10) / 10 : null,
    });
  });

  // Fleet KPIs
  let totalTimestamped = 0;
  let totalOnTime = 0;
  let totalEarly = 0;
  let totalDelayed = 0;
  let totalVarianceSum = 0;
  let worstDelayStop = null;
  let worstDelayMin = -Infinity;

  allStopAuditRows.forEach((row) => {
    totalTimestamped++;
    if (row.status === 'on_time') totalOnTime++;
    else if (row.status === 'early') totalEarly++;
    else totalDelayed++;
    totalVarianceSum += row.varianceMin;

    if (row.varianceMin > worstDelayMin) {
      worstDelayMin = row.varianceMin;
      worstDelayStop = {
        driverName: row.driverName,
        stopLabel: row.stopLabel,
        varianceMin: row.varianceMin,
      };
    }
  });

  const fleetKpis = {
    completedWithTimestampCount: totalTimestamped,
    onTimeCount: totalOnTime,
    earlyCount: totalEarly,
    delayedCount: totalDelayed,
    otpRatePct: totalTimestamped > 0 ? Math.round(((totalOnTime + totalEarly) / totalTimestamped) * 100) : null,
    avgVarianceMin: totalTimestamped > 0 ? Math.round((totalVarianceSum / totalTimestamped) * 10) / 10 : null,
    worstDelayStop,
  };

  const driverOtpSummary = Array.from(driverOtpMap.values());

  return {
    fleetKpis,
    driverOtpSummary,
    stopAuditRows: allStopAuditRows,
  };
}

export function exportOtpAuditCsv(audit, routeName = 'otp-audit') {
  if (!audit || !audit.stopAuditRows?.length) return;

  const header = 'Driver,Stop,Planned ETA,Actual POD,Variance (min),Status\n';
  const rows = audit.stopAuditRows.map((row) =>
    [row.driverName, row.stopLabel, row.plannedEta, row.actualTime, row.varianceMin, row.status].join(',')
  );
  const csv = header + rows.join('\n');
  triggerFileDownload(csv, `${routeName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-otp-audit.csv`);
}