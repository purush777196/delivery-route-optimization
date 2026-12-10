const STORAGE_KEY = 'dro_cod_ledger_v1';
const STATUS_KEY = 'dro_delivery_status_v1';

function loadCodLedger() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveCodLedger(ledger) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ledger));
  } catch {}
}

export function loadCodLedgerSafe() {
  return loadCodLedger();
}

export function saveCodEntry(stopId, patch) {
  const ledger = loadCodLedger();
  const existing = ledger[stopId] || {};
  ledger[stopId] = {
    ...existing,
    ...patch,
  };
  saveCodLedger(ledger);
  return ledger[stopId];
}

export function seedSampleCodAmounts(driverRoutes) {
  const ledger = loadCodLedger();
  let seeded = 0;

  driverRoutes?.forEach((route) => {
    if (!route?.stops) return;
    route.stops.forEach((stop) => {
      if (stop.isDepot) return;
      const stopId = stop.id || `${route.driverIndex}-${stop.label}`;
      if (!ledger[stopId]) {
        // Assign COD to ~50% of stops
        if (Math.random() < 0.5) {
          const amount = Math.round((50 + Math.random() * 500) / 10) * 10; // 50-500, rounded to 10s
          ledger[stopId] = {
            codAmount: amount,
            collected: false,
            paymentMode: 'cash',
            collectedAt: null,
          };
          seeded++;
        }
      }
    });
  });

  if (seeded > 0) {
    saveCodLedger(ledger);
  }
  return seeded;
}

export function buildCodReconciliation(driverRoutes, drivers, statusMap = {}, codMap = {}) {
  if (!driverRoutes || !driverRoutes.length) {
    return {
      fleetKpis: {
        totalExpectedCod: 0,
        totalCollectedCod: 0,
        pendingInTransitCod: 0,
        discrepancyCod: 0,
        cashCollected: 0,
        digitalCollected: 0,
      },
      driverSettlements: [],
      stopLedgerRows: [],
    };
  }

  const stopLedgerRows = [];
  const driverSettlementMap = new Map();

  driverRoutes.forEach((route) => {
    if (!route?.stops) return;

    const driverName = route.name || `Driver ${route.driverIndex + 1}`;
    const driverIndex = route.driverIndex;

    let driverCodStopCount = 0;
    let driverExpectedCod = 0;
    let driverCollectedCod = 0;
    let driverDiscrepancyCod = 0;
    let driverCashCollected = 0;
    let driverDigitalCollected = 0;

    route.stops.forEach((stop) => {
      if (stop.isDepot) return;

      const stopId = stop.id || `${driverIndex}-${stop.label}`;
      const codEntry = codMap[stopId];
      if (!codEntry || !codEntry.codAmount) return;

      driverCodStopCount++;

      const status = statusMap[stopId];
      const podStatus = status?.status || 'pending';
      const codAmount = codEntry.codAmount || 0;
      const collected = codEntry.collected === true;
      const paymentMode = codEntry.paymentMode || 'cash';

      driverExpectedCod += codAmount;

      if (collected) {
        driverCollectedCod += codAmount;
        if (paymentMode === 'cash') {
          driverCashCollected += codAmount;
        } else {
          driverDigitalCollected += codAmount;
        }
      }

      const isDiscrepancy = podStatus === 'delivered' && !collected;
      if (isDiscrepancy) {
        driverDiscrepancyCod += codAmount;
      }

      if (podStatus === 'pending' || podStatus === 'in_transit') {
        // pending/in_transit COD is pending in-transit
      }

      stopLedgerRows.push({
        stopId,
        stopLabel: stop.label,
        customerName: stop.address || '',
        driverName,
        podStatus,
        codAmount,
        collected,
        paymentMode,
        isDiscrepancy,
      });
    });

    let settlementStatus = 'settled';
    if (driverDiscrepancyCod > 0) {
      settlementStatus = 'discrepancy';
    } else if (driverExpectedCod > driverCollectedCod) {
      settlementStatus = 'in_progress';
    }

    driverSettlementMap.set(driverIndex, {
      driverIndex,
      driverName,
      codStopCount: driverCodStopCount,
      expectedCod: driverExpectedCod,
      collectedCod: driverCollectedCod,
      discrepancyCod: driverDiscrepancyCod,
      cashCollected: driverCashCollected,
      digitalCollected: driverDigitalCollected,
      settlementStatus,
    });
  });

  // Fleet KPIs
  let totalExpectedCod = 0;
  let totalCollectedCod = 0;
  let pendingInTransitCod = 0;
  let discrepancyCod = 0;
  let cashCollected = 0;
  let digitalCollected = 0;

  stopLedgerRows.forEach((row) => {
    totalExpectedCod += row.codAmount;
    if (row.collected) {
      totalCollectedCod += row.codAmount;
      if (row.paymentMode === 'cash') cashCollected += row.codAmount;
      else digitalCollected += row.codAmount;
    }
    if (row.podStatus === 'delivered' && !row.collected) {
      discrepancyCod += row.codAmount;
    }
    if (row.podStatus === 'pending' || row.podStatus === 'in_transit') {
      if (!row.collected) pendingInTransitCod += row.codAmount;
    }
  });

  const fleetKpis = {
    totalExpectedCod,
    totalCollectedCod,
    pendingInTransitCod,
    discrepancyCod,
    cashCollected,
    digitalCollected,
  };

  const driverSettlements = Array.from(driverSettlementMap.values());

  return {
    fleetKpis,
    driverSettlements,
    stopLedgerRows,
  };
}

export function exportCodLedgerCsv(report) {
  if (!report || !report.stopLedgerRows?.length) return;

  const dateStr = new Date().toISOString().split('T')[0];
  const header = 'Stop ID,Stop Label,Customer,Driver,POD Status,COD Amount,Collected,Payment Mode,Discrepancy\n';
  const rows = report.stopLedgerRows.map((row) =>
    [
      row.stopId,
      row.stopLabel,
      row.customerName,
      row.driverName,
      row.podStatus,
      row.codAmount,
      row.collected ? 'Yes' : 'No',
      row.paymentMode,
      row.isDiscrepancy ? 'Yes' : 'No',
    ].join(',')
  );
  const csv = header + rows.join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `cod-reconciliation-${dateStr}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}