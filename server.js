const express = require('express');
const session = require('express-session');
const path = require('path');

const db = require('./lib/database'); // initialises schema on require
const { runSeed } = require('./lib/seed');
const { requireLogin, requireAdmin } = require('./lib/middleware');

const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const transactionRoutes = require('./routes/transactions');
const alertRoutes = require('./routes/alerts');
const caseRoutes = require('./routes/cases');
const strRoutes = require('./routes/strs');
const dashboardRoutes = require('./routes/dashboard');
const riskScoringRoutes = require('./routes/riskScoring');
const profileRoutes = require('./routes/profile');

const app = express();
const PORT = process.env.PORT || 3000;

// Seed the database with default accounts + synthetic data on first run
runSeed();

app.use(express.json());
app.use(session({
  secret: 'aml-research-platform-secret-key-2026',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 * 8 } // 8 hour session
}));

// Public auth routes
app.use('/api/auth', authRoutes);

// Routes available to BOTH roles (role-aware filtering happens inside)
app.use('/api/dashboard', requireLogin, dashboardRoutes);
app.use('/api/transactions', requireLogin, transactionRoutes);
app.use('/api/alerts', requireLogin, alertRoutes);
app.use('/api/cases', requireLogin, caseRoutes);
app.use('/api/strs', requireLogin, strRoutes);
app.use('/api/risk-scoring', requireLogin, riskScoringRoutes);
app.use('/api/profile', requireLogin, profileRoutes);

// Admin-only routes (User Management, Rules, Watchlist, Audit Logs, Settings, Analytics)
app.use('/api/admin', requireLogin, requireAdmin, adminRoutes);

// Serve static frontend files
app.use(express.static(path.join(__dirname, 'public')));

// Main entry point — redirect to login if not authenticated
app.get('/', (req, res) => {
  if (req.session && req.session.user) {
    return res.sendFile(path.join(__dirname, 'public', 'index.html'));
  }
  res.redirect('/login.html');
});

app.listen(PORT, () => {
  console.log(`\n========================================`);
  console.log(`  AML Research Platform v2 running!`);
  console.log(`  Open: http://localhost:${PORT}`);
  console.log(`  Admin login:   admin / admin123`);
  console.log(`  Analyst login: j.analyst / analyst123`);
  console.log(`========================================\n`);
});
