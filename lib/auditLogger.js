/**
 * Audit logging — every significant action in the system is recorded here.
 * This directly supports the Admin "Audit Logs" module and Chapter 4.9
 * (System Testing) where log integrity is verified.
 */
const db = require('./database');

const insertLog = db.prepare(`
  INSERT INTO audit_logs (user_id, username, action, entity_type, entity_ref, details, ip_address, created_at)
  VALUES (@user_id, @username, @action, @entity_type, @entity_ref, @details, @ip_address, @created_at)
`);

function logAction(req, action, entityType, entityRef, details) {
  const user = (req.session && req.session.user) || { id: null, username: 'system' };
  insertLog.run({
    user_id: user.id,
    username: user.username,
    action,
    entity_type: entityType || null,
    entity_ref: entityRef || null,
    details: details ? JSON.stringify(details) : null,
    ip_address: req.ip || req.connection?.remoteAddress || null,
    created_at: new Date().toISOString()
  });
}

module.exports = { logAction };
