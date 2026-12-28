import { Router } from 'express';
import { db } from '../store/db.js';
import { ROLES, requireAuth } from '../middleware/auth.js';
import {
  hashPassword,
  sanitizeUser,
  signSessionToken,
  verifyPassword,
} from '../utils/authCrypto.js';
import {
  normalizeUsername,
  validateUsername,
} from '../utils/usernameValidation.js';

const router = Router();
const VALID_ROLES = new Set([ROLES.ADMIN, ROLES.PRINCIPAL, ROLES.TEACHER]);

function getPublicAcademyInfo() {
  const ac = db.data.academy || {};
  return {
    name: ac.name || 'Lumen Scholars Academy',
    tagline: ac.tagline || 'Learn with Confidence',
    address: ac.address || '',
    timings: ac.timings || '4:00 PM – 8:00 PM (Mon–Sat)',
    phone: ac.phone || '',
  };
}

function getDefaultTitleForRole(role) {
  if (role === ROLES.ADMIN) return 'Administrator';
  if (role === ROLES.PRINCIPAL) return 'Principal';
  return 'Faculty Teacher';
}

function normalizeSubjects(subjects) {
  if (Array.isArray(subjects)) {
    return subjects.map((s) => String(s).trim()).filter(Boolean);
  }
  return String(subjects || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function resolveOrCreateTeacherForUser({ name, username, phone, subjects }) {
  const teachers = db.getAll('teachers');
  const normalizedUsername = normalizeUsername(username);
  const lowerName = String(name || '').trim().toLowerCase();

  const existingByUsername = teachers.find(
    (t) => normalizeUsername(t.username) === normalizedUsername
  );
  if (existingByUsername) return existingByUsername.id;

  const existingByName = teachers.find(
    (t) => String(t.name || '').trim().toLowerCase() === lowerName
  );
  if (existingByName) return existingByName.id;

  const createdTeacher = db.create(
    'teachers',
    {
      name: String(name).trim(),
      username: normalizedUsername,
      phone: String(phone || '').trim() || '0300-0000000',
      email: '',
      subjects: normalizeSubjects(subjects),
      status: 'Active',
    },
    'tch'
  );
  return createdTeacher.id;
}

function isUsernameTaken(normalizedUsername) {
  if (!normalizedUsername) return false;
  const users = db.getAll('users');
  return users.some((u) => normalizeUsername(u.username) === normalizedUsername);
}

/**
 * GET /api/auth/status
 * Public metadata for the login/signup gate (never returns PII or user credentials).
 */
router.get('/status', (_req, res) => {
  const users = db.getAll('users');
  return res.json({
    hasUsers: users.length > 0,
    academy: getPublicAcademyInfo(),
  });
});

/**
 * GET /api/auth/check-username?username=...
 * Validate username formatting and check case-insensitive uniqueness.
 */
router.get('/check-username', (req, res) => {
  const check = validateUsername(req.query?.username);
  if (!check.valid) {
    return res.json({
      available: false,
      valid: false,
      normalized: check.normalized,
      error: check.error,
    });
  }

  const taken = isUsernameTaken(check.normalized);
  return res.json({
    available: !taken,
    valid: true,
    normalized: check.normalized,
    error: taken ? 'This username is already taken. Please choose another.' : '',
  });
});

/**
 * POST /api/auth/signup
 * Register a new Admin, Principal, or Teacher account with a unique username and scrypt password hash.
 */
router.post('/signup', (req, res) => {
  const { name, username, password, confirmPassword, role, phone, subjects } = req.body || {};
  const trimmedName = String(name || '').trim();
  const normalizedRole = String(role || '').trim().toLowerCase();

  if (trimmedName.length < 2) {
    return res.status(400).json({ error: 'Full name must be at least 2 characters.' });
  }

  const usernameCheck = validateUsername(username);
  if (!usernameCheck.valid) {
    return res.status(400).json({ error: usernameCheck.error });
  }

  const plainPassword = String(password || '');
  if (!plainPassword.trim() || plainPassword.length < 6 || plainPassword.length > 128) {
    return res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
  }
  if (confirmPassword !== undefined && String(confirmPassword) !== plainPassword) {
    return res.status(400).json({ error: 'Passwords do not match.' });
  }
  if (!VALID_ROLES.has(normalizedRole)) {
    return res.status(400).json({ error: 'Role must be admin, principal, or teacher.' });
  }

  if (isUsernameTaken(usernameCheck.normalized)) {
    return res.status(409).json({
      error: 'This username is already taken. Please choose another.',
    });
  }

  const passwordHash = hashPassword(plainPassword);
  const teacherId =
    normalizedRole === ROLES.TEACHER
      ? resolveOrCreateTeacherForUser({
          name: trimmedName,
          username: usernameCheck.normalized,
          phone,
          subjects,
        })
      : null;

  const user = db.create(
    'users',
    {
      name: trimmedName,
      username: usernameCheck.normalized,
      role: normalizedRole,
      title: getDefaultTitleForRole(normalizedRole),
      teacherId,
      passwordHash,
      createdAt: new Date().toISOString(),
    },
    'usr'
  );

  const token = signSessionToken(user);

  return res.status(201).json({
    token,
    user: sanitizeUser(user),
    academy: db.data.academy,
    preferences: db.data.preferences || {},
  });
});

/**
 * POST /api/auth/login
 * Authenticate an existing Admin, Principal, or Teacher account by username and password.
 */
router.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  const normalizedUsername = normalizeUsername(username);
  if (!normalizedUsername || !password) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  const users = db.getAll('users');
  const user = users.find((u) => normalizeUsername(u.username) === normalizedUsername);
  if (!user || !verifyPassword(String(password), user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }

  const token = signSessionToken(user);

  return res.json({
    token,
    user: sanitizeUser(user),
    academy: db.data.academy,
    preferences: db.data.preferences || {},
  });
});

/**
 * GET /api/auth/me
 * Return the authenticated user's profile and workspace display preferences.
 */
router.get('/me', requireAuth, (req, res) => {
  return res.json({
    user: req.user,
    academy: db.data.academy,
    preferences: db.data.preferences || {},
  });
});

/**
 * PATCH /api/auth/preferences
 * Allow any authenticated user (including Teachers) to toggle personal darkMode UI preference.
 */
router.patch('/preferences', requireAuth, (req, res) => {
  const { darkMode } = req.body || {};
  if (typeof darkMode === 'boolean') {
    db.data.preferences = {
      ...(db.data.preferences || {}),
      darkMode,
    };
    db.persist();
  }
  return res.json({
    preferences: db.data.preferences || {},
  });
});

/**
 * PATCH /api/auth/password
 * Allow any authenticated user to update their own password.
 */
router.patch('/password', requireAuth, (req, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body || {};
  const user = db.getById('users', req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'User account not found.' });
  }
  if (!currentPassword || !verifyPassword(String(currentPassword), user.passwordHash)) {
    return res.status(401).json({ error: 'Current password is incorrect.' });
  }
  const plainNew = String(newPassword || '');
  if (plainNew.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }
  if (confirmPassword !== undefined && plainNew !== String(confirmPassword)) {
    return res.status(400).json({ error: 'New passwords do not match.' });
  }

  db.update('users', user.id, { passwordHash: hashPassword(plainNew) });
  return res.json({ updated: true });
});

/**
 * GET /api/auth/users
 * Admin-only: list all user accounts (sanitized) for password management.
 */
router.get('/users', requireAuth, (req, res) => {
  if (req.user.role !== ROLES.ADMIN) {
    return res.status(403).json({ error: 'Only Admin accounts can manage other users.' });
  }
  const users = db.getAll('users').map((u) => sanitizeUser(u));
  return res.json({ users });
});

/**
 * PATCH /api/auth/users/:id/password
 * Admin-only: reset or change any user's password.
 */
router.patch('/users/:id/password', requireAuth, (req, res) => {
  if (req.user.role !== ROLES.ADMIN) {
    return res.status(403).json({ error: 'Only Admin accounts can edit other users\' passwords.' });
  }
  const target = db.getById('users', req.params.id);
  if (!target) {
    return res.status(404).json({ error: 'User account not found.' });
  }
  const plainNew = String(req.body?.newPassword || '');
  if (plainNew.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }

  db.update('users', target.id, { passwordHash: hashPassword(plainNew) });
  return res.json({ updated: true, user: sanitizeUser(target) });
});

export default router;
