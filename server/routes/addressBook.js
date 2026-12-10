import { Router } from 'express';
import db from '../db.js';

const router = Router();

db.exec(`
  CREATE TABLE IF NOT EXISTS saved_locations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    address TEXT DEFAULT '',
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    category TEXT NOT NULL DEFAULT 'stop',
    default_weight_kg REAL DEFAULT 0,
    contact_name TEXT DEFAULT '',
    contact_phone TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  
  CREATE INDEX IF NOT EXISTS idx_saved_locations_category ON saved_locations(category);
  CREATE INDEX IF NOT EXISTS idx_saved_locations_name ON saved_locations(name);
`);

function roundCoord(val) {
  return Math.round(Number(val) * 10000) / 10000;
}

router.get('/', (req, res) => {
  try {
    const { category, q } = req.query;
    let sql = `
      SELECT
        id,
        name,
        address,
        lat,
        lng,
        category,
        default_weight_kg,
        contact_name,
        contact_phone,
        notes,
        created_at
      FROM saved_locations
    `;
    const params = [];
    const conditions = [];

    if (category && (category === 'depot' || category === 'stop')) {
      conditions.push('category = ?');
      params.push(String(category));
    }
    if (q) {
      conditions.push('(name LIKE ? OR address LIKE ? OR contact_name LIKE ?)');
      const like = `%${String(q)}%`;
      params.push(like, like, like);
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }

    sql += ' ORDER BY category ASC, name ASC';

    const rows = db.prepare(sql).all(...params);
    const locations = rows.map((row) => ({
      id: row.id,
      name: row.name,
      address: row.address,
      lat: row.lat,
      lng: row.lng,
      category: row.category,
      defaultWeightKg: row.default_weight_kg,
      contactName: row.contact_name,
      contactPhone: row.contact_phone,
      notes: row.notes,
      createdAt: row.created_at,
    }));

    return res.json({ locations });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch saved locations.', details: err.message });
  }
});

router.post('/', (req, res) => {
  try {
    const body = req.body || {};
    const name = String(body.name || '').trim();
    const address = String(body.address || '').trim();
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    const category = body.category === 'depot' ? 'depot' : 'stop';
    const defaultWeightKg = Number(body.defaultWeightKg || body.default_weight_kg || 0);
    const contactName = String(body.contactName || body.contact_name || '').trim();
    const contactPhone = String(body.contactPhone || body.contact_phone || '').trim();
    const notes = String(body.notes || '').trim();

    if (!name) {
      return res.status(400).json({ error: 'Name is required.' });
    }
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      return res.status(400).json({ error: 'Valid latitude is required.' });
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      return res.status(400).json({ error: 'Valid longitude is required.' });
    }

    const insertStmt = db.prepare(`
      INSERT INTO saved_locations (
        name, address, lat, lng, category, default_weight_kg,
        contact_name, contact_phone, notes
      ) VALUES (
        @name, @address, @lat, @lng, @category, @defaultWeightKg,
        @contactName, @contactPhone, @notes
      )
    `);

    const info = insertStmt.run({
      name,
      address,
      lat,
      lng,
      category,
      defaultWeightKg,
      contactName,
      contactPhone,
      notes,
    });

    const created = db.prepare(`
      SELECT
        id, name, address, lat, lng, category,
        default_weight_kg, contact_name, contact_phone, notes, created_at
      FROM saved_locations WHERE id = ?
    `).get(Number(info.lastInsertRowid));

    return res.status(201).json({
      location: {
        id: created.id,
        name: created.name,
        address: created.address,
        lat: created.lat,
        lng: created.lng,
        category: created.category,
        defaultWeightKg: created.default_weight_kg,
        contactName: created.contact_name,
        contactPhone: created.contact_phone,
        notes: created.notes,
        createdAt: created.created_at,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create saved location.', details: err.message });
  }
});

router.post('/bulk', (req, res) => {
  try {
    const { locations } = req.body || {};
    if (!Array.isArray(locations) || locations.length === 0) {
      return res.status(400).json({ error: 'locations must be a non-empty array.' });
    }

    const checkStmt = db.prepare(`
      SELECT 1 FROM saved_locations
      WHERE LOWER(name) = LOWER(?) AND ROUND(lat * 10000) = ROUND(? * 10000) AND ROUND(lng * 10000) = ROUND(? * 10000)
      LIMIT 1
    `);

    const insertStmt = db.prepare(`
      INSERT INTO saved_locations (
        name, address, lat, lng, category, default_weight_kg,
        contact_name, contact_phone, notes
      ) VALUES (
        @name, @address, @lat, @lng, @category, @defaultWeightKg,
        @contactName, @contactPhone, @notes
      )
    `);

    const bulkTransaction = db.transaction((locations) => {
      let count = 0;
      for (const loc of locations) {
        const name = String(loc?.name || '').trim();
        const lat = Number(loc?.lat);
        const lng = Number(loc?.lng);
        if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;

        const existing = checkStmt.get(name, lat, lng);
        if (existing) continue;

        insertStmt.run({
          name,
          address: String(loc?.address || '').trim(),
          lat,
          lng,
          category: loc?.category === 'depot' ? 'depot' : 'stop',
          defaultWeightKg: Number(loc?.defaultWeightKg || loc?.default_weight_kg || 0),
          contactName: String(loc?.contactName || loc?.contact_name || '').trim(),
          contactPhone: String(loc?.contactPhone || loc?.contact_phone || '').trim(),
          notes: String(loc?.notes || '').trim(),
        });
        count++;
      }
      return count;
    });

    const importedCount = bulkTransaction(locations);
    return res.json({ importedCount });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to bulk import locations.', details: err.message });
  }
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid location ID.' });
  }

  try {
    const info = db.prepare('DELETE FROM saved_locations WHERE id = ?').run(id);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'Location not found.' });
    }
    return res.json({ deleted: true, id });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete location.', details: err.message });
  }
});

export default router;