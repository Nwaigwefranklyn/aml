const express = require('express');
const router = express.Router();
const db = require('../lib/database');
const { logAction } = require('../lib/auditLogger');

function rowToTxn(row) {
  return { ...row, flags: row.flags ? JSON.parse(row.flags) : [] };
}

router.get('/', (req, res) => {
  const { type, risk, status, search } = req.query;
  let sql = `
    SELECT t.*, a.account_number, a.holder_name
    FROM transactions t JOIN accounts a ON t.account_id = a.id
    WHERE 1=1
  `;
  const params = [];

  if (type && type !== 'all') { sql += ' AND t.txn_type = ?'; params.push(type); }
  if (risk && risk !== 'all') { sql += ' AND t.risk_level = ?'; params.push(risk); }
  if (status && status !== 'all') { sql += ' AND t.status = ?'; params.push(status); }
  if (search) {
    sql += ' AND (t.txn_ref LIKE ? OR a.account_number LIKE ? OR a.holder_name LIKE ?)';
    const q = `%${search}%`;
    params.push(q, q, q);
  }

  sql += ' ORDER BY t.created_at DESC LIMIT 300';

  const rows = db.prepare(sql).all(...params);
  res.json(rows.map(rowToTxn));
});

router.get('/:id', (req, res) => {
  const row = db.prepare(`
    SELECT t.*, a.account_number, a.holder_name, a.country AS account_country, a.risk_rating AS account_risk_rating
    FROM transactions t JOIN accounts a ON t.account_id = a.id
    WHERE t.id = ?
  `).get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Transaction not found' });
  res.json(rowToTxn(row));
});

router.patch('/:id', (req, res) => {
  const { status } = req.body;
  const txn = db.prepare('SELECT * FROM transactions WHERE id = ?').get(req.params.id);
  if (!txn) return res.status(404).json({ error: 'Transaction not found' });

  db.prepare('UPDATE transactions SET status = ?, reviewed_by = ? WHERE id = ?')
    .run(status, req.session.user.id, req.params.id);

  logAction(req, 'TRANSACTION_REVIEWED', 'transaction', txn.txn_ref, { newStatus: status });
  res.json({ success: true });
});

module.exports = router;
