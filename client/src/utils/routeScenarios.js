const STORAGE_KEY = 'dro_route_scenarios_v1';
const MAX_SCENARIOS = 5;

function safeParse(json, fallback) {
  try {
    return JSON.parse(json);
  } catch {
    return fallback;
  }
}

function loadScenarios() {
  if (typeof window === 'undefined') return [];
  return safeParse(localStorage.getItem(STORAGE_KEY), []);
}

function saveScenarios(scenarios) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(scenarios));
  } catch (e) {
    console.warn('Failed to save route scenarios:', e);
  }
}

export function createScenarioSnapshot(label, driverRoutes, options = {}) {
  const {
    numDrivers = 1,
    isRoundTrip = true,
    costPerKm = 12,
  } = options;

  const routes = driverRoutes || [];
  const totalStops = routes.reduce((sum, d) => sum + (d.stops || []).filter(s => !s.isDepot).length, 0);
  const totalDistanceKm = routes.reduce((sum, d) => sum + (Number(d.totalDistanceKm) || 0), 0);
  const totalDurationMin = routes.reduce((sum, d) => sum + (Number(d.totalDurationMin) || 0), 0);
  const maxDriverDurationMin = Math.max(0, ...routes.map(d => Number(d.totalDurationMin) || 0));
  const estimatedCost = totalDistanceKm * costPerKm;

  return {
    id: `scenario_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    label,
    createdAt: new Date().toISOString(),
    driverCount: numDrivers,
    isRoundTrip,
    totalStops,
    totalDistanceKm: Number(totalDistanceKm.toFixed(1)),
    totalDurationMin: Math.round(totalDurationMin),
    maxDriverDurationMin: Math.round(maxDriverDurationMin),
    estimatedCost: Number(estimatedCost.toFixed(0)),
  };
}

export function compareScenarios(scenarioA, scenarioB) {
  if (!scenarioA || !scenarioB) return null;

  const distanceDiffKm = Number((scenarioA.totalDistanceKm - scenarioB.totalDistanceKm).toFixed(1));
  const durationDiffMin = scenarioA.totalDurationMin - scenarioB.totalDurationMin;
  const costDiff = scenarioA.estimatedCost - scenarioB.estimatedCost;
  const maxDriverDiffMin = scenarioA.maxDriverDurationMin - scenarioB.maxDriverDurationMin;

  const shorterDistance = distanceDiffKm <= 0 ? 'A' : 'B';
  const lowerCost = costDiff <= 0 ? 'A' : 'B';
  const shorterTime = durationDiffMin <= 0 ? 'A' : 'B';
  const shorterMaxShift = maxDriverDiffMin <= 0 ? 'A' : 'B';

  return {
    distanceDiffKm,
    durationDiffMin,
    costDiff,
    maxDriverDiffMin,
    shorterDistance,
    lowerCost,
    shorterTime,
    shorterMaxShift,
    scenarioA,
    scenarioB,
  };
}

export function saveScenario(snapshot) {
  const scenarios = loadScenarios();
  const updated = [snapshot, ...scenarios].slice(0, MAX_SCENARIOS);
  saveScenarios(updated);
  return updated;
}

export function deleteScenario(id) {
  const scenarios = loadScenarios().filter(s => s.id !== id);
  saveScenarios(scenarios);
  return scenarios;
}

export function clearScenarios() {
  saveScenarios([]);
  return [];
}

export { loadScenarios, MAX_SCENARIOS };