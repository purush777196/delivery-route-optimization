import { Router } from 'express';
import db from '../db.js';

const router = Router();

db.exec(`
  CREATE TABLE IF NOT EXISTS pod_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    stop_id TEXT NOT NULL UNIQUE,
    stop_label TEXT NOT NULL,
    driver_name TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    recipient_name TEXT DEFAULT '',
    pod_note TEXT DEFAULT '',
    failure_reason TEXT DEFAULT '',
    logged_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

router.get('/', (req, res) => {
  try {
    const { status, q } = req.query;
    let sql = `
      SELECT
        id,
        stop_id,
        stop_label,
        driver_name,
        status,
        recipient_name,
        pod_note,
        failure_reason,
        logged_at
      FROM pod_logs
    `;
    const params = [];
    const conditions = [];

    if (status && status !== 'all') {
      conditions.push('status = ?');
      params.push(String(status));
    }
    if (q) {
      conditions.push('(stop_label LIKE ? OR driver_name LIKE ? OR recipient_name LIKE ?)');
      const like = `%${String(q)}%`;
      params.push(like, like, like);
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }

    sql += ' ORDER BY logged_at DESC LIMIT 100';

    const rows = db.prepare(sql).all(...params);
    const logs = rows.map((row) => ({
      id: row.id,
      stopId: row.stop_id,
      stopLabel: row.stop_label,
      driverName: row.driver_name,
      status: row.status,
      recipientName: row.recipient_name,
      podNote: row.pod_note,
      failureReason: row.failure_reason,
      loggedAt: row.logged_at,
    }));

    return res.json({ logs });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch POD logs.', details: err.message });
  }
});

router.post('/sync', (req, res) => {
  try {
    const { entries } = req.body || {};
    if (!Array.isArray(entries) || entries.length === 0) {
      return res.status(400).json({ error: 'entries must be a non-empty array.' });
    }

    const upsertStmt = db.prepare(`
      INSERT INTO pod_logs (
        stop_id,
        stop_label,
        driver_name,
        status,
        recipient_name,
        pod_note,
        failure_reason,
        logged_at
      ) VALUES (
        @stopId,
        @stopLabel,
        @driverName,
        @status,
        @recipientName,
        @podNote,
        @failureReason,
        @loggedAt
      )
      ON CONFLICT(stop_id) DO UPDATE SET
        stop_label = excluded.stop_label,
        driver_name = excluded.driver_name,
        status = excluded.status,
        recipient_name = excluded.recipient_name,
        pod_note = excluded.pod_note,
        failure_reason = excluded.failure_reason,
        logged_at = excluded.logged_at
    `);

    const syncTransaction = db.transaction((entries) => {
      let count = 0;
      for (const entry of entries) {
        const stopId = String(entry?.stopId ?? '');
        if (!stopId) continue;
        upsertStmt.run({
          stopId,
          stopLabel: String(entry?.stopLabel ?? ''),
          driverName: String(entry?.driverName ?? ''),
          status: String(entry?.status ?? 'pending'),
          recipientName: String(entry?.recipientName ?? ''),
          podNote: String(entry?.podNote ?? ''),
          failureReason: String(entry?.failureReason ?? ''),
          loggedAt: entry?.loggedAt ? String(entry.loggedAt) : new Date().toISOString(),
        });
        count++;
      }
      return count;
    });

    const syncedCount = syncTransaction(entries);
    return res.json({ syncedCount });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to sync POD logs.', details: err.message });
  }
});

router.delete('/', (req, res) => {
  try {
    db.prepare('DELETE FROM pod_logs').run();
    return res.json({ cleared: true });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to clear POD logs.', details: err.message });
  }
});

export default router;