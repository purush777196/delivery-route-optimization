const API_BASE = '/api/route-blueprints';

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

export async function fetchRouteBlueprints({ scheduleTag, q } = {}) {
  const params = new URLSearchParams();
  if (scheduleTag) params.set('scheduleTag', scheduleTag);
  if (q) params.set('q', q);
  const res = await fetch(`${API_BASE}?${params.toString()}`, { credentials: 'include' });
  return handleResponse(res);
}

export async function getRouteBlueprint(id) {
  const res = await fetch(`${API_BASE}/${id}`, { credentials: 'include' });
  return handleResponse(res);
}

export async function createRouteBlueprint(payload) {
  const res = await fetch(API_BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function markRouteBlueprintUsed(id) {
  const res = await fetch(`${API_BASE}/${id}/used`, {
    method: 'PATCH',
    credentials: 'include',
  });
  return handleResponse(res);
}

export async function deleteRouteBlueprint(id) {
  const res = await fetch(`${API_BASE}/${id}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  return handleResponse(res);
}

export function exportBlueprintStopsCsv(blueprint) {
  if (!blueprint || !Array.isArray(blueprint.stops) || blueprint.stops.length === 0) {
    throw new Error('No stops to export');
  }

  const header = 'Order,Label,Address,Latitude,Longitude,Weight (kg),Time Window,Is Depot\n';
  const rows = blueprint.stops.map((stop, idx) => {
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    return [
      idx + 1,
      escapeCsv(stop.label || `Stop ${idx + 1}`),
      escapeCsv(stop.address || ''),
      stop.lat ?? '',
      stop.lng ?? '',
      stop.weightKg ?? 0,
      escapeCsv(stop.timeWindow || 'Anytime'),
      stop.isDepot ? 'true' : 'false',
    ].join(',');
  }).join('\n');

  const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const slug = String(blueprint.name || 'blueprint').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const dateStr = new Date().toISOString().split('T')[0];
  link.download = `blueprint-${slug}-${dateStr}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}