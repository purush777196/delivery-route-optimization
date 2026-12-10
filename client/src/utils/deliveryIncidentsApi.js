const API_BASE = '/api/delivery-incidents';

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

export async function fetchDeliveryIncidents({ status, severity, q } = {}) {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (severity) params.set('severity', severity);
  if (q) params.set('q', q);
  const res = await fetch(`${API_BASE}?${params.toString()}`, { credentials: 'include' });
  return handleResponse(res);
}

export async function createDeliveryIncident(payload) {
  const res = await fetch(`${API_BASE}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function importFailedPodIncidents(entries) {
  const res = await fetch(`${API_BASE}/import-failed-pods`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ entries }),
  });
  return handleResponse(res);
}

export async function updateDeliveryIncidentStatus(id, status, resolutionNote = '') {
  const res = await fetch(`${API_BASE}/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ status, resolutionNote }),
  });
  return handleResponse(res);
}

export async function deleteDeliveryIncident(id) {
  const res = await fetch(`${API_BASE}/${id}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  return handleResponse(res);
}

export function exportIncidentsCsv(incidents) {
  if (!incidents?.length) return;

  const dateStr = new Date().toISOString().split('T')[0];
  const header = 'Incident Code,Stop Label,Customer,Driver,Category,Severity,Status,Description,Resolution Note,Reported At\n';
  const rows = incidents.map((i) => {
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    return [
      escapeCsv(i.incidentCode),
      escapeCsv(i.stopLabel),
      escapeCsv(i.customerName),
      escapeCsv(i.driverName),
      escapeCsv(i.category),
      escapeCsv(i.severity),
      escapeCsv(i.status),
      escapeCsv(i.description),
      escapeCsv(i.resolutionNote),
      escapeCsv(i.reportedAt),
    ].join(',');
  }).join('\n');

  const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `delivery-incidents-${dateStr}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}