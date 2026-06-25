const express = require('express');
const router = express.Router();
const db = require('../lib/database');
const { logAction } = require('../lib/auditLogger');

router.get('/', (req, res) => {
  const { status, priority, assignedTo } = req.query;
  let sql = `
    SELECT c.*, a.account_number, a.holder_name, u.full_name AS assignedToName
    FROM cases c
    LEFT JOIN accounts a ON c.account_id = a.id
    LEFT JOIN users u ON c.assigned_to = u.id
    WHERE 1=1
  `;
  const params = [];
  if (status && status !== 'all') { sql += ' AND c.status = ?'; params.push(status); }
  if (priority && priority !== 'all') { sql += ' AND c.priority = ?'; params.push(priority); }
  if (assignedTo) { sql += ' AND c.assigned_to = ?'; params.push(assignedTo); }
  sql += ' ORDER BY c.opened_at DESC LIMIT 300';

  res.json(db.prepare(sql).all(...params));
});

router.get('/:id', (req, res) => {
  const row = db.prepare(`
    SELECT c.*, a.account_number, a.holder_name, u.full_name AS assignedToName
    FROM cases c
    LEFT JOIN accounts a ON c.account_id = a.id
    LEFT JOIN users u ON c.assigned_to = u.id
    WHERE c.id = ?
  `).get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Case not found' });

  const strs = db.prepare('SELECT * FROM str_reports WHERE case_id = ?').all(req.params.id);
  res.json({ ...row, strReports: strs });
});

router.post('/', (req, res) => {
  const { account_id, case_type, amount, currency, priority, assigned_to, notes } = req.body;
  if (!case_type) return res.status(400).json({ error: 'Case type is required.' });

  const countRow = db.prepare('SELECT COUNT(*) AS c FROM cases').get();
  const caseRef = `CASE-${String(countRow.c + 1).padStart(3, '0')}`;

  const result = db.prepare(`
    INSERT INTO cases (case_ref, account_id, case_type, amount, currency, priority, status, assigned_to, notes, opened_at)
    VALUES (?, ?, ?, ?, ?, ?, 'open', ?, ?, ?)
  `).run(caseRef, account_id || null, case_type, amount || 0, currency || 'NGN', priority || 'medium', assigned_to || req.session.user.id, notes || '', new Date().toISOString());

  logAction(req, 'CASE_CREATED', 'case', caseRef, null);
  res.status(201).json({ success: true, id: result.lastInsertRowid, case_ref: caseRef });
});

router.patch('/:id', (req, res) => {
  const { status, notes, priority, assigned_to } = req.body;
  const c = db.prepare('SELECT * FROM cases WHERE id = ?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Case not found' });

  const updates = [];
  const values = [];
  if (status) { updates.push('status = ?'); values.push(status); }
  if (notes !== undefined) { updates.push('notes = ?'); values.push(notes); }
  if (priority) { updates.push('priority = ?'); values.push(priority); }
  if (assigned_to) { updates.push('assigned_to = ?'); values.push(assigned_to); }
  if (status === 'closed') { updates.push('closed_at = ?'); values.push(new Date().toISOString()); }

  if (updates.length) {
    db.prepare(`UPDATE cases SET ${updates.join(', ')} WHERE id = ?`).run(...values, req.params.id);
  }

  logAction(req, 'CASE_STATUS_UPDATED', 'case', c.case_ref, req.body);
  res.json({ success: true });
});

router.delete('/:id', (req, res) => {
  const c = db.prepare('SELECT * FROM cases WHERE id = ?').get(req.params.id);
  if (!c) return res.status(404).json({ error: 'Case not found' });
  db.prepare('DELETE FROM cases WHERE id = ?').run(req.params.id);
  logAction(req, 'CASE_DELETED', 'case', c.case_ref, null);
  res.json({ success: true });
});

module.exports = router;
