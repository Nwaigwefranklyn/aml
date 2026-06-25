const express = require('express');
const router = express.Router();
const db = require('../lib/database');
const { logAction } = require('../lib/auditLogger');

router.get('/', (req, res) => {
  const { severity, status } = req.query;
  let sql = `
    SELECT al.*, t.txn_ref, t.amount, t.currency, a.account_number, u.full_name AS assignedToName
    FROM alerts al
    LEFT JOIN transactions t ON al.transaction_id = t.id
    LEFT JOIN accounts a ON t.account_id = a.id
    LEFT JOIN users u ON al.assigned_to = u.id
    WHERE 1=1
  `;
  const params = [];
  if (severity && severity !== 'all') { sql += ' AND al.severity = ?'; params.push(severity); }
  if (status && status !== 'all') { sql += ' AND al.status = ?'; params.push(status); }
  sql += ' ORDER BY al.created_at DESC LIMIT 300';

  res.json(db.prepare(sql).all(...params));
});

router.get('/stats', (req, res) => {
  const bySeverity = db.prepare('SELECT severity, COUNT(*) AS c FROM alerts GROUP BY severity').all();
  const byModel = db.prepare('SELECT ai_model, COUNT(*) AS c FROM alerts GROUP BY ai_model ORDER BY c DESC').all();
  const open = db.prepare(`SELECT COUNT(*) AS c FROM alerts WHERE status = 'open'`).get().c;
  res.json({ bySeverity, byModel, open });
});

router.patch('/:id', (req, res) => {
  const { status } = req.body;
  const alert = db.prepare('SELECT * FROM alerts WHERE id = ?').get(req.params.id);
  if (!alert) return res.status(404).json({ error: 'Alert not found' });

  const resolvedAt = status === 'resolved' ? new Date().toISOString() : alert.resolved_at;
  db.prepare('UPDATE alerts SET status = ?, resolved_at = ? WHERE id = ?').run(status, resolvedAt, req.params.id);

  logAction(req, 'ALERT_STATUS_UPDATED', 'alert', `ALERT-${String(alert.id).padStart(3, '0')}`, { newStatus: status });
  res.json({ success: true });
});

module.exports = router;
