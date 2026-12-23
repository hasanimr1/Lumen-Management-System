import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeUsername as normalizeBackendUsername,
  validateUsername as validateBackendUsername,
} from '../backend/src/utils/usernameValidation.js';
import {
  normalizeUsername as normalizeFrontendUsername,
  validateUsername as validateFrontendUsername,
} from '../frontend/src/utils/usernameValidation.js';

test('normalizeUsername trims whitespace, strips leading @, and lowercases consistently', () => {
  for (const normalize of [normalizeBackendUsername, normalizeFrontendUsername]) {
    assert.equal(normalize('  @Huma.Sultan  '), 'huma.sultan');
    assert.equal(normalize('@@Tariq_01'), 'tariq_01');
    assert.equal(normalize(''), '');
  }
});

test('validateUsername accepts valid usernames and rejects malformed or reserved usernames', () => {
  for (const validate of [validateBackendUsername, validateFrontendUsername]) {
    const ok1 = validate('Huma.Sultan');
    assert.equal(ok1.valid, true);
    assert.equal(ok1.normalized, 'huma.sultan');

    const ok2 = validate('@tariq_math9');
    assert.equal(ok2.valid, true);
    assert.equal(ok2.normalized, 'tariq_math9');

    assert.equal(validate('').valid, false);
    assert.equal(validate('ab').valid, false);
    assert.equal(validate('a'.repeat(25)).valid, false);
    assert.equal(validate('1teacher').valid, false);
    assert.equal(validate('user@domain.com').valid, false);
    assert.equal(validate('bad..name').valid, false);
    assert.equal(validate('bad__name').valid, false);
    assert.equal(validate('bad.').valid, false);
    assert.equal(validate('bad_').valid, false);
    assert.equal(validate('system').valid, false);
    assert.equal(validate('api').valid, false);
  }
});
