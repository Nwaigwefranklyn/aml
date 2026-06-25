/**
 * Authentication / authorization middleware.
 * Implements role-based access control between the two roles defined
 * in Chapter 3 system actors: Admin and Compliance Analyst.
 */

function requireLogin(req, res, next) {
  if (req.session && req.session.user) {
    return next();
  }
  if (req.path.startsWith('/api/')) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  return res.redirect('/login.html');
}

function requireAdmin(req, res, next) {
  if (req.session && req.session.user && req.session.user.role === 'admin') {
    return next();
  }
  return res.status(403).json({ error: 'Admin access required' });
}

module.exports = { requireLogin, requireAdmin };
