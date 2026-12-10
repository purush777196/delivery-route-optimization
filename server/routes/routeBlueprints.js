import { Router } from 'express';
import db from '../db.js';

const router = Router();

db.exec(`
  CREATE TABLE IF NOT EXISTS route_blueprints (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    schedule_tag TEXT NOT NULL DEFAULT 'Daily',
    driver_count INTEGER NOT NULL DEFAULT 1,
    stop_count INTEGER NOT NULL DEFAULT 0,
    total_weight_kg REAL NOT NULL DEFAULT 0,
    depot_json TEXT,
    stops_json TEXT NOT NULL,
    notes TEXT DEFAULT '',
    last_used_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  
  CREATE INDEX IF NOT EXISTS idx_route_blueprints_schedule ON route_blueprints(schedule_tag);
  CREATE INDEX IF NOT EXISTS idx_route_blueprints_name ON route_blueprints(name);
`);

function computeStopMetrics(stops) {
  if (!Array.isArray(stops) || stops.length === 0) {
    return { stopCount: 0, totalWeightKg: 0 };
  }
  let stopCount = 0;
  let totalWeightKg = 0;
  stops.forEach((stop) => {
    if (!stop.isDepot) {
      stopCount++;
      totalWeightKg += Number(stop.weightKg || 0);
    }
  });
  return { stopCount, totalWeightKg: Math.round(totalWeightKg * 100) / 100 };
}

router.get('/', (req, res) => {
  try {
    const { scheduleTag, q } = req.query;
    let sql = `
      SELECT
        id,
        name,
        schedule_tag,
        driver_count,
        stop_count,
        total_weight_kg,
        notes,
        last_used_at,
        created_at
      FROM route_blueprints
    `;
    const params = [];
    const conditions = [];

    if (scheduleTag) {
      conditions.push('schedule_tag = ?');
      params.push(String(scheduleTag));
    }
    if (q) {
      conditions.push('(name LIKE ? OR notes LIKE ?)');
      const like = `%${String(q)}%`;
      params.push(like, like);
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }

    sql += ' ORDER BY created_at DESC LIMIT 100';

    const rows = db.prepare(sql).all(...params);
    const blueprints = rows.map((row) => ({
      id: row.id,
      name: row.name,
      scheduleTag: row.schedule_tag,
      driverCount: row.driver_count,
      stopCount: row.stop_count,
      totalWeightKg: row.total_weight_kg,
      notes: row.notes,
      lastUsedAt: row.last_used_at,
      createdAt: row.created_at,
    }));

    return res.json({ blueprints });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to list route blueprints.', details: err.message });
  }
});

router.get('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid blueprint ID.' });
  }

  try {
    const row = db.prepare(`
      SELECT
        id,
        name,
        schedule_tag,
        driver_count,
        stop_count,
        total_weight_kg,
        depot_json,
        stops_json,
        notes,
        last_used_at,
        created_at
      FROM route_blueprints
      WHERE id = ?
    `).get(id);

    if (!row) {
      return res.status(404).json({ error: 'Route blueprint not found.' });
    }

    let depot = null;
    let stops = [];

    try {
      depot = row.depot_json ? JSON.parse(row.depot_json) : null;
    } catch {
      depot = null;
    }
    try {
      stops = row.stops_json ? JSON.parse(row.stops_json) : [];
    } catch {
      stops = [];
    }

    return res.json({
      blueprint: {
        id: row.id,
        name: row.name,
        scheduleTag: row.schedule_tag,
        driverCount: row.driver_count,
        stopCount: row.stop_count,
        totalWeightKg: row.total_weight_kg,
        depot,
        stops,
        notes: row.notes,
        lastUsedAt: row.last_used_at,
        createdAt: row.created_at,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load route blueprint.', details: err.message });
  }
});

router.post('/', (req, res) => {
  try {
    const body = req.body || {};
    const name = String(body.name || '').trim();
    const scheduleTag = String(body.scheduleTag || body.schedule_tag || 'Daily').trim();
    const driverCount = Number(body.driverCount || body.driver_count || 1);
    const stops = Array.isArray(body.stops) ? body.stops : [];
    const depot = body.depot || null;
    const notes = String(body.notes || '').trim();

    if (!name) {
      return res.status(400).json({ error: 'Template name is required.' });
    }
    if (stops.length === 0) {
      return res.status(400).json({ error: 'At least one stop is required.' });
    }

    const { stopCount, totalWeightKg } = computeStopMetrics(stops);

    const insertStmt = db.prepare(`
      INSERT INTO route_blueprints (
        name,
        schedule_tag,
        driver_count,
        stop_count,
        total_weight_kg,
        depot_json,
        stops_json,
        notes
      ) VALUES (
        @name,
        @scheduleTag,
        @driverCount,
        @stopCount,
        @totalWeightKg,
        @depotJson,
        @stopsJson,
        @notes
      )
    `);

    const info = insertStmt.run({
      name,
      scheduleTag,
      driverCount,
      stopCount,
      totalWeightKg,
      depotJson: JSON.stringify(depot),
      stopsJson: JSON.stringify(stops),
      notes,
    });

    const blueprintId = Number(info.lastInsertRowid);
    const created = db.prepare(`
      SELECT id, name, schedule_tag, driver_count, stop_count, total_weight_kg, notes, last_used_at, created_at
      FROM route_blueprints WHERE id = ?
    `).get(blueprintId);

    return res.status(201).json({
      blueprint: {
        id: created.id,
        name: created.name,
        scheduleTag: created.schedule_tag,
        driverCount: created.driver_count,
        stopCount: created.stop_count,
        totalWeightKg: created.total_weight_kg,
        notes: created.notes,
        lastUsedAt: created.last_used_at,
        createdAt: created.created_at,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create route blueprint.', details: err.message });
  }
});

router.patch('/:id/used', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid blueprint ID.' });
  }

  try {
    const info = db.prepare('UPDATE route_blueprints SET last_used_at = datetime(\'now\') WHERE id = ?').run(id);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'Route blueprint not found.' });
    }
    return res.json({ updated: true, id });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update last used timestamp.', details: err.message });
  }
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid blueprint ID.' });
  }

  try {
    const info = db.prepare('DELETE FROM route_blueprints WHERE id = ?').run(id);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'Route blueprint not found.' });
    }
    return res.json({ deleted: true, id });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete route blueprint.', details: err.message });
  }
});

export default router;