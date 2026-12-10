export function buildRecoveryQueue(driverRoutes, drivers, statusMap = {}) {
  if (!driverRoutes || !driverRoutes.length) {
    return {
      items: [],
      reasonBreakdown: {},
      totalFailed: 0,
      totalRecoveryWeightKg: 0,
    };
  }

  const driverMap = new Map();
  if (drivers && drivers.length) {
    drivers.forEach((d) => driverMap.set(d.driverIndex, d));
  }

  const items = [];
  const reasonBreakdown = {};
  let totalRecoveryWeightKg = 0;

  driverRoutes.forEach((route) => {
    const driverIndex = route.driverIndex ?? 0;
    const driverInfo = driverMap.get(driverIndex) || { name: `Driver ${driverIndex + 1}` };
    const driverName = driverInfo.name || `Driver ${driverIndex + 1}`;

    (route.stops || []).forEach((stop) => {
      if (stop.isDepot || !stop.id) return;

      const statusRecord = statusMap[stop.id] || { status: 'pending' };
      if (statusRecord.status !== 'failed') return;

      const failureReason = statusRecord.failureReason || 'Unknown';
      reasonBreakdown[failureReason] = (reasonBreakdown[failureReason] || 0) + 1;

      totalRecoveryWeightKg += Number(stop.weightKg) || 0;

      items.push({
        stopId: stop.id,
        label: stop.label,
        address: stop.address || '',
        customerName: stop.customerName || '',
        phone: stop.phone || stop.contactPhone || '',
        weightKg: Number(stop.weightKg) || 0,
        timeWindow: stop.timeWindow || 'Anytime',
        driverName,
        failureReason,
        failedAt: statusRecord.updatedAt || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        lat: stop.lat,
        lng: stop.lng,
      });
    });
  });

  return {
    items,
    reasonBreakdown,
    totalFailed: items.length,
    totalRecoveryWeightKg,
  };
}

export function exportRecoveryQueueCsv(items) {
  if (!items || !items.length) return '';

  const header = [
    'Order',
    'Stop ID',
    'Label',
    'Address',
    'Customer Name',
    'Phone',
    'Weight (kg)',
    'Time Window',
    'Driver',
    'Failure Reason',
    'Failed At',
    'Latitude',
    'Longitude',
  ].join(',');

  const rows = items.map((item, idx) => {
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    return [
      idx + 1,
      escapeCsv(item.stopId),
      escapeCsv(item.label),
      escapeCsv(item.address),
      escapeCsv(item.customerName),
      escapeCsv(item.phone),
      item.weightKg,
      escapeCsv(item.timeWindow),
      escapeCsv(item.driverName),
      escapeCsv(item.failureReason),
      escapeCsv(item.failedAt),
      item.lat,
      item.lng,
    ].join(',');
  });

  return header + '\n' + rows.join('\n');
}

export function triggerFileDownload(content, filename, mimeType = 'text/csv;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}