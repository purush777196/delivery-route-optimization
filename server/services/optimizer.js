const EARTH_RADIUS_KM = 6371;

function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Computes great-circle distance between two coordinates in kilometers.
 */
export function haversineKm(a, b) {
  const lat1 = Number(a.lat);
  const lng1 = Number(a.lng);
  const lat2 = Number(b.lat);
  const lng2 = Number(b.lng);

  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);

  const h =
    sinLat * sinLat +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * sinLng * sinLng;

  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Builds an N x N Haversine distance matrix (in km) for a list of stops.
 */
export function buildDistanceMatrix(stops) {
  const n = stops.length;
  const matrix = Array.from({ length: n }, () => new Array(n).fill(0));

  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      const dist = haversineKm(stops[i], stops[j]);
      matrix[i][j] = dist;
      matrix[j][i] = dist;
    }
  }

  return matrix;
}

/**
 * Calculates total cost of a stop index sequence against a cost matrix.
 */
export function calculateTourCost(order, matrix, roundTrip = true) {
  if (order.length <= 1) return 0;

  let total = 0;
  for (let i = 0; i < order.length - 1; i += 1) {
    total += matrix[order[i]][order[i + 1]];
  }

  if (roundTrip) {
    total += matrix[order[order.length - 1]][order[0]];
  }

  return total;
}

/**
 * Builds an initial tour using the Nearest Neighbor greedy heuristic starting at index 0.
 */
export function nearestNeighborOrder(matrix, startIndex = 0) {
  const n = matrix.length;
  if (n === 0) return [];
  if (n === 1) return [0];

  const visited = new Array(n).fill(false);
  const order = [startIndex];
  visited[startIndex] = true;

  for (let step = 1; step < n; step += 1) {
    const current = order[order.length - 1];
    let bestNext = -1;
    let bestCost = Infinity;

    for (let candidate = 0; candidate < n; candidate += 1) {
      if (!visited[candidate] && matrix[current][candidate] < bestCost) {
        bestCost = matrix[current][candidate];
        bestNext = candidate;
      }
    }

    if (bestNext === -1) break;
    visited[bestNext] = true;
    order.push(bestNext);
  }

  return order;
}

/**
 * Improves an existing tour using 2-Opt local search while keeping the depot (index 0) fixed.
 */
export function twoOptImprove(initialOrder, matrix, roundTrip = true) {
  const n = initialOrder.length;
  if (n <= 3) return [...initialOrder];

  let bestOrder = [...initialOrder];
  let bestCost = calculateTourCost(bestOrder, matrix, roundTrip);
  let improved = true;
  const EPSILON = 1e-9;

  while (improved) {
    improved = false;

    for (let i = 1; i < n - 1; i += 1) {
      for (let j = i + 1; j < n; j += 1) {
        const candidate = [
          ...bestOrder.slice(0, i),
          ...bestOrder.slice(i, j + 1).reverse(),
          ...bestOrder.slice(j + 1),
        ];
        const candidateCost = calculateTourCost(candidate, matrix, roundTrip);

        if (candidateCost + EPSILON < bestCost) {
          bestOrder = candidate;
          bestCost = candidateCost;
          improved = true;
        }
      }
    }
  }

  return bestOrder;
}

function normalizeStopsWithDepotFirst(stops) {
  if (!Array.isArray(stops)) {
    throw new Error('Stops must be an array.');
  }

  const normalized = stops.map((stop, idx) => {
    const lat = Number(stop.lat);
    const lng = Number(stop.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      throw new Error(`Invalid coordinates at stop index ${idx}.`);
    }
    return {
      ...stop,
      lat,
      lng,
      label: stop.label || `Stop ${idx + 1}`,
      address: stop.address || '',
      isDepot: Boolean(stop.isDepot),
    };
  });

  if (normalized.length === 0) return [];

  const depotIndex = normalized.findIndex((s) => s.isDepot);
  const startIdx = depotIndex >= 0 ? depotIndex : 0;

  if (startIdx === 0) {
    normalized[0].isDepot = true;
    return normalized;
  }

  const depot = { ...normalized[startIdx], isDepot: true };
  const rest = normalized
    .filter((_, idx) => idx !== startIdx)
    .map((s) => ({ ...s, isDepot: false }));

  return [depot, ...rest];
}

function isValidMatrix(matrix, n) {
  return (
    Array.isArray(matrix) &&
    matrix.length === n &&
    matrix.every(
      (row) =>
        Array.isArray(row) &&
        row.length === n &&
        row.every((val) => typeof val === 'number' && Number.isFinite(val) && val >= 0)
    )
  );
}

/**
 * Optimizes delivery stop sequence using Nearest Neighbor + 2-Opt.
 * Always keeps the depot (first `isDepot` stop, or index 0) as the origin.
 */
export function optimizeRoute(stops, options = {}) {
  const { roundTrip = true, matrix = null } = options;
  const workingStops = normalizeStopsWithDepotFirst(stops);
  const n = workingStops.length;

  if (n === 0) {
    return {
      orderedStops: [],
      unoptimizedDistanceKm: 0,
      optimizedDistanceKm: 0,
      savingsKm: 0,
      savingsPercent: 0,
      roundTrip: Boolean(roundTrip),
    };
  }

  const distanceMatrix = buildDistanceMatrix(workingStops);
  const costMatrix = isValidMatrix(matrix, n) ? matrix : distanceMatrix;

  const originalOrder = workingStops.map((_, idx) => idx);
  const nnOrder = nearestNeighborOrder(costMatrix, 0);
  const bestOrder = twoOptImprove(nnOrder, costMatrix, roundTrip);

  const unoptimizedDistanceKm = Number(
    calculateTourCost(originalOrder, distanceMatrix, roundTrip).toFixed(3)
  );
  const optimizedDistanceKm = Number(
    calculateTourCost(bestOrder, distanceMatrix, roundTrip).toFixed(3)
  );

  // Use bestOrder only if it doesn't increase distance compared to original when using distance matrix,
  // or keep bestOrder when optimizing on an external road cost matrix.
  const finalOrder =
    !isValidMatrix(matrix, n) && unoptimizedDistanceKm < optimizedDistanceKm
      ? originalOrder
      : bestOrder;

  const finalDistanceKm = Number(
    calculateTourCost(finalOrder, distanceMatrix, roundTrip).toFixed(3)
  );
  const savingsKm = Number(Math.max(0, unoptimizedDistanceKm - finalDistanceKm).toFixed(3));
  const savingsPercent =
    unoptimizedDistanceKm > 0
      ? Number(((savingsKm / unoptimizedDistanceKm) * 100).toFixed(1))
      : 0;

  return {
    orderedStops: finalOrder.map((idx, seqIdx) => ({
      ...workingStops[idx],
      stopOrder: seqIdx,
    })),
    unoptimizedDistanceKm,
    optimizedDistanceKm: finalDistanceKm,
    savingsKm,
    savingsPercent,
    roundTrip: Boolean(roundTrip),
  };
}
