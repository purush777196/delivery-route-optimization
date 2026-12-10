import { Router } from 'express';
import db from '../db.js';

const router = Router();

db.exec(`
  CREATE TABLE IF NOT EXISTS fleet_expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    expense_date TEXT NOT NULL,
    driver_name TEXT NOT NULL,
    vehicle_label TEXT DEFAULT '',
    category TEXT NOT NULL DEFAULT 'Fuel',
    amount REAL NOT NULL DEFAULT 0,
    odometer_km REAL DEFAULT 0,
    liters REAL DEFAULT 0,
    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  
  CREATE INDEX IF NOT EXISTS idx_fleet_expenses_date ON fleet_expenses(expense_date);
  CREATE INDEX IF NOT EXISTS idx_fleet_expenses_driver ON fleet_expenses(driver_name);
  CREATE INDEX IF NOT EXISTS idx_fleet_expenses_category ON fleet_expenses(category);
`);

const VALID_CATEGORIES = ['Fuel', 'Maintenance', 'Toll / Parking', 'Repair'];

router.get('/', (req, res) => {
  try {
    const { category, q } = req.query;
    let sql = `
      SELECT
        id,
        expense_date,
        driver_name,
        vehicle_label,
        category,
        amount,
        odometer_km,
        liters,
        notes,
        created_at
      FROM fleet_expenses
    `;
    const params = [];
    const conditions = [];

    if (category && VALID_CATEGORIES.includes(category)) {
      conditions.push('category = ?');
      params.push(String(category));
    }
    if (q) {
      conditions.push('(driver_name LIKE ? OR vehicle_label LIKE ? OR notes LIKE ?)');
      const like = `%${String(q)}%`;
      params.push(like, like, like);
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }

    sql += ' ORDER BY expense_date DESC, created_at DESC LIMIT 100';

    const rows = db.prepare(sql).all(...params);
    const expenses = rows.map((row) => ({
      id: row.id,
      expenseDate: row.expense_date,
      driverName: row.driver_name,
      vehicleLabel: row.vehicle_label,
      category: row.category,
      amount: row.amount,
      odometerKm: row.odometer_km,
      liters: row.liters,
      notes: row.notes,
      createdAt: row.created_at,
    }));

    const summary = expenses.reduce(
      (acc, e) => ({
        totalSpend: acc.totalSpend + e.amount,
        totalLiters: acc.totalLiters + (e.liters || 0),
        entryCount: acc.entryCount + 1,
      }),
      { totalSpend: 0, totalLiters: 0, entryCount: 0 }
    );

    return res.json({ expenses, summary });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch fleet expenses.', details: err.message });
  }
});

router.post('/', (req, res) => {
  try {
    const body = req.body || {};
    const driverName = String(body.driverName || body.driver_name || '').trim();
    const amount = Number(body.amount);

    if (!driverName) {
      return res.status(400).json({ error: 'Driver name is required.' });
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Amount must be a positive number.' });
    }

    const expenseDate = String(body.expenseDate || body.expense_date || new Date().toISOString().split('T')[0]);
    const vehicleLabel = String(body.vehicleLabel || body.vehicle_label || '').trim();
    const category = VALID_CATEGORIES.includes(body.category) ? body.category : 'Fuel';
    const odometerKm = Number(body.odometerKm || body.odometer_km || 0);
    const liters = Number(body.liters || 0);
    const notes = String(body.notes || '').trim();

    const insertStmt = db.prepare(`
      INSERT INTO fleet_expenses (
        expense_date, driver_name, vehicle_label, category,
        amount, odometer_km, liters, notes
      ) VALUES (
        @expenseDate, @driverName, @vehicleLabel, @category,
        @amount, @odometerKm, @liters, @notes
      )
    `);

    const info = insertStmt.run({
      expenseDate,
      driverName,
      vehicleLabel,
      category,
      amount,
      odometerKm,
      liters,
      notes,
    });

    const created = db.prepare(`
      SELECT
        id, expense_date, driver_name, vehicle_label, category,
        amount, odometer_km, liters, notes, created_at
      FROM fleet_expenses WHERE id = ?
    `).get(Number(info.lastInsertRowid));

    return res.status(201).json({
      expense: {
        id: created.id,
        expenseDate: created.expense_date,
        driverName: created.driver_name,
        vehicleLabel: created.vehicle_label,
        category: created.category,
        amount: created.amount,
        odometerKm: created.odometer_km,
        liters: created.liters,
        notes: created.notes,
        createdAt: created.created_at,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create fleet expense.', details: err.message });
  }
});

router.post('/seed-route-fuel', (req, res) => {
  try {
    const { entries } = req.body || {};
    if (!Array.isArray(entries) || entries.length === 0) {
      return res.status(400).json({ error: 'entries must be a non-empty array.' });
    }

    const insertStmt = db.prepare(`
      INSERT INTO fleet_expenses (
        expense_date, driver_name, vehicle_label, category,
        amount, odometer_km, liters, notes
      ) VALUES (
        @expenseDate, @driverName, @vehicleLabel, @category,
        @amount, @odometerKm, @liters, @notes
      )
    `);

    const seedTransaction = db.transaction((entries) => {
      let count = 0;
      for (const e of entries) {
        const driverName = String(e?.driverName || e?.driver_name || '').trim();
        if (!driverName) continue;

        const expenseDate = String(e?.expenseDate || e?.expense_date || new Date().toISOString().split('T')[0]);
        const vehicleLabel = String(e?.vehicleLabel || e?.vehicle_label || '').trim();
        const category = VALID_CATEGORIES.includes(e?.category) ? e.category : 'Fuel';
        const amount = Number(e?.amount || 0);
        if (!Number.isFinite(amount) || amount <= 0) continue;

        const odometerKm = Number(e?.odometerKm || e?.odometer_km || 0);
        const liters = Number(e?.liters || 0);
        const notes = String(e?.notes || '').trim();

        insertStmt.run({
          expenseDate,
          driverName,
          vehicleLabel,
          category,
          amount,
          odometerKm,
          liters,
          notes,
        });
        count++;
      }
      return count;
    });

    const insertedCount = seedTransaction(entries);
    return res.status(201).json({ insertedCount });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to seed route fuel expenses.', details: err.message });
  }
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid expense ID.' });
  }

  try {
    const info = db.prepare('DELETE FROM fleet_expenses WHERE id = ?').run(id);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'Expense entry not found.' });
    }
    return res.json({ deleted: true, id });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete expense entry.', details: err.message });
  }
});

export default router;