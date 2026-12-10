const API_BASE = import.meta.env.VITE_API_URL || '/api';

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export async function geocodeAddress(query) {
  const params = new URLSearchParams({ q: query });
  const data = await request(`/geocode?${params.toString()}`);
  return data.results || [];
}

export async function reverseGeocode(lat, lng) {
  const params = new URLSearchParams({ lat: String(lat), lng: String(lng) });
  return request(`/reverse-geocode?${params.toString()}`);
}

export async function optimizeRoute(payload) {
  return request('/optimize', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateStopStatus(stopId, status) {
  const data = await request(`/stops/${stopId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  return data.stop;
}

export async function fetchRoutes() {
  const data = await request('/routes');
  return data.routes || [];
}

export async function fetchRouteById(id) {
  const data = await request(`/routes/${id}`);
  return data.route;
}

export async function saveRoute(routeData) {
  const data = await request('/routes', {
    method: 'POST',
    body: JSON.stringify(routeData),
  });
  return data.route;
}

export async function deleteRoute(id) {
  return request(`/routes/${id}`, {
    method: 'DELETE',
  });
}

export async function fetchDepots() {
  const data = await request('/depots');
  return data.depots || [];
}

export async function saveDepot(depotData) {
  const data = await request('/depots', {
    method: 'POST',
    body: JSON.stringify(depotData),
  });
  return data.depot;
}

export async function setDefaultDepot(id) {
  const data = await request(`/depots/${id}/default`, {
    method: 'PATCH',
  });
  return data.depot;
}

export async function deleteDepot(id) {
  return request(`/depots/${id}`, {
    method: 'DELETE',
  });
}
