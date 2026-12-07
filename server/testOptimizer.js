import assert from 'node:assert/strict';
import {
  buildDistanceMatrix,
  calculateTourCost,
  haversineKm,
  nearestNeighborOrder,
  optimizeFleet,
  optimizeRoute,
  twoOptImprove,
} from './services/optimizer.js';

function runTests() {
  console.log('Running Route Optimizer unit tests...\n');

  // 1. Haversine sanity test (San Francisco to Oakland ~ 13-14 km)
  const sf = { lat: 37.7749, lng: -122.4194 };
  const oakland = { lat: 37.8044, lng: -122.2712 };
  const dist = haversineKm(sf, oakland);
  assert.ok(dist > 12 && dist < 16, `Expected SF-Oakland ~13.4km, got ${dist}`);
  console.log(`PASS: Haversine distance SF -> Oakland = ${dist.toFixed(2)} km`);

  // 2. Crossing-path 2-Opt test
  const squareStops = [
    { label: 'Depot', lat: 37.77, lng: -122.42, isDepot: true },
    { label: 'Diagonal Opposite', lat: 37.8, lng: -122.39 },
    { label: 'North', lat: 37.8, lng: -122.42 },
    { label: 'East', lat: 37.77, lng: -122.39 },
  ];
  const squareMatrix = buildDistanceMatrix(squareStops);
  const crossedOrder = [0, 1, 2, 3];
  const crossedCost = calculateTourCost(crossedOrder, squareMatrix, true);
  const uncrossedOrder = twoOptImprove(crossedOrder, squareMatrix, true);
  const uncrossedCost = calculateTourCost(uncrossedOrder, squareMatrix, true);
  assert.ok(
    uncrossedCost < crossedCost,
    `Expected 2-Opt (${uncrossedCost}) to strictly improve crossed tour (${crossedCost})`
  );
  assert.equal(uncrossedOrder[0], 0, 'Depot must remain at index 0 after 2-Opt');
  console.log(
    `PASS: 2-Opt uncrossed square tour (${crossedCost.toFixed(2)} km -> ${uncrossedCost.toFixed(2)} km)`
  );

  // 3. Full optimizeRoute test with scrambled multi-stop city route & depot relocation
  const scrambledStops = [
    { label: 'Stop D (East)', lat: 37.7849, lng: -122.39 },
    { label: 'Stop A (South)', lat: 37.76, lng: -122.421 },
    { label: 'Main Depot', lat: 37.7749, lng: -122.4194, isDepot: true },
    { label: 'Stop C (Far North)', lat: 37.808, lng: -122.4177 },
    { label: 'Stop B (Midtown)', lat: 37.7897, lng: -122.4014 },
  ];

  const result = optimizeRoute(scrambledStops, { roundTrip: true });
  assert.equal(result.orderedStops.length, 5);
  assert.equal(result.orderedStops[0].label, 'Main Depot', 'Depot should be moved to position 0');
  assert.equal(result.orderedStops[0].isDepot, true);
  assert.ok(
    result.optimizedDistanceKm < result.unoptimizedDistanceKm,
    `Optimized (${result.optimizedDistanceKm}) should be strictly < unoptimized (${result.unoptimizedDistanceKm})`
  );
  assert.ok(result.savingsKm > 0, 'Savings should be positive for scrambled route');
  console.log(
    `PASS: optimizeRoute saved ${result.savingsKm} km (${result.savingsPercent}%) -> Order: ${result.orderedStops.map((s) => s.label).join(' -> ')}`
  );

  // 4. Open-ended (non-round-trip) test
  const openResult = optimizeRoute(scrambledStops, { roundTrip: false });
  assert.equal(openResult.roundTrip, false);
  assert.equal(openResult.orderedStops[0].label, 'Main Depot');
  assert.ok(
    openResult.optimizedDistanceKm < result.optimizedDistanceKm,
    'Open-ended route should be shorter than round-trip route'
  );
  console.log(
    `PASS: Open-ended route (${openResult.optimizedDistanceKm} km) < Round-trip (${result.optimizedDistanceKm} km)`
  );

  // 5. Phase 5: Time Window & Priority Constraint Ordering
  const constrainedStops = [
    { label: 'Depot', lat: 37.7749, lng: -122.4194, isDepot: true },
    { label: 'Anytime Stop', lat: 37.775, lng: -122.419, timeWindow: 'Anytime', weightKg: 10 },
    { label: 'Evening Stop', lat: 37.776, lng: -122.418, timeWindow: 'Evening (4-8)', weightKg: 15 },
    { label: 'Afternoon Normal', lat: 37.777, lng: -122.417, timeWindow: 'Afternoon (12-4)', priority: 'normal', weightKg: 12 },
    { label: 'Afternoon High', lat: 37.788, lng: -122.405, timeWindow: 'Afternoon (12-4)', priority: 'high', weightKg: 10 },
    { label: 'Morning Stop', lat: 37.805, lng: -122.42, timeWindow: 'Morning (9-12)', weightKg: 8 },
  ];
  const constrainedResult = optimizeRoute(constrainedStops, { maxCapacityKg: 50 });
  const labels = constrainedResult.orderedStops.map((s) => s.label);
  assert.equal(labels[0], 'Depot');
  assert.equal(labels[1], 'Morning Stop');
  assert.equal(labels[2], 'Afternoon High');
  assert.equal(labels[3], 'Afternoon Normal');
  assert.equal(labels[4], 'Evening Stop');
  assert.equal(labels[5], 'Anytime Stop');
  assert.equal(constrainedResult.totalWeightKg, 55);
  assert.equal(constrainedResult.capacityWarning, true);
  console.log(`PASS: Time-window + priority ordering & capacity warning (55kg > 50kg)`);

  // 6. Phase 5: Multi-Driver Fleet Clustering
  const eightStops = [
    { label: 'Depot', lat: 37.7749, lng: -122.4194, isDepot: true },
    { label: 'NW 1', lat: 37.801, lng: -122.475, weightKg: 12 },
    { label: 'NW 2', lat: 37.798, lng: -122.455, weightKg: 15 },
    { label: 'NE 1', lat: 37.808, lng: -122.412, weightKg: 10 },
    { label: 'NE 2', lat: 37.795, lng: -122.393, weightKg: 14 },
    { label: 'SE 1', lat: 37.768, lng: -122.387, weightKg: 18 },
    { label: 'SE 2', lat: 37.745, lng: -122.395, weightKg: 8 },
    { label: 'SW 1', lat: 37.754, lng: -122.447, weightKg: 20 },
  ];
  const fleetResult = optimizeFleet(eightStops, {
    numDrivers: 3,
    maxCapacityKg: 40,
    roundTrip: true,
  });
  assert.equal(fleetResult.numDrivers, 3);
  assert.equal(fleetResult.drivers.length, 3);
  assert.equal(fleetResult.totalWeightKg, 97);
  for (const d of fleetResult.drivers) {
    assert.equal(d.orderedStops[0].isDepot, true);
    assert.ok(d.orderedStops.length >= 2, `${d.name} should have at least 1 delivery stop`);
  }
  console.log(
    `PASS: Multi-driver fleet (3 drivers, total ${fleetResult.totalWeightKg}kg, warning=${fleetResult.capacityWarning})`
  );

  // 7. Edge cases & Nearest Neighbor
  const emptyResult = optimizeRoute([]);
  assert.equal(emptyResult.orderedStops.length, 0);
  const nn = nearestNeighborOrder(squareMatrix, 0);
  assert.equal(nn.length, 4);
  assert.equal(nn[0], 0);
  console.log('PASS: Edge cases and Nearest Neighbor checks');

  console.log('\nAll optimizer tests passed!');
}

runTests();
