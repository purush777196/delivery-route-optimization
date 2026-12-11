import { Router } from 'express';
import db from '../db.js';

const router = Router();

db.exec(`
  CREATE TABLE IF NOT EXISTS service_zones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    zone_name TEXT NOT NULL,
    zone_code TEXT NOT NULL UNIQUE,
    center_lat REAL NOT NULL,
    center_lng REAL NOT NULL,
    radius_km REAL NOT NULL DEFAULT 5,
    assigned_driver TEXT DEFAULT '',
    service_tier TEXT NOT NULL DEFAULT 'Standard',
    is_active INTEGER NOT NULL DEFAULT 1,
    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  
  CREATE INDEX IF NOT EXISTS idx_service_zones_active ON service_zones(is_active);
  CREATE INDEX IF NOT EXISTS idx_service_zones_tier ON service_zones(service_tier);
  CREATE INDEX IF NOT EXISTS idx_service_zones_name ON service_zones(zone_name);
`);

function generateZoneCode(providedCode) {
  if (providedCode && String(providedCode).trim()) {
    return String(providedCode).trim().toUpperCase();
  }
  const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `ZN-${suffix}`;
}

function validateTier(tier) {
  const validTiers = ['Standard', 'Express', 'Restricted'];
  return validTiers.includes(tier) ? tier : 'Standard';
}

router.get('/', (req, res) => {
  try {
    const { serviceTier, q } = req.query;
    let sql = `
      SELECT
        id,
        zone_name,
        zone_code,
        center_lat,
        center_lng,
        radius_km,
        assigned_driver,
        service_tier,
        is_active,
        notes,
        created_at
      FROM service_zones
    `;
    const params = [];
    const conditions = [];

    if (serviceTier) {
      const tier = validateTier(String(serviceTier));
      conditions.push('service_tier = ?');
      params.push(tier);
    }
    if (q) {
      const like = `%${String(q)}%`;
      conditions.push('(zone_name LIKE ? OR zone_code LIKE ? OR assigned_driver LIKE ? OR notes LIKE ?)');
      params.push(like, like, like, like);
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }

    sql += ' ORDER BY is_active DESC, zone_name ASC';

    const rows = db.prepare(sql).all(...params);

    const zones = rows.map((row) => ({
      id: row.id,
      zoneName: row.zone_name,
      zoneCode: row.zone_code,
      centerLat: row.center_lat,
      centerLng: row.center_lng,
      radiusKm: row.radius_km,
      assignedDriver: row.assigned_driver,
      serviceTier: row.service_tier,
      isActive: Boolean(row.is_active),
      notes: row.notes,
      createdAt: row.created_at,
    }));

    const totalZones = zones.length;
    const activeZones = zones.filter((z) => z.isActive).length;
    const avgRadiusKm = totalZones > 0
      ? Math.round((zones.reduce((sum, z) => sum + (z.radiusKm || 0), 0) / totalZones) * 100) / 100
      : 0;

    return res.json({
      zones,
      summary: {
        totalZones,
        activeZones,
        avgRadiusKm,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch service zones.', details: err.message });
  }
});

router.post('/', (req, res) => {
  try {
    const body = req.body || {};
    const zoneName = String(body.zoneName || body.zone_name || '').trim();
    const zoneCode = String(body.zoneCode || body.zone_code || '').trim();
    const centerLat = Number(body.centerLat ?? body.center_lat);
    const centerLng = Number(body.centerLng ?? body.center_lng);
    const radiusKm = Number(body.radiusKm ?? body.radius_km ?? 5);
    const assignedDriver = String(body.assignedDriver ?? body.assigned_driver ?? '').trim();
    const serviceTier = validateTier(body.serviceTier ?? body.service_tier);
    const notes = String(body.notes ?? '').trim();

    if (!zoneName) {
      return res.status(400).json({ error: 'Zone name is required.' });
    }
    if (!Number.isFinite(centerLat) || centerLat < -90 || centerLat > 90) {
      return res.status(400).json({ error: 'Valid latitude is required.' });
    }
    if (!Number.isFinite(centerLng) || centerLng < -180 || centerLng > 180) {
      return res.status(400).json({ error: 'Valid longitude is required.' });
    }
    if (!Number.isFinite(radiusKm) || radiusKm <= 0) {
      return res.status(400).json({ error: 'Valid radius (km) is required.' });
    }

    const finalZoneCode = generateZoneCode(zoneCode);

    const insertStmt = db.prepare(`
      INSERT INTO service_zones (
        zone_name, zone_code, center_lat, center_lng, radius_km,
        assigned_driver, service_tier, notes
      ) VALUES (
        @zoneName, @zoneCode, @centerLat, @centerLng, @radiusKm,
        @assignedDriver, @serviceTier, @notes
      )
    `);

    const info = insertStmt.run({
      zoneName,
      zoneCode: finalZoneCode,
      centerLat,
      centerLng,
      radiusKm,
      assignedDriver,
      serviceTier,
      notes,
    });

    const created = db.prepare(`
      SELECT
        id, zone_name, zone_code, center_lat, center_lng, radius_km,
        assigned_driver, service_tier, is_active, notes, created_at
      FROM service_zones WHERE id = ?
    `).get(Number(info.lastInsertRowid));

    return res.status(201).json({
      zone: {
        id: created.id,
        zoneName: created.zone_name,
        zoneCode: created.zone_code,
        centerLat: created.center_lat,
        centerLng: created.center_lng,
        radiusKm: created.radius_km,
        assignedDriver: created.assigned_driver,
        serviceTier: created.service_tier,
        isActive: Boolean(created.is_active),
        notes: created.notes,
        createdAt: created.created_at,
      },
    });
  } catch (err) {
    if (err.message?.includes('UNIQUE constraint failed')) {
      return res.status(409).json({ error: 'Zone code already exists.', details: err.message });
    }
    return res.status(500).json({ error: 'Failed to create service zone.', details: err.message });
  }
});

router.post('/extract-from-routes', (req, res) => {
  try {
    const { territories } = req.body || {};
    if (!Array.isArray(territories) || territories.length === 0) {
      return res.status(400).json({ error: 'territories must be a non-empty array.' });
    }

    const checkStmt = db.prepare(`
      SELECT 1 FROM service_zones WHERE LOWER(zone_name) = LOWER(?) LIMIT 1
    `);

    const insertStmt = db.prepare(`
      INSERT INTO service_zones (
        zone_name, zone_code, center_lat, center_lng, radius_km,
        assigned_driver, service_tier, notes
      ) VALUES (
        @zoneName, @zoneCode, @centerLat, @centerLng, @radiusKm,
        @assignedDriver, @serviceTier, @notes
      )
    `);

    const bulkTransaction = db.transaction((territories) => {
      let count = 0;
      for (const t of territories) {
        const zoneName = String(t?.zoneName || t?.zone_name || '').trim();
        const centerLat = Number(t?.centerLat ?? t?.center_lat);
        const centerLng = Number(t?.centerLng ?? t?.center_lng);
        const radiusKm = Number(t?.radiusKm ?? t?.radius_km ?? 5);
        const assignedDriver = String(t?.assignedDriver ?? t?.assigned_driver ?? '').trim();
        const notes = String(t?.notes ?? '').trim();
        const serviceTier = validateTier(t?.serviceTier ?? t?.service_tier);

        if (!zoneName || !Number.isFinite(centerLat) || !Number.isFinite(centerLng)) continue;

        const existing = checkStmt.get(zoneName);
        if (existing) continue;

        const zoneCode = generateZoneCode();
        insertStmt.run({
          zoneName,
          zoneCode,
          centerLat,
          centerLng,
          radiusKm,
          assignedDriver,
          serviceTier,
          notes,
        });
        count++;
      }
      return count;
    });

    const createdCount = bulkTransaction(territories);
    return res.status(201).json({ createdCount });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to extract route territories.', details: err.message });
  }
});

router.patch('/:id/toggle', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid zone ID.' });
  }

  try {
    const row = db.prepare('SELECT is_active FROM service_zones WHERE id = ?').get(id);
    if (!row) {
      return res.status(404).json({ error: 'Service zone not found.' });
    }

    const newActive = row.is_active === 1 ? 0 : 1;
    const info = db.prepare('UPDATE service_zones SET is_active = ? WHERE id = ?').run(newActive, id);

    return res.json({ updated: true, id, isActive: Boolean(newActive) });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to toggle service zone.', details: err.message });
  }
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid zone ID.' });
  }

  try {
    const info = db.prepare('DELETE FROM service_zones WHERE id = ?').run(id);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'Service zone not found.' });
    }
    return res.json({ deleted: true, id });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete service zone.', details: err.message });
  }
});

export default router;