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

export function computeSegmentDelays(coords, delayProfile) {
  if (!coords || coords.length < 2) return [];

  const segments = [];
  for (let i = 0; i < coords.length - 1; i++) {
    const [lat1, lng1] = coords[i];
    const [lat2, lng2] = coords[i + 1];
    const distanceKm = haversineKm(lat1, lng1, lat2, lng2);
    const baseSpeed = delayProfile.baseSpeedKmh || 35;
    const baseDurationMin = (distanceKm / baseSpeed) * 60;
    const delayFactor = delayProfile.factor || 1.0;
    const delayedDurationMin = baseDurationMin * delayFactor;
    const delayMin = delayedDurationMin - baseDurationMin;

    segments.push({
      index: i,
      from: coords[i],
      to: coords[i + 1],
      distanceKm: Number(distanceKm.toFixed(2)),
      baseDurationMin: Number(baseDurationMin.toFixed(1)),
      delayedDurationMin: Number(delayedDurationMin.toFixed(1)),
      delayMin: Number(delayMin.toFixed(1)),
      delayFactor,
    });
  }
  return segments;
}

export function applyTrafficDelays(driverRoutes, delayProfile) {
  return (driverRoutes || []).map((driver) => {
    const coords = driver.geometry && driver.geometry.length >= 2
      ? driver.geometry
      : (driver.stops || []).filter(s => !s.isDepot).map(s => [Number(s.lat), Number(s.lng)]);

    const segments = computeSegmentDelays(coords, delayProfile);
    const totalBaseMin = segments.reduce((sum, s) => sum + s.baseDurationMin, 0);
    const totalDelayedMin = segments.reduce((sum, s) => sum + s.delayedDurationMin, 0);
    const totalDelayMin = segments.reduce((sum, s) => sum + s.delayMin, 0);

    return {
      ...driver,
      trafficDelay: {
        segments,
        totalBaseMin: Number(totalBaseMin.toFixed(1)),
        totalDelayedMin: Number(totalDelayedMin.toFixed(1)),
        totalDelayMin: Number(totalDelayMin.toFixed(1)),
        delayFactor: delayProfile.factor || 1.0,
        profileName: delayProfile.name || 'Custom',
      },
    };
  });
}

export const TRAFFIC_PROFILES = [
  { id: 'free', name: 'Free Flow', factor: 1.0, color: '#10b981', description: 'No delays' },
  { id: 'light', name: 'Light Traffic', factor: 1.25, color: '#f59e0b', description: '+25% travel time' },
  { id: 'moderate', name: 'Moderate Traffic', factor: 1.5, color: '#f97316', description: '+50% travel time' },
  { id: 'heavy', name: 'Heavy Traffic', factor: 2.0, color: '#ef4444', description: '2x travel time' },
  { id: 'severe', name: 'Severe Congestion', factor: 3.0, color: '#991b1b', description: '3x travel time' },
];

export function getTrafficProfile(id) {
  return TRAFFIC_PROFILES.find(p => p.id === id) || TRAFFIC_PROFILES[0];
}