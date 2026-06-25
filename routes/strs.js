const express = require('express');
const router = express.Router();
const db = require('../lib/database');
const { logAction } = require('../lib/auditLogger');

router.get('/', (req, res) => {
  const { status } = req.query;
  let sql = `
    SELECT s.*, a.account_number, a.holder_name, u.full_name AS filedByName, c.case_ref
    FROM str_reports s
    LEFT JOIN accounts a ON s.account_id = a.id
    LEFT JOIN users u ON s.filed_by = u.id
    LEFT JOIN cases c ON s.case_id = c.id
    WHERE 1=1
  `;
  const params = [];
  if (status && status !== 'all') { sql += ' AND s.status = ?'; params.push(status); }
  sql += ' ORDER BY s.filed_at DESC LIMIT 300';

  res.json(db.prepare(sql).all(...params));
});

router.get('/:id', (req, res) => {
  const row = db.prepare(`
    SELECT s.*, a.account_number, a.holder_name, u.full_name AS filedByName, c.case_ref
    FROM str_reports s
    LEFT JOIN accounts a ON s.account_id = a.id
    LEFT JOIN users u ON s.filed_by = u.id
    LEFT JOIN cases c ON s.case_id = c.id
    WHERE s.id = ?
  `).get(req.params.id);
  if (!row) return res.status(404).json({ error: 'STR not found' });
  res.json(row);
});

router.post('/', (req, res) => {
  const { case_id, account_id, amount, currency, reason } = req.body;
  if (!reason) return res.status(400).json({ error: 'Reason for filing is required.' });

  const year = new Date().getFullYear();
  const countRow = db.prepare('SELECT COUNT(*) AS c FROM str_reports').get();
  const strRef = `STR-${year}-${String(countRow.c + 1).padStart(3, '0')}`;

  const result = db.prepare(`
    INSERT INTO str_reports (str_ref, case_id, account_id, amount, currency, reason, filed_by, filed_at, status, regulatory_ref)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft', NULL)
  `).run(strRef, case_id || null, account_id || null, amount || 0, currency || 'NGN', reason, req.session.user.id, new Date().toISOString().split('T')[0]);

  logAction(req, 'STR_FILED', 'str_report', strRef, null);
  res.status(201).json({ success: true, id: result.lastInsertRowid, str_ref: strRef });
});

router.patch('/:id', (req, res) => {
  const { status } = req.body;
  const str = db.prepare('SELECT * FROM str_reports WHERE id = ?').get(req.params.id);
  if (!str) return res.status(404).json({ error: 'STR not found' });

  let regulatoryRef = str.regulatory_ref;
  if (status === 'submitted' && !regulatoryRef) {
    regulatoryRef = `NFIU-REF-${Math.floor(10000 + Math.random() * 89999)}`;
  }

  db.prepare('UPDATE str_reports SET status = ?, regulatory_ref = ? WHERE id = ?')
    .run(status, regulatoryRef, req.params.id);

  logAction(req, 'STR_STATUS_UPDATED', 'str_report', str.str_ref, { newStatus: status });
  res.json({ success: true, regulatoryRef });
});

module.exports = router;
