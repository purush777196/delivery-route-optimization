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

export async function fetchNotificationLogs({ channel, status, q } = {}) {
  const data = await request(buildUrl('/notification-logs', { channel, status, q }));
  return data.notifications || [];
}

export async function createNotificationLog(payload) {
  const data = await request('/notification-logs', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.notification;
}

export async function queueRouteNotificationAlerts(alerts) {
  const data = await request('/notification-logs/queue-route-alerts', {
    method: 'POST',
    body: JSON.stringify({ alerts }),
  });
  return data;
}

export async function updateNotificationDeliveryStatus(id, deliveryStatus) {
  const data = await request(`/notification-logs/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ deliveryStatus }),
  });
  return data;
}

export async function deleteNotificationLog(id) {
  const data = await request(`/notification-logs/${id}`, { method: 'DELETE' });
  return data;
}

export function exportNotificationLogsCsv(notifications) {
  if (!Array.isArray(notifications) || notifications.length === 0) {
    throw new Error('No notifications to export');
  }

  const header = 'Stop / Customer,Recipient Name,Recipient Contact,Channel,Driver,ETA Window,Message Body,Delivery Status,Created At\n';
  const rows = notifications.map((n) => {
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    return [
      escapeCsv(n.stopLabel),
      escapeCsv(n.recipientName),
      escapeCsv(n.recipientContact),
      escapeCsv(n.channel),
      escapeCsv(n.driverName),
      escapeCsv(n.etaWindow),
      escapeCsv(n.messageBody),
      escapeCsv(n.deliveryStatus),
      escapeCsv(n.createdAt),
    ].join(',');
  }).join('\n');

  const dateStr = new Date().toISOString().split('T')[0];
  const filename = `notification-outbox-${dateStr}.csv`;
  const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}