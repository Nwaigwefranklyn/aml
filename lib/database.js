/**
 * Database schema for the AML Research Platform.
 *
 * Design rationale (see Chapter 4.7 - Database Implementation):
 * - SQLite was chosen for its zero-configuration deployment (a single .db file),
 *   while still providing genuine relational integrity through foreign keys,
 *   which a flat-file/JSON store cannot enforce.
 * - All AI-related fields (aiModel, riskScore) are constrained to the six
 *   techniques formally reviewed in Chapter 3 (Random Forest, SVM, Logistic
 *   Regression, K-Means, Autoencoder, LSTM) plus the Rule-Based baseline.
 * - Terminology (STR, not SAR) matches Chapter 1's Definition of Terms.
 */

const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });

const DB_PATH = path.join(DB_DIR, 'aml_platform.db');
const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
-- ============================================================
-- USERS — Admin and Analyst accounts (role-based access control)
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  username        TEXT UNIQUE NOT NULL,
  password_hash   TEXT NOT NULL,
  full_name       TEXT NOT NULL,
  role            TEXT NOT NULL CHECK (role IN ('admin', 'analyst')),
  email           TEXT,
  phone           TEXT,
  status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at      TEXT NOT NULL,
  last_login      TEXT,
  is_online       INTEGER NOT NULL DEFAULT 0
);

-- ============================================================
-- ACCOUNTS — Customer/financial-institution accounts referenced
-- by transactions (Customer + Financial Institution actors, Ch.3 3.7.1)
-- ============================================================
CREATE TABLE IF NOT EXISTS accounts (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  account_number  TEXT UNIQUE NOT NULL,
  holder_name     TEXT NOT NULL,
  account_type    TEXT NOT NULL,
  country         TEXT NOT NULL,
  kyc_level       TEXT NOT NULL DEFAULT 'standard' CHECK (kyc_level IN ('basic', 'standard', 'enhanced')),
  risk_rating     TEXT NOT NULL DEFAULT 'low' CHECK (risk_rating IN ('low', 'medium', 'high')),
  opened_at       TEXT NOT NULL,
  is_watchlisted  INTEGER NOT NULL DEFAULT 0
);

-- ============================================================
-- WATCHLIST — Sanctioned / high-risk entities (Admin: Watchlist Management)
-- ============================================================
CREATE TABLE IF NOT EXISTS watchlist (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_name     TEXT NOT NULL,
  entity_type     TEXT NOT NULL CHECK (entity_type IN ('individual', 'organisation', 'account')),
  account_number  TEXT,
  reason          TEXT NOT NULL,
  source_list     TEXT NOT NULL,
  risk_level      TEXT NOT NULL DEFAULT 'high' CHECK (risk_level IN ('medium', 'high', 'critical')),
  added_by        INTEGER REFERENCES users(id) ON DELETE SET NULL,
  added_at        TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'removed'))
);

-- ============================================================
-- RULES — Threshold-based detection rules (Admin: Rules & Thresholds)
-- Represents the "Rule-Based Screening" stage in Ch.3 3.7.3 Activity Diagram
-- ============================================================
CREATE TABLE IF NOT EXISTS rules (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  rule_name         TEXT NOT NULL,
  description       TEXT,
  rule_type         TEXT NOT NULL CHECK (rule_type IN ('threshold', 'frequency', 'geography', 'pattern')),
  parameter_field   TEXT NOT NULL,
  operator          TEXT NOT NULL CHECK (operator IN ('>', '<', '>=', '<=', '=')),
  threshold_value   REAL NOT NULL,
  ai_risk_weight    REAL NOT NULL DEFAULT 0.1,
  is_active         INTEGER NOT NULL DEFAULT 1,
  created_by        INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at        TEXT NOT NULL,
  updated_at        TEXT
);

-- ============================================================
-- TRANSACTIONS — Core monitored transaction records (Ch.3 3.7.2 Data Layer)
-- ============================================================
CREATE TABLE IF NOT EXISTS transactions (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  txn_ref         TEXT UNIQUE NOT NULL,
  account_id      INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  txn_datetime    TEXT NOT NULL,
  txn_type        TEXT NOT NULL,
  amount          REAL NOT NULL,
  currency        TEXT NOT NULL DEFAULT 'NGN',
  origin_country  TEXT NOT NULL,
  dest_country    TEXT NOT NULL,
  purpose         TEXT,
  ai_model        TEXT NOT NULL CHECK (
    ai_model IN ('Random Forest', 'SVM', 'Logistic Regression', 'K-Means', 'Autoencoder', 'LSTM', 'Rule-Based')
  ),
  risk_score      REAL NOT NULL,
  risk_level      TEXT NOT NULL CHECK (risk_level IN ('low', 'medium', 'high')),
  status          TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('normal', 'pending', 'flagged', 'suspicious', 'reviewed')
  ),
  flags           TEXT, -- JSON array of detected typology flags, stored as text
  reviewed_by     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at      TEXT NOT NULL
);

-- ============================================================
-- ALERTS — System-generated alerts arising from flagged transactions
-- (Compliance Analyst: Alerts module)
-- ============================================================
CREATE TABLE IF NOT EXISTS alerts (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  transaction_id  INTEGER REFERENCES transactions(id) ON DELETE CASCADE,
  title           TEXT NOT NULL,
  description     TEXT NOT NULL,
  severity        TEXT NOT NULL CHECK (severity IN ('critical', 'high', 'medium', 'low')),
  ai_model        TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'resolved', 'dismissed')),
  assigned_to     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at      TEXT NOT NULL,
  resolved_at     TEXT
);

-- ============================================================
-- CASES — Investigation case files (Compliance Analyst: Case Management)
-- ============================================================
CREATE TABLE IF NOT EXISTS cases (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  case_ref        TEXT UNIQUE NOT NULL,
  alert_id        INTEGER REFERENCES alerts(id) ON DELETE SET NULL,
  account_id      INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  case_type       TEXT NOT NULL,
  amount          REAL,
  currency        TEXT DEFAULT 'NGN',
  priority        TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  status          TEXT NOT NULL DEFAULT 'open' CHECK (
    status IN ('open', 'investigating', 'pending_str', 'str_filed', 'closed')
  ),
  assigned_to     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  notes           TEXT,
  opened_at       TEXT NOT NULL,
  closed_at       TEXT
);

-- ============================================================
-- STR_REPORTS — Suspicious Transaction Reports filed with regulator
-- (Compliance Analyst: STR Reports — terminology fixed per Ch.1 Definitions)
-- ============================================================
CREATE TABLE IF NOT EXISTS str_reports (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  str_ref           TEXT UNIQUE NOT NULL,
  case_id           INTEGER REFERENCES cases(id) ON DELETE SET NULL,
  account_id        INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  amount            REAL,
  currency          TEXT DEFAULT 'NGN',
  reason            TEXT NOT NULL,
  filed_by          INTEGER REFERENCES users(id) ON DELETE SET NULL,
  filed_at          TEXT NOT NULL,
  status            TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'acknowledged')),
  regulatory_ref    TEXT
);

-- ============================================================
-- AUDIT_LOGS — Immutable system activity trail (Admin: Audit Logs)
-- ============================================================
CREATE TABLE IF NOT EXISTS audit_logs (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id         INTEGER REFERENCES users(id) ON DELETE SET NULL,
  username        TEXT NOT NULL,
  action          TEXT NOT NULL,
  entity_type     TEXT,
  entity_ref      TEXT,
  details         TEXT,
  ip_address      TEXT,
  created_at      TEXT NOT NULL
);

-- ============================================================
-- SYSTEM_SETTINGS — Key-value config store (Admin: System Settings)
-- ============================================================
CREATE TABLE IF NOT EXISTS system_settings (
  key             TEXT PRIMARY KEY,
  value           TEXT NOT NULL,
  updated_by      INTEGER REFERENCES users(id) ON DELETE SET NULL,
  updated_at      TEXT
);

-- ============================================================
-- INDEXES — for query performance on commonly filtered columns
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_txn_status ON transactions(status);
CREATE INDEX IF NOT EXISTS idx_txn_risk ON transactions(risk_level);
CREATE INDEX IF NOT EXISTS idx_txn_account ON transactions(account_id);
CREATE INDEX IF NOT EXISTS idx_alerts_status ON alerts(status);
CREATE INDEX IF NOT EXISTS idx_alerts_severity ON alerts(severity);
CREATE INDEX IF NOT EXISTS idx_cases_status ON cases(status);
CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
`);

module.exports = db;
