const VALID_TIME_WINDOWS = [
  'Anytime',
  'Morning (9-12)',
  'Afternoon (12-4)',
  'Evening (4-8)',
];

function makeImportedId(index) {
  return `stop-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Builds a versioned JSON route backup object and triggers a .json file download.
 */
export function exportRouteToJson(stops = [], settings = {}) {
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: {
      roundTrip: Boolean(settings.roundTrip ?? true),
      optimizeBy: settings.optimizeBy === 'distance' ? 'distance' : 'duration',
      numDrivers: Math.max(1, Math.min(5, Number(settings.numDrivers) || 1)),
      maxCapacityKg: Math.max(1, Number(settings.maxCapacityKg) || 50),
    },
    stops: (Array.isArray(stops) ? stops : []).map((stop, idx) => ({
      id: stop.id || makeImportedId(idx),
      label: String(stop.label || '').trim(),
      address: String(stop.address || ''),
      lat: Number(stop.lat),
      lng: Number(stop.lng),
      isDepot: Boolean(stop.isDepot),
      weightKg: stop.isDepot ? 0 : Number(stop.weightKg ?? 2),
      timeWindow: VALID_TIME_WINDOWS.includes(stop.timeWindow)
        ? stop.timeWindow
        : 'Anytime',
      status: stop.status || 'Pending',
      priority: stop.priority === 'high' || stop.priority === true ? 'high' : 'normal',
      ...(stop.deliveryNotes ? { deliveryNotes: String(stop.deliveryNotes) } : {}),
    })),
  };

  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
  const dateStamp = new Date().toISOString().slice(0, 10);

  if (typeof document !== 'undefined' && typeof URL !== 'undefined') {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `route-backup-${dateStamp}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return payload;
}

/**
 * Parses and validates an imported JSON route backup string.
 * Returns { valid: true, stops, settings } or { valid: false, error }.
 */
export function parseImportedRouteJson(jsonText) {
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { valid: false, error: 'Invalid JSON file. Could not parse backup.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { valid: false, error: 'Backup JSON must be an object.' };
  }

  if (!Array.isArray(parsed.stops) || parsed.stops.length === 0) {
    return { valid: false, error: 'Backup JSON must contain a non-empty stops array.' };
  }

  const normalizedStops = [];
  for (let i = 0; i < parsed.stops.length; i += 1) {
    const raw = parsed.stops[i];
    if (!raw || typeof raw !== 'object') {
      return { valid: false, error: `Stop #${i + 1} is invalid.` };
    }

    const label = String(raw.label ?? '').trim();
    if (!label) {
      return { valid: false, error: `Stop #${i + 1} is missing a label.` };
    }

    const lat = Number(raw.lat);
    const lng = Number(raw.lng);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return {
        valid: false,
        error: `Stop #${i + 1} ("${label}") has invalid lat/lng coordinates.`,
      };
    }

    const isDepot = Boolean(raw.isDepot);
    const weightNum = Number(raw.weightKg ?? raw.weight_kg ?? (isDepot ? 0 : 2));

    normalizedStops.push({
      id: String(raw.id || makeImportedId(i)),
      label,
      address: String(raw.address || `${lat.toFixed(4)}, ${lng.toFixed(4)}`),
      lat,
      lng,
      isDepot,
      weightKg: isDepot ? 0 : Number.isFinite(weightNum) && weightNum >= 0 ? weightNum : 2,
      timeWindow: VALID_TIME_WINDOWS.includes(raw.timeWindow)
        ? raw.timeWindow
        : 'Anytime',
      status: ['Pending', 'Delivered', 'Skipped'].includes(raw.status)
        ? raw.status
        : 'Pending',
      priority: raw.priority === 'high' || raw.priority === true ? 'high' : 'normal',
      ...(raw.deliveryNotes || raw.delivery_notes
        ? { deliveryNotes: String(raw.deliveryNotes || raw.delivery_notes).trim() }
        : {}),
      legDistanceKm: 0,
      legDurationMin: 0,
    });
  }

  // Ensure exactly one depot pinned at index 0
  const depotIdx = normalizedStops.findIndex((s) => s.isDepot);
  if (depotIdx > 0) {
    const [depot] = normalizedStops.splice(depotIdx, 1);
    normalizedStops.unshift(depot);
  } else if (depotIdx === -1 && normalizedStops.length > 0) {
    normalizedStops[0].isDepot = true;
    normalizedStops[0].weightKg = 0;
  }
  normalizedStops.forEach((s, idx) => {
    s.isDepot = idx === 0;
    if (idx === 0) s.weightKg = 0;
  });

  const rawSettings =
    parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {};

  const numDriversNum = Number(rawSettings.numDrivers);
  const maxCapNum = Number(rawSettings.maxCapacityKg);

  const settings = {
    roundTrip:
      typeof rawSettings.roundTrip === 'boolean' ? rawSettings.roundTrip : true,
    optimizeBy: rawSettings.optimizeBy === 'distance' ? 'distance' : 'duration',
    numDrivers:
      Number.isFinite(numDriversNum) && numDriversNum >= 1
        ? Math.min(5, Math.round(numDriversNum))
        : 1,
    maxCapacityKg:
      Number.isFinite(maxCapNum) && maxCapNum >= 1 ? maxCapNum : 50,
  };

  return { valid: true, stops: normalizedStops, settings };
}
