const BASE_URL = typeof window !== 'undefined' && window.location.hostname !== 'localhost'
  ? '/api/customer-feedback'
  : 'http://localhost:5000/api/customer-feedback';

function getAuthHeaders() {
  return { 'Content-Type': 'application/json' };
}

export async function fetchCustomerFeedback({ minRating, maxRating, q } = {}) {
  const params = new URLSearchParams();
  if (minRating !== undefined) params.set('minRating', String(minRating));
  if (maxRating !== undefined) params.set('maxRating', String(maxRating));
  if (q) params.set('q', String(q));

  const res = await fetch(`${BASE_URL}?${params.toString()}`, {
    headers: getAuthHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Failed to fetch customer feedback' }));
    throw new Error(err.error || 'Failed to fetch customer feedback');
  }
  return res.json();
}

export async function createCustomerFeedback(payload) {
  const res = await fetch(BASE_URL, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Failed to create customer feedback' }));
    throw new Error(err.error || 'Failed to create customer feedback');
  }
  return res.json();
}

export async function seedDeliveredFeedback(entries) {
  const res = await fetch(`${BASE_URL}/seed-from-delivered`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ entries }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Failed to seed customer feedback' }));
    throw new Error(err.error || 'Failed to seed customer feedback');
  }
  return res.json();
}

export async function deleteCustomerFeedback(id) {
  const res = await fetch(`${BASE_URL}/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Failed to delete customer feedback' }));
    throw new Error(err.error || 'Failed to delete customer feedback');
  }
  return res.json();
}

export function exportCustomerFeedbackCsv(feedback) {
  if (!feedback || !feedback.length) return;

  const dateStr = new Date().toISOString().split('T')[0];
  const header = 'ID,Stop Label,Customer,Driver,Rating,On Time,Tags,Comment,Recorded At\n';
  const rows = feedback.map((f) =>
    [
      f.id,
      f.stopLabel,
      f.customerName,
      f.driverName,
      f.rating,
      f.onTimeFlag ? 'Yes' : 'No',
      Array.isArray(f.tags) ? f.tags.join(';') : (f.tags || ''),
      (f.comment || '').replace(/"/g, '""'),
      f.recordedAt,
    ].map((v) => `"${v}"`).join(',')
  );
  const csv = header + rows.join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `customer-feedback-${dateStr}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}