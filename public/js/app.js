// ===================== GLOBAL STATE =====================
let currentUser = null;

const PAGES = {
  'admin-dashboard': 'Dashboard', 'admin-users': 'User Management', 'admin-rules': 'Rules & Thresholds',
  'admin-watchlist': 'Watchlist Management', 'admin-audit': 'Audit Logs', 'admin-analytics': 'Analytics',
  'admin-settings': 'System Settings',
  'analyst-dashboard': 'Dashboard', 'analyst-transactions': 'Transactions', 'analyst-alerts': 'Alerts',
  'analyst-cases': 'Case Management', 'analyst-risk': 'Risk Scoring', 'analyst-strs': 'STR Reports',
  'analyst-profile': 'Profile'
};
const BREAD = {
  'admin-dashboard': 'Home &rsaquo; Dashboard', 'admin-users': 'Administration &rsaquo; User Management',
  'admin-rules': 'Administration &rsaquo; Rules &amp; Thresholds', 'admin-watchlist': 'Administration &rsaquo; Watchlist Management',
  'admin-audit': 'Administration &rsaquo; Audit Logs', 'admin-analytics': 'Insights &rsaquo; Analytics',
  'admin-settings': 'Insights &rsaquo; System Settings',
  'analyst-dashboard': 'Home &rsaquo; Dashboard', 'analyst-transactions': 'Monitoring &rsaquo; Transactions',
  'analyst-alerts': 'Monitoring &rsaquo; Alerts', 'analyst-cases': 'Monitoring &rsaquo; Case Management',
  'analyst-risk': 'Monitoring &rsaquo; Risk Scoring', 'analyst-strs': 'Monitoring &rsaquo; STR Reports',
  'analyst-profile': 'Account &rsaquo; Profile'
};

// ===================== INIT =====================
window.addEventListener('DOMContentLoaded', async () => {
  await loadSession();
  const home = currentUser.role === 'admin' ? 'admin-dashboard' : 'analyst-dashboard';
  goTo(home, document.querySelector(`.nav-item[data-page="${home}"]`));
});

async function loadSession() {
  try {
    const res = await fetch('/api/auth/me');
    const data = await res.json();
    if (!data.authenticated) { window.location.href = '/login.html'; return; }
    currentUser = data.user;
    renderUserInfo();
  } catch (e) {
    window.location.href = '/login.html';
  }
}

function renderUserInfo() {
  const initials = currentUser.fullName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  document.getElementById('sbAvatar').textContent = initials;
  document.getElementById('sbUname').textContent = currentUser.fullName;
  document.getElementById('sbUrole').textContent = '@' + currentUser.username;
  document.getElementById('tbAvatar').textContent = initials;
  document.getElementById('tbName').textContent = currentUser.fullName;
  document.getElementById('tbRole').textContent = currentUser.role === 'admin' ? 'Administrator' : 'Compliance Analyst';

  const pill = document.getElementById('rolePill');
  pill.textContent = currentUser.role === 'admin' ? 'Administrator' : 'Compliance Analyst';

  if (currentUser.role === 'admin') {
    document.getElementById('adminNav').style.display = '';
  } else {
    document.getElementById('analystNav').style.display = '';
  }
}

async function logout() {
  await fetch('/api/auth/logout', { method: 'POST' });
  window.location.href = '/login.html';
}

// ===================== NAVIGATION =====================
function goTo(id, el) {
  const isAdminPage = id.startsWith('admin-');
  if (isAdminPage && (!currentUser || currentUser.role !== 'admin')) {
    showToast('Admin access required', 'error');
    return;
  }
  const isAnalystPage = id.startsWith('analyst-');
  if (isAnalystPage && (!currentUser || currentUser.role !== 'analyst')) {
    // Admins viewing analyst-only pages isn't part of this design; block it cleanly.
    showToast('This page is only available to Compliance Analysts', 'error');
    return;
  }

  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  const pg = document.getElementById('pg-' + id);
  if (pg) pg.classList.add('active');

  document.getElementById('pgTitle').textContent = PAGES[id] || id;
  document.getElementById('pgBread').innerHTML = BREAD[id] || '';

  if (el) el.classList.add('active');
  else {
    const navEl = document.querySelector(`.nav-item[data-page="${id}"]`);
    if (navEl) navEl.classList.add('active');
  }

  if (window.innerWidth <= 1024) document.getElementById('sidebar').classList.remove('open');

  const loaders = {
    'admin-dashboard': loadAdminDashboard, 'admin-users': loadUsers, 'admin-rules': loadRules,
    'admin-watchlist': loadWatchlist, 'admin-audit': loadAuditLogs, 'admin-analytics': loadAnalytics,
    'admin-settings': loadSettings,
    'analyst-dashboard': loadAnalystDashboard, 'analyst-transactions': loadTransactions, 'analyst-alerts': loadAlerts,
    'analyst-cases': loadCases, 'analyst-risk': loadRiskScoring, 'analyst-strs': loadSTRs,
    'analyst-profile': loadProfile
  };
  if (loaders[id]) loaders[id]();

  window.scrollTo(0, 0);
}

function toggleSB() { document.getElementById('sidebar').classList.toggle('open'); }

// ===================== TOAST =====================
function showToast(msg, type = '') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'toast show ' + type;
  setTimeout(() => { t.className = 'toast ' + type; }, 3000);
}

// ===================== MODAL HELPERS =====================
function closeModal(id) { document.getElementById(id).classList.remove('open'); }
function openModalEl(id) { document.getElementById(id).classList.add('open'); }
document.addEventListener('click', (e) => {
  if (e.target.classList.contains('modal')) e.target.classList.remove('open');
});

// ===================== API HELPER =====================
async function api(path, options = {}) {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...options });
  if (res.status === 401) { window.location.href = '/login.html'; return null; }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// ===================== UTILS =====================
function capitalize(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
function timeAgo(iso) {
  if (!iso) return '—';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return mins + ' min ago';
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return hrs + ' hr ago';
  const days = Math.floor(hrs / 24);
  return days + ' day' + (days > 1 ? 's' : '') + ' ago';
}

const STATUS_BADGE = { suspicious: 'b-r', flagged: 'b-y', normal: 'b-g', pending: 'b-b', reviewed: 'b-gr' };
const PRIORITY_BADGE = { critical: 'b-r', high: 'b-y', medium: 'b-b', low: 'b-gr' };

// =========================================================================
// ADMIN: DASHBOARD
// =========================================================================
async function loadAdminDashboard() {
  try {
    const s = await api('/api/dashboard/admin');
    if (!s) return;

    document.getElementById('adminStatsGrid').innerHTML = `
      <div class="stat-card"><div class="stat-head"><div class="stat-label">Total Users</div><div class="stat-icon ico-b">&#128100;</div></div><div class="stat-val">${s.totalUsers}</div><div class="stat-sub neu">${s.onlineUsers} currently online</div></div>
      <div class="stat-card info"><div class="stat-head"><div class="stat-label">Total Transactions</div><div class="stat-icon ico-p">&#128179;</div></div><div class="stat-val">${s.totalTxns.toLocaleString()}</div></div>
      <div class="stat-card success"><div class="stat-head"><div class="stat-label">Active Rules</div><div class="stat-icon ico-g">&#9881;&#65039;</div></div><div class="stat-val">${s.activeRules}</div></div>
      <div class="stat-card warning"><div class="stat-head"><div class="stat-label">Watchlist Entries</div><div class="stat-icon ico-y">&#128065;&#65039;</div></div><div class="stat-val">${s.watchlistCount}</div></div>
      <div class="stat-card danger"><div class="stat-head"><div class="stat-label">Open Alerts</div><div class="stat-icon ico-r">&#128276;</div></div><div class="stat-val">${s.openAlerts}</div></div>
      <div class="stat-card"><div class="stat-head"><div class="stat-label">STRs Filed</div><div class="stat-icon ico-b">&#128196;</div></div><div class="stat-val">${s.strsFiled}</div></div>
    `;

    document.getElementById('adminRecentAudit').innerHTML = s.recentAuditLogs.length
      ? `<div>${s.recentAuditLogs.map(l => `
          <div class="tl-entry">
            <div class="tl-dot ${l.action.includes('FAILED') || l.action.includes('DELETED') ? 'danger' : l.action.includes('SUCCESS') ? 'success' : ''}"></div>
            <div class="tl-body">
              <div class="tl-action">${l.action.replace(/_/g, ' ')}</div>
              <div class="tl-meta">${l.username} &middot; ${l.entity_ref || l.entity_type || ''} &middot; ${timeAgo(l.created_at)}</div>
            </div>
          </div>`).join('')}</div>`
      : '<div class="empty-state"><div class="icon">&#128220;</div>No activity yet</div>';

    document.getElementById('adminRecentUsers').innerHTML = s.recentUsers.map(u => `
      <tr>
        <td><span class="status-dot ${u.isOnline ? 'online' : 'offline'}"></span>${u.fullName}</td>
        <td><span class="badge ${u.role === 'admin' ? 'b-p' : 'b-b'}">${capitalize(u.role)}</span></td>
        <td>${u.isOnline ? '<span class="badge b-g">Online</span>' : '<span class="badge b-gr">Offline</span>'}</td>
      </tr>`).join('');
  } catch (e) {
    showToast('Failed to load dashboard: ' + e.message, 'error');
  }
}

// =========================================================================
// ADMIN: USER MANAGEMENT
// =========================================================================
async function loadUsers() {
  try {
    const users = await api('/api/admin/users');
    if (!users) return;
    document.getElementById('userBody').innerHTML = users.map(u => `
      <tr>
        <td><span class="status-dot ${u.isOnline ? 'online' : 'offline'}"></span>${u.isOnline ? 'Online' : 'Offline'}</td>
        <td class="mono">${u.username}</td>
        <td>${u.fullName}</td>
        <td><span class="badge ${u.role === 'admin' ? 'b-p' : 'b-b'}">${capitalize(u.role)}</span></td>
        <td style="font-size:.74rem;">${u.lastLogin ? formatDateTime(u.lastLogin) : 'Never'}</td>
        <td style="font-size:.74rem;">${formatDateTime(u.createdAt)}</td>
        <td>${u.id !== currentUser.id ? `<button class="btn btn-d btn-xs" onclick="deleteUser(${u.id},'${u.username}')">Delete</button>` : '<span style="font-size:.7rem;color:var(--muted);">(you)</span>'}</td>
      </tr>`).join('');
  } catch (e) { showToast('Failed to load users: ' + e.message, 'error'); }
}
function openUserModal() { document.getElementById('userForm').reset(); openModalEl('userModal'); }
async function submitUser(e) {
  e.preventDefault();
  try {
    await api('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify({
        fullName: document.getElementById('user-fullname').value,
        username: document.getElementById('user-username').value,
        password: document.getElementById('user-password').value,
        email: document.getElementById('user-email').value,
        role: document.getElementById('user-role').value
      })
    });
    showToast('User created successfully', 'success');
    closeModal('userModal');
    loadUsers();
  } catch (e) { showToast('Failed to create user: ' + e.message, 'error'); }
}
async function deleteUser(id, username) {
  if (!confirm(`Delete user "${username}"? This cannot be undone.`)) return;
  try {
    await api('/api/admin/users/' + id, { method: 'DELETE' });
    showToast('User deleted', 'success');
    loadUsers();
  } catch (e) { showToast('Failed: ' + e.message, 'error'); }
}

// =========================================================================
// ADMIN: RULES & THRESHOLDS
// =========================================================================
async function loadRules() {
  try {
    const rules = await api('/api/admin/rules');
    if (!rules) return;
    document.getElementById('ruleBody').innerHTML = rules.map(r => `
      <tr>
        <td><label class="toggle"><input type="checkbox" ${r.is_active ? 'checked' : ''} onchange="toggleRule(${r.id}, this.checked)"/><span class="toggle-slider"></span></label></td>
        <td><strong>${r.rule_name}</strong><div style="font-size:.7rem;color:var(--muted);">${r.description || ''}</div></td>
        <td><span class="badge b-b">${capitalize(r.rule_type)}</span></td>
        <td class="mono">${r.parameter_field} ${r.operator} ${r.threshold_value}</td>
        <td>${r.ai_risk_weight}</td>
        <td style="font-size:.72rem;">${formatDateTime(r.created_at)}</td>
        <td><button class="btn btn-d btn-xs" onclick="deleteRule(${r.id})">Delete</button></td>
      </tr>`).join('');
  } catch (e) { showToast('Failed to load rules: ' + e.message, 'error'); }
}
function openRuleModal() { document.getElementById('ruleForm').reset(); openModalEl('ruleModal'); }
async function submitRule(e) {
  e.preventDefault();
  try {
    await api('/api/admin/rules', {
      method: 'POST',
      body: JSON.stringify({
        rule_name: document.getElementById('rule-name').value,
        description: document.getElementById('rule-description').value,
        rule_type: document.getElementById('rule-type').value,
        parameter_field: document.getElementById('rule-param').value,
        operator: document.getElementById('rule-operator').value,
        threshold_value: Number(document.getElementById('rule-threshold').value),
        ai_risk_weight: Number(document.getElementById('rule-weight').value)
      })
    });
    showToast('Rule created', 'success');
    closeModal('ruleModal');
    loadRules();
  } catch (e) { showToast('Failed: ' + e.message, 'error'); }
}
async function toggleRule(id, isActive) {
  try {
    await api('/api/admin/rules/' + id, { method: 'PATCH', body: JSON.stringify({ is_active: isActive ? 1 : 0 }) });
    showToast(isActive ? 'Rule activated' : 'Rule deactivated', 'success');
  } catch (e) { showToast('Failed: ' + e.message, 'error'); loadRules(); }
}
async function deleteRule(id) {
  if (!confirm('Delete this rule permanently?')) return;
  try {
    await api('/api/admin/rules/' + id, { method: 'DELETE' });
    showToast('Rule deleted', 'success');
    loadRules();
  } catch (e) { showToast('Failed: ' + e.message, 'error'); }
}

// =========================================================================
// ADMIN: WATCHLIST MANAGEMENT
// =========================================================================
async function loadWatchlist() {
  try {
    const entries = await api('/api/admin/watchlist');
    if (!entries) return;
    const riskBadge = { medium: 'b-y', high: 'b-r', critical: 'b-r' };
    document.getElementById('watchlistBody').innerHTML = entries.map(w => `
      <tr>
        <td><span class="badge ${riskBadge[w.risk_level] || 'b-gr'}">${capitalize(w.risk_level)}</span></td>
        <td><strong>${w.entity_name}</strong></td>
        <td>${capitalize(w.entity_type)}</td>
        <td class="mono">${w.account_number || '—'}</td>
        <td style="font-size:.76rem;max-width:240px;">${w.reason}</td>
        <td style="font-size:.74rem;">${w.source_list}</td>
        <td>${w.status === 'active' ? '<span class="badge b-g">Active</span>' : '<span class="badge b-gr">Removed</span>'}</td>
        <td>${w.status === 'active' ? `<button class="btn btn-s btn-xs" onclick="removeWatchlistEntry(${w.id})">Remove</button>` : ''}</td>
      </tr>`).join('');
  } catch (e) { showToast('Failed to load watchlist: ' + e.message, 'error'); }
}
function openWatchlistModal() { document.getElementById('watchlistForm').reset(); openModalEl('watchlistModal'); }
async function submitWatchlist(e) {
  e.preventDefault();
  try {
    await api('/api/admin/watchlist', {
      method: 'POST',
      body: JSON.stringify({
        entity_name: document.getElementById('wl-name').value,
        entity_type: document.getElementById('wl-type').value,
        account_number: document.getElementById('wl-account').value,
        reason: document.getElementById('wl-reason').value,
        source_list: document.getElementById('wl-source').value,
        risk_level: document.getElementById('wl-risk').value
      })
    });
    showToast('Entity added to watchlist', 'success');
    closeModal('watchlistModal');
    loadWatchlist();
  } catch (e) { showToast('Failed: ' + e.message, 'error'); }
}
async function removeWatchlistEntry(id) {
  if (!confirm('Remove this entity from the active watchlist?')) return;
  try {
    await api('/api/admin/watchlist/' + id, { method: 'PATCH', body: JSON.stringify({ status: 'removed' }) });
    showToast('Entry removed', 'success');
    loadWatchlist();
  } catch (e) { showToast('Failed: ' + e.message, 'error'); }
}

// =========================================================================
// ADMIN: AUDIT LOGS
// =========================================================================
let auditActionsLoaded = false;
async function loadAuditLogs() {
  try {
    if (!auditActionsLoaded) {
      const actions = await api('/api/admin/audit-logs/actions');
      const sel = document.getElementById('audit-action');
      actions.forEach(a => { const opt = document.createElement('option'); opt.value = a; opt.textContent = a.replace(/_/g, ' '); sel.appendChild(opt); });
      auditActionsLoaded = true;
    }
    const action = document.getElementById('audit-action').value;
    const username = document.getElementById('audit-user').value;
    const params = new URLSearchParams({ action, username });
    const logs = await api('/api/admin/audit-logs?' + params.toString());
    if (!logs) return;

    document.getElementById('auditBody').innerHTML = logs.length ? logs.map(l => `
      <tr>
        <td style="font-size:.74rem;">${formatDateTime(l.created_at)}</td>
        <td class="mono">${l.username}</td>
        <td><span class="badge ${l.action.includes('FAILED') ? 'b-r' : l.action.includes('DELETED') ? 'b-y' : 'b-b'}">${l.action.replace(/_/g, ' ')}</span></td>
        <td>${l.entity_type ? `${l.entity_type}${l.entity_ref ? ': ' + l.entity_ref : ''}` : '—'}</td>
        <td class="mono" style="font-size:.72rem;">${l.ip_address || '—'}</td>
      </tr>`).join('') : '<tr><td colspan="5" style="text-align:center;padding:2rem;color:var(--muted);">No audit log entries match the current filters.</td></tr>';
  } catch (e) { showToast('Failed to load audit logs: ' + e.message, 'error'); }
}

// =========================================================================
// ADMIN: ANALYTICS
// =========================================================================
function miniBarRow(label, value, total, colorClass) {
  const pct = total ? Math.round((value / total) * 100) : 0;
  return `
    <div class="mr">
      <span class="mn">${label}</span>
      <span style="display:flex;align-items:center;gap:.5rem;">
        <div class="pw" style="width:100px;"><div class="pb ${colorClass}" style="width:${pct}%;"></div></div>
        <span class="mv">${value}</span>
      </span>
    </div>`;
}
async function loadAnalytics() {
  try {
    const a = await api('/api/admin/analytics');
    if (!a) return;

    const statusTotal = a.byStatus.reduce((s, r) => s + r.c, 0);
    const statusColors = { suspicious: 'pb-r', flagged: 'pb-y', normal: 'pb-g', pending: 'pb-b', reviewed: 'pb-b' };
    document.getElementById('analyticsByStatus').innerHTML = a.byStatus.map(r => miniBarRow(capitalize(r.status), r.c, statusTotal, statusColors[r.status] || 'pb-b')).join('');

    const riskTotal = a.byRisk.reduce((s, r) => s + r.c, 0);
    const riskColors = { high: 'pb-r', medium: 'pb-y', low: 'pb-g' };
    document.getElementById('analyticsByRisk').innerHTML = a.byRisk.map(r => miniBarRow(capitalize(r.risk_level), r.c, riskTotal, riskColors[r.risk_level] || 'pb-b')).join('');

    document.getElementById('analyticsByModel').innerHTML = a.byModel.map(m => `
      <tr><td><strong>${m.ai_model}</strong></td><td>${m.c}</td><td>${m.avgRisk ? Number(m.avgRisk).toFixed(1) + '%' : '—'}</td></tr>
    `).join('');

    const caseStatusLabels = { open: 'Open', investigating: 'Investigating', pending_str: 'Pending STR', str_filed: 'STR Filed', closed: 'Closed' };
    const caseTotal = a.casesByStatus.reduce((s, r) => s + r.c, 0);
    document.getElementById('analyticsCases').innerHTML = a.casesByStatus.map(r => miniBarRow(caseStatusLabels[r.status] || r.status, r.c, caseTotal, 'pb-b')).join('') || '<div class="empty-state">No cases yet</div>';

    const strTotal = a.strsByStatus.reduce((s, r) => s + r.c, 0);
    document.getElementById('analyticsSTRs').innerHTML = a.strsByStatus.map(r => miniBarRow(capitalize(r.status), r.c, strTotal, 'pb-g')).join('') || '<div class="empty-state">No STRs yet</div>';

    const alertTotal = a.alertsBySeverity.reduce((s, r) => s + r.c, 0);
    const sevColors = { critical: 'pb-r', high: 'pb-y', medium: 'pb-b', low: 'pb-g' };
    document.getElementById('analyticsAlerts').innerHTML = a.alertsBySeverity.map(r => miniBarRow(capitalize(r.severity), r.c, alertTotal, sevColors[r.severity] || 'pb-b')).join('') || '<div class="empty-state">No alerts yet</div>';
  } catch (e) { showToast('Failed to load analytics: ' + e.message, 'error'); }
}

// =========================================================================
// ADMIN: SYSTEM SETTINGS
// =========================================================================
async function loadSettings() {
  try {
    const settings = await api('/api/admin/settings');
    if (!settings) return;
    document.getElementById('settingsBody').innerHTML = settings.map(s => `
      <div class="form-field">
        <label>${s.key.replace(/_/g, ' ')}</label>
        <div style="display:flex;gap:.5rem;">
          <input type="text" id="setting-${s.key}" value="${s.value}" style="flex:1;"/>
          <button class="btn btn-p btn-sm" onclick="saveSetting('${s.key}')">Save</button>
        </div>
      </div>`).join('');
  } catch (e) { showToast('Failed to load settings: ' + e.message, 'error'); }
}
async function saveSetting(key) {
  try {
    const value = document.getElementById('setting-' + key).value;
    await api('/api/admin/settings/' + key, { method: 'PATCH', body: JSON.stringify({ value }) });
    showToast('Setting updated', 'success');
  } catch (e) { showToast('Failed: ' + e.message, 'error'); }
}

// =========================================================================
// ANALYST: DASHBOARD
// =========================================================================
function alertHTML(a) {
  const cls = a.severity === 'critical' ? 'critical' : a.severity === 'medium' ? 'medium' : a.severity === 'low' ? 'low' : '';
  return `
    <div class="al-item ${cls}">
      <div class="al-row"><span class="al-title">${a.title}</span><span class="al-time">${timeAgo(a.created_at)}</span></div>
      <div class="al-desc">${a.description}</div>
      <div class="al-meta">Account: ${a.account_number || '—'} &middot; Model: ${a.ai_model}
        ${a.status === 'open' ? `&middot; <a href="javascript:resolveAlert(${a.id})">Mark Resolved</a>` : ''}
      </div>
    </div>`;
}
async function loadAnalystDashboard() {
  try {
    const s = await api('/api/dashboard/analyst');
    if (!s) return;

    document.getElementById('analystStatsGrid').innerHTML = `
      <div class="stat-card danger"><div class="stat-head"><div class="stat-label">Suspicious Transactions</div><div class="stat-icon ico-r">&#9888;&#65039;</div></div><div class="stat-val">${s.suspicious}</div></div>
      <div class="stat-card warning"><div class="stat-head"><div class="stat-label">Flagged for Review</div><div class="stat-icon ico-y">&#128269;</div></div><div class="stat-val">${s.flagged}</div></div>
      <div class="stat-card"><div class="stat-head"><div class="stat-label">Total Monitored</div><div class="stat-icon ico-b">&#128202;</div></div><div class="stat-val">${s.totalMonitored.toLocaleString()}</div></div>
      <div class="stat-card success"><div class="stat-head"><div class="stat-label">STRs Filed</div><div class="stat-icon ico-g">&#10003;</div></div><div class="stat-val">${s.strsFiled}</div></div>
      <div class="stat-card info"><div class="stat-head"><div class="stat-label">My Open Cases</div><div class="stat-icon ico-p">&#128203;</div></div><div class="stat-val">${s.myOpenCases}</div></div>
      <div class="stat-card danger"><div class="stat-head"><div class="stat-label">Critical Alerts</div><div class="stat-icon ico-r">&#128680;</div></div><div class="stat-val">${s.criticalAlerts}</div></div>
    `;

    document.getElementById('dashTxnBody').innerHTML = s.recentTxns.map(t => `
      <tr>
        <td class="mono">${t.txn_ref}</td><td>${t.account_number}</td><td>${t.currency} ${t.amount.toLocaleString()}</td>
        <td><span class="rv ${t.risk_level}">${t.risk_score}%</span></td>
        <td><span class="badge ${STATUS_BADGE[t.status] || 'b-gr'}">${capitalize(t.status)}</span></td>
        <td><button class="btn btn-s btn-xs" onclick="openTxnModal(${t.id})">View</button></td>
      </tr>`).join('');

    document.getElementById('dashAlertList').innerHTML = s.recentAlerts.length
      ? s.recentAlerts.map(a => alertHTML(a)).join('')
      : '<div class="empty-state"><div class="icon">&#10003;</div>No active alerts</div>';

    const badge = document.getElementById('navAlertBadge');
    if (s.openAlerts > 0) { badge.textContent = s.openAlerts; badge.style.display = ''; }
    else badge.style.display = 'none';
  } catch (e) { showToast('Failed to load dashboard: ' + e.message, 'error'); }
}

// =========================================================================
// ANALYST: TRANSACTIONS
// =========================================================================
async function loadTransactions() {
  const type = document.getElementById('f-type').value;
  const risk = document.getElementById('f-risk').value;
  const status = document.getElementById('f-stat').value;
  const search = document.getElementById('f-search').value;
  const params = new URLSearchParams({ type, risk, status, search });

  try {
    const txns = await api('/api/transactions?' + params.toString());
    if (!txns) return;

    document.getElementById('txnBody').innerHTML = txns.length ? txns.map(t => `
      <tr>
        <td class="mono">${t.txn_ref}</td>
        <td style="font-size:.72rem;color:var(--muted);">${formatDateTime(t.txn_datetime)}</td>
        <td><div class="mono">${t.account_number}</div><div style="font-size:.7rem;color:var(--muted);">${t.holder_name}</div></td>
        <td>${t.txn_type}</td>
        <td style="font-weight:700;">${t.currency} ${t.amount.toLocaleString()}</td>
        <td style="font-size:.74rem;">${t.origin_country} &rarr; ${t.dest_country}</td>
        <td>
          <div style="display:flex;align-items:center;gap:5px;">
            <div class="rb-wrap"><div class="rb rb-${t.risk_level}" style="width:${t.risk_score}%"></div></div>
            <span class="rv ${t.risk_level}">${t.risk_score}%</span>
          </div>
          <div style="font-size:.66rem;color:var(--muted);">${t.ai_model}</div>
        </td>
        <td><span class="badge ${STATUS_BADGE[t.status] || 'b-gr'}">${capitalize(t.status)}</span></td>
        <td><button class="btn btn-s btn-xs" onclick="openTxnModal(${t.id})">View</button></td>
      </tr>`).join('') : '<tr><td colspan="9" style="text-align:center;padding:2rem;color:var(--muted);">No transactions match the current filters.</td></tr>';
  } catch (e) { showToast('Failed to load transactions: ' + e.message, 'error'); }
}

async function openTxnModal(id) {
  try {
    const t = await api('/api/transactions/' + id);
    if (!t) return;
    document.getElementById('txnModalTitle').textContent = 'Transaction Details — ' + t.txn_ref;
    document.getElementById('txnModalBody').innerHTML = `
      <div class="dg">
        <div><div class="dl">Transaction Ref</div><div class="dv mono">${t.txn_ref}</div></div>
        <div><div class="dl">Date &amp; Time</div><div class="dv">${formatDateTime(t.txn_datetime)}</div></div>
        <div><div class="dl">Account Number</div><div class="dv mono">${t.account_number}</div></div>
        <div><div class="dl">Account Holder</div><div class="dv">${t.holder_name}</div></div>
        <div><div class="dl">Transaction Type</div><div class="dv">${t.txn_type}</div></div>
        <div><div class="dl">Amount</div><div class="dv" style="font-weight:800;font-size:1rem;">${t.currency} ${t.amount.toLocaleString()}</div></div>
        <div><div class="dl">Origin</div><div class="dv">${t.origin_country}</div></div>
        <div><div class="dl">Destination</div><div class="dv">${t.dest_country}</div></div>
        <div><div class="dl">Stated Purpose</div><div class="dv">${t.purpose || '—'}</div></div>
        <div><div class="dl">AI Model Used</div><div class="dv">${t.ai_model}</div></div>
        <div><div class="dl">AI Risk Score</div><div class="dv"><span class="rv ${t.risk_level}" style="font-size:1.1rem;">${t.risk_score}%</span></div></div>
        <div><div class="dl">Status</div><div class="dv"><span class="badge ${STATUS_BADGE[t.status] || 'b-gr'}">${t.status.toUpperCase()}</span></div></div>
      </div>
      <div class="divline"></div>
      <div style="margin-bottom:1.25rem;">
        <div class="dl" style="margin-bottom:.5rem;">Risk Flags Identified by AI Model</div>
        ${t.flags && t.flags.length ? t.flags.map(f => `<span class="badge b-r" style="margin:.2rem .2rem 0 0;">${f}</span>`).join('') : '<span class="badge b-g">No flags — Transaction appears normal</span>'}
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:.5rem;">
        <button class="btn btn-d btn-sm" onclick="fileSTRFromTxn(${t.id})">&#128680; File STR</button>
        <button class="btn btn-p btn-sm" onclick="createCaseFromTxn(${t.id})">&#128203; Open Case</button>
        <button class="btn btn-g btn-sm" onclick="markTxnReviewed(${t.id})">&#10003; Mark Reviewed</button>
      </div>
    `;
    openModalEl('txnModal');
  } catch (e) { showToast('Failed to load transaction: ' + e.message, 'error'); }
}
async function markTxnReviewed(id) {
  try {
    await api('/api/transactions/' + id, { method: 'PATCH', body: JSON.stringify({ status: 'reviewed' }) });
    showToast('Transaction marked as reviewed', 'success');
    closeModal('txnModal');
    loadTransactions();
  } catch (e) { showToast('Failed: ' + e.message, 'error'); }
}
async function createCaseFromTxn(txnId) {
  try {
    const t = await api('/api/transactions/' + txnId);
    closeModal('txnModal');
    document.getElementById('case-type').value = (t.flags && t.flags[0]) ? t.flags[0] : 'Suspicious Activity';
    document.getElementById('case-amount').value = t.amount;
    document.getElementById('case-currency').value = t.currency;
    document.getElementById('case-priority').value = t.risk_level === 'high' ? 'high' : 'medium';
    document.getElementById('caseForm').dataset.accountId = t.account_id;
    openModalEl('caseModal');
  } catch (e) { showToast('Failed: ' + e.message, 'error'); }
}
async function fileSTRFromTxn(txnId) {
  try {
    const t = await api('/api/transactions/' + txnId);
    closeModal('txnModal');
    document.getElementById('str-account').value = t.account_number;
    document.getElementById('str-amount').value = t.amount;
    document.getElementById('str-currency').value = t.currency;
    document.getElementById('str-reason').value = `AI model (${t.ai_model}) flagged this transaction with a risk score of ${t.risk_score}%. Identified patterns: ${(t.flags || []).join(', ') || 'N/A'}.`;
    document.getElementById('strForm').dataset.accountId = t.account_id;
    openModalEl('strModal');
  } catch (e) { showToast('Failed: ' + e.message, 'error'); }
}

// =========================================================================
// ANALYST: ALERTS
// =========================================================================
async function loadAlerts() {
  const severity = document.getElementById('alertFilter').value;
  try {
    const alerts = await api('/api/alerts?severity=' + severity);
    if (!alerts) return;
    document.getElementById('alertList').innerHTML = alerts.length
      ? alerts.map(a => alertHTML(a)).join('')
      : '<div class="empty-state"><div class="icon">&#128276;</div>No alerts found</div>';

    const stats = await api('/api/alerts/stats');
    const sevMap = { critical: 0, high: 0, medium: 0, low: 0 };
    stats.bySeverity.forEach(s => { sevMap[s.severity] = s.c; });
    document.getElementById('alertStats').innerHTML = `
      <div class="mr"><span class="mn">Critical</span><span class="mv" style="color:var(--danger);">${sevMap.critical}</span></div>
      <div class="mr"><span class="mn">High</span><span class="mv" style="color:var(--warning);">${sevMap.high}</span></div>
      <div class="mr"><span class="mn">Medium</span><span class="mv" style="color:var(--info);">${sevMap.medium}</span></div>
      <div class="mr"><span class="mn">Low</span><span class="mv" style="color:var(--muted);">${sevMap.low}</span></div>
      <div class="divline"></div>
      <div class="dl" style="margin-bottom:.5rem;">By AI Model</div>
      ${stats.byModel.map(m => `<div class="mr"><span class="mn">${m.ai_model}</span><span class="mv">${m.c}</span></div>`).join('')}
    `;
  } catch (e) { showToast('Failed to load alerts: ' + e.message, 'error'); }
}
async function resolveAlert(id) {
  try {
    await api('/api/alerts/' + id, { method: 'PATCH', body: JSON.stringify({ status: 'resolved' }) });
    showToast('Alert marked as resolved', 'success');
    loadAlerts();
    loadAnalystDashboard();
  } catch (e) { showToast('Failed: ' + e.message, 'error'); }
}

// =========================================================================
// ANALYST: CASE MANAGEMENT (Kanban)
// =========================================================================
const CASE_COLUMNS = [
  { key: 'open', label: 'Open' },
  { key: 'investigating', label: 'Investigating' },
  { key: 'pending_str', label: 'Pending STR' },
  { key: 'str_filed', label: 'STR Filed' },
  { key: 'closed', label: 'Closed' }
];
async function loadCases() {
  try {
    const cases = await api('/api/cases');
    if (!cases) return;

    document.getElementById('caseKanban').innerHTML = CASE_COLUMNS.map(col => {
      const items = cases.filter(c => c.status === col.key);
      return `
        <div class="kanban-col">
          <div class="kanban-col-title"><span>${col.label}</span><span>${items.length}</span></div>
          ${items.map(c => `
            <div class="kanban-card" onclick="openCaseDetail(${c.id})">
              <div class="kanban-case-id">${c.case_ref}</div>
              <div class="kanban-case-type"><span class="priority-dot ${c.priority}"></span> ${c.case_type}</div>
              <div class="kanban-case-meta">${c.account_number || '—'}<br/>${c.currency || ''} ${c.amount ? Number(c.amount).toLocaleString() : ''}</div>
            </div>`).join('') || '<div style="font-size:.72rem;color:var(--muted);padding:.5rem 0;">No cases</div>'}
        </div>`;
    }).join('');
  } catch (e) { showToast('Failed to load cases: ' + e.message, 'error'); }
}
function openCaseModal() {
  document.getElementById('caseForm').reset();
  delete document.getElementById('caseForm').dataset.accountId;
  openModalEl('caseModal');
}
async function submitCase(e) {
  e.preventDefault();
  try {
    await api('/api/cases', {
      method: 'POST',
      body: JSON.stringify({
        account_id: document.getElementById('caseForm').dataset.accountId || null,
        case_type: document.getElementById('case-type').value,
        amount: Number(document.getElementById('case-amount').value) || 0,
        currency: document.getElementById('case-currency').value,
        priority: document.getElementById('case-priority').value,
        notes: document.getElementById('case-notes').value
      })
    });
    showToast('Case created successfully', 'success');
    closeModal('caseModal');
    loadCases();
  } catch (e) { showToast('Failed to create case: ' + e.message, 'error'); }
}
async function openCaseDetail(id) {
  try {
    const c = await api('/api/cases/' + id);
    if (!c) return;
    document.getElementById('caseDetailTitle').textContent = c.case_ref;
    document.getElementById('caseDetailBody').innerHTML = `
      <div class="dg" style="margin-bottom:1rem;">
        <div><div class="dl">Account</div><div class="dv mono">${c.account_number || '—'}</div></div>
        <div><div class="dl">Type</div><div class="dv">${c.case_type}</div></div>
        <div><div class="dl">Amount</div><div class="dv">${c.currency || ''} ${c.amount ? Number(c.amount).toLocaleString() : '—'}</div></div>
        <div><div class="dl">Assigned To</div><div class="dv">${c.assignedToName || 'Unassigned'}</div></div>
      </div>
      <div class="form-field"><label>Status</label>
        <select id="caseDetail-status">
          ${CASE_COLUMNS.map(col => `<option value="${col.key}" ${c.status === col.key ? 'selected' : ''}>${col.label}</option>`).join('')}
        </select>
      </div>
      <div class="form-field"><label>Notes</label><textarea id="caseDetail-notes">${c.notes || ''}</textarea></div>
      ${c.strReports && c.strReports.length ? `<div class="divline"></div><div class="dl" style="margin-bottom:.5rem;">Linked STR Reports</div>${c.strReports.map(s => `<div class="badge b-p" style="margin:.2rem .2rem 0 0;">${s.str_ref}</div>`).join('')}` : ''}
      <div style="display:flex;gap:.5rem;margin-top:1.25rem;">
        <button class="btn btn-p" onclick="updateCase(${c.id})" style="flex:1;">Save Changes</button>
        <button class="btn btn-d" onclick="deleteCase(${c.id})">Delete</button>
      </div>
    `;
    openModalEl('caseDetailModal');
  } catch (e) { showToast('Failed to load case: ' + e.message, 'error'); }
}
async function updateCase(id) {
  try {
    await api('/api/cases/' + id, {
      method: 'PATCH',
      body: JSON.stringify({
        status: document.getElementById('caseDetail-status').value,
        notes: document.getElementById('caseDetail-notes').value
      })
    });
    showToast('Case updated', 'success');
    closeModal('caseDetailModal');
    loadCases();
  } catch (e) { showToast('Failed: ' + e.message, 'error'); }
}
async function deleteCase(id) {
  if (!confirm('Delete this case permanently? This cannot be undone.')) return;
  try {
    await api('/api/cases/' + id, { method: 'DELETE' });
    showToast('Case deleted', 'success');
    closeModal('caseDetailModal');
    loadCases();
  } catch (e) { showToast('Failed: ' + e.message, 'error'); }
}

// =========================================================================
// ANALYST: RISK SCORING
// =========================================================================
async function loadRiskScoring() {
  try {
    const models = await api('/api/risk-scoring/models');
    if (!models) return;
    document.getElementById('riskModelBody').innerHTML = models.map(m => `
      <tr>
        <td><strong>${m.aiModel}</strong></td>
        <td>${m.sampleSize}</td>
        <td>${m.accuracy !== null ? m.accuracy + '%' : '—'}</td>
        <td>${m.precision !== null ? m.precision + '%' : '—'}</td>
        <td>${m.recall !== null ? m.recall + '%' : '—'}</td>
        <td>${m.f1 !== null ? m.f1 + '%' : '—'}</td>
        <td>${m.fpr !== null ? m.fpr + '%' : '—'}</td>
        <td>${m.latencyMs} ms</td>
        <td><span class="badge b-b">${m.adaptability}</span></td>
        <td><span class="badge b-p">${m.scalability}</span></td>
      </tr>`).join('');

    const dist = await api('/api/risk-scoring/distribution');
    const total = dist.reduce((s, d) => s + d.count, 0);
    const order = ['75-100', '50-74', '25-49', '0-24'];
    const colors = { '75-100': 'pb-r', '50-74': 'pb-y', '25-49': 'pb-b', '0-24': 'pb-g' };
    document.getElementById('riskDistribution').innerHTML = order.map(bucket => {
      const row = dist.find(d => d.bucket === bucket);
      const count = row ? row.count : 0;
      return miniBarRow(`Score ${bucket}`, count, total, colors[bucket]);
    }).join('');
  } catch (e) { showToast('Failed to load risk scoring data: ' + e.message, 'error'); }
}

// =========================================================================
// ANALYST: STR REPORTS
// =========================================================================
async function loadSTRs() {
  try {
    const strs = await api('/api/strs');
    if (!strs) return;
    const sm = { draft: 'b-gr', submitted: 'b-y', acknowledged: 'b-g' };
    document.getElementById('strBody').innerHTML = strs.length ? strs.map(s => `
      <tr>
        <td class="mono">${s.str_ref}</td><td class="mono">${s.case_ref || '—'}</td><td class="mono">${s.account_number || '—'}</td>
        <td>${s.holder_name || '—'}</td><td>${s.currency} ${Number(s.amount).toLocaleString()}</td>
        <td>${s.filedByName || '—'}</td><td style="font-size:.74rem;">${s.filed_at}</td>
        <td><span class="badge ${sm[s.status] || 'b-gr'}">${capitalize(s.status)}</span></td>
        <td><button class="btn btn-s btn-xs" onclick="openSTRDetail(${s.id})">View</button></td>
      </tr>`).join('') : '<tr><td colspan="9" style="text-align:center;padding:2rem;color:var(--muted);">No STRs filed yet.</td></tr>';
  } catch (e) { showToast('Failed to load STRs: ' + e.message, 'error'); }
}
function openSTRModal() {
  document.getElementById('strForm').reset();
  delete document.getElementById('strForm').dataset.accountId;
  openModalEl('strModal');
}
async function submitSTR(e) {
  e.preventDefault();
  try {
    await api('/api/strs', {
      method: 'POST',
      body: JSON.stringify({
        account_id: document.getElementById('strForm').dataset.accountId || null,
        amount: Number(document.getElementById('str-amount').value) || 0,
        currency: document.getElementById('str-currency').value,
        reason: document.getElementById('str-reason').value
      })
    });
    showToast('STR filed successfully (status: draft)', 'success');
    closeModal('strModal');
    loadSTRs();
  } catch (e) { showToast('Failed to file STR: ' + e.message, 'error'); }
}
async function openSTRDetail(id) {
  try {
    const s = await api('/api/strs/' + id);
    if (!s) return;
    document.getElementById('strDetailTitle').textContent = s.str_ref;
    document.getElementById('strDetailBody').innerHTML = `
      <div class="dg" style="margin-bottom:1rem;">
        <div><div class="dl">Account</div><div class="dv mono">${s.account_number || '—'}</div></div>
        <div><div class="dl">Holder</div><div class="dv">${s.holder_name || '—'}</div></div>
        <div><div class="dl">Amount</div><div class="dv">${s.currency} ${Number(s.amount).toLocaleString()}</div></div>
        <div><div class="dl">Filed By</div><div class="dv">${s.filedByName || '—'}</div></div>
        <div><div class="dl">Date Filed</div><div class="dv">${s.filed_at}</div></div>
        <div><div class="dl">Regulatory Ref</div><div class="dv">${s.regulatory_ref || '—'}</div></div>
      </div>
      <div class="dl" style="margin-bottom:.4rem;">Reason for Filing</div>
      <p style="font-size:.85rem;color:var(--muted);margin-bottom:1.25rem;line-height:1.6;">${s.reason}</p>
      ${s.status !== 'submitted' && s.status !== 'acknowledged' ? `<button class="btn btn-p" style="width:100%;" onclick="submitSTRToRegulator(${s.id})">Submit to Regulatory Authority</button>` : `<div class="badge b-g">Status: ${capitalize(s.status)}</div>`}
    `;
    openModalEl('strDetailModal');
  } catch (e) { showToast('Failed: ' + e.message, 'error'); }
}
async function submitSTRToRegulator(id) {
  try {
    await api('/api/strs/' + id, { method: 'PATCH', body: JSON.stringify({ status: 'submitted' }) });
    showToast('STR submitted to regulatory authority', 'success');
    closeModal('strDetailModal');
    loadSTRs();
  } catch (e) { showToast('Failed: ' + e.message, 'error'); }
}

// =========================================================================
// ANALYST: PROFILE
// =========================================================================
async function loadProfile() {
  try {
    const p = await api('/api/profile');
    if (!p) return;
    document.getElementById('profile-fullname').value = p.fullName || '';
    document.getElementById('profile-email').value = p.email || '';
    document.getElementById('profile-phone').value = p.phone || '';
    document.getElementById('profile-username').value = p.username || '';
    document.getElementById('profileStats').innerHTML = `
      <div class="mr"><span class="mn">Cases Assigned</span><span class="mv">${p.stats.myCases}</span></div>
      <div class="mr"><span class="mn">Cases Resolved</span><span class="mv">${p.stats.myResolvedCases}</span></div>
      <div class="mr"><span class="mn">Alerts Assigned</span><span class="mv">${p.stats.myAlerts}</span></div>
      <div class="mr"><span class="mn">STRs Filed</span><span class="mv">${p.stats.myStrs}</span></div>
    `;
  } catch (e) { showToast('Failed to load profile: ' + e.message, 'error'); }
}
async function submitProfile(e) {
  e.preventDefault();
  try {
    await api('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify({
        fullName: document.getElementById('profile-fullname').value,
        email: document.getElementById('profile-email').value,
        phone: document.getElementById('profile-phone').value
      })
    });
    showToast('Profile updated', 'success');
    renderUserInfo();
  } catch (e) { showToast('Failed: ' + e.message, 'error'); }
}
async function submitPasswordChange(e) {
  e.preventDefault();
  try {
    await api('/api/profile/change-password', {
      method: 'POST',
      body: JSON.stringify({
        currentPassword: document.getElementById('pw-current').value,
        newPassword: document.getElementById('pw-new').value
      })
    });
    showToast('Password updated successfully', 'success');
    document.getElementById('pwForm').reset();
  } catch (e) { showToast('Failed: ' + e.message, 'error'); }
}
