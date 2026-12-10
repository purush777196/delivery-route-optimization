const TAG_LABELS = {
  fragile: 'Fragile',
  heavy: 'Heavy Lift',
  cold_chain: 'Cold Chain',
  cod: 'Cash on Delivery',
  signature: 'Signature Required',
};

function formatDate(date = new Date()) {
  return date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

function formatTime(date = new Date()) {
  return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

function buildGoogleMapsUrl(stops) {
  const deliveryStops = stops.filter((s) => !s.isDepot && s.lat != null && s.lng != null);
  if (deliveryStops.length === 0) return null;
  if (deliveryStops.length === 1) {
    const s = deliveryStops[0];
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${s.lat},${s.lng}`)}`;
  }
  const origin = deliveryStops[0];
  const destination = deliveryStops[deliveryStops.length - 1];
  const waypoints = deliveryStops.slice(1, -1).map((s) => `${s.lat},${s.lng}`).join('|');
  const params = new URLSearchParams();
  params.set('api', '1');
  params.set('origin', `${origin.lat},${origin.lng}`);
  params.set('destination', `${destination.lat},${destination.lng}`);
  if (waypoints) params.set('waypoints', waypoints);
  params.set('travelmode', 'driving');
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

function formatDriverDispatchText(driverRoute, driverProfile, vehicleProfile, { dateStr = formatDate() } = {}) {
  const lines = [];
  const stops = driverRoute?.stops || [];
  const deliveryStops = stops.filter((s) => !s.isDepot);

  const totalStops = deliveryStops.length;
  const totalDistanceKm = driverRoute?.totalDistanceKm || 0;
  const totalWeightKg = deliveryStops.reduce((sum, s) => sum + (Number(s.weightKg) || 0), 0);
  const driverName = driverProfile?.name || `Driver ${(driverRoute?.driverIndex ?? 0) + 1}`;
  const vehicleName = vehicleProfile?.name || 'Vehicle';
  const shiftStart = driverProfile?.shiftStart || '08:00';
  const shiftEnd = driverProfile?.shiftEnd || '17:00';

  lines.push('========================================');
  lines.push(`DISPATCH SHEET — ${dateStr}`);
  lines.push('========================================');
  lines.push('');
  lines.push(`Driver:     ${driverName}`);
  lines.push(`Vehicle:    ${vehicleName}`);
  lines.push(`Shift:      ${shiftStart} – ${shiftEnd}`);
  lines.push(`Stops:      ${totalStops}`);
  lines.push(`Distance:   ${totalDistanceKm} km`);
  lines.push(`Load:       ${totalWeightKg} kg`);
  lines.push('');
  lines.push('----------------------------------------');
  lines.push('ORDERED STOPS');
  lines.push('----------------------------------------');

  if (totalStops === 0) {
    lines.push('(No delivery stops assigned)');
  } else {
    deliveryStops.forEach((stop, idx) => {
      const stopNum = idx + 1;
      const tags = stop.tags && stop.tags.length > 0
        ? stop.tags.map((t) => TAG_LABELS[t] || t).join(', ')
        : '—';
      const notes = stop.deliveryNotes || stop.notes || '—';
      const timeWindow = stop.timeWindow || 'Anytime';
      const weight = Number(stop.weightKg) || 0;
      const customer = stop.customerName ? `\n  Customer: ${stop.customerName}` : '';
      const phone = stop.customerPhone ? `\n  Phone: ${stop.customerPhone}` : '';

      lines.push('');
      lines.push(`${stopNum}. ${stop.label}`);
      lines.push(`   Address:  ${stop.address || `${stop.lat?.toFixed(4)}, ${stop.lng?.toFixed(4)}`}${customer}${phone}`);
      lines.push(`   Window:   ${timeWindow}`);
      lines.push(`   Weight:   ${weight} kg`);
      lines.push(`   Tags:     ${tags}`);
      lines.push(`   Notes:    ${notes}`);
    });
  }

  lines.push('');
  lines.push('----------------------------------------');
  lines.push('NAVIGATION');
  lines.push('----------------------------------------');

  const mapsUrl = buildGoogleMapsUrl(stops);
  if (mapsUrl) {
    lines.push('');
    lines.push('Open in Google Maps:');
    lines.push(mapsUrl);
  } else {
    lines.push('');
    lines.push('(No valid coordinates for navigation)');
  }

  lines.push('');
  lines.push('========================================');
  lines.push('End of Dispatch Sheet');
  lines.push('========================================');

  return lines.join('\n');
}

function buildWhatsAppShareUrl(phone, text) {
  const cleanPhone = (phone || '').replace(/\D/g, '');
  const encodedText = encodeURIComponent(text);
  if (cleanPhone) {
    return `https://wa.me/${cleanPhone}?text=${encodedText}`;
  }
  return `https://wa.me/?text=${encodedText}`;
}

export { formatDriverDispatchText, buildWhatsAppShareUrl };