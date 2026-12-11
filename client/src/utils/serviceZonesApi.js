const API_BASE = '/api';

function buildUrl(path, params = {}) {
  const url = new URL(`${API_BASE}${path}`, window.location.origin);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.append(key, String(value));
    }
  });
  return url.toString();
}

async function request(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Request failed');
    err.status = res.status;
    err.details = data.details;
    throw err;
  }
  return data;
}

export async function fetchServiceZones({ serviceTier, q } = {}) {
  const data = await request(buildUrl('/service-zones', { serviceTier, q }));
  return data.zones || [];
}

export async function createServiceZone(payload) {
  const data = await request('/service-zones', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.zone;
}

export async function extractRouteTerritories(territories) {
  const data = await request('/service-zones/extract-from-routes', {
    method: 'POST',
    body: JSON.stringify({ territories }),
  });
  return data;
}

export async function toggleServiceZone(id) {
  const data = await request(`/service-zones/${id}/toggle`, { method: 'PATCH' });
  return data;
}

export async function deleteServiceZone(id) {
  const data = await request(`/service-zones/${id}`, { method: 'DELETE' });
  return data;
}

export function exportServiceZonesGeoJson(zones) {
  if (!Array.isArray(zones) || zones.length === 0) {
    throw new Error('No zones to export');
  }

  const features = zones.map((zone) => ({
    type: 'Feature',
    geometry: {
      type: 'Point',
      coordinates: [zone.centerLng, zone.centerLat],
    },
    properties: {
      id: zone.id,
      zoneName: zone.zoneName,
      zoneCode: zone.zoneCode,
      radiusKm: zone.radiusKm,
      assignedDriver: zone.assignedDriver,
      serviceTier: zone.serviceTier,
      isActive: zone.isActive,
      notes: zone.notes,
      createdAt: zone.createdAt,
    },
  }));

  const geoJson = {
    type: 'FeatureCollection',
    features,
  };

  const dateStr = new Date().toISOString().split('T')[0];
  const filename = `service-zones-${dateStr}.geojson`;
  const blob = new Blob([JSON.stringify(geoJson, null, 2)], { type: 'application/geo+json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}