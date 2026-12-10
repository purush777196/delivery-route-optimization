function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

function bearing(lat1, lng1, lat2, lng2) {
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const lat1Rad = (lat1 * Math.PI) / 180;
  const lat2Rad = (lat2 * Math.PI) / 180;
  const y = Math.sin(dLng) * Math.cos(lat2Rad);
  const x = Math.cos(lat1Rad) * Math.sin(lat2Rad) -
    Math.sin(lat1Rad) * Math.cos(lat2Rad) * Math.cos(dLng);
  return (Math.atan2(y, x) * 180) / Math.PI;
}

function turnAngle(b1, b2) {
  let diff = Math.abs(b1 - b2) % 360;
  if (diff > 180) diff = 360 - diff;
  return diff;
}

function median(arr) {
  if (!arr.length) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function detectRouteAnomalies(driverRoutes, drivers, options = {}) {
  const {
    detourFactor = 2.2,
    minOutlierKm = 4,
    backtrackAngleDeg = 145,
  } = options;

  const anomalies = [];

  (driverRoutes || []).forEach((driver) => {
    const driverInfo = drivers.find((d) => d.driverIndex === driver.driverIndex) || driver;
    const driverName = driverInfo.name || `Driver ${driver.driverIndex + 1}`;
    const stops = (driver.stops || []).filter((s) => !s.isDepot);

    if (stops.length < 3) return;

    const legs = [];
    for (let i = 0; i < stops.length - 1; i++) {
      const from = stops[i];
      const to = stops[i + 1];
      const distanceKm = haversineKm(
        Number(from.lat),
        Number(from.lng),
        Number(to.lat),
        Number(to.lng)
      );
      legs.push({
        index: i,
        fromLabel: from.label,
        toLabel: to.label,
        fromLat: from.lat,
        fromLng: from.lng,
        toLat: to.lat,
        toLng: to.lng,
        distanceKm,
      });
    }

    if (legs.length < 2) return;

    const legDistances = legs.map((l) => l.distanceKm);
    const medLegKm = median(legDistances);

    legs.forEach((leg) => {
      if (
        leg.distanceKm >= minOutlierKm &&
        medLegKm > 0 &&
        leg.distanceKm >= detourFactor * medLegKm
      ) {
        anomalies.push({
          driverName,
          type: 'detour',
          fromLabel: leg.fromLabel,
          toLabel: leg.toLabel,
          metricText: `${leg.distanceKm.toFixed(1)} km (median: ${medLegKm.toFixed(1)} km, ${(leg.distanceKm / medLegKm).toFixed(1)}x)`,
          suggestion:
            'Consider reassigning this outlier stop to another driver or increasing driver count',
        });
      }
    });

    for (let i = 0; i < legs.length - 1; i++) {
      const leg1 = legs[i];
      const leg2 = legs[i + 1];

      if (leg1.distanceKm < 1.5 || leg2.distanceKm < 1.5) continue;

      const b1 = bearing(leg1.fromLat, leg1.fromLng, leg1.toLat, leg1.toLng);
      const b2 = bearing(leg2.fromLat, leg2.fromLng, leg2.toLat, leg2.toLng);
      const angle = turnAngle(b1, b2);

      if (angle >= backtrackAngleDeg) {
        anomalies.push({
          driverName,
          type: 'backtrack',
          fromLabel: leg1.fromLabel,
          toLabel: leg2.toLabel,
          metricText: `${angle.toFixed(0)}° turn at ${leg1.toLabel} (legs: ${leg1.distanceKm.toFixed(1)} km + ${leg2.distanceKm.toFixed(1)} km)`,
          suggestion:
            'Sharp reversal detected — verify stop order or consider route re-optimization',
        });
      }
    }
  });

  const detourCount = anomalies.filter((a) => a.type === 'detour').length;
  const backtrackCount = anomalies.filter((a) => a.type === 'backtrack').length;

  let healthStatus = 'clean';
  if (anomalies.length >= 3) healthStatus = 'review';
  else if (anomalies.length >= 1) healthStatus = 'minor';

  return {
    totalAnomalies: anomalies.length,
    detourCount,
    backtrackCount,
    anomalies,
    healthStatus,
  };
}