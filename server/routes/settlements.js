import { Router } from 'express';
import db from '../db.js';

const router = Router();

db.exec(`
  CREATE TABLE IF NOT EXISTS shift_settlements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    settlement_date TEXT NOT NULL,
    driver_name TEXT NOT NULL,
    delivered_stops INTEGER NOT NULL DEFAULT 0,
    distance_km REAL NOT NULL DEFAULT 0,
    expected_cod REAL NOT NULL DEFAULT 0,
    collected_cod REAL NOT NULL DEFAULT 0,
    driver_payout REAL NOT NULL DEFAULT 0,
    net_remittance REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending',
    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  
  CREATE INDEX IF NOT EXISTS idx_shift_settlements_status ON shift_settlements(status);
  CREATE INDEX IF NOT EXISTS idx_shift_settlements_date ON shift_settlements(settlement_date);
  CREATE INDEX IF NOT EXISTS idx_shift_settlements_driver ON shift_settlements(driver_name);
`);

const VALID_STATUSES = ['pending', 'reconciled', 'discrepancy'];

router.get('/', (req, res) => {
  try {
    const { status, q } = req.query;
    let sql = `
      SELECT
        id,
        settlement_date,
        driver_name,
        delivered_stops,
        distance_km,
        expected_cod,
        collected_cod,
        driver_payout,
        net_remittance,
        status,
        notes,
        created_at
      FROM shift_settlements
    `;
    const params = [];
    const conditions = [];

    if (status && VALID_STATUSES.includes(status)) {
      conditions.push('status = ?');
      params.push(String(status));
    }
    if (q) {
      conditions.push('(driver_name LIKE ? OR notes LIKE ?)');
      const like = `%${String(q)}%`;
      params.push(like, like);
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }

    sql += ' ORDER BY created_at DESC LIMIT 100';

    const rows = db.prepare(sql).all(...params);
    const settlements = rows.map((row) => ({
      id: row.id,
      settlementDate: row.settlement_date,
      driverName: row.driver_name,
      deliveredStops: row.delivered_stops,
      distanceKm: row.distance_km,
      expectedCod: row.expected_cod,
      collectedCod: row.collected_cod,
      driverPayout: row.driver_payout,
      netRemittance: row.net_remittance,
      status: row.status,
      notes: row.notes,
      createdAt: row.created_at,
    }));

    return res.json({ settlements });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch shift settlements.', details: err.message });
  }
});

router.post('/sync', (req, res) => {
  try {
    const { records } = req.body || {};
    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({ error: 'records must be a non-empty array.' });
    }

    const insertStmt = db.prepare(`
      INSERT INTO shift_settlements (
        settlement_date,
        driver_name,
        delivered_stops,
        distance_km,
        expected_cod,
        collected_cod,
        driver_payout,
        net_remittance,
        status,
        notes
      ) VALUES (
        @settlementDate,
        @driverName,
        @deliveredStops,
        @distanceKm,
        @expectedCod,
        @collectedCod,
        @driverPayout,
        @netRemittance,
        @status,
        @notes
      )
    `);

    const syncTransaction = db.transaction((records) => {
      let count = 0;
      for (const r of records) {
        const driverName = String(r?.driverName || r?.driver_name || '').trim();
        if (!driverName) continue;

        const settlementDate = String(r?.settlementDate || r?.settlement_date || new Date().toISOString().split('T')[0]);
        const deliveredStops = Number(r?.deliveredStops || r?.delivered_stops || 0);
        const distanceKm = Number(r?.distanceKm || r?.distance_km || 0);
        const expectedCod = Number(r?.expectedCod || r?.expected_cod || 0);
        const collectedCod = Number(r?.collectedCod || r?.collected_cod || 0);
        const driverPayout = Number(r?.driverPayout || r?.driver_payout || 0);
        const netRemittance = Number(r?.netRemittance || r?.net_remittance || collectedCod - driverPayout);
        const status = VALID_STATUSES.includes(r?.status) ? r.status : 'pending';
        const notes = String(r?.notes || '').trim();

        insertStmt.run({
          settlementDate,
          driverName,
          deliveredStops,
          distanceKm,
          expectedCod,
          collectedCod,
          driverPayout,
          netRemittance,
          status,
          notes,
        });
        count++;
      }
      return count;
    });

    const savedCount = syncTransaction(records);
    return res.status(201).json({ savedCount });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to sync shift settlements.', details: err.message });
  }
});

router.patch('/:id/status', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid settlement ID.' });
  }

  const status = String(req.body?.status || '');
  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({
      error: `Invalid status. Allowed values: ${VALID_STATUSES.join(', ')}`,
    });
  }

  const notes = String(req.body?.notes || '').trim();

  try {
    const info = db.prepare('UPDATE shift_settlements SET status = ?, notes = ? WHERE id = ?').run(status, notes, id);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'Settlement record not found.' });
    }
    return res.json({ updated: true, id, status });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update settlement status.', details: err.message });
  }
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid settlement ID.' });
  }

  try {
    const info = db.prepare('DELETE FROM shift_settlements WHERE id = ?').run(id);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'Settlement record not found.' });
    }
    return res.json({ deleted: true, id });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete settlement record.', details: err.message });
  }
});

export default router;