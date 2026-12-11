import { Router } from 'express';
import db from '../db.js';

const router = Router();

db.exec(`
  CREATE TABLE IF NOT EXISTS notification_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    stop_label TEXT NOT NULL,
    recipient_name TEXT DEFAULT '',
    recipient_contact TEXT DEFAULT '',
    channel TEXT NOT NULL DEFAULT 'SMS',
    driver_name TEXT DEFAULT '',
    eta_window TEXT DEFAULT '',
    message_body TEXT NOT NULL,
    delivery_status TEXT NOT NULL DEFAULT 'queued',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  
  CREATE INDEX IF NOT EXISTS idx_notification_logs_channel ON notification_logs(channel);
  CREATE INDEX IF NOT EXISTS idx_notification_logs_status ON notification_logs(delivery_status);
  CREATE INDEX IF NOT EXISTS idx_notification_logs_created ON notification_logs(created_at);
`);

const VALID_CHANNELS = ['SMS', 'WhatsApp', 'Email'];
const VALID_STATUSES = ['queued', 'sent', 'failed'];

function validateChannel(channel) {
  return VALID_CHANNELS.includes(channel) ? channel : 'SMS';
}

function validateStatus(status) {
  return VALID_STATUSES.includes(status) ? status : 'queued';
}

router.get('/', (req, res) => {
  try {
    const { channel, status, q } = req.query;
    let sql = `
      SELECT
        id,
        stop_label,
        recipient_name,
        recipient_contact,
        channel,
        driver_name,
        eta_window,
        message_body,
        delivery_status,
        created_at
      FROM notification_logs
    `;
    const params = [];
    const conditions = [];

    if (channel) {
      const ch = validateChannel(String(channel));
      conditions.push('channel = ?');
      params.push(ch);
    }
    if (status) {
      const st = validateStatus(String(status));
      conditions.push('delivery_status = ?');
      params.push(st);
    }
    if (q) {
      const like = `%${String(q)}%`;
      conditions.push('(stop_label LIKE ? OR recipient_name LIKE ? OR driver_name LIKE ? OR message_body LIKE ?)');
      params.push(like, like, like, like);
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }

    sql += ' ORDER BY created_at DESC LIMIT 100';

    const rows = db.prepare(sql).all(...params);

    const notifications = rows.map((row) => ({
      id: row.id,
      stopLabel: row.stop_label,
      recipientName: row.recipient_name,
      recipientContact: row.recipient_contact,
      channel: row.channel,
      driverName: row.driver_name,
      etaWindow: row.eta_window,
      messageBody: row.message_body,
      deliveryStatus: row.delivery_status,
      createdAt: row.created_at,
    }));

    const totalCount = notifications.length;
    const queuedCount = notifications.filter((n) => n.deliveryStatus === 'queued').length;
    const sentCount = notifications.filter((n) => n.deliveryStatus === 'sent').length;
    const failedCount = notifications.filter((n) => n.deliveryStatus === 'failed').length;

    return res.json({
      notifications,
      summary: {
        totalCount,
        queuedCount,
        sentCount,
        failedCount,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch notification logs.', details: err.message });
  }
});

router.post('/', (req, res) => {
  try {
    const body = req.body || {};
    const stopLabel = String(body.stopLabel ?? body.stop_label ?? '').trim();
    const recipientName = String(body.recipientName ?? body.recipient_name ?? '').trim();
    const recipientContact = String(body.recipientContact ?? body.recipient_contact ?? '').trim();
    const channel = validateChannel(body.channel);
    const driverName = String(body.driverName ?? body.driver_name ?? '').trim();
    const etaWindow = String(body.etaWindow ?? body.eta_window ?? '').trim();
    const messageBody = String(body.messageBody ?? body.message_body ?? '').trim();

    if (!stopLabel) {
      return res.status(400).json({ error: 'Stop label is required.' });
    }
    if (!messageBody) {
      return res.status(400).json({ error: 'Message body is required.' });
    }

    const insertStmt = db.prepare(`
      INSERT INTO notification_logs (
        stop_label, recipient_name, recipient_contact, channel,
        driver_name, eta_window, message_body
      ) VALUES (
        @stopLabel, @recipientName, @recipientContact, @channel,
        @driverName, @etaWindow, @messageBody
      )
    `);

    const info = insertStmt.run({
      stopLabel,
      recipientName,
      recipientContact,
      channel,
      driverName,
      etaWindow,
      messageBody,
    });

    const created = db.prepare(`
      SELECT
        id, stop_label, recipient_name, recipient_contact, channel,
        driver_name, eta_window, message_body, delivery_status, created_at
      FROM notification_logs WHERE id = ?
    `).get(Number(info.lastInsertRowid));

    return res.status(201).json({
      notification: {
        id: created.id,
        stopLabel: created.stop_label,
        recipientName: created.recipient_name,
        recipientContact: created.recipient_contact,
        channel: created.channel,
        driverName: created.driver_name,
        etaWindow: created.eta_window,
        messageBody: created.message_body,
        deliveryStatus: created.delivery_status,
        createdAt: created.created_at,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create notification log.', details: err.message });
  }
});

router.post('/queue-route-alerts', (req, res) => {
  try {
    const { alerts } = req.body || {};
    if (!Array.isArray(alerts) || alerts.length === 0) {
      return res.status(400).json({ error: 'alerts must be a non-empty array.' });
    }

    const insertStmt = db.prepare(`
      INSERT INTO notification_logs (
        stop_label, recipient_name, recipient_contact, channel,
        driver_name, eta_window, message_body
      ) VALUES (
        @stopLabel, @recipientName, @recipientContact, @channel,
        @driverName, @etaWindow, @messageBody
      )
    `);

    const bulkTransaction = db.transaction((alerts) => {
      let count = 0;
      for (const a of alerts) {
        const stopLabel = String(a?.stopLabel ?? a?.stop_label ?? '').trim();
        const messageBody = String(a?.messageBody ?? a?.message_body ?? '').trim();
        if (!stopLabel || !messageBody) continue;

        insertStmt.run({
          stopLabel,
          recipientName: String(a?.recipientName ?? a?.recipient_name ?? '').trim(),
          recipientContact: String(a?.recipientContact ?? a?.recipient_contact ?? '').trim(),
          channel: validateChannel(a?.channel),
          driverName: String(a?.driverName ?? a?.driver_name ?? '').trim(),
          etaWindow: String(a?.etaWindow ?? a?.eta_window ?? '').trim(),
          messageBody,
        });
        count++;
      }
      return count;
    });

    const queuedCount = bulkTransaction(alerts);
    return res.status(201).json({ queuedCount });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to queue route alerts.', details: err.message });
  }
});

router.patch('/:id/status', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid notification ID.' });
  }

  try {
    const { deliveryStatus } = req.body || {};
    const status = validateStatus(deliveryStatus);

    if (!VALID_STATUSES.includes(deliveryStatus)) {
      return res.status(400).json({ error: "Invalid delivery status. Must be 'queued', 'sent', or 'failed'." });
    }

    const info = db.prepare('UPDATE notification_logs SET delivery_status = ? WHERE id = ?').run(status, id);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'Notification log not found.' });
    }

    return res.json({ updated: true, id, deliveryStatus: status });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update notification status.', details: err.message });
  }
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid notification ID.' });
  }

  try {
    const info = db.prepare('DELETE FROM notification_logs WHERE id = ?').run(id);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'Notification log not found.' });
    }
    return res.json({ deleted: true, id });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete notification log.', details: err.message });
  }
});

export default router;