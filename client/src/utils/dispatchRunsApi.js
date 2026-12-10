const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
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

export async function listDispatchRuns() {
  const data = await request('/dispatch-runs');
  return data.runs || [];
}

export async function getDispatchRun(id) {
  const data = await request(`/dispatch-runs/${id}`);
  return data.run;
}

export async function saveDispatchRun(payload) {
  const data = await request('/dispatch-runs', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.run;
}

export async function deleteDispatchRun(id) {
  const data = await request(`/dispatch-runs/${id}`, { method: 'DELETE' });
  return data;
}