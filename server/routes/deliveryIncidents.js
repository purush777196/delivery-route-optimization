import { Router } from 'express';
import db from '../db.js';

const router = Router();

db.exec(`
  CREATE TABLE IF NOT EXISTS delivery_incidents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    incident_code TEXT NOT NULL UNIQUE,
    stop_label TEXT NOT NULL,
    customer_name TEXT DEFAULT '',
    driver_name TEXT DEFAULT '',
    category TEXT NOT NULL DEFAULT 'Failed Delivery',
    severity TEXT NOT NULL DEFAULT 'medium',
    status TEXT NOT NULL DEFAULT 'open',
    description TEXT DEFAULT '',
    resolution_note TEXT DEFAULT '',
    reported_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  
  CREATE INDEX IF NOT EXISTS idx_delivery_incidents_status ON delivery_incidents(status);
  CREATE INDEX IF NOT EXISTS idx_delivery_incidents_severity ON delivery_incidents(severity);
  CREATE INDEX IF NOT EXISTS idx_delivery_incidents_driver ON delivery_incidents(driver_name);
  CREATE INDEX IF NOT EXISTS idx_delivery_incidents_stop ON delivery_incidents(stop_label);
`);

const VALID_STATUSES = ['open', 'investigating', 'resolved'];
const VALID_SEVERITIES = ['low', 'medium', 'high'];
const VALID_CATEGORIES = ['Failed Delivery', 'SLA Delay', 'Damaged Parcel', 'Vehicle Issue', 'Customer Dispute'];

function generateIncidentCode() {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `INC-${timestamp}-${random}`;
}

router.get('/', (req, res) => {
  try {
    const { status, severity, q } = req.query;
    let sql = `
      SELECT
        id,
        incident_code,
        stop_label,
        customer_name,
        driver_name,
        category,
        severity,
        status,
        description,
        resolution_note,
        reported_at
      FROM delivery_incidents
    `;
    const params = [];
    const conditions = [];

    if (status && VALID_STATUSES.includes(status)) {
      conditions.push('status = ?');
      params.push(String(status));
    }
    if (severity && VALID_SEVERITIES.includes(severity)) {
      conditions.push('severity = ?');
      params.push(String(severity));
    }
    if (q) {
      conditions.push('(stop_label LIKE ? OR customer_name LIKE ? OR driver_name LIKE ? OR incident_code LIKE ? OR description LIKE ?)');
      const like = `%${String(q)}%`;
      params.push(like, like, like, like, like);
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }

    sql += ' ORDER BY reported_at DESC LIMIT 100';

    const rows = db.prepare(sql).all(...params);
    const incidents = rows.map((row) => ({
      id: row.id,
      incidentCode: row.incident_code,
      stopLabel: row.stop_label,
      customerName: row.customer_name,
      driverName: row.driver_name,
      category: row.category,
      severity: row.severity,
      status: row.status,
      description: row.description,
      resolutionNote: row.resolution_note,
      reportedAt: row.reported_at,
    }));

    const summary = incidents.reduce(
      (acc, inc) => ({
        openCount: acc.openCount + (inc.status === 'open' ? 1 : 0),
        investigatingCount: acc.investigatingCount + (inc.status === 'investigating' ? 1 : 0),
        resolvedCount: acc.resolvedCount + (inc.status === 'resolved' ? 1 : 0),
        highSeverityCount: acc.highSeverityCount + (inc.severity === 'high' ? 1 : 0),
      }),
      { openCount: 0, investigatingCount: 0, resolvedCount: 0, highSeverityCount: 0 }
    );

    return res.json({ incidents, summary });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch delivery incidents.', details: err.message });
  }
});

router.post('/', (req, res) => {
  try {
    const body = req.body || {};
    const stopLabel = String(body.stopLabel || body.stop_label || '').trim();
    const category = VALID_CATEGORIES.includes(body.category) ? body.category : 'Failed Delivery';

    if (!stopLabel) {
      return res.status(400).json({ error: 'Stop label is required.' });
    }

    const incidentCode = generateIncidentCode();
    const customerName = String(body.customerName || body.customer_name || '').trim();
    const driverName = String(body.driverName || body.driver_name || '').trim();
    const severity = VALID_SEVERITIES.includes(body.severity) ? body.severity : 'medium';
    const status = VALID_STATUSES.includes(body.status) ? body.status : 'open';
    const description = String(body.description || '').trim();
    const resolutionNote = String(body.resolutionNote || body.resolution_note || '').trim();

    const insertStmt = db.prepare(`
      INSERT INTO delivery_incidents (
        incident_code, stop_label, customer_name, driver_name,
        category, severity, status, description, resolution_note
      ) VALUES (
        @incidentCode, @stopLabel, @customerName, @driverName,
        @category, @severity, @status, @description, @resolutionNote
      )
    `);

    const info = insertStmt.run({
      incidentCode,
      stopLabel,
      customerName,
      driverName,
      category,
      severity,
      status,
      description,
      resolutionNote,
    });

    const created = db.prepare(`
      SELECT
        id, incident_code, stop_label, customer_name, driver_name,
        category, severity, status, description, resolution_note, reported_at
      FROM delivery_incidents WHERE id = ?
    `).get(Number(info.lastInsertRowid));

    return res.status(201).json({
      incident: {
        id: created.id,
        incidentCode: created.incident_code,
        stopLabel: created.stop_label,
        customerName: created.customer_name,
        driverName: created.driver_name,
        category: created.category,
        severity: created.severity,
        status: created.status,
        description: created.description,
        resolutionNote: created.resolution_note,
        reportedAt: created.reported_at,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create delivery incident.', details: err.message });
  }
});

router.post('/import-failed-pods', (req, res) => {
  try {
    const { entries } = req.body || {};
    if (!Array.isArray(entries) || entries.length === 0) {
      return res.status(400).json({ error: 'entries must be a non-empty array.' });
    }

    const checkStmt = db.prepare(`
      SELECT id FROM delivery_incidents WHERE stop_label = ? AND status IN ('open', 'investigating') LIMIT 1
    `);

    const insertStmt = db.prepare(`
      INSERT INTO delivery_incidents (
        incident_code, stop_label, customer_name, driver_name,
        category, severity, status, description, resolution_note
      ) VALUES (
        @incidentCode, @stopLabel, @customerName, @driverName,
        @category, @severity, @status, @description, @resolutionNote
      )
    `);

    const importTransaction = db.transaction((entries) => {
      let count = 0;
      for (const e of entries) {
        const stopLabel = String(e?.stopLabel || e?.stop_label || '').trim();
        if (!stopLabel) continue;

        const existing = checkStmt.get(stopLabel);
        if (existing) continue;

        const incidentCode = generateIncidentCode();
        const customerName = String(e?.customerName || e?.customer_name || '').trim();
        const driverName = String(e?.driverName || e?.driver_name || '').trim();
        const failureReason = String(e?.failureReason || e?.failure_reason || '').trim();

        insertStmt.run({
          incidentCode,
          stopLabel,
          customerName,
          driverName,
          category: 'Failed Delivery',
          severity: 'medium',
          status: 'open',
          description: failureReason || 'Imported from failed POD',
          resolutionNote: '',
        });
        count++;
      }
      return count;
    });

    const importedCount = importTransaction(entries);
    return res.status(201).json({ importedCount });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to import failed POD incidents.', details: err.message });
  }
});

router.patch('/:id/status', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid incident ID.' });
  }

  const status = String(req.body?.status || '');
  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({
      error: `Invalid status. Allowed values: ${VALID_STATUSES.join(', ')}`,
    });
  }

  const resolutionNote = String(req.body?.resolutionNote || req.body?.resolution_note || '').trim();

  try {
    const info = db.prepare('UPDATE delivery_incidents SET status = ?, resolution_note = ? WHERE id = ?').run(status, resolutionNote, id);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'Incident not found.' });
    }
    return res.json({ updated: true, id, status });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update incident status.', details: err.message });
  }
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid incident ID.' });
  }

  try {
    const info = db.prepare('DELETE FROM delivery_incidents WHERE id = ?').run(id);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'Incident not found.' });
    }
    return res.json({ deleted: true, id });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete incident.', details: err.message });
  }
});

export default router;