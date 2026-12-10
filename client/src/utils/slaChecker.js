import { buildRouteLegs } from './routeLegs';

export function parseTimeWindow(windowStr) {
  if (!windowStr || windowStr === 'Anytime') return null;

  const str = String(windowStr).trim().replace(/\s+/g, ' ');
  const match = str.match(/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/);
  if (!match) return null;

  const startH = Number(match[1]);
  const startM = Number(match[2]);
  const endH = Number(match[3]);
  const endM = Number(match[4]);

  if (startH > 23 || endH > 23 || startM > 59 || endM > 59) return null;

  const startMin = startH * 60 + startM;
  const endMin = endH * 60 + endM;

  if (endMin <= startMin) return null;

  return { startMin, endMin };
}

export function evaluateRouteSla(driverRoutes, drivers, { startTime = '09:00', avgSpeedKmh = 35, serviceMinutesPerStop = 5, riskBufferMin = 15 } = {}) {
  if (!driverRoutes || !driverRoutes.length) {
    return {
      totalWindowedStops: 0,
      onTimeCount: 0,
      earlyCount: 0,
      atRiskCount: 0,
      lateCount: 0,
      slaCompliancePct: 100,
      flaggedStops: [],
    };
  }

  const driverMap = new Map();
  if (drivers && drivers.length) {
    drivers.forEach((d) => driverMap.set(d.driverIndex, d.name || `Driver ${d.driverIndex + 1}`));
  }

  let totalWindowedStops = 0;
  let onTimeCount = 0;
  let earlyCount = 0;
  let atRiskCount = 0;
  let lateCount = 0;
  const flaggedStops = [];

  for (const driverRoute of driverRoutes) {
    const { legs } = buildRouteLegs(driverRoute, { startTime, avgSpeedKmh, serviceMinutesPerStop });
    const driverName = driverMap.get(driverRoute.driverIndex) || `Driver ${driverRoute.driverIndex + 1}`;

    for (let i = 1; i < driverRoute.stops.length; i++) {
      const stop = driverRoute.stops[i];
      if (!stop) continue;

      const window = parseTimeWindow(stop.timeWindow);
      if (!window) continue; // No time window = not counted

      totalWindowedStops++;

      const leg = legs[i - 1];
      if (!leg) continue;

      const etaMin = parseTimeToMinutes(leg.eta);
      const { startMin, endMin } = window;

      let status;
      let deltaMin = 0;

      if (etaMin < startMin) {
        status = 'early';
        deltaMin = startMin - etaMin;
        earlyCount++;
      } else if (etaMin > endMin) {
        status = 'late';
        deltaMin = etaMin - endMin;
        lateCount++;
      } else if (endMin - etaMin <= riskBufferMin) {
        status = 'at_risk';
        deltaMin = endMin - etaMin;
        atRiskCount++;
      } else {
        status = 'on_time';
        onTimeCount++;
      }

      if (status !== 'on_time') {
        flaggedStops.push({
          driverName,
          stopLabel: stop.label,
          timeWindow: stop.timeWindow,
          eta: leg.eta,
          status,
          deltaMin,
        });
      }
    }
  }

  const slaCompliancePct = totalWindowedStops > 0
    ? Math.round((onTimeCount / totalWindowedStops) * 100)
    : 100;

  return {
    totalWindowedStops,
    onTimeCount,
    earlyCount,
    atRiskCount,
    lateCount,
    slaCompliancePct,
    flaggedStops,
  };
}

function parseTimeToMinutes(timeStr) {
  if (!timeStr) return 0;
  const [h, m] = String(timeStr).split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}