import assert from 'node:assert/strict';
import {
  buildDistanceMatrix,
  calculateTourCost,
  haversineKm,
  nearestNeighborOrder,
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

  // 2. Crossing-path 2-Opt test (square with criss-cross diagonals)
  // Points on a square: (0,0) -> (0,1) -> (1,1) -> (1,0)
  // Bad initial order: (0,0) -> (1,1) -> (0,1) -> (1,0)
  const squareStops = [
    { label: 'Depot', lat: 37.77, lng: -122.42, isDepot: true },
    { label: 'Diagonal Opposite', lat: 37.80, lng: -122.39 },
    { label: 'North', lat: 37.80, lng: -122.42 },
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
    { label: 'Stop D (East)', lat: 37.7849, lng: -122.3900 },
    { label: 'Stop A (South)', lat: 37.7600, lng: -122.4210 },
    { label: 'Main Depot', lat: 37.7749, lng: -122.4194, isDepot: true },
    { label: 'Stop C (Far North)', lat: 37.8080, lng: -122.4177 },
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

  // 5. Edge case: empty and single stop
  const emptyResult = optimizeRoute([]);
  assert.equal(emptyResult.orderedStops.length, 0);
  assert.equal(emptyResult.optimizedDistanceKm, 0);

  const singleResult = optimizeRoute([{ label: 'Only Depot', lat: 37.77, lng: -122.42 }]);
  assert.equal(singleResult.orderedStops.length, 1);
  assert.equal(singleResult.orderedStops[0].isDepot, true);
  assert.equal(singleResult.optimizedDistanceKm, 0);
  console.log('PASS: Edge cases (0 and 1 stop) handled cleanly');

  // 6. Nearest Neighbor determinism check
  const nn = nearestNeighborOrder(squareMatrix, 0);
  assert.equal(nn.length, 4);
  assert.equal(nn[0], 0);
  console.log('PASS: Nearest Neighbor builds complete tour starting at depot');

  console.log('\nAll optimizer tests passed!');
}

runTests();
