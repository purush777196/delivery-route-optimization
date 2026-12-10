function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

function precomputeSegments(coords) {
  const segments = [];
  let cumulative = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    const [lat1, lng1] = coords[i];
    const [lat2, lng2] = coords[i + 1];
    const distanceKm = haversineKm(lat1, lng1, lat2, lng2);
    cumulative += distanceKm;
    segments.push({
      startIndex: i,
      endIndex: i + 1,
      start: coords[i],
      end: coords[i + 1],
      distanceKm,
      cumulativeKm: cumulative,
    });
  }
  return { segments, totalKm: cumulative };
}

export function interpolateRoutePosition(coords, progress) {
  if (!coords || coords.length < 2) return null;

  progress = Math.max(0, Math.min(1, progress));
  const { segments, totalKm } = precomputeSegments(coords);

  if (totalKm === 0) {
    return { lat: coords[0][0], lng: coords[0][1], segmentIndex: 0 };
  }

  const targetKm = progress * totalKm;

  for (const seg of segments) {
    if (targetKm <= seg.cumulativeKm) {
      const segStartKm = seg.cumulativeKm - seg.distanceKm;
      const localProgress = seg.distanceKm > 0
        ? (targetKm - segStartKm) / seg.distanceKm
        : 0;

      const lat = seg.start[0] + (seg.end[0] - seg.start[0]) * localProgress;
      const lng = seg.start[1] + (seg.end[1] - seg.start[1]) * localProgress;

      return { lat, lng, segmentIndex: seg.startIndex };
    }
  }

  const last = coords[coords.length - 1];
  return { lat: last[0], lng: last[1], segmentIndex: coords.length - 2 };
}

export function extractPlaybackCoords(driverRoute) {
  if (driverRoute.geometry && driverRoute.geometry.length >= 2) {
    return driverRoute.geometry;
  }
  if (driverRoute.polyline && driverRoute.polyline.length >= 2) {
    return driverRoute.polyline;
  }
  const stops = (driverRoute.stops || []).filter((s) => !s.isDepot);
  if (stops.length >= 2) {
    return stops.map((s) => [Number(s.lat), Number(s.lng)]);
  }
  return [];
}