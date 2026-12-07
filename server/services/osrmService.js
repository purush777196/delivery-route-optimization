import { haversineKm } from './optimizer.js';

const OSRM_BASE_URL = 'https://router.project-osrm.org';
const NOMINATIM_BASE_URL = 'https://nominatim.openstreetmap.org';
const REQUEST_TIMEOUT_MS = 8000;
const FALLBACK_SPEED_KMH = 38;
const USER_AGENT = 'DeliveryRouteOptimizer/1.0 (free-zero-billing-app)';

function formatCoords(stops) {
  return stops.map((s) => `${Number(s.lng)},${Number(s.lat)}`).join(';');
}

function buildFallbackRoute(orderedStops, roundTrip) {
  const sequence =
    roundTrip && orderedStops.length > 1
      ? [...orderedStops, orderedStops[0]]
      : [...orderedStops];

  const geometry = sequence.map((s) => [Number(s.lat), Number(s.lng)]);
  const legs = [];
  let totalDistanceKm = 0;
  let totalDurationMin = 0;

  for (let i = 0; i < sequence.length - 1; i += 1) {
    const distanceKm = Number(haversineKm(sequence[i], sequence[i + 1]).toFixed(2));
    const durationMin = Number(((distanceKm / FALLBACK_SPEED_KMH) * 60).toFixed(1));
    totalDistanceKm += distanceKm;
    totalDurationMin += durationMin;

    legs.push({
      fromLabel: sequence[i].label,
      toLabel: sequence[i + 1].label,
      distanceKm,
      durationMin,
    });
  }

  return {
    routingSource: 'fallback',
    totalDistanceKm: Number(totalDistanceKm.toFixed(2)),
    totalDurationMin: Number(totalDurationMin.toFixed(1)),
    geometry,
    legs,
  };
}

/**
 * Fetches an N x N driving duration/distance matrix from OSRM Table API.
 * Returns null if unavailable so the optimizer can fall back to Haversine.
 */
export async function getRoadMatrix(stops) {
  if (!Array.isArray(stops) || stops.length < 2 || stops.length > 80) {
    return null;
  }

  try {
    const coordStr = formatCoords(stops);
    const url = `${OSRM_BASE_URL}/table/v1/driving/${coordStr}?annotations=duration,distance`;
    const response = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) return null;
    const data = await response.json();

    if (data.code !== 'Ok' || !Array.isArray(data.durations) || !Array.isArray(data.distances)) {
      return null;
    }

    const n = stops.length;
    const hasNullDuration = data.durations.some(
      (row) => !Array.isArray(row) || row.length !== n || row.some((v) => v === null)
    );
    if (hasNullDuration) return null;

    return {
      durations: data.durations,
      distances: data.distances,
    };
  } catch {
    return null;
  }
}

/**
 * Fetches full road-following geometry, driving distance, ETA, and legs from OSRM Route API.
 * Automatically falls back to Haversine segments if OSRM is unreachable.
 */
export async function getRoadRoute(orderedStops, { roundTrip = true } = {}) {
  if (!Array.isArray(orderedStops) || orderedStops.length < 2) {
    return {
      routingSource: 'osrm',
      totalDistanceKm: 0,
      totalDurationMin: 0,
      geometry: orderedStops.map((s) => [Number(s.lat), Number(s.lng)]),
      legs: [],
    };
  }

  const sequence =
    roundTrip && orderedStops.length > 1
      ? [...orderedStops, orderedStops[0]]
      : [...orderedStops];

  try {
    const coordStr = formatCoords(sequence);
    const url = `${OSRM_BASE_URL}/route/v1/driving/${coordStr}?overview=full&geometries=geojson&steps=false`;
    const response = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      return buildFallbackRoute(orderedStops, roundTrip);
    }

    const data = await response.json();
    const route = data?.routes?.[0];
    if (data.code !== 'Ok' || !route) {
      return buildFallbackRoute(orderedStops, roundTrip);
    }

    const geometry = Array.isArray(route.geometry?.coordinates)
      ? route.geometry.coordinates.map(([lng, lat]) => [lat, lng])
      : sequence.map((s) => [Number(s.lat), Number(s.lng)]);

    const legs = (route.legs || []).map((leg, idx) => ({
      fromLabel: sequence[idx]?.label || `Stop ${idx + 1}`,
      toLabel: sequence[idx + 1]?.label || `Stop ${idx + 2}`,
      distanceKm: Number(((leg.distance || 0) / 1000).toFixed(2)),
      durationMin: Number(((leg.duration || 0) / 60).toFixed(1)),
    }));

    return {
      routingSource: 'osrm',
      totalDistanceKm: Number(((route.distance || 0) / 1000).toFixed(2)),
      totalDurationMin: Number(((route.duration || 0) / 60).toFixed(1)),
      geometry,
      legs,
    };
  } catch {
    return buildFallbackRoute(orderedStops, roundTrip);
  }
}

/**
 * Searches addresses via OpenStreetMap Nominatim API.
 */
export async function geocodeAddress(query) {
  const trimmed = String(query || '').trim();
  if (!trimmed) return [];

  const params = new URLSearchParams({
    format: 'jsonv2',
    q: trimmed,
    limit: '6',
    addressdetails: '1',
  });

  const response = await fetch(`${NOMINATIM_BASE_URL}/search?${params.toString()}`, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Nominatim geocoding error (${response.status})`);
  }

  const results = await response.json();
  return results.map((item) => {
    const addr = item.address || {};
    const shortTitle =
      item.name ||
      addr.road ||
      addr.neighbourhood ||
      addr.suburb ||
      addr.city ||
      item.display_name?.split(',')[0] ||
      'Location';

    return {
      placeId: item.place_id,
      label: shortTitle,
      address: item.display_name,
      lat: Number(item.lat),
      lng: Number(item.lon),
      type: item.type || item.class || 'place',
    };
  });
}

/**
 * Reverse geocodes a latitude/longitude pair via Nominatim.
 */
export async function reverseGeocode(lat, lng) {
  const params = new URLSearchParams({
    format: 'jsonv2',
    lat: String(lat),
    lon: String(lng),
  });

  try {
    const response = await fetch(`${NOMINATIM_BASE_URL}/reverse?${params.toString()}`, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      return {
        label: `Pin (${Number(lat).toFixed(4)}, ${Number(lng).toFixed(4)})`,
        address: `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`,
      };
    }

    const data = await response.json();
    const addr = data.address || {};
    const roadPart = [addr.house_number, addr.road].filter(Boolean).join(' ');
    const label =
      data.name ||
      roadPart ||
      addr.suburb ||
      addr.city ||
      addr.town ||
      `Pin (${Number(lat).toFixed(4)}, ${Number(lng).toFixed(4)})`;

    return {
      label,
      address: data.display_name || `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`,
    };
  } catch {
    return {
      label: `Pin (${Number(lat).toFixed(4)}, ${Number(lng).toFixed(4)})`,
      address: `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`,
    };
  }
}
