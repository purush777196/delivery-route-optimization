import { Router } from 'express';
import db from '../db.js';

const router = Router();

db.exec(`
  CREATE TABLE IF NOT EXISTS customer_feedback (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    stop_label TEXT NOT NULL,
    customer_name TEXT DEFAULT '',
    driver_name TEXT DEFAULT '',
    rating INTEGER NOT NULL DEFAULT 5,
    on_time_flag INTEGER NOT NULL DEFAULT 1,
    tags TEXT DEFAULT '',
    comment TEXT DEFAULT '',
    recorded_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  
  CREATE INDEX IF NOT EXISTS idx_customer_feedback_rating ON customer_feedback(rating);
  CREATE INDEX IF NOT EXISTS idx_customer_feedback_recorded_at ON customer_feedback(recorded_at);
  CREATE INDEX IF NOT EXISTS idx_customer_feedback_stop_label ON customer_feedback(stop_label);
`);

router.get('/', (req, res) => {
  try {
    const { minRating, maxRating, q } = req.query;
    let sql = `
      SELECT
        id,
        stop_label,
        customer_name,
        driver_name,
        rating,
        on_time_flag,
        tags,
        comment,
        recorded_at
      FROM customer_feedback
    `;
    const params = [];
    const conditions = [];

    if (minRating !== undefined) {
      const min = Number(minRating);
      if (Number.isInteger(min) && min >= 1 && min <= 5) {
        conditions.push('rating >= ?');
        params.push(min);
      }
    }
    if (maxRating !== undefined) {
      const max = Number(maxRating);
      if (Number.isInteger(max) && max >= 1 && max <= 5) {
        conditions.push('rating <= ?');
        params.push(max);
      }
    }
    if (q) {
      const like = `%${String(q).trim()}%`;
      conditions.push('(stop_label LIKE ? OR customer_name LIKE ? OR driver_name LIKE ? OR comment LIKE ? OR tags LIKE ?)');
      params.push(like, like, like, like, like);
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }

    sql += ' ORDER BY recorded_at DESC LIMIT 100';

    const rows = db.prepare(sql).all(...params);
    const feedback = rows.map((row) => ({
      id: row.id,
      stopLabel: row.stop_label,
      customerName: row.customer_name,
      driverName: row.driver_name,
      rating: row.rating,
      onTimeFlag: row.on_time_flag === 1,
      tags: row.tags ? row.tags.split(',').filter(Boolean) : [],
      comment: row.comment,
      recordedAt: row.recorded_at,
    }));

    const totalCount = feedback.length;
    const avgRating = totalCount > 0
      ? Number((feedback.reduce((sum, f) => sum + f.rating, 0) / totalCount).toFixed(2))
      : 0;
    const fiveStarPct = totalCount > 0
      ? Number(((feedback.filter((f) => f.rating === 5).length / totalCount) * 100).toFixed(1))
      : 0;
    const onTimePct = totalCount > 0
      ? Number(((feedback.filter((f) => f.onTimeFlag).length / totalCount) * 100).toFixed(1))
      : 0;

    return res.json({
      feedback,
      summary: {
        totalCount,
        avgRating,
        fiveStarPct,
        onTimePct,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch customer feedback.', details: err.message });
  }
});

router.post('/', (req, res) => {
  try {
    const { stopLabel, customerName, driverName, rating, onTimeFlag, tags, comment } = req.body || {};

    if (!stopLabel || !String(stopLabel).trim()) {
      return res.status(400).json({ error: 'stopLabel is required and must be a non-empty string.' });
    }
    const ratingNum = Number(rating);
    if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      return res.status(400).json({ error: 'rating is required and must be an integer between 1 and 5.' });
    }

    const insertStmt = db.prepare(`
      INSERT INTO customer_feedback (stop_label, customer_name, driver_name, rating, on_time_flag, tags, comment)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const info = insertStmt.run(
      String(stopLabel).trim(),
      String(customerName || '').trim(),
      String(driverName || '').trim(),
      ratingNum,
      onTimeFlag === true || onTimeFlag === 1 ? 1 : 0,
      String(tags || '').trim(),
      String(comment || '').trim()
    );

    const created = db.prepare('SELECT * FROM customer_feedback WHERE id = ?').get(info.lastInsertRowid);
    const entry = {
      id: created.id,
      stopLabel: created.stop_label,
      customerName: created.customer_name,
      driverName: created.driver_name,
      rating: created.rating,
      onTimeFlag: created.on_time_flag === 1,
      tags: created.tags ? created.tags.split(',').filter(Boolean) : [],
      comment: created.comment,
      recordedAt: created.recorded_at,
    };

    return res.status(201).json({ entry });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create customer feedback.', details: err.message });
  }
});

router.post('/seed-from-delivered', (req, res) => {
  try {
    const { entries } = req.body || {};
    if (!Array.isArray(entries) || entries.length === 0) {
      return res.status(400).json({ error: 'entries must be a non-empty array.' });
    }

    const todayStr = new Date().toISOString().split('T')[0];

    const checkStmt = db.prepare(`
      SELECT stop_label FROM customer_feedback
      WHERE stop_label = ? AND date(recorded_at) = ?
    `);

    const insertStmt = db.prepare(`
      INSERT INTO customer_feedback (stop_label, customer_name, driver_name, rating, on_time_flag, tags, comment)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const seedTransaction = db.transaction((entries) => {
      let count = 0;
      for (const e of entries) {
        const stopLabel = String(e?.stopLabel || e?.stop_label || '').trim();
        if (!stopLabel) continue;

        const existing = checkStmt.get(stopLabel, todayStr);
        if (existing) continue;

        const customerName = String(e?.customerName || e?.customer_name || '').trim();
        const driverName = String(e?.driverName || e?.driver_name || '').trim();
        const rating = Number(e?.rating || 5);
        const onTimeFlag = e?.onTimeFlag === false || e?.on_time_flag === 0 ? 0 : 1;
        const tags = String(e?.tags || '').trim();
        const comment = String(e?.comment || '').trim();

        insertStmt.run(stopLabel, customerName, driverName, rating, onTimeFlag, tags, comment);
        count++;
      }
      return count;
    });

    const seededCount = seedTransaction(entries);
    return res.status(201).json({ seededCount });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to seed customer feedback.', details: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid feedback ID.' });
    }

    const info = db.prepare('DELETE FROM customer_feedback WHERE id = ?').run(id);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'Feedback entry not found.' });
    }
    return res.json({ deleted: true, id });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete feedback entry.', details: err.message });
  }
});

export default router;