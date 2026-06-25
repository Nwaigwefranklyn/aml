const express = require('express');
const router = express.Router();
const db = require('../lib/database');
const { verifyPassword } = require('../lib/auth');
const { logAction } = require('../lib/auditLogger');

router.post('/login', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  const user = db.prepare('SELECT * FROM users WHERE LOWER(username) = LOWER(?)').get(username);

  if (!user || !verifyPassword(password, user.password_hash)) {
    logAction(req, 'LOGIN_FAILED', 'session', null, { attempted_username: username });
    return res.status(401).json({ error: 'Invalid username or password.' });
  }

  if (user.status === 'suspended') {
    logAction(req, 'LOGIN_BLOCKED_SUSPENDED', 'session', null, { username });
    return res.status(403).json({ error: 'This account has been suspended. Contact an administrator.' });
  }

  db.prepare('UPDATE users SET last_login = ?, is_online = 1 WHERE id = ?')
    .run(new Date().toISOString(), user.id);

  req.session.user = {
    id: user.id, username: user.username, role: user.role, fullName: user.full_name
  };

  logAction(req, 'LOGIN_SUCCESS', 'session', null, null);

  res.json({
    success: true,
    user: { id: user.id, username: user.username, role: user.role, fullName: user.full_name }
  });
});

router.post('/logout', (req, res) => {
  if (req.session.user) {
    db.prepare('UPDATE users SET is_online = 0 WHERE id = ?').run(req.session.user.id);
    logAction(req, 'LOGOUT', 'session', null, null);
  }
  req.session.destroy(() => res.json({ success: true }));
});

router.get('/me', (req, res) => {
  if (req.session && req.session.user) {
    return res.json({ authenticated: true, user: req.session.user });
  }
  res.json({ authenticated: false });
});

module.exports = router;
