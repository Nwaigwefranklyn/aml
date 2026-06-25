const express = require('express');
const router = express.Router();
const db = require('../lib/database');
const { hashPassword, verifyPassword } = require('../lib/auth');
const { logAction } = require('../lib/auditLogger');

router.get('/', (req, res) => {
  const user = db.prepare(`
    SELECT id, username, full_name AS fullName, role, email, phone, created_at AS createdAt, last_login AS lastLogin
    FROM users WHERE id = ?
  `).get(req.session.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  // Personal workload summary, relevant for an Analyst's profile page
  const myCases = db.prepare(`SELECT COUNT(*) AS c FROM cases WHERE assigned_to = ?`).get(user.id).c;
  const myResolvedCases = db.prepare(`SELECT COUNT(*) AS c FROM cases WHERE assigned_to = ? AND status = 'closed'`).get(user.id).c;
  const myAlerts = db.prepare(`SELECT COUNT(*) AS c FROM alerts WHERE assigned_to = ?`).get(user.id).c;
  const myStrs = db.prepare(`SELECT COUNT(*) AS c FROM str_reports WHERE filed_by = ?`).get(user.id).c;

  res.json({ ...user, stats: { myCases, myResolvedCases, myAlerts, myStrs } });
});

router.patch('/', (req, res) => {
  const { fullName, email, phone } = req.body;
  const updates = [];
  const values = [];
  if (fullName) { updates.push('full_name = ?'); values.push(fullName); }
  if (email !== undefined) { updates.push('email = ?'); values.push(email); }
  if (phone !== undefined) { updates.push('phone = ?'); values.push(phone); }

  if (updates.length) {
    db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...values, req.session.user.id);
    logAction(req, 'PROFILE_UPDATED', 'user', req.session.user.username, req.body);
  }
  res.json({ success: true });
});

router.post('/change-password', (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Current and new password are required.' });
  }
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.session.user.id);
  if (!verifyPassword(currentPassword, user.password_hash)) {
    return res.status(401).json({ error: 'Current password is incorrect.' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(newPassword), user.id);
  logAction(req, 'PASSWORD_CHANGED', 'user', user.username, null);
  res.json({ success: true });
});

module.exports = router;
