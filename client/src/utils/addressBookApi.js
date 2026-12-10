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

export async function fetchSavedLocations({ category, q } = {}) {
  const data = await request(buildUrl('/address-book', { category, q }));
  return data.locations || [];
}

export async function createSavedLocation(payload) {
  const data = await request('/address-book', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.location;
}

export async function bulkImportSavedLocations(locations) {
  const data = await request('/address-book/bulk', {
    method: 'POST',
    body: JSON.stringify({ locations }),
  });
  return data;
}

export async function deleteSavedLocation(id) {
  const data = await request(`/address-book/${id}`, { method: 'DELETE' });
  return data;
}