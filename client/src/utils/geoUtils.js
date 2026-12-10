const EARTH_RADIUS_METERS = 6371000;

function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Computes great-circle distance in meters between two lat/lng points using Haversine.
 */
export function getDistanceMeters(lat1, lng1, lat2, lng2) {
  const aLat = Number(lat1);
  const aLng = Number(lng1);
  const bLat = Number(lat2);
  const bLng = Number(lng2);

  if (
    !Number.isFinite(aLat) ||
    !Number.isFinite(aLng) ||
    !Number.isFinite(bLat) ||
    !Number.isFinite(bLng)
  ) {
    return Infinity;
  }

  const dLat = toRadians(bLat - aLat);
  const dLng = toRadians(bLng - aLng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);

  const h =
    sinLat * sinLat +
    Math.cos(toRadians(aLat)) * Math.cos(toRadians(bLat)) * sinLng * sinLng;

  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function normalizeStopLabel(label) {
  return String(label || '').trim().toLowerCase();
}

/**
 * Detects exact/near-coordinate duplicates (within thresholdMeters) and duplicate labels
 * across non-depot stops.
 */
export function findDuplicateStops(stops = [], thresholdMeters = 50) {
  const nonDepotIndices = [];
  for (let i = 0; i < stops.length; i += 1) {
    if (!stops[i]?.isDepot) {
      nonDepotIndices.push(i);
    }
  }

  if (nonDepotIndices.length < 2) {
    return {
      groups: [],
      duplicateIndices: new Set(),
      duplicateCount: 0,
      reasonsByIndex: new Map(),
    };
  }

  // Disjoint-set (Union-Find) over indices in `stops`
  const parent = new Map(nonDepotIndices.map((idx) => [idx, idx]));
  const find = (x) => {
    let root = x;
    while (parent.get(root) !== root) {
      root = parent.get(root);
    }
    let curr = x;
    while (curr !== root) {
      const next = parent.get(curr);
      parent.set(curr, root);
      curr = next;
    }
    return root;
  };
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) {
      parent.set(Math.max(ra, rb), Math.min(ra, rb));
    }
  };

  const reasonsByIndex = new Map();
  const markReason = (idx, key, distMeters = null) => {
    const existing = reasonsByIndex.get(idx) || {
      isNearby: false,
      isSameLabel: false,
      minDistanceMeters: null,
    };
    if (key === 'nearby') {
      existing.isNearby = true;
      if (
        distMeters !== null &&
        (existing.minDistanceMeters === null || distMeters < existing.minDistanceMeters)
      ) {
        existing.minDistanceMeters = Math.round(distMeters);
      }
    }
    if (key === 'label') {
      existing.isSameLabel = true;
    }
    reasonsByIndex.set(idx, existing);
  };

  for (let a = 0; a < nonDepotIndices.length; a += 1) {
    const idxA = nonDepotIndices[a];
    const stopA = stops[idxA];
    const labelA = normalizeStopLabel(stopA.label);

    for (let b = a + 1; b < nonDepotIndices.length; b += 1) {
      const idxB = nonDepotIndices[b];
      const stopB = stops[idxB];
      const labelB = normalizeStopLabel(stopB.label);

      const distMeters = getDistanceMeters(stopA.lat, stopA.lng, stopB.lat, stopB.lng);
      const isNearby = distMeters <= thresholdMeters;
      const isSameLabel = Boolean(labelA && labelB && labelA === labelB);

      if (isNearby || isSameLabel) {
        union(idxA, idxB);
        if (isNearby) {
          markReason(idxA, 'nearby', distMeters);
          markReason(idxB, 'nearby', distMeters);
        }
        if (isSameLabel) {
          markReason(idxA, 'label');
          markReason(idxB, 'label');
        }
      }
    }
  }

  const groupMap = new Map();
  for (const idx of nonDepotIndices) {
    if (!reasonsByIndex.has(idx)) continue;
    const root = find(idx);
    if (!groupMap.has(root)) {
      groupMap.set(root, []);
    }
    groupMap.get(root).push(idx);
  }

  const groups = Array.from(groupMap.values())
    .filter((g) => g.length >= 2)
    .map((g) => g.sort((a, b) => a - b));

  const duplicateIndices = new Set(groups.flat());
  const duplicateCount = groups.reduce((sum, g) => sum + (g.length - 1), 0);

  return {
    groups,
    duplicateIndices,
    duplicateCount,
    reasonsByIndex,
  };
}

/**
 * Merges each duplicate group into its first stop:
 * - keeps first stop's coordinates
 * - sums weightKg / weight_kg
 * - preserves high priority if any stop in group is priority
 * - concatenates non-empty deliveryNotes / delivery_notes
 */
export function mergeDuplicateStops(stops = [], thresholdMeters = 50) {
  const { groups } = findDuplicateStops(stops, thresholdMeters);
  if (groups.length === 0) return stops;

  const mergedByFirstIndex = new Map();
  const dropIndices = new Set();

  for (const group of groups) {
    const primaryIdx = group[0];
    const groupStops = group.map((idx) => stops[idx]);
    const primary = groupStops[0];

    const totalWeight = Number(
      groupStops
        .reduce((sum, s) => sum + (Number(s.weightKg ?? s.weight_kg ?? 0) || 0), 0)
        .toFixed(2)
    );

    const hasPriority = groupStops.some(
      (s) => s.priority === 'high' || s.priority === true
    );

    const notes = [];
    for (const s of groupStops) {
      const note = String(s.deliveryNotes ?? s.delivery_notes ?? '').trim();
      if (note && !notes.includes(note)) {
        notes.push(note);
      }
    }
    const combinedNotes = notes.join(' | ');

    const merged = {
      ...primary,
      weightKg: totalWeight,
      priority: hasPriority ? 'high' : primary.priority || 'normal',
      legDistanceKm: 0,
      legDurationMin: 0,
    };

    if ('weight_kg' in primary || groupStops.some((s) => 'weight_kg' in s)) {
      merged.weight_kg = totalWeight;
    }
    if (combinedNotes) {
      merged.deliveryNotes = combinedNotes;
      if ('delivery_notes' in primary || groupStops.some((s) => 'delivery_notes' in s)) {
        merged.delivery_notes = combinedNotes;
      }
    }

    mergedByFirstIndex.set(primaryIdx, merged);
    for (let k = 1; k < group.length; k += 1) {
      dropIndices.add(group[k]);
    }
  }

  return stops
    .map((stop, idx) => (mergedByFirstIndex.has(idx) ? mergedByFirstIndex.get(idx) : stop))
    .filter((_, idx) => !dropIndices.has(idx));
}
