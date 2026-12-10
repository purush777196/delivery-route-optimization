export function validateRouteStops(stops, { numDrivers = 1, maxCapacityKg = 50 } = {}) {
  const errors = [];
  const warnings = [];

  if (!Array.isArray(stops) || stops.length === 0) {
    errors.push({ code: 'NO_STOPS', message: 'Add at least one stop to optimize.' });
    return { errors, warnings, summary: buildSummary(stops, numDrivers, maxCapacityKg) };
  }

  const depotCount = stops.filter((s) => s.isDepot).length;
  const deliveryStops = stops.filter((s) => !s.isDepot);

  if (depotCount === 0) {
    errors.push({ code: 'NO_DEPOT', message: 'No depot set. Designate a starting depot.' });
  } else if (depotCount > 1) {
    warnings.push({ code: 'MULTIPLE_DEPOTS', message: 'Multiple depots detected. Only the first will be used.' });
  }

  if (deliveryStops.length < 2) {
    errors.push({ code: 'INSUFFICIENT_DELIVERIES', message: 'Add at least 2 delivery stops to optimize a route.' });
  }

  stops.forEach((stop, idx) => {
    const lat = Number(stop.lat);
    const lng = Number(stop.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      errors.push({ code: 'INVALID_COORDS', message: `Stop #${idx + 1} "${stop.label}" has invalid coordinates.`, stopId: stop.id });
    }
    if (!stop.label || !stop.label.trim()) {
      warnings.push({ code: 'MISSING_LABEL', message: `Stop #${idx + 1} is missing a label.`, stopId: stop.id });
    }
    if (!stop.isDepot) {
      const weight = Number(stop.weightKg);
      if (!Number.isFinite(weight) || weight <= 0) {
        warnings.push({ code: 'INVALID_WEIGHT', message: `Stop "${stop.label}" has zero or invalid weight (kg).`, stopId: stop.id });
      }
    }
  });

  const totalWeightKg = deliveryStops.reduce((sum, s) => sum + Number(s.weightKg || 0), 0);
  const fleetCapacityKg = numDrivers * maxCapacityKg;
  if (totalWeightKg > fleetCapacityKg) {
    warnings.push({
      code: 'OVER_CAPACITY',
      message: `Total cargo ${totalWeightKg.toFixed(1)} kg exceeds fleet capacity ${fleetCapacityKg} kg (${numDrivers} driver${numDrivers > 1 ? 's' : ''} × ${maxCapacityKg} kg).`,
    });
  }

  const priorityCount = deliveryStops.filter((s) => s.priority === 'high').length;
  const taggedCount = deliveryStops.filter((s) => Array.isArray(s.tags) && s.tags.length > 0).length;

  return {
    errors,
    warnings,
    summary: {
      totalStops: stops.length,
      deliveryStops: deliveryStops.length,
      totalWeightKg,
      fleetCapacityKg,
      priorityCount,
      taggedCount,
      isReady: errors.length === 0 && warnings.length === 0,
    },
  };
}

function buildSummary(stops, numDrivers, maxCapacityKg) {
  const deliveryStops = stops.filter((s) => !s.isDepot);
  const totalWeightKg = deliveryStops.reduce((sum, s) => sum + Number(s.weightKg || 0), 0);
  return {
    totalStops: stops.length,
    deliveryStops: deliveryStops.length,
    totalWeightKg,
    fleetCapacityKg: numDrivers * maxCapacityKg,
    priorityCount: deliveryStops.filter((s) => s.priority === 'high').length,
    taggedCount: deliveryStops.filter((s) => Array.isArray(s.tags) && s.tags.length > 0).length,
    isReady: false,
  };
}