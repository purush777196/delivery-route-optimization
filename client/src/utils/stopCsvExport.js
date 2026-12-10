const CSV_HEADER =
  'Order,Driver,Role,Label,Address,Latitude,Longitude,Weight (kg),Time Window,Status,Leg Distance (km),Leg ETA (min)\n';

function escapeCsv(value) {
  return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

export function downloadStopsCsv(stops, filename) {
  const rows = stops
    .map((stop, index) => [
      index + 1,
      stop.isDepot ? 'All' : `Driver ${(stop.driverIndex ?? 0) + 1}`,
      stop.isDepot ? 'Depot' : 'Stop',
      escapeCsv(stop.label),
      escapeCsv(stop.address),
      stop.lat,
      stop.lng,
      stop.weightKg ?? 0,
      escapeCsv(stop.timeWindow || 'Anytime'),
      escapeCsv(stop.status || 'Pending'),
      stop.legDistanceKm ?? 0,
      stop.legDurationMin ?? 0,
    ].join(','))
    .join('\n');

  const blob = new Blob([CSV_HEADER + rows], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
