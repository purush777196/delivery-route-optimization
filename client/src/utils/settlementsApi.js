const API_BASE = '/api/settlements';

function handleResponse(res) {
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`);
    err.status = res.status;
    return res.json().then((data) => {
      err.message = data?.error || err.message;
      err.details = data?.details;
      throw err;
    });
  }
  return res.json();
}

export async function fetchShiftSettlements({ status, q } = {}) {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (q) params.set('q', q);
  const res = await fetch(`${API_BASE}?${params.toString()}`, { credentials: 'include' });
  return handleResponse(res);
}

export async function syncShiftSettlements(records) {
  const res = await fetch(`${API_BASE}/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ records }),
  });
  return handleResponse(res);
}

export async function updateSettlementStatus(id, status, notes = '') {
  const res = await fetch(`${API_BASE}/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ status, notes }),
  });
  return handleResponse(res);
}

export async function deleteShiftSettlement(id) {
  const res = await fetch(`${API_BASE}/${id}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  return handleResponse(res);
}