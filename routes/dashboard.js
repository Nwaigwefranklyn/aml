const express = require('express');
const router = express.Router();
const db = require('../lib/database');

// Admin dashboard — system-wide oversight figures
router.get('/admin', (req, res) => {
  const totalUsers = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  const onlineUsers = db.prepare('SELECT COUNT(*) AS c FROM users WHERE is_online = 1').get().c;
  const totalTxns = db.prepare('SELECT COUNT(*) AS c FROM transactions').get().c;
  const activeRules = db.prepare('SELECT COUNT(*) AS c FROM rules WHERE is_active = 1').get().c;
  const watchlistCount = db.prepare(`SELECT COUNT(*) AS c FROM watchlist WHERE status = 'active'`).get().c;
  const openAlerts = db.prepare(`SELECT COUNT(*) AS c FROM alerts WHERE status = 'open'`).get().c;
  const openCases = db.prepare(`SELECT COUNT(*) AS c FROM cases WHERE status != 'closed'`).get().c;
  const strsFiled = db.prepare(`SELECT COUNT(*) AS c FROM str_reports`).get().c;
  const recentAuditLogs = db.prepare(`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 8`).all();
  const recentUsers = db.prepare(`
    SELECT username, full_name AS fullName, role, last_login AS lastLogin, is_online AS isOnline
    FROM users ORDER BY last_login DESC LIMIT 6
  `).all();

  res.json({
    totalUsers, onlineUsers, totalTxns, activeRules, watchlistCount,
    openAlerts, openCases, strsFiled, recentAuditLogs,
    recentUsers: recentUsers.map(u => ({ ...u, isOnline: !!u.isOnline }))
  });
});

// Analyst dashboard — operational monitoring figures
router.get('/analyst', (req, res) => {
  const suspicious = db.prepare(`SELECT COUNT(*) AS c FROM transactions WHERE status = 'suspicious'`).get().c;
  const flagged = db.prepare(`SELECT COUNT(*) AS c FROM transactions WHERE status = 'flagged'`).get().c;
  const totalMonitored = db.prepare(`SELECT COUNT(*) AS c FROM transactions`).get().c;
  const cleared = db.prepare(`SELECT COUNT(*) AS c FROM transactions WHERE status = 'normal'`).get().c;
  const strsFiled = db.prepare(`SELECT COUNT(*) AS c FROM str_reports`).get().c;
  const myOpenCases = db.prepare(`SELECT COUNT(*) AS c FROM cases WHERE assigned_to = ? AND status != 'closed'`).get(req.session.user.id).c;
  const openAlerts = db.prepare(`SELECT COUNT(*) AS c FROM alerts WHERE status = 'open'`).get().c;
  const criticalAlerts = db.prepare(`SELECT COUNT(*) AS c FROM alerts WHERE severity = 'critical' AND status = 'open'`).get().c;

  const recentTxns = db.prepare(`
    SELECT t.*, a.account_number, a.holder_name
    FROM transactions t JOIN accounts a ON t.account_id = a.id
    ORDER BY t.created_at DESC LIMIT 6
  `).all().map(t => ({ ...t, flags: t.flags ? JSON.parse(t.flags) : [] }));

  const recentAlerts = db.prepare(`
    SELECT al.*, t.txn_ref, a.account_number
    FROM alerts al
    LEFT JOIN transactions t ON al.transaction_id = t.id
    LEFT JOIN accounts a ON t.account_id = a.id
    WHERE al.status = 'open'
    ORDER BY al.created_at DESC LIMIT 4
  `).all();

  // Average AI accuracy figure used on the dashboard summary card
  const avgRiskByModel = db.prepare(`
    SELECT ai_model, AVG(risk_score) AS avgScore, COUNT(*) AS c
    FROM transactions WHERE ai_model != 'Rule-Based'
    GROUP BY ai_model
  `).all();

  res.json({
    suspicious, flagged, totalMonitored, cleared, strsFiled, myOpenCases,
    openAlerts, criticalAlerts, recentTxns, recentAlerts, avgRiskByModel
  });
});

module.exports = router;
