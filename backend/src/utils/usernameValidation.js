const RESERVED_USERNAMES = new Set([
  'null',
  'undefined',
  'system',
  'api',
  'anonymous',
  'support',
]);

/**
 * Normalize a username by trimming whitespace, stripping any leading "@", and lowercasing.
 * @param {string} raw
 * @returns {string}
 */
export function normalizeUsername(raw) {
  return String(raw || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
}

/**
 * Validate username formatting rules for Lumen Scholars Academy accounts.
 * Rules:
 * - 3 to 24 characters
 * - Must start with a letter (a-z)
 * - Only lowercase letters, digits, dots (.), or underscores (_)
 * - No consecutive, leading, or trailing dots/underscores
 * - Not in reserved words list
 *
 * @param {string} raw
 * @returns {{ valid: boolean, normalized: string, error: string }}
 */
export function validateUsername(raw) {
  const normalized = normalizeUsername(raw);

  if (!normalized) {
    return { valid: false, normalized, error: 'Username is required.' };
  }
  if (normalized.length < 3) {
    return {
      valid: false,
      normalized,
      error: 'Username must be at least 3 characters.',
    };
  }
  if (normalized.length > 24) {
    return {
      valid: false,
      normalized,
      error: 'Username must be 24 characters or fewer.',
    };
  }
  if (!/^[a-z]/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Username must start with a letter (a-z).',
    };
  }
  if (!/^[a-z][a-z0-9._]*$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Use only letters, numbers, dots (.), or underscores (_).',
    };
  }
  if (/[._]$/.test(normalized) || /[._]{2,}/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Username cannot end with or repeat dots or underscores.',
    };
  }
  if (RESERVED_USERNAMES.has(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'This username is reserved. Please choose another.',
    };
  }

  return { valid: true, normalized, error: '' };
}
