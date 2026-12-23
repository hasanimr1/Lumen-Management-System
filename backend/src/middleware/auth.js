import { db } from '../store/db.js';
import { sanitizeUser, verifySessionToken } from '../utils/authCrypto.js';

export const ROLES = Object.freeze({
  ADMIN: 'admin',
  PRINCIPAL: 'principal',
  TEACHER: 'teacher',
});

export function isStaffManagerRole(role) {
  return role === ROLES.ADMIN || role === ROLES.PRINCIPAL;
}

function extractBearerToken(req) {
  const header = String(req.headers?.authorization || '');
  if (!header.toLowerCase().startsWith('bearer ')) return '';
  return header.slice(7).trim();
}

export function requireAuth(req, res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  const claims = verifySessionToken(token);
  if (!claims) {
    return res.status(401).json({ error: 'Invalid or expired session.' });
  }

  const user = db.getById('users', claims.sub);
  if (!user) {
    return res.status(401).json({ error: 'User account not found.' });
  }

  req.user = sanitizeUser(user);
  req.auth = claims;
  return next();
}

export function requireAdminOrPrincipal(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (!isStaffManagerRole(req.user.role)) {
    return res.status(403).json({ error: 'Access restricted to Admin or Principal accounts.' });
  }
  return next();
}
