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

export function calculatePolylineStats(points, avgSpeedKmh = 35) {
  if (!points || points.length < 2) {
    return {
      segments: [],
      totalDistanceKm: 0,
      estimatedDriveMin: 0,
    };
  }

  const segments = [];
  let totalDistanceKm = 0;

  for (let i = 0; i < points.length - 1; i++) {
    const from = points[i];
    const to = points[i + 1];
    const distanceKm = haversineKm(
      Number(from.lat),
      Number(from.lng),
      Number(to.lat),
      Number(to.lng)
    );
    totalDistanceKm += distanceKm;
    segments.push({
      fromIndex: i,
      toIndex: i + 1,
      distanceKm: Number(distanceKm.toFixed(2)),
    });
  }

  const estimatedDriveMin = Math.round((totalDistanceKm / avgSpeedKmh) * 60);

  return {
    segments,
    totalDistanceKm: Number(totalDistanceKm.toFixed(2)),
    estimatedDriveMin,
  };
}