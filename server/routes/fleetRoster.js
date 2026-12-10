import { Router } from 'express';
import db from '../db.js';

const router = Router();

db.exec(`
  CREATE TABLE IF NOT EXISTS fleet_drivers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    driver_name TEXT NOT NULL,
    vehicle_type TEXT NOT NULL DEFAULT 'Van',
    plate_number TEXT DEFAULT '',
    max_capacity_kg REAL NOT NULL DEFAULT 500,
    max_stops INTEGER NOT NULL DEFAULT 25,
    cost_per_km REAL NOT NULL DEFAULT 12,
    phone TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'available',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  
  CREATE INDEX IF NOT EXISTS idx_fleet_drivers_status ON fleet_drivers(status);
  CREATE INDEX IF NOT EXISTS idx_fleet_drivers_name ON fleet_drivers(driver_name);
`);

const VALID_STATUSES = ['available', 'on_route', 'maintenance'];

router.get('/', (req, res) => {
  try {
    const { status, q } = req.query;
    let sql = `
      SELECT
        id,
        driver_name,
        vehicle_type,
        plate_number,
        max_capacity_kg,
        max_stops,
        cost_per_km,
        phone,
        status,
        created_at
      FROM fleet_drivers
    `;
    const params = [];
    const conditions = [];

    if (status && VALID_STATUSES.includes(status)) {
      conditions.push('status = ?');
      params.push(String(status));
    }
    if (q) {
      conditions.push('(driver_name LIKE ? OR vehicle_type LIKE ? OR plate_number LIKE ?)');
      const like = `%${String(q)}%`;
      params.push(like, like, like);
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }

    sql += ' ORDER BY driver_name ASC';

    const rows = db.prepare(sql).all(...params);
    const fleet = rows.map((row) => ({
      id: row.id,
      driverName: row.driver_name,
      vehicleType: row.vehicle_type,
      plateNumber: row.plate_number,
      maxCapacityKg: row.max_capacity_kg,
      maxStops: row.max_stops,
      costPerKm: row.cost_per_km,
      phone: row.phone,
      status: row.status,
      createdAt: row.created_at,
    }));

    return res.json({ fleet });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch fleet roster.', details: err.message });
  }
});

router.post('/', (req, res) => {
  try {
    const body = req.body || {};
    const driverName = String(body.driverName || body.driver_name || '').trim();
    const vehicleType = String(body.vehicleType || body.vehicle_type || 'Van').trim();
    const plateNumber = String(body.plateNumber || body.plate_number || '').trim();
    const maxCapacityKg = Number(body.maxCapacityKg || body.max_capacity_kg || 500);
    const maxStops = Number(body.maxStops || body.max_stops || 25);
    const costPerKm = Number(body.costPerKm || body.cost_per_km || 12);
    const phone = String(body.phone || '').trim();
    const status = body.status === 'on_route' || body.status === 'maintenance' ? body.status : 'available';

    if (!driverName) {
      return res.status(400).json({ error: 'Driver name is required.' });
    }

    const insertStmt = db.prepare(`
      INSERT INTO fleet_drivers (
        driver_name, vehicle_type, plate_number, max_capacity_kg,
        max_stops, cost_per_km, phone, status
      ) VALUES (
        @driverName, @vehicleType, @plateNumber, @maxCapacityKg,
        @maxStops, @costPerKm, @phone, @status
      )
    `);

    const info = insertStmt.run({
      driverName,
      vehicleType,
      plateNumber,
      maxCapacityKg,
      maxStops,
      costPerKm,
      phone,
      status,
    });

    const created = db.prepare(`
      SELECT
        id, driver_name, vehicle_type, plate_number,
        max_capacity_kg, max_stops, cost_per_km, phone, status, created_at
      FROM fleet_drivers WHERE id = ?
    `).get(Number(info.lastInsertRowid));

    return res.status(201).json({
      member: {
        id: created.id,
        driverName: created.driver_name,
        vehicleType: created.vehicle_type,
        plateNumber: created.plate_number,
        maxCapacityKg: created.max_capacity_kg,
        maxStops: created.max_stops,
        costPerKm: created.cost_per_km,
        phone: created.phone,
        status: created.status,
        createdAt: created.created_at,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create fleet member.', details: err.message });
  }
});

router.post('/sync', (req, res) => {
  try {
    const { drivers } = req.body || {};
    if (!Array.isArray(drivers) || drivers.length === 0) {
      return res.status(400).json({ error: 'drivers must be a non-empty array.' });
    }

    const checkStmt = db.prepare(`
      SELECT id FROM fleet_drivers WHERE LOWER(driver_name) = LOWER(?) LIMIT 1
    `);

    const upsertStmt = db.prepare(`
      INSERT INTO fleet_drivers (
        driver_name, vehicle_type, plate_number, max_capacity_kg,
        max_stops, cost_per_km, phone, status
      ) VALUES (
        @driverName, @vehicleType, @plateNumber, @maxCapacityKg,
        @maxStops, @costPerKm, @phone, @status
      )
      ON CONFLICT(driver_name) DO UPDATE SET
        vehicle_type = excluded.vehicle_type,
        plate_number = excluded.plate_number,
        max_capacity_kg = excluded.max_capacity_kg,
        max_stops = excluded.max_stops,
        cost_per_km = excluded.cost_per_km,
        phone = excluded.phone,
        status = excluded.status
    `);

    const syncTransaction = db.transaction((drivers) => {
      let count = 0;
      for (const d of drivers) {
        const driverName = String(d?.driverName || d?.driver_name || d?.name || '').trim();
        if (!driverName) continue;

        upsertStmt.run({
          driverName,
          vehicleType: String(d?.vehicleType || d?.vehicle_type || 'Van').trim(),
          plateNumber: String(d?.plateNumber || d?.plate_number || '').trim(),
          maxCapacityKg: Number(d?.maxCapacityKg || d?.max_capacity_kg || 500),
          maxStops: Number(d?.maxStops || d?.max_stops || 25),
          costPerKm: Number(d?.costPerKm || d?.cost_per_km || 12),
          phone: String(d?.phone || '').trim(),
          status: VALID_STATUSES.includes(d?.status) ? d.status : 'available',
        });
        count++;
      }
      return count;
    });

    const syncedCount = syncTransaction(drivers);
    return res.json({ syncedCount });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to sync fleet roster.', details: err.message });
  }
});

router.patch('/:id/status', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid fleet member ID.' });
  }

  const status = String(req.body?.status || '');
  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({
      error: `Invalid status. Allowed values: ${VALID_STATUSES.join(', ')}`,
    });
  }

  try {
    const info = db.prepare('UPDATE fleet_drivers SET status = ? WHERE id = ?').run(status, id);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'Fleet member not found.' });
    }
    return res.json({ updated: true, id, status });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update fleet member status.', details: err.message });
  }
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid fleet member ID.' });
  }

  try {
    const info = db.prepare('DELETE FROM fleet_drivers WHERE id = ?').run(id);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'Fleet member not found.' });
    }
    return res.json({ deleted: true, id });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete fleet member.', details: err.message });
  }
});

export default router;