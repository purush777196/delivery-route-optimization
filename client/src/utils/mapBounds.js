export function computeCoordinateBounds(points) {
  if (!points || !points.length) return null;

  let minLat = Infinity;
  let minLng = Infinity;
  let maxLat = -Infinity;
  let maxLng = -Infinity;
  let hasValid = false;

  for (const p of points) {
    const lat = Number(p?.lat);
    const lng = Number(p?.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      hasValid = true;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
    }
  }

  if (!hasValid) return null;
  return [[minLat, minLng], [maxLat, maxLng]];
}

export function getDriverRoutePoints(driverRoute) {
  const pts = [];

  if (driverRoute?.geometry?.length) {
    for (const coord of driverRoute.geometry) {
      if (Array.isArray(coord) && coord.length >= 2) {
        pts.push({ lat: Number(coord[0]), lng: Number(coord[1]) });
      }
    }
  }

  if (driverRoute?.stops?.length) {
    for (const s of driverRoute.stops) {
      if (s && Number.isFinite(s.lat) && Number.isFinite(s.lng)) {
        pts.push({ lat: Number(s.lat), lng: Number(s.lng) });
      }
    }
  }

  return pts;
}