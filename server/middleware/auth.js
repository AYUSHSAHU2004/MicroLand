const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const { authEnabled, jwtSecret } = require('../config');
const { getUser, findOrCreateUser } = require('../db');

// With auth off, every request belongs to this one local user.
const localUser = authEnabled ? null : findOrCreateUser({ googleId: 'local', name: 'Local user', email: '' });

// Returns the user from the session cookie, or null if it is missing, changed or expired.
function getSessionUser(req) {
  if (!authEnabled) return localUser;
  try {
    const { userId } = jwt.verify(req.cookies.session, jwtSecret, { algorithms: ['HS256'] });
    return getUser(userId) || null;
  } catch {
    return null;
  }
}

// Compares two secrets without leaking, through timing, how much of them matched.
function sameSecret(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const [hashA, hashB] = [a, b].map((value) => crypto.createHash('sha256').update(value).digest());
  return crypto.timingSafeEqual(hashA, hashB);
}

function requireAuth(req, res, next) {
  req.user = getSessionUser(req);
  if (!req.user) return res.status(401).json({ error: 'Please log in.' });
  next();
}

function requireCsrf(req, res, next) {
  // With auth off there is no login cookie for another site to misuse.
  if (!authEnabled || !['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
  if (!sameSecret(req.get('X-CSRF-Token'), req.cookies.csrf)) {
    return res.status(403).json({ error: 'Security check failed. Reload the page and try again.' });
  }
  next();
}

module.exports = { requireAuth, requireCsrf, getSessionUser, sameSecret };
