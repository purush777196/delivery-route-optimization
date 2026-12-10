const API_BASE = '/api/fleet-expenses';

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

export async function fetchFleetExpenses({ category, q } = {}) {
  const params = new URLSearchParams();
  if (category) params.set('category', category);
  if (q) params.set('q', q);
  const res = await fetch(`${API_BASE}?${params.toString()}`, { credentials: 'include' });
  return handleResponse(res);
}

export async function createFleetExpense(payload) {
  const res = await fetch(`${API_BASE}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function seedRouteFuelExpenses(entries) {
  const res = await fetch(`${API_BASE}/seed-route-fuel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ entries }),
  });
  return handleResponse(res);
}

export async function deleteFleetExpense(id) {
  const res = await fetch(`${API_BASE}/${id}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  return handleResponse(res);
}

export function exportFleetExpensesCsv(expenses) {
  if (!expenses?.length) return;

  const dateStr = new Date().toISOString().split('T')[0];
  const header = 'Date,Driver,Vehicle,Category,Amount,Liters,Odometer (km),Notes,Created At\n';
  const rows = expenses.map((e) => {
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    return [
      escapeCsv(e.expenseDate),
      escapeCsv(e.driverName),
      escapeCsv(e.vehicleLabel),
      escapeCsv(e.category),
      e.amount,
      e.liters ?? '',
      e.odometerKm ?? '',
      escapeCsv(e.notes),
      escapeCsv(e.createdAt),
    ].join(',');
  }).join('\n');

  const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `fleet-expenses-${dateStr}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}