import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canGoBack,
  createNavStack,
  getCurrentPage,
  getPreviousPage,
  popPage,
  pushPage,
} from '../frontend/src/utils/navigationStack.js';

test('navigation stack pushes visited screens, avoids duplicate consecutive entries, and pops back in LIFO order', () => {
  let stack = createNavStack('dashboard');
  assert.equal(getCurrentPage(stack), 'dashboard');
  assert.equal(getPreviousPage(stack), null);
  assert.equal(canGoBack(stack), false);

  // Visit Students -> Fees -> Schedules
  stack = pushPage(stack, 'students');
  stack = pushPage(stack, 'students'); // consecutive duplicate ignored
  stack = pushPage(stack, 'fees');
  stack = pushPage(stack, 'schedules');

  assert.deepEqual(stack, ['dashboard', 'students', 'fees', 'schedules']);
  assert.equal(getCurrentPage(stack), 'schedules');
  assert.equal(getPreviousPage(stack), 'fees');
  assert.equal(canGoBack(stack), true);

  // Re-visiting an earlier screen later adds a new history step so Back still reverses the path
  stack = pushPage(stack, 'students');
  assert.deepEqual(stack, ['dashboard', 'students', 'fees', 'schedules', 'students']);

  // Press Back repeatedly
  stack = popPage(stack);
  assert.equal(getCurrentPage(stack), 'schedules');
  stack = popPage(stack);
  assert.equal(getCurrentPage(stack), 'fees');
  stack = popPage(stack);
  assert.equal(getCurrentPage(stack), 'students');
  stack = popPage(stack);
  assert.equal(getCurrentPage(stack), 'dashboard');
  assert.equal(canGoBack(stack), false);

  // Popping at root stays safely on root
  stack = popPage(stack);
  assert.deepEqual(stack, ['dashboard']);
  assert.equal(getCurrentPage(stack), 'dashboard');
});
