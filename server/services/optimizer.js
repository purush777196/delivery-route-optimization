const EARTH_RADIUS_KM = 6371;

export const DRIVER_COLORS = [
  '#10b981', // Emerald
  '#0ea5e9', // Sky
  '#f59e0b', // Amber
  '#ec4899', // Pink
  '#8b5cf6', // Violet
  '#14b8a6', // Teal
  '#f97316', // Orange
  '#6366f1', // Indigo
];

export const TIME_WINDOW_ORDER = {
  'Morning (9-12)': 0,
  'Afternoon (12-4)': 1,
  'Evening (4-8)': 2,
  Anytime: 3,
};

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
 * Builds an initial tour using the Nearest Neighbor greedy heuristic starting at startIndex.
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
 * Improves an existing tour using 2-Opt local search while keeping index 0 fixed.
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

function getTimeWindowRank(timeWindow) {
  return Object.prototype.hasOwnProperty.call(TIME_WINDOW_ORDER, timeWindow)
    ? TIME_WINDOW_ORDER[timeWindow]
    : TIME_WINDOW_ORDER.Anytime;
}

function getConstraintTierKey(stop) {
  const windowRank = getTimeWindowRank(stop.timeWindow);
  const priorityRank = stop.priority === 'high' ? 0 : 1;
  return windowRank * 2 + priorityRank;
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
    const isDepot = Boolean(stop.isDepot);
    const rawWeight = Number(stop.weightKg);
    const weightKg = isDepot ? 0 : Number.isFinite(rawWeight) && rawWeight >= 0 ? rawWeight : 2.0;
    const timeWindow = Object.prototype.hasOwnProperty.call(TIME_WINDOW_ORDER, stop.timeWindow)
      ? stop.timeWindow
      : 'Anytime';
    const status = ['Pending', 'Delivered', 'Skipped'].includes(stop.status)
      ? stop.status
      : 'Pending';
    const priority = stop.priority === 'high' ? 'high' : 'normal';

    return {
      ...stop,
      lat,
      lng,
      label: stop.label || `Stop ${idx + 1}`,
      address: stop.address || '',
      isDepot,
      weightKg,
      timeWindow,
      status,
      priority,
    };
  });

  if (normalized.length === 0) return [];

  const depotIndex = normalized.findIndex((s) => s.isDepot);
  const startIdx = depotIndex >= 0 ? depotIndex : 0;

  if (startIdx === 0) {
    normalized[0] = { ...normalized[0], isDepot: true, weightKg: 0 };
    return normalized;
  }

  const depot = { ...normalized[startIdx], isDepot: true, weightKg: 0 };
  const rest = normalized
    .filter((_, idx) => idx !== startIdx)
    .map((s) => ({
      ...s,
      isDepot: false,
      weightKg: Number.isFinite(Number(s.weightKg)) && Number(s.weightKg) > 0 ? Number(s.weightKg) : 2.0,
    }));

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

function sliceMatrix(matrix, indices) {
  if (!matrix) return null;
  return indices.map((r) => indices.map((c) => matrix[r][c]));
}

function optimizeConstrainedSequence(workingStops, costMatrix, roundTrip) {
  const n = workingStops.length;
  if (n <= 2) {
    return workingStops.map((_, idx) => idx);
  }

  const tiers = new Map();
  for (let idx = 1; idx < n; idx += 1) {
    const tier = getConstraintTierKey(workingStops[idx]);
    if (!tiers.has(tier)) tiers.set(tier, []);
    tiers.get(tier).push(idx);
  }

  // If all delivery stops share the exact same time window & priority, run global TSP
  if (tiers.size <= 1) {
    const nnOrder = nearestNeighborOrder(costMatrix, 0);
    return twoOptImprove(nnOrder, costMatrix, roundTrip);
  }

  // Otherwise visit constraint tiers sequentially: Morning -> Afternoon -> Evening -> Anytime (High -> Normal)
  const sortedTiers = [...tiers.keys()].sort((a, b) => a - b);
  const finalOrder = [0];
  let anchorIndex = 0;

  for (let t = 0; t < sortedTiers.length; t += 1) {
    const groupIndices = tiers.get(sortedTiers[t]);
    const localNodes = [anchorIndex, ...groupIndices];
    const subMatrix = sliceMatrix(costMatrix, localNodes);

    // Optimize path within this tier starting from the previous anchor stop
    const nnLocal = nearestNeighborOrder(subMatrix, 0);
    const isLastTier = t === sortedTiers.length - 1;
    const improvedLocal = twoOptImprove(nnLocal, subMatrix, isLastTier && roundTrip);

    for (let k = 1; k < improvedLocal.length; k += 1) {
      finalOrder.push(localNodes[improvedLocal[k]]);
    }

    anchorIndex = finalOrder[finalOrder.length - 1];
  }

  return finalOrder;
}

/**
 * Optimizes delivery stop sequence for a single vehicle using Nearest Neighbor + 2-Opt,
 * respecting time windows (Morning -> Afternoon -> Evening -> Anytime) and priority.
 */
export function optimizeRoute(stops, options = {}) {
  const { roundTrip = true, matrix = null, maxCapacityKg = 50 } = options;
  const workingStops = normalizeStopsWithDepotFirst(stops);
  const n = workingStops.length;

  if (n === 0) {
    return {
      orderedStops: [],
      unoptimizedDistanceKm: 0,
      optimizedDistanceKm: 0,
      savingsKm: 0,
      savingsPercent: 0,
      totalWeightKg: 0,
      maxCapacityKg: Number(maxCapacityKg) || 50,
      capacityWarning: false,
      roundTrip: Boolean(roundTrip),
    };
  }

  const distanceMatrix = buildDistanceMatrix(workingStops);
  const hasExternalMatrix = isValidMatrix(matrix, n);
  const costMatrix = hasExternalMatrix ? matrix : distanceMatrix;

  const originalOrder = workingStops.map((_, idx) => idx);
  const bestOrder = optimizeConstrainedSequence(workingStops, costMatrix, roundTrip);

  const unoptimizedDistanceKm = Number(
    calculateTourCost(originalOrder, distanceMatrix, roundTrip).toFixed(3)
  );
  const optimizedDistanceKm = Number(
    calculateTourCost(bestOrder, distanceMatrix, roundTrip).toFixed(3)
  );

  const hasConstraints =
    new Set(workingStops.slice(1).map((s) => getConstraintTierKey(s))).size > 1;

  const finalOrder =
    !hasExternalMatrix && !hasConstraints && unoptimizedDistanceKm < optimizedDistanceKm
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

  const totalWeightKg = Number(
    workingStops
      .slice(1)
      .reduce((sum, s) => sum + (Number(s.weightKg) || 0), 0)
      .toFixed(2)
  );
  const capLimit = Number(maxCapacityKg) > 0 ? Number(maxCapacityKg) : 50;

  return {
    orderedStops: finalOrder.map((idx, seqIdx) => ({
      ...workingStops[idx],
      stopOrder: seqIdx,
    })),
    unoptimizedDistanceKm,
    optimizedDistanceKm: finalDistanceKm,
    savingsKm,
    savingsPercent,
    totalWeightKg,
    maxCapacityKg: capLimit,
    capacityWarning: totalWeightKg > capLimit,
    roundTrip: Boolean(roundTrip),
  };
}

/**
 * Clusters delivery stops into K geographic territories via angular sweep + K-means refinement.
 */
function clusterDeliveryStops(depot, deliveryStops, numDrivers) {
  const k = Math.min(Math.max(1, numDrivers), deliveryStops.length);
  if (k <= 1) {
    return [deliveryStops.map((_, idx) => idx)];
  }

  // Sort by bearing from depot for balanced initial sector centroids
  const sortedIndices = deliveryStops
    .map((s, idx) => ({
      idx,
      angle: Math.atan2(s.lat - depot.lat, s.lng - depot.lng),
    }))
    .sort((a, b) => a.angle - b.angle)
    .map((entry) => entry.idx);

  const centroids = [];
  for (let c = 0; c < k; c += 1) {
    const pick = sortedIndices[Math.floor((c * sortedIndices.length) / k)];
    centroids.push({
      lat: deliveryStops[pick].lat,
      lng: deliveryStops[pick].lng,
    });
  }

  let clusters = Array.from({ length: k }, () => []);

  for (let iter = 0; iter < 12; iter += 1) {
    const nextClusters = Array.from({ length: k }, () => []);

    for (let i = 0; i < deliveryStops.length; i += 1) {
      let bestCluster = 0;
      let bestDist = Infinity;

      for (let c = 0; c < k; c += 1) {
        const d = haversineKm(deliveryStops[i], centroids[c]);
        if (d < bestDist) {
          bestDist = d;
          bestCluster = c;
        }
      }
      nextClusters[bestCluster].push(i);
    }

    // Ensure no cluster is empty by stealing farthest node from largest cluster
    for (let c = 0; c < k; c += 1) {
      if (nextClusters[c].length === 0) {
        let donorIdx = 0;
        for (let d = 1; d < k; d += 1) {
          if (nextClusters[d].length > nextClusters[donorIdx].length) donorIdx = d;
        }
        if (nextClusters[donorIdx].length > 1) {
          nextClusters[c].push(nextClusters[donorIdx].pop());
        }
      }
    }

    let moved = false;
    for (let c = 0; c < k; c += 1) {
      if (
        nextClusters[c].length !== clusters[c].length ||
        nextClusters[c].some((val, idx) => val !== clusters[c][idx])
      ) {
        moved = true;
      }

      if (nextClusters[c].length > 0) {
        const avgLat =
          nextClusters[c].reduce((sum, idx) => sum + deliveryStops[idx].lat, 0) /
          nextClusters[c].length;
        const avgLng =
          nextClusters[c].reduce((sum, idx) => sum + deliveryStops[idx].lng, 0) /
          nextClusters[c].length;
        centroids[c] = { lat: avgLat, lng: avgLng };
      }
    }

    clusters = nextClusters;
    if (!moved) break;
  }

  return clusters.filter((c) => c.length > 0);
}

/**
 * Optimizes a multi-driver fleet route with geographic clustering, time windows,
 * priority ordering, and per-driver capacity checks.
 */
export function optimizeFleet(stops, options = {}) {
  const {
    roundTrip = true,
    matrix = null,
    numDrivers = 1,
    maxCapacityKg = 50,
  } = options;

  const workingStops = normalizeStopsWithDepotFirst(stops);
  const capLimit = Number(maxCapacityKg) > 0 ? Number(maxCapacityKg) : 50;

  if (workingStops.length <= 1) {
    const single = optimizeRoute(workingStops, { roundTrip, matrix, maxCapacityKg: capLimit });
    return {
      ...single,
      numDrivers: 1,
      drivers: workingStops.length
        ? [
            {
              driverIndex: 0,
              name: 'Driver 1',
              color: DRIVER_COLORS[0],
              orderedStops: single.orderedStops.map((s) => ({ ...s, driverIndex: 0 })),
              totalWeightKg: 0,
              maxCapacityKg: capLimit,
              capacityWarning: false,
              optimizedDistanceKm: 0,
              unoptimizedDistanceKm: 0,
            },
          ]
        : [],
    };
  }

  const depot = workingStops[0];
  const deliveryStops = workingStops.slice(1);
  const requestedDrivers = Math.max(1, Math.min(10, Math.floor(Number(numDrivers) || 1)));
  const clusters = clusterDeliveryStops(depot, deliveryStops, requestedDrivers);

  const hasValidFullMatrix = isValidMatrix(matrix, workingStops.length);
  const fullDistanceMatrix = buildDistanceMatrix(workingStops);

  const drivers = clusters.map((deliveryIndices, driverIdx) => {
    // workingStops indices: 0 is depot, deliveryStops[i] is at workingStops[i + 1]
    const workingIndices = [0, ...deliveryIndices.map((i) => i + 1)];
    const driverStops = workingIndices.map((wi) => workingStops[wi]);
    const driverMatrix = hasValidFullMatrix ? sliceMatrix(matrix, workingIndices) : null;

    const optimized = optimizeRoute(driverStops, {
      roundTrip,
      matrix: driverMatrix,
      maxCapacityKg: capLimit,
    });

    return {
      driverIndex: driverIdx,
      name: `Driver ${driverIdx + 1}`,
      color: DRIVER_COLORS[driverIdx % DRIVER_COLORS.length],
      orderedStops: optimized.orderedStops.map((s) => ({
        ...s,
        driverIndex: driverIdx,
      })),
      totalWeightKg: optimized.totalWeightKg,
      maxCapacityKg: capLimit,
      capacityWarning: optimized.capacityWarning,
      optimizedDistanceKm: optimized.optimizedDistanceKm,
      unoptimizedDistanceKm: optimized.unoptimizedDistanceKm,
    };
  });

  // Baseline unoptimized distance = visiting all stops in original order with single vehicle
  const originalOrder = workingStops.map((_, idx) => idx);
  const baselineDistanceKm = Number(
    calculateTourCost(originalOrder, fullDistanceMatrix, roundTrip).toFixed(3)
  );
  const totalOptimizedKm = Number(
    drivers.reduce((sum, d) => sum + d.optimizedDistanceKm, 0).toFixed(3)
  );
  const savingsKm = Number(Math.max(0, baselineDistanceKm - totalOptimizedKm).toFixed(3));
  const savingsPercent =
    baselineDistanceKm > 0
      ? Number(((savingsKm / baselineDistanceKm) * 100).toFixed(1))
      : 0;
  const totalWeightKg = Number(
    drivers.reduce((sum, d) => sum + d.totalWeightKg, 0).toFixed(2)
  );

  // Combined orderedStops (depot once + each driver's stops in order)
  const combinedStops =
    drivers.length === 1
      ? drivers[0].orderedStops
      : [
          { ...depot, driverIndex: 0, stopOrder: 0 },
          ...drivers.flatMap((d) =>
            d.orderedStops.filter((s) => !s.isDepot)
          ),
        ].map((s, idx) => ({ ...s, stopOrder: idx }));

  return {
    orderedStops: combinedStops,
    drivers,
    numDrivers: drivers.length,
    maxCapacityKg: capLimit,
    totalWeightKg,
    capacityWarning: drivers.some((d) => d.capacityWarning),
    unoptimizedDistanceKm: baselineDistanceKm,
    optimizedDistanceKm: totalOptimizedKm,
    savingsKm,
    savingsPercent,
    roundTrip: Boolean(roundTrip),
  };
}
