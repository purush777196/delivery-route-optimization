import { analyzePriorityFulfillment } from './priorityAnalytics';
import { calculateUnitEconomics } from './unitEconomics';
import { buildCodReconciliation } from './codReconciliation';

const STATUS_KEY = 'dro_delivery_status_v1';
const COD_KEY = 'dro_cod_ledger_v1';

function loadStatusMap() {
  try {
    const raw = localStorage.getItem(STATUS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function loadCodMap() {
  try {
    const raw = localStorage.getItem(COD_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function buildOperationsExecutiveSummary(depot, driverRoutes, drivers, statusMap = loadStatusMap(), codMap = loadCodMap(), { costPerKm = 12, fixedDriverCost = 300 } = {}) {
  if (!driverRoutes || !driverRoutes.length) {
    return {
      healthIndex: 100,
      healthGrade: 'A',
      fulfillment: {
        activeDrivers: 0,
        totalStops: 0,
        deliveredCount: 0,
        inTransitCount: 0,
        failedCount: 0,
        pendingCount: 0,
        completionPct: 100,
      },
      prioritySla: {
        priorityTotal: 0,
        priorityDelivered: 0,
        priorityOpenAlerts: 0,
      },
      unitEconomics: {
        totalDistanceKm: 0,
        estimatedFleetCost: 0,
        costPerStop: 0,
        avgStopsPerDriver: 0,
      },
      codSettlement: {
        expectedCod: 0,
        collectedCod: 0,
        discrepancyCod: 0,
      },
      alerts: [{ type: 'healthy', message: 'No active route to evaluate.' }],
      driverMatrix: [],
    };
  }

  // 1. Fulfillment Pillar
  let activeDrivers = 0;
  let totalStops = 0;
  let deliveredCount = 0;
  let inTransitCount = 0;
  let failedCount = 0;
  let pendingCount = 0;

  driverRoutes.forEach((route) => {
    if (!route?.stops) return;
    const deliveryStops = route.stops.filter((s) => !s.isDepot);
    if (deliveryStops.length === 0) return;
    activeDrivers++;

    deliveryStops.forEach((stop) => {
      totalStops++;
      const stopId = stop.id || `${route.driverIndex}-${stop.label}`;
      const status = statusMap[stopId];
      const podStatus = status?.status || 'pending';

      switch (podStatus) {
        case 'delivered':
          deliveredCount++;
          break;
        case 'in_transit':
          inTransitCount++;
          break;
        case 'failed':
          failedCount++;
          break;
        default:
          pendingCount++;
      }
    });
  });

  const completionPct = totalStops > 0 ? Math.round((deliveredCount / totalStops) * 100) : 100;

  // 2. Priority & SLA Pillar
  const priorityResult = analyzePriorityFulfillment(driverRoutes, drivers, statusMap);
  const prioritySla = {
    priorityTotal: priorityResult.priority?.totalStops ?? 0,
    priorityDelivered: priorityResult.priority?.delivered ?? 0,
    priorityOpenAlerts: priorityResult.openPriorityAlerts?.length ?? 0,
  };

  // 3. Unit Economics Pillar
  const unitEcon = calculateUnitEconomics(driverRoutes, drivers, { costPerKm, fixedCostPerDriver: fixedDriverCost });
  const unitEconomics = {
    totalDistanceKm: unitEcon.totalDistanceKm,
    estimatedFleetCost: unitEcon.totalRouteCost,
    costPerStop: unitEcon.costPerStop,
    avgStopsPerDriver: unitEcon.stopsPerHour > 0 ? unitEcon.totalStops / activeDrivers : 0,
  };

  // 4. COD Settlement Pillar
  const codResult = buildCodReconciliation(driverRoutes, drivers, statusMap, codMap);
  const codSettlement = {
    expectedCod: codResult.fleetKpis.totalExpectedCod,
    collectedCod: codResult.fleetKpis.totalCollectedCod,
    discrepancyCod: codResult.fleetKpis.discrepancyCod,
  };

  // 5. Health Index & Grade (weighted score)
  const weights = {
    completion: 0.40,
    failureRate: 0.20,
    priorityFulfillment: 0.20,
    codDiscrepancy: 0.20,
  };

  const completionScore = completionPct; // 0-100
  const failureRateScore = totalStops > 0 ? Math.max(0, 100 - (failedCount / totalStops) * 100) : 100;
  const priorityScore = prioritySla.priorityTotal > 0
    ? Math.round((prioritySla.priorityDelivered / prioritySla.priorityTotal) * 100)
    : 100;
  const codScore = codSettlement.expectedCod > 0
    ? Math.max(0, 100 - (codSettlement.discrepancyCod / codSettlement.expectedCod) * 100)
    : 100;

  const healthIndex = Math.round(
    completionScore * weights.completion +
    failureRateScore * weights.failureRate +
    priorityScore * weights.priorityFulfillment +
    codScore * weights.codDiscrepancy
  );

  let healthGrade;
  if (healthIndex >= 90) healthGrade = 'A';
  else if (healthIndex >= 75) healthGrade = 'B';
  else if (healthIndex >= 60) healthGrade = 'C';
  else healthGrade = 'Attention';

  // 6. Actionable Dispatch Alerts
  const alerts = [];

  // Failed deliveries
  if (failedCount > 0) {
    alerts.push({ type: 'critical', message: `${failedCount} failed delivery${failedCount > 1 ? 's' : ''} require recovery action.` });
  }

  // COD discrepancies
  if (codSettlement.discrepancyCod > 0) {
    alerts.push({ type: 'critical', message: `₹${codSettlement.discrepancyCod.toLocaleString()} COD uncollected on delivered stops.` });
  }

  // Open priority stops
  if (prioritySla.priorityOpenAlerts > 0) {
    alerts.push({ type: 'warning', message: `${prioritySla.priorityOpenAlerts} priority stop${prioritySla.priorityOpenAlerts > 1 ? 's' : ''} still pending or in-transit.` });
  }

  // In-transit stops (informational)
  if (inTransitCount > 0 && failedCount === 0 && codSettlement.discrepancyCod === 0 && prioritySla.priorityOpenAlerts === 0) {
    alerts.push({ type: 'info', message: `${inTransitCount} stop${inTransitCount > 1 ? 's' : ''} currently in transit.` });
  }

  // All clear
  if (alerts.length === 0) {
    alerts.push({ type: 'healthy', message: 'All operations on track — no immediate action required.' });
  }

  // 7. Driver Operations Matrix
  const driverMatrix = driverRoutes
    .filter((r) => r?.stops?.some((s) => !s.isDepot))
    .map((route) => {
      const deliveryStops = route.stops.filter((s) => !s.isDepot);
      let driverDelivered = 0;
      let driverFailed = 0;
      let driverDistanceKm = 0;
      let driverCollectedCod = 0;
      let driverDiscrepancyCod = 0;

      deliveryStops.forEach((stop) => {
        const stopId = stop.id || `${route.driverIndex}-${stop.label}`;
        const status = statusMap[stopId];
        const podStatus = status?.status || 'pending';
        if (podStatus === 'delivered') driverDelivered++;
        else if (podStatus === 'failed') driverFailed++;

        const codEntry = codMap[stopId];
        if (codEntry?.collected) driverCollectedCod += codEntry.codAmount || 0;
        if (podStatus === 'delivered' && (!codEntry || !codEntry.collected)) {
          driverDiscrepancyCod += codEntry?.codAmount || 0;
        }
      });

      // Sum leg distances for this driver
      route.stops.forEach((s, i) => {
        if (i > 0 && s.legDistanceKm > 0) driverDistanceKm += s.legDistanceKm;
      });

      const estimatedCost = Math.round(driverDistanceKm * costPerKm + fixedDriverCost);

      return {
        driverIndex: route.driverIndex,
        driverName: route.name || `Driver ${route.driverIndex + 1}`,
        assignedStops: deliveryStops.length,
        deliveredCount: driverDelivered,
        failedCount: driverFailed,
        distanceKm: Math.round(driverDistanceKm * 10) / 10,
        estimatedCost,
        collectedCod: driverCollectedCod,
        discrepancyCod: driverDiscrepancyCod,
      };
    });

  return {
    healthIndex,
    healthGrade,
    fulfillment: {
      activeDrivers,
      totalStops,
      deliveredCount,
      inTransitCount,
      failedCount,
      pendingCount,
      completionPct,
    },
    prioritySla,
    unitEconomics,
    codSettlement,
    alerts,
    driverMatrix,
  };
}

export function formatExecutiveBriefingText(summary) {
  if (!summary) return 'No operations summary available.';

  const lines = [
    '═══════════════════════════════════════',
    'EXECUTIVE DISPATCH BRIEFING',
    `Date: ${new Date().toLocaleDateString()}`,
    `Time: ${new Date().toLocaleTimeString()}`,
    '═══════════════════════════════════════',
    '',
    `DISPATCH HEALTH INDEX: ${summary.healthIndex}/100  |  GRADE: ${summary.healthGrade}`,
    '',
    '── FULFILLMENT ───────────────────────',
    `Active Drivers:     ${summary.fulfillment.activeDrivers}`,
    `Total Stops:        ${summary.fulfillment.totalStops}`,
    `Delivered:          ${summary.fulfillment.deliveredCount}`,
    `In Transit:         ${summary.fulfillment.inTransitCount}`,
    `Failed:             ${summary.fulfillment.failedCount}`,
    `Pending:            ${summary.fulfillment.pendingCount}`,
    `Completion Rate:    ${summary.fulfillment.completionPct}%`,
    '',
    '── PRIORITY SLA ──────────────────────',
    `Priority Stops:     ${summary.prioritySla.priorityTotal}`,
    `Priority Delivered: ${summary.prioritySla.priorityDelivered}`,
    `Open Alerts:        ${summary.prioritySla.priorityOpenAlerts}`,
    '',
    '── FLEET UNIT ECONOMICS ──────────────',
    `Total Distance:     ${summary.unitEconomics.totalDistanceKm.toFixed(1)} km`,
    `Est. Fleet Cost:    ₹${summary.unitEconomics.estimatedFleetCost.toLocaleString()}`,
    `Cost per Stop:      ₹${summary.unitEconomics.costPerStop.toFixed(0)}`,
    `Avg Stops/Driver:   ${summary.unitEconomics.avgStopsPerDriver.toFixed(1)}`,
    '',
    '── COD RECONCILIATION ────────────────',
    `Expected COD:       ₹${summary.codSettlement.expectedCod.toLocaleString()}`,
    `Collected COD:      ₹${summary.codSettlement.collectedCod.toLocaleString()}`,
    `Discrepancy:        ₹${summary.codSettlement.discrepancyCod.toLocaleString()}`,
    '',
    '── ACTION ITEMS ──────────────────────',
  ];

  summary.alerts.forEach((alert, i) => {
    const prefix = alert.type === 'critical' ? '⚠️  ' : alert.type === 'warning' ? '⚡  ' : alert.type === 'info' ? 'ℹ️  ' : '✅  ';
    lines.push(`${i + 1}. ${prefix}${alert.message}`);
  });

  lines.push(
    '',
    '── DRIVER OPERATIONS MATRIX ──────────',
    'Driver                    | Stops | Delivered | Failed | Distance | Cost     | COD Collected | Discrepancy',
    '─────────────────────────|-------|-----------|--------|----------|----------|---------------|------------',
  );

  summary.driverMatrix.forEach((d) => {
    const name = d.driverName.padEnd(24);
    const stops = String(d.assignedStops).padStart(5);
    const delivered = String(d.deliveredCount).padStart(9);
    const failed = String(d.failedCount).padStart(6);
    const dist = `${d.distanceKm.toFixed(1)}`.padStart(8);
    const cost = `₹${d.estimatedCost.toLocaleString()}`.padStart(8);
    const cod = `₹${d.collectedCod.toLocaleString()}`.padStart(13);
    const disc = `₹${d.discrepancyCod.toLocaleString()}`.padStart(11);
    lines.push(`${name} | ${stops} | ${delivered} | ${failed} | ${dist} | ${cost} | ${cod} | ${disc}`);
  });

  lines.push('═══════════════════════════════════════');

  return lines.join('\n');
}