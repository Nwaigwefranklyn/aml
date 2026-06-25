# AML Research Platform — v2

A real, working AI-based Anti-Money Laundering (AML) detection platform with two distinct role-based dashboards (Administrator and Compliance Analyst), a genuine relational SQLite database, hashed-password authentication, and a full audit trail. Built to align directly with Chapters 1–3 of the accompanying academic documentation.

## What's new in v2

- **Real relational database** — migrated from a flat JSON store to **SQLite** (`better-sqlite3`), with proper foreign keys, constraints, and indexes across 10 tables.
- **Two distinct, fully separate dashboards:**
  - **Administrator:** Dashboard, User Management, Rules & Thresholds, Watchlist Management, Audit Logs, Analytics, System Settings
  - **Compliance Analyst:** Dashboard, Transactions, Alerts, Case Management (Kanban board), Risk Scoring, STR Reports, Profile
- **Much larger synthetic dataset** — 60 accounts, 150 transactions, dynamically-derived alerts/cases/STRs, a full audit trail, and seeded detection rules and watchlist entries.
- **New modules not present in v1:** Rules & Thresholds, Watchlist Management, Audit Logs, System Settings, Analytics, Risk Scoring, Profile.
- **Case Management is now a Kanban board** (Open → Investigating → Pending STR → STR Filed → Closed), giving a clearer visual workflow than a flat table.
- **Risk Scoring module** computes live accuracy/precision/recall/F1/FPR figures per AI model directly from the seeded transaction data, operationalising the eight-variable evaluation framework from Chapter 3, Table 3.1.

## Terminology note

Per Chapter 1's Definition of Terms, this platform uses **STR (Suspicious Transaction Report)** throughout, not "SAR" — kept consistent with the approved documentation.

## How to run it (first time)

### Step 1 — Install Node.js (only if you don't have it)
Go to **https://nodejs.org**, download the **LTS version**, and install it.

### Step 2 — Open this folder in VS Code
File → Open Folder → select this `aml-v2` folder.

### Step 3 — Open the terminal in VS Code
Terminal → New Terminal.

### Step 4 — Install dependencies (only needed once)
```
npm install
```
This installs Express, express-session, and better-sqlite3. `better-sqlite3` ships prebuilt binaries for Windows/Mac/Linux, so this should not require any separate build tools. If you are using Node.js 24, ensure the package version is at least `^12.11.1` so prebuilt binaries are available.

### Step 5 — Start the server
```
npm start
```
You should see:
```
========================================
  AML Research Platform v2 running!
  Open: http://localhost:3000
  Admin login:   admin / admin123
  Analyst login: j.analyst / analyst123
========================================
```

### Step 6 — Open it in your browser
Go to **http://localhost:3000**.

## Login credentials

| Role | Username | Password |
|---|---|---|
| Administrator | `admin` | `admin123` |
| Compliance Analyst | `j.analyst` | `analyst123` |
| Compliance Analyst | `m.thompson` | `analyst123` |
| Compliance Analyst | `a.kofi` | `analyst123` |
| Compliance Analyst | `s.bello` | `analyst123` |

## Resetting the data

The database lives at `data/aml_platform.db`. To reset everything back to the default seed:
1. Stop the server (`Ctrl + C`)
2. Delete `data/aml_platform.db` (and the `-wal`/`-shm` files if present)
3. Run `npm start` again — it will reseed automatically

## Database structure

10 tables with full referential integrity:

```
users            — Admin and Analyst accounts, online status, last login
accounts         — Customer/institution accounts being monitored
transactions     — Core monitored transactions, AI model + risk score per row
alerts           — Generated from flagged/suspicious transactions
cases            — Investigation case files, linked to alerts and accounts
str_reports      — Suspicious Transaction Reports filed with the regulator
rules            — Admin-configurable threshold/pattern detection rules
watchlist        — Sanctioned/high-risk entities checked against transactions
audit_logs       — Immutable trail of every significant system action
system_settings  — Key-value platform configuration
```

## Project structure

```
aml-v2/
├── server.js                 ← main server, route mounting, role-based guards
├── package.json
├── lib/
│   ├── database.js           ← SQLite schema (10 tables, FKs, indexes)
│   ├── auth.js                ← password hashing (PBKDF2, no external dep)
│   ├── seed.js                 ← generates all synthetic demo data
│   ├── middleware.js            ← requireLogin / requireAdmin guards
│   └── auditLogger.js           ← writes to audit_logs on every action
├── routes/
│   ├── auth.js                 ← login / logout / session check
│   ├── admin.js                  ← users, rules, watchlist, audit logs, settings, analytics
│   ├── transactions.js
│   ├── alerts.js
│   ├── cases.js
│   ├── strs.js
│   ├── dashboard.js              ← separate /admin and /analyst stat endpoints
│   ├── riskScoring.js             ← AI model performance metrics
│   └── profile.js
├── public/
│   ├── login.html
│   ├── index.html               ← single-page app shell, both dashboards
│   ├── css/style.css
│   └── js/app.js                 ← all frontend logic, role-aware routing
└── data/                         ← aml_platform.db lives here (auto-created)
```

## Deploying online later

When ready to deploy beyond `localhost`, **Render.com** or **Railway.app** are free options that support Node.js directly. Note: on Render's free tier the filesystem resets on cold-start unless you attach a persistent disk — ask for help configuring this when you're ready to deploy.
