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

export async function fetchPodLogs({ status, q } = {}) {
  const data = await request(buildUrl('/pod-logs', { status, q }));
  return data.logs || [];
}

export async function syncPodLogs(entries) {
  const data = await request('/pod-logs/sync', {
    method: 'POST',
    body: JSON.stringify({ entries }),
  });
  return data;
}

export async function clearPodLogs() {
  const data = await request('/pod-logs', { method: 'DELETE' });
  return data;
}