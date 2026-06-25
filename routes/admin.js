const express = require('express');
const router = express.Router();
const db = require('../lib/database');
const { hashPassword } = require('../lib/auth');
const { requireAdmin } = require('../lib/middleware');
const { logAction } = require('../lib/auditLogger');

router.use(requireAdmin);

// ----- USER MANAGEMENT -----
router.get('/users', (req, res) => {
  const users = db.prepare(`
    SELECT id, username, full_name AS fullName, role, email, phone, status,
           created_at AS createdAt, last_login AS lastLogin, is_online AS isOnline
    FROM users ORDER BY created_at DESC
  `).all();
  res.json(users.map(u => ({ ...u, isOnline: !!u.isOnline })));
});

router.post('/users', (req, res) => {
  const { username, password, fullName, role, email, phone } = req.body;

  if (!username || !password || !fullName) {
    return res.status(400).json({ error: 'Username, password, and full name are required.' });
  }
  const validRole = role === 'admin' ? 'admin' : 'analyst';

  const existing = db.prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?)').get(username);
  if (existing) return res.status(409).json({ error: 'A user with that username already exists.' });

  const result = db.prepare(`
    INSERT INTO users (username, password_hash, full_name, role, email, phone, status, created_at, last_login, is_online)
    VALUES (?, ?, ?, ?, ?, ?, 'active', ?, NULL, 0)
  `).run(username, hashPassword(password), fullName, validRole, email || null, phone || null, new Date().toISOString());

  logAction(req, 'USER_CREATED', 'user', username, { role: validRole });

  res.status(201).json({ success: true, id: result.lastInsertRowid });
});

router.patch('/users/:id', (req, res) => {
  const id = Number(req.params.id);
  const { password, fullName, email, phone, status } = req.body;

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  if (password) db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(password), id);
  if (fullName) db.prepare('UPDATE users SET full_name = ? WHERE id = ?').run(fullName, id);
  if (email !== undefined) db.prepare('UPDATE users SET email = ? WHERE id = ?').run(email, id);
  if (phone !== undefined) db.prepare('UPDATE users SET phone = ? WHERE id = ?').run(phone, id);
  if (status) db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, id);

  logAction(req, 'USER_UPDATED', 'user', user.username, req.body);
  res.json({ success: true });
});

router.delete('/users/:id', (req, res) => {
  const id = Number(req.params.id);
  if (req.session.user.id === id) {
    return res.status(400).json({ error: 'You cannot delete your own account while logged in.' });
  }
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  logAction(req, 'USER_DELETED', 'user', user.username, null);
  res.json({ success: true });
});

// ----- RULES & THRESHOLDS -----
router.get('/rules', (req, res) => {
  const rules = db.prepare(`
    SELECT r.*, u.username AS createdByUsername
    FROM rules r LEFT JOIN users u ON r.created_by = u.id
    ORDER BY r.created_at DESC
  `).all();
  res.json(rules);
});

router.post('/rules', (req, res) => {
  const { rule_name, description, rule_type, parameter_field, operator, threshold_value, ai_risk_weight } = req.body;
  if (!rule_name || !rule_type || !parameter_field || !operator || threshold_value === undefined) {
    return res.status(400).json({ error: 'Missing required rule fields.' });
  }
  const result = db.prepare(`
    INSERT INTO rules (rule_name, description, rule_type, parameter_field, operator, threshold_value, ai_risk_weight, is_active, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `).run(rule_name, description || '', rule_type, parameter_field, operator, threshold_value, ai_risk_weight || 0.1, req.session.user.id, new Date().toISOString());

  logAction(req, 'RULE_CREATED', 'rule', rule_name, null);
  res.status(201).json({ success: true, id: result.lastInsertRowid });
});

router.patch('/rules/:id', (req, res) => {
  const id = Number(req.params.id);
  const rule = db.prepare('SELECT * FROM rules WHERE id = ?').get(id);
  if (!rule) return res.status(404).json({ error: 'Rule not found.' });

  const fields = ['rule_name', 'description', 'rule_type', 'parameter_field', 'operator', 'threshold_value', 'ai_risk_weight', 'is_active'];
  const updates = [];
  const values = [];
  fields.forEach(f => {
    if (req.body[f] !== undefined) { updates.push(`${f} = ?`); values.push(req.body[f]); }
  });
  if (updates.length) {
    updates.push('updated_at = ?');
    values.push(new Date().toISOString());
    db.prepare(`UPDATE rules SET ${updates.join(', ')} WHERE id = ?`).run(...values, id);
  }
  logAction(req, 'RULE_UPDATED', 'rule', rule.rule_name, req.body);
  res.json({ success: true });
});

router.delete('/rules/:id', (req, res) => {
  const rule = db.prepare('SELECT * FROM rules WHERE id = ?').get(req.params.id);
  if (!rule) return res.status(404).json({ error: 'Rule not found.' });
  db.prepare('DELETE FROM rules WHERE id = ?').run(req.params.id);
  logAction(req, 'RULE_DELETED', 'rule', rule.rule_name, null);
  res.json({ success: true });
});

// ----- WATCHLIST MANAGEMENT -----
router.get('/watchlist', (req, res) => {
  const entries = db.prepare(`SELECT * FROM watchlist ORDER BY added_at DESC`).all();
  res.json(entries);
});

router.post('/watchlist', (req, res) => {
  const { entity_name, entity_type, account_number, reason, source_list, risk_level } = req.body;
  if (!entity_name || !entity_type || !reason) {
    return res.status(400).json({ error: 'Entity name, type, and reason are required.' });
  }
  const result = db.prepare(`
    INSERT INTO watchlist (entity_name, entity_type, account_number, reason, source_list, risk_level, added_by, added_at, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')
  `).run(entity_name, entity_type, account_number || null, reason, source_list || 'Internal Watchlist', risk_level || 'high', req.session.user.id, new Date().toISOString());

  logAction(req, 'WATCHLIST_ENTRY_ADDED', 'watchlist', entity_name, null);
  res.status(201).json({ success: true, id: result.lastInsertRowid });
});

router.patch('/watchlist/:id', (req, res) => {
  const entry = db.prepare('SELECT * FROM watchlist WHERE id = ?').get(req.params.id);
  if (!entry) return res.status(404).json({ error: 'Watchlist entry not found.' });

  const { status } = req.body;
  if (status) db.prepare('UPDATE watchlist SET status = ? WHERE id = ?').run(status, req.params.id);

  logAction(req, 'WATCHLIST_ENTRY_UPDATED', 'watchlist', entry.entity_name, req.body);
  res.json({ success: true });
});

router.delete('/watchlist/:id', (req, res) => {
  const entry = db.prepare('SELECT * FROM watchlist WHERE id = ?').get(req.params.id);
  if (!entry) return res.status(404).json({ error: 'Watchlist entry not found.' });
  db.prepare('DELETE FROM watchlist WHERE id = ?').run(req.params.id);
  logAction(req, 'WATCHLIST_ENTRY_REMOVED', 'watchlist', entry.entity_name, null);
  res.json({ success: true });
});

// ----- AUDIT LOGS -----
router.get('/audit-logs', (req, res) => {
  const { action, username, dateFrom, dateTo, limit } = req.query;
  let sql = 'SELECT * FROM audit_logs WHERE 1=1';
  const params = [];

  if (action && action !== 'all') { sql += ' AND action = ?'; params.push(action); }
  if (username) { sql += ' AND username LIKE ?'; params.push(`%${username}%`); }
  if (dateFrom) { sql += ' AND created_at >= ?'; params.push(dateFrom); }
  if (dateTo) { sql += ' AND created_at <= ?'; params.push(dateTo); }

  sql += ' ORDER BY created_at DESC LIMIT ?';
  params.push(Number(limit) || 200);

  const logs = db.prepare(sql).all(...params);
  res.json(logs);
});

router.get('/audit-logs/actions', (req, res) => {
  const actions = db.prepare('SELECT DISTINCT action FROM audit_logs ORDER BY action').all();
  res.json(actions.map(a => a.action));
});

// ----- SYSTEM SETTINGS -----
router.get('/settings', (req, res) => {
  const settings = db.prepare('SELECT * FROM system_settings ORDER BY key').all();
  res.json(settings);
});

router.patch('/settings/:key', (req, res) => {
  const { value } = req.body;
  if (value === undefined) return res.status(400).json({ error: 'Value is required.' });

  const existing = db.prepare('SELECT * FROM system_settings WHERE key = ?').get(req.params.key);
  if (!existing) return res.status(404).json({ error: 'Setting not found.' });

  db.prepare('UPDATE system_settings SET value = ?, updated_by = ?, updated_at = ? WHERE key = ?')
    .run(String(value), req.session.user.id, new Date().toISOString(), req.params.key);

  logAction(req, 'SYSTEM_SETTING_UPDATED', 'system_settings', req.params.key, { newValue: value });
  res.json({ success: true });
});

// ----- ANALYTICS (Admin-level system-wide analytics) -----
router.get('/analytics', (req, res) => {
  const totalTxns = db.prepare('SELECT COUNT(*) AS c FROM transactions').get().c;
  const byStatus = db.prepare('SELECT status, COUNT(*) AS c FROM transactions GROUP BY status').all();
  const byRisk = db.prepare('SELECT risk_level, COUNT(*) AS c FROM transactions GROUP BY risk_level').all();
  const byModel = db.prepare('SELECT ai_model, COUNT(*) AS c, AVG(risk_score) AS avgRisk FROM transactions GROUP BY ai_model').all();
  const casesByStatus = db.prepare('SELECT status, COUNT(*) AS c FROM cases GROUP BY status').all();
  const strsByStatus = db.prepare('SELECT status, COUNT(*) AS c FROM str_reports GROUP BY status').all();
  const alertsBySeverity = db.prepare('SELECT severity, COUNT(*) AS c FROM alerts GROUP BY severity').all();

  // Volume trend over the last 14 days (by day)
  const volumeTrend = db.prepare(`
    SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS c
    FROM transactions
    WHERE created_at >= datetime('now', '-14 days')
    GROUP BY day ORDER BY day ASC
  `).all();

  res.json({ totalTxns, byStatus, byRisk, byModel, casesByStatus, strsByStatus, alertsBySeverity, volumeTrend });
});

module.exports = router;
