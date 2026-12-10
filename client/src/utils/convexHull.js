function cross(o, a, b) {
  return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
}

function uniquePoints(points) {
  const seen = new Set();
  return points.filter((p) => {
    const key = `${p[0]},${p[1]}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function computeConvexHull(points) {
  if (!points || points.length < 3) return [];

  const pts = uniquePoints(points.map((p) => [Number(p.lat), Number(p.lng)]));
  if (pts.length < 3) return [];

  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);

  const lower = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }

  const upper = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }

  lower.pop();
  upper.pop();

  const hull = lower.concat(upper);
  return hull.length >= 3 ? hull : [];
}

export function buildDriverTerritories(driverRoutes) {
  if (!driverRoutes || !driverRoutes.length) return [];

  return driverRoutes
    .map((driver) => {
      const stops = driver.stops || [];
      const deliveryStops = stops.filter((s) => !s.isDepot);
      if (deliveryStops.length < 3) return null;

      const points = deliveryStops.map((s) => ({ lat: s.lat, lng: s.lng }));
      const polygonCoords = computeConvexHull(points);
      if (!polygonCoords.length) return null;

      return {
        driverIndex: driver.driverIndex,
        driverName: driver.name || `Driver ${driver.driverIndex + 1}`,
        color: driver.color,
        polygonCoords,
        stopCount: deliveryStops.length,
      };
    })
    .filter(Boolean);
}