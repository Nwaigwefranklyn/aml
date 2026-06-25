/**
 * Seeds the database with a default Admin account and a substantial
 * volume of realistic synthetic data across every module.
 *
 * Per Chapter 3 (3.11 Ethical Considerations), no real customer financial
 * data is used at any point — all records below are fictitious and
 * generated for demonstration purposes only, in the same spirit as the
 * PaySim synthetic dataset referenced in the literature review.
 */
const db = require('./database');
const { hashPassword } = require('./auth');

function isEmpty(table) {
  const row = db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get();
  return row.c === 0;
}

const COUNTRIES = ['Nigeria', 'Ghana', 'United Kingdom', 'United States', 'United Arab Emirates', 'South Africa', 'Switzerland', 'Cayman Islands', 'Singapore', 'Netherlands', 'Hong Kong', 'Russia', 'Cyprus', 'Panama', 'British Virgin Islands', 'Luxembourg', 'France', 'Germany', 'Kenya', 'China'];
const HIGH_RISK_COUNTRIES = ['Cayman Islands', 'British Virgin Islands', 'Panama', 'Cyprus', 'Russia', 'Switzerland', 'Luxembourg'];
const TXN_TYPES = ['Wire Transfer', 'Cash Deposit', 'Cryptocurrency', 'International Transfer', 'SWIFT', 'Mobile Money', 'POS Transaction'];
const AI_MODELS = ['Random Forest', 'SVM', 'Logistic Regression', 'K-Means', 'Autoencoder', 'LSTM'];
const FIRST_NAMES = ['Chidi', 'Amaka', 'Kofi', 'Aisha', 'James', 'Fatima', 'David', 'Ngozi', 'Tunde', 'Grace', 'Ahmed', 'Blessing', 'Emeka', 'Linda', 'Yusuf', 'Mary', 'Ibrahim', 'Patricia', 'Segun', 'Joy'];
const LAST_NAMES = ['Okafor', 'Mensah', 'Adeyemi', 'Bello', 'Smith', 'Ibrahim', 'Eze', 'Okonkwo', 'Abubakar', 'Johnson', 'Hassan', 'Nwosu', 'Williams', 'Suleiman', 'Obi', 'Kamau', 'Diallo', 'Osei', 'Idris', 'Chukwu'];
const ORG_NAMES = ['Shell Corp Ltd.', 'Pacific Trade Co.', 'Nexus Holdings', 'EuroFin LLC', 'Apex Ventures', 'FinTech Corp', 'Atlas Commodities', 'Crestline Capital', 'Faisal Trading LLC', 'Meridian Logistics', 'BlueWave Imports', 'Falcon Resources', 'Golden Gate Ventures', 'Horizon Energy Ltd.', 'Sterling & Co.'];
const TYPOLOGY_FLAGS = ['Shell company pattern', 'Structuring detected', 'Offshore routing', 'Rapid layering', 'Multiple accounts', 'Unusual frequency', 'Crypto mixer detected', 'Fiat conversion', 'High velocity', 'Sub-threshold structuring', 'High-risk jurisdiction', 'Corporate structuring', 'No business relationship', 'Tax haven destination', 'Round-number transfers'];

function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function randFloat(min, max, dp = 2) { return Number((Math.random() * (max - min) + min).toFixed(dp)); }
function pick(arr) { return arr[randInt(0, arr.length - 1)]; }
function pickMany(arr, n) {
  const copy = [...arr];
  const out = [];
  for (let i = 0; i < n && copy.length; i++) {
    out.push(copy.splice(randInt(0, copy.length - 1), 1)[0]);
  }
  return out;
}
function daysAgo(d) {
  const date = new Date();
  date.setDate(date.getDate() - d);
  date.setHours(randInt(0, 23), randInt(0, 59), randInt(0, 59));
  return date.toISOString();
}
function minutesAgo(m) {
  return new Date(Date.now() - m * 60000).toISOString();
}

function seedUsers() {
  if (!isEmpty('users')) { console.log('Users already seeded — skipping.'); return; }

  const insert = db.prepare(`
    INSERT INTO users (username, password_hash, full_name, role, email, phone, status, created_at, last_login, is_online)
    VALUES (@username, @password_hash, @full_name, @role, @email, @phone, @status, @created_at, @last_login, @is_online)
  `);

  insert.run({
    username: 'admin', password_hash: hashPassword('admin123'), full_name: 'System Administrator',
    role: 'admin', email: 'admin@amlplatform.local', phone: '+234-800-000-0001',
    status: 'active', created_at: daysAgo(120), last_login: minutesAgo(5), is_online: 1
  });

  const analysts = [
    ['j.analyst', 'Joy Analyst', 'j.analyst@amlplatform.local'],
    ['m.thompson', 'Michael Thompson', 'm.thompson@amlplatform.local'],
    ['a.kofi', 'Ama Kofi', 'a.kofi@amlplatform.local'],
    ['s.bello', 'Sade Bello', 's.bello@amlplatform.local']
  ];
  analysts.forEach(([username, fullName, email], i) => {
    insert.run({
      username, password_hash: hashPassword('analyst123'), full_name: fullName, role: 'analyst',
      email, phone: `+234-800-000-00${i + 2}`, status: 'active',
      created_at: daysAgo(randInt(20, 90)), last_login: minutesAgo(randInt(2, 600)), is_online: i < 2 ? 1 : 0
    });
  });

  console.log('✓ Seeded 1 admin + 4 analyst accounts (admin/admin123, analyst password: analyst123)');
}

function seedAccounts(count = 60) {
  if (!isEmpty('accounts')) { console.log('Accounts already seeded — skipping.'); return; }

  const insert = db.prepare(`
    INSERT INTO accounts (account_number, holder_name, account_type, country, kyc_level, risk_rating, opened_at, is_watchlisted)
    VALUES (@account_number, @holder_name, @account_type, @country, @kyc_level, @risk_rating, @opened_at, @is_watchlisted)
  `);

  const accountTypes = ['Individual Savings', 'Individual Current', 'Corporate', 'Domiciliary'];
  const kycLevels = ['basic', 'standard', 'standard', 'enhanced'];

  for (let i = 0; i < count; i++) {
    const isOrg = Math.random() < 0.35;
    const holder = isOrg ? pick(ORG_NAMES) : `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
    const risk = Math.random() < 0.15 ? 'high' : Math.random() < 0.4 ? 'medium' : 'low';
    insert.run({
      account_number: `ACC-${10000 + i}`,
      holder_name: holder,
      account_type: isOrg ? 'Corporate' : pick(accountTypes.slice(0, 2)),
      country: pick(COUNTRIES),
      kyc_level: risk === 'high' ? 'enhanced' : pick(kycLevels),
      risk_rating: risk,
      opened_at: daysAgo(randInt(30, 1500)),
      is_watchlisted: risk === 'high' && Math.random() < 0.3 ? 1 : 0
    });
  }
  console.log(`✓ Seeded ${count} synthetic accounts`);
}

function seedRules() {
  if (!isEmpty('rules')) { console.log('Rules already seeded — skipping.'); return; }

  const insert = db.prepare(`
    INSERT INTO rules (rule_name, description, rule_type, parameter_field, operator, threshold_value, ai_risk_weight, is_active, created_by, created_at, updated_at)
    VALUES (@rule_name, @description, @rule_type, @parameter_field, @operator, @threshold_value, @ai_risk_weight, @is_active, @created_by, @created_at, @updated_at)
  `);

  const rules = [
    { rule_name: 'Large Cash Deposit Threshold', description: 'Flags single cash deposits exceeding the statutory reporting threshold.', rule_type: 'threshold', parameter_field: 'amount', operator: '>', threshold_value: 5000000, ai_risk_weight: 0.35 },
    { rule_name: 'Structuring Detection (Sub-Threshold)', description: 'Flags repeated deposits just below the reporting threshold within 72 hours.', rule_type: 'pattern', parameter_field: 'amount_frequency_72h', operator: '>=', threshold_value: 3, ai_risk_weight: 0.4 },
    { rule_name: 'High-Risk Jurisdiction Transfer', description: 'Flags transfers to or from jurisdictions on the high-risk country list.', rule_type: 'geography', parameter_field: 'dest_country_risk', operator: '=', threshold_value: 1, ai_risk_weight: 0.3 },
    { rule_name: 'Rapid Account Velocity', description: 'Flags accounts with an unusually high transaction frequency in a short window.', rule_type: 'frequency', parameter_field: 'txn_count_24h', operator: '>', threshold_value: 8, ai_risk_weight: 0.25 },
    { rule_name: 'Cryptocurrency Conversion Flag', description: 'Flags transactions involving cryptocurrency-to-fiat conversion above a set value.', rule_type: 'pattern', parameter_field: 'crypto_amount', operator: '>', threshold_value: 2000000, ai_risk_weight: 0.45 },
    { rule_name: 'Dormant Account Reactivation', description: 'Flags large transactions on accounts dormant for over 180 days.', rule_type: 'pattern', parameter_field: 'dormancy_days', operator: '>', threshold_value: 180, ai_risk_weight: 0.2 },
    { rule_name: 'Round-Number Transfer Pattern', description: 'Flags transactions with suspiciously round amounts, often indicative of informal structuring.', rule_type: 'pattern', parameter_field: 'amount_roundness', operator: '=', threshold_value: 1, ai_risk_weight: 0.15 },
    { rule_name: 'Watchlist Match', description: 'Flags any transaction involving an account or entity present on the active watchlist.', rule_type: 'pattern', parameter_field: 'watchlist_match', operator: '=', threshold_value: 1, ai_risk_weight: 0.5, is_active: 1 },
  ];

  rules.forEach((r, i) => {
    insert.run({
      ...r,
      is_active: r.is_active !== undefined ? r.is_active : (Math.random() < 0.85 ? 1 : 0),
      created_by: 1,
      created_at: daysAgo(randInt(40, 110)),
      updated_at: Math.random() < 0.4 ? daysAgo(randInt(1, 30)) : null
    });
  });
  console.log(`✓ Seeded ${rules.length} detection rules`);
}

function seedWatchlist() {
  if (!isEmpty('watchlist')) { console.log('Watchlist already seeded — skipping.'); return; }

  const insert = db.prepare(`
    INSERT INTO watchlist (entity_name, entity_type, account_number, reason, source_list, risk_level, added_by, added_at, status)
    VALUES (@entity_name, @entity_type, @account_number, @reason, @source_list, @risk_level, @added_by, @added_at, @status)
  `);

  const entries = [
    { entity_name: 'Anonymous Crypto Holdings Ltd.', entity_type: 'organisation', account_number: 'ACC-10042', reason: 'Linked to crypto mixing service flagged in prior STR.', source_list: 'Internal Watchlist', risk_level: 'critical' },
    { entity_name: 'Northbridge Offshore Trust', entity_type: 'organisation', account_number: 'ACC-10018', reason: 'Beneficial ownership could not be verified during KYC review.', source_list: 'Internal Watchlist', risk_level: 'high' },
    { entity_name: 'Yusuf Abubakar', entity_type: 'individual', account_number: 'ACC-10007', reason: 'Politically Exposed Person (PEP) — enhanced due diligence required.', source_list: 'PEP Register', risk_level: 'high' },
    { entity_name: 'Falcon Resources', entity_type: 'organisation', account_number: 'ACC-10033', reason: 'Subject of ongoing regulatory inquiry in country of incorporation.', source_list: 'FATF Advisory', risk_level: 'critical' },
    { entity_name: 'Pacific Trade Co.', entity_type: 'organisation', account_number: 'ACC-10011', reason: 'Multiple shell-company indicators identified in Chapter 4 case review.', source_list: 'Internal Watchlist', risk_level: 'high' },
    { entity_name: 'Ibrahim Hassan', entity_type: 'individual', account_number: null, reason: 'Name match against international sanctions list (unconfirmed).', source_list: 'OFAC Sanctions List', risk_level: 'medium' },
  ];

  entries.forEach(e => insert.run({ ...e, added_by: 1, added_at: daysAgo(randInt(5, 100)), status: 'active' }));
  console.log(`✓ Seeded ${entries.length} watchlist entries`);
}

function seedTransactionsAndDerived(count = 150) {
  if (!isEmpty('transactions')) { console.log('Transactions already seeded — skipping.'); return; }

  const accounts = db.prepare('SELECT id, account_number, holder_name, country, risk_rating FROM accounts').all();
  const insertTxn = db.prepare(`
    INSERT INTO transactions (txn_ref, account_id, txn_datetime, txn_type, amount, currency, origin_country, dest_country, purpose, ai_model, risk_score, risk_level, status, flags, reviewed_by, created_at)
    VALUES (@txn_ref, @account_id, @txn_datetime, @txn_type, @amount, @currency, @origin_country, @dest_country, @purpose, @ai_model, @risk_score, @risk_level, @status, @flags, @reviewed_by, @created_at)
  `);

  const purposes = ['Business payment', 'Personal transfer', 'Trade finance', 'Salary payment', 'Investment', 'Family remittance', 'Loan repayment', 'Property purchase', 'Consulting fee', 'Savings deposit', 'Business expense', 'Equipment purchase'];

  const txns = [];

  for (let i = 0; i < count; i++) {
    const account = pick(accounts);
    const isHighRiskAccount = account.risk_rating === 'high';
    const skew = isHighRiskAccount ? 0.6 : 0.12; // probability this txn leans suspicious

    let riskScore, riskLevel, status, flags, aiModel;
    const roll = Math.random();

    if (roll < skew * 0.5) {
      riskScore = randFloat(80, 97, 0);
      riskLevel = 'high';
      status = pick(['suspicious', 'flagged']);
      flags = pickMany(TYPOLOGY_FLAGS, randInt(2, 4));
      aiModel = pick(['LSTM', 'Random Forest', 'Autoencoder']);
    } else if (roll < skew) {
      riskScore = randFloat(55, 79, 0);
      riskLevel = randFloat(0, 1) < 0.5 ? 'high' : 'medium';
      status = pick(['flagged', 'pending']);
      flags = pickMany(TYPOLOGY_FLAGS, randInt(1, 2));
      aiModel = pick(AI_MODELS);
    } else if (roll < skew + 0.15) {
      riskScore = randFloat(35, 60, 0);
      riskLevel = 'medium';
      status = pick(['pending', 'normal']);
      flags = Math.random() < 0.4 ? pickMany(TYPOLOGY_FLAGS, 1) : [];
      aiModel = pick(AI_MODELS);
    } else {
      riskScore = randFloat(2, 32, 0);
      riskLevel = 'low';
      status = 'normal';
      flags = [];
      aiModel = Math.random() < 0.5 ? 'Rule-Based' : pick(AI_MODELS);
    }

    const destCountry = riskLevel === 'high' && Math.random() < 0.6 ? pick(HIGH_RISK_COUNTRIES) : pick(COUNTRIES);
    const txnType = pick(TXN_TYPES);
    const amount = riskLevel === 'high'
      ? randInt(800000, 95000000)
      : riskLevel === 'medium'
        ? randInt(150000, 3000000)
        : randInt(2000, 800000);

    const txn = {
      txn_ref: `TXN-${String(1000 + i).padStart(5, '0')}`,
      account_id: account.id,
      txn_datetime: daysAgo(randInt(0, 45)),
      txn_type: txnType,
      amount,
      currency: pick(['NGN', 'USD', 'EUR', 'GBP']),
      origin_country: account.country,
      dest_country: destCountry,
      purpose: pick(purposes),
      ai_model: aiModel,
      risk_score: riskScore,
      risk_level: riskLevel,
      status,
      flags: JSON.stringify(flags),
      reviewed_by: status === 'normal' && Math.random() < 0.3 ? 1 : null,
      created_at: daysAgo(randInt(0, 45))
    };

    const result = insertTxn.run(txn);
    txns.push({ id: result.lastInsertRowid, ...txn, account });
  }

  console.log(`✓ Seeded ${count} synthetic transactions`);
  return txns;
}

function seedAlertsCasesAndSTRs(txns) {
  if (!isEmpty('alerts')) { console.log('Alerts already seeded — skipping.'); return; }

  const insertAlert = db.prepare(`
    INSERT INTO alerts (transaction_id, title, description, severity, ai_model, status, assigned_to, created_at, resolved_at)
    VALUES (@transaction_id, @title, @description, @severity, @ai_model, @status, @assigned_to, @created_at, @resolved_at)
  `);
  const insertCase = db.prepare(`
    INSERT INTO cases (case_ref, alert_id, account_id, case_type, amount, currency, priority, status, assigned_to, notes, opened_at, closed_at)
    VALUES (@case_ref, @alert_id, @account_id, @case_type, @amount, @currency, @priority, @status, @assigned_to, @notes, @opened_at, @closed_at)
  `);
  const insertSTR = db.prepare(`
    INSERT INTO str_reports (str_ref, case_id, account_id, amount, currency, reason, filed_by, filed_at, status, regulatory_ref)
    VALUES (@str_ref, @case_id, @account_id, @amount, @currency, @reason, @filed_by, @filed_at, @status, @regulatory_ref)
  `);

  const flaggedTxns = txns.filter(t => t.status === 'suspicious' || t.status === 'flagged');
  const analystIds = [2, 3, 4, 5];

  let alertCount = 0, caseCount = 0, strCount = 0;

  flaggedTxns.forEach((txn, idx) => {
    const flags = JSON.parse(txn.flags || '[]');
    const severity = txn.risk_level === 'high' ? (txn.risk_score >= 90 ? 'critical' : 'high') : 'medium';
    const alertStatus = Math.random() < 0.3 ? 'resolved' : Math.random() < 0.5 ? 'investigating' : 'open';
    const createdMinutesAgo = randInt(2, 4000);

    const alertResult = insertAlert.run({
      transaction_id: txn.id,
      title: `${severity === 'critical' ? 'Critical' : severity === 'high' ? 'High' : 'Medium'}: ${flags[0] || 'Suspicious Activity Detected'}`,
      description: `${txn.ai_model} flagged ${txn.txn_ref} (${txn.currency} ${txn.amount.toLocaleString()}) on account ${txn.account.account_number}. Risk score: ${txn.risk_score}%. Identified patterns: ${flags.join(', ') || 'general anomaly'}.`,
      severity,
      ai_model: txn.ai_model,
      status: alertStatus,
      assigned_to: pick(analystIds),
      created_at: minutesAgo(createdMinutesAgo),
      resolved_at: alertStatus === 'resolved' ? minutesAgo(createdMinutesAgo - randInt(10, 120)) : null
    });
    alertCount++;

    // ~55% of flagged/suspicious transactions escalate to a formal case
    if (Math.random() < 0.55) {
      const priority = severity === 'critical' ? 'critical' : severity === 'high' ? 'high' : 'medium';
      const caseStatus = pick(['open', 'investigating', 'investigating', 'pending_str', 'str_filed', 'closed']);
      const caseRef = `CASE-${String(1 + caseCount).padStart(3, '0')}`;

      const caseResult = insertCase.run({
        case_ref: caseRef,
        alert_id: alertResult.lastInsertRowid,
        account_id: txn.account_id,
        case_type: flags[0] || 'Suspicious Activity',
        amount: txn.amount,
        currency: txn.currency,
        priority,
        status: caseStatus,
        assigned_to: pick(analystIds),
        notes: `Investigation opened following ${severity} alert on ${txn.txn_ref}. ${flags.length ? 'Typology indicators: ' + flags.join(', ') + '.' : ''}`,
        opened_at: minutesAgo(createdMinutesAgo - 5),
        closed_at: caseStatus === 'closed' ? minutesAgo(randInt(1, createdMinutesAgo - 10)) : null
      });
      caseCount++;

      // Cases that reached str_filed or closed-after-confirmation get an STR record
      if (caseStatus === 'str_filed' || (caseStatus === 'closed' && Math.random() < 0.4)) {
        strCount++;
        insertSTR.run({
          str_ref: `STR-2026-${String(strCount).padStart(3, '0')}`,
          case_id: caseResult.lastInsertRowid,
          account_id: txn.account_id,
          amount: txn.amount,
          currency: txn.currency,
          reason: `${flags.join('; ') || 'Suspicious transaction pattern'} identified on account ${txn.account.account_number}, consistent with potential money laundering activity under review in case ${caseRef}.`,
          filed_by: pick(analystIds),
          filed_at: minutesAgo(createdMinutesAgo - 20).split('T')[0],
          status: caseStatus === 'str_filed' ? 'submitted' : pick(['draft', 'submitted', 'acknowledged']),
          regulatory_ref: Math.random() < 0.6 ? `NFIU-REF-${randInt(10000, 99999)}` : null
        });
      }
    }
  });

  console.log(`✓ Seeded ${alertCount} alerts, ${caseCount} cases, ${strCount} STR reports`);
}

function seedAuditLogs() {
  if (!isEmpty('audit_logs')) { console.log('Audit logs already seeded — skipping.'); return; }

  const insert = db.prepare(`
    INSERT INTO audit_logs (user_id, username, action, entity_type, entity_ref, details, ip_address, created_at)
    VALUES (@user_id, @username, @action, @entity_type, @entity_ref, @details, @ip_address, @created_at)
  `);

  const actions = [
    { user_id: 1, username: 'admin', action: 'LOGIN_SUCCESS', entity_type: 'session', entity_ref: null },
    { user_id: 2, username: 'j.analyst', action: 'LOGIN_SUCCESS', entity_type: 'session', entity_ref: null },
    { user_id: 1, username: 'admin', action: 'USER_CREATED', entity_type: 'user', entity_ref: 's.bello' },
    { user_id: 2, username: 'j.analyst', action: 'CASE_STATUS_UPDATED', entity_type: 'case', entity_ref: 'CASE-003' },
    { user_id: 2, username: 'j.analyst', action: 'STR_SUBMITTED', entity_type: 'str_report', entity_ref: 'STR-2026-001' },
    { user_id: 3, username: 'm.thompson', action: 'ALERT_RESOLVED', entity_type: 'alert', entity_ref: 'ALERT-014' },
    { user_id: 1, username: 'admin', action: 'RULE_UPDATED', entity_type: 'rule', entity_ref: 'Large Cash Deposit Threshold' },
    { user_id: 1, username: 'admin', action: 'WATCHLIST_ENTRY_ADDED', entity_type: 'watchlist', entity_ref: 'Falcon Resources' },
    { user_id: 4, username: 'a.kofi', action: 'LOGIN_FAILED', entity_type: 'session', entity_ref: null, details: { reason: 'incorrect password' } },
    { user_id: 4, username: 'a.kofi', action: 'LOGIN_SUCCESS', entity_type: 'session', entity_ref: null },
    { user_id: 2, username: 'j.analyst', action: 'TRANSACTION_REVIEWED', entity_type: 'transaction', entity_ref: 'TXN-01002' },
    { user_id: 1, username: 'admin', action: 'SYSTEM_SETTING_UPDATED', entity_type: 'system_settings', entity_ref: 'risk_threshold_high' },
    { user_id: null, username: 'unknown', action: 'LOGIN_FAILED', entity_type: 'session', entity_ref: null, details: { reason: 'unknown username', attempted: 'root' } },
    { user_id: 1, username: 'admin', action: 'USER_DELETED', entity_type: 'user', entity_ref: 'test.account' },
    { user_id: 3, username: 'm.thompson', action: 'CASE_CREATED', entity_type: 'case', entity_ref: 'CASE-009' },
  ];

  // Generate a larger trail by repeating with varied timestamps/users for realism
  const expanded = [];
  for (let i = 0; i < 60; i++) {
    const base = pick(actions);
    expanded.push({ ...base, created_at: minutesAgo(randInt(1, 7000)), ip_address: `41.${randInt(1, 254)}.${randInt(1, 254)}.${randInt(1, 254)}`, details: base.details ? JSON.stringify(base.details) : null });
  }

  expanded
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .forEach(entry => insert.run(entry));

  console.log(`✓ Seeded ${expanded.length} audit log entries`);
}

function seedSystemSettings() {
  if (!isEmpty('system_settings')) { console.log('System settings already seeded — skipping.'); return; }

  const insert = db.prepare(`
    INSERT INTO system_settings (key, value, updated_by, updated_at)
    VALUES (@key, @value, @updated_by, @updated_at)
  `);

  const settings = [
    { key: 'risk_threshold_high', value: '75' },
    { key: 'risk_threshold_medium', value: '40' },
    { key: 'session_timeout_minutes', value: '480' },
    { key: 'str_regulator_name', value: 'Nigerian Financial Intelligence Unit (NFIU)' },
    { key: 'platform_name', value: 'AML Research Platform' },
    { key: 'institution_name', value: 'Caleb University AML Research Project' },
    { key: 'currency_default', value: 'NGN' },
    { key: 'audit_retention_days', value: '365' },
    { key: 'alert_auto_escalate_score', value: '90' },
  ];

  settings.forEach(s => insert.run({ ...s, updated_by: 1, updated_at: daysAgo(randInt(1, 60)) }));
  console.log(`✓ Seeded ${settings.length} system settings`);
}

function runSeed() {
  console.log('--- Seeding database ---');
  seedUsers();
  seedAccounts(60);
  seedRules();
  seedWatchlist();
  const txns = seedTransactionsAndDerived(150);
  if (txns) seedAlertsCasesAndSTRs(txns);
  seedAuditLogs();
  seedSystemSettings();
  console.log('--- Seeding complete ---\n');
}

module.exports = { runSeed };
