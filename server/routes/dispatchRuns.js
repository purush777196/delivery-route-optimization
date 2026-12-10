import { Router } from 'express';
import db from '../db.js';

const router = Router();

db.exec(`
  CREATE TABLE IF NOT EXISTS dispatch_runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    notes TEXT DEFAULT '',
    driver_count INTEGER NOT NULL DEFAULT 1,
    total_stops INTEGER NOT NULL DEFAULT 0,
    total_distance_km REAL NOT NULL DEFAULT 0,
    depot_json TEXT,
    routes_json TEXT NOT NULL,
    drivers_json TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

function computeMetrics(driverRoutes) {
  if (!Array.isArray(driverRoutes) || driverRoutes.length === 0) {
    return { driverCount: 0, totalStops: 0, totalDistanceKm: 0 };
  }
  let totalStops = 0;
  let totalDistanceKm = 0;
  driverRoutes.forEach((route) => {
    if (!route?.stops) return;
    route.stops.forEach((stop) => {
      if (!stop.isDepot) totalStops++;
    });
    if (route.totalDistanceKm) totalDistanceKm += Number(route.totalDistanceKm);
  });
  return {
    driverCount: driverRoutes.length,
    totalStops,
    totalDistanceKm: Math.round(totalDistanceKm * 100) / 100,
  };
}

router.get('/', (_req, res) => {
  try {
    const rows = db.prepare(`
      SELECT
        id,
        title,
        notes,
        driver_count,
        total_stops,
        total_distance_km,
        created_at
      FROM dispatch_runs
      ORDER BY created_at DESC
      LIMIT 50
    `).all();

    const runs = rows.map((row) => ({
      id: row.id,
      title: row.title,
      notes: row.notes,
      driverCount: row.driver_count,
      totalStops: row.total_stops,
      totalDistanceKm: row.total_distance_km,
      createdAt: row.created_at,
    }));

    return res.json({ runs });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to list dispatch runs.', details: err.message });
  }
});

router.get('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid run ID.' });
  }

  try {
    const row = db.prepare(`
      SELECT
        id,
        title,
        notes,
        driver_count,
        total_stops,
        total_distance_km,
        depot_json,
        routes_json,
        drivers_json,
        created_at
      FROM dispatch_runs
      WHERE id = ?
    `).get(id);

    if (!row) {
      return res.status(404).json({ error: 'Dispatch run not found.' });
    }

    let depot = null;
    let driverRoutes = [];
    let drivers = [];

    try {
      depot = row.depot_json ? JSON.parse(row.depot_json) : null;
    } catch {
      depot = null;
    }
    try {
      driverRoutes = row.routes_json ? JSON.parse(row.routes_json) : [];
    } catch {
      driverRoutes = [];
    }
    try {
      drivers = row.drivers_json ? JSON.parse(row.drivers_json) : [];
    } catch {
      drivers = [];
    }

    return res.json({
      run: {
        id: row.id,
        title: row.title,
        notes: row.notes,
        driverCount: row.driver_count,
        totalStops: row.total_stops,
        totalDistanceKm: row.total_distance_km,
        depot,
        driverRoutes,
        drivers,
        createdAt: row.created_at,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load dispatch run.', details: err.message });
  }
});

router.post('/', (req, res) => {
  try {
    const body = req.body || {};
    const title = String(body.title || '').trim();
    const notes = String(body.notes || '').trim();
    const driverRoutes = Array.isArray(body.driverRoutes) ? body.driverRoutes : [];
    const depot = body.depot || null;
    const drivers = Array.isArray(body.drivers) ? body.drivers : [];

    if (!title) {
      return res.status(400).json({ error: 'Title is required.' });
    }
    if (driverRoutes.length === 0) {
      return res.status(400).json({ error: 'At least one driver route is required.' });
    }

    const { driverCount, totalStops, totalDistanceKm } = computeMetrics(driverRoutes);

    const insertStmt = db.prepare(`
      INSERT INTO dispatch_runs (
        title,
        notes,
        driver_count,
        total_stops,
        total_distance_km,
        depot_json,
        routes_json,
        drivers_json
      ) VALUES (
        @title,
        @notes,
        @driverCount,
        @totalStops,
        @totalDistanceKm,
        @depotJson,
        @routesJson,
        @driversJson
      )
    `);

    const info = insertStmt.run({
      title,
      notes,
      driverCount,
      totalStops,
      totalDistanceKm,
      depotJson: JSON.stringify(depot),
      routesJson: JSON.stringify(driverRoutes),
      driversJson: JSON.stringify(drivers),
    });

    const runId = Number(info.lastInsertRowid);
    const created = db.prepare(`
      SELECT id, title, notes, driver_count, total_stops, total_distance_km, created_at
      FROM dispatch_runs WHERE id = ?
    `).get(runId);

    return res.status(201).json({
      run: {
        id: created.id,
        title: created.title,
        notes: created.notes,
        driverCount: created.driver_count,
        totalStops: created.total_stops,
        totalDistanceKm: created.total_distance_km,
        createdAt: created.created_at,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to save dispatch run.', details: err.message });
  }
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid run ID.' });
  }

  try {
    const info = db.prepare('DELETE FROM dispatch_runs WHERE id = ?').run(id);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'Dispatch run not found.' });
    }
    return res.json({ deleted: true, id });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete dispatch run.', details: err.message });
  }
});

export default router;