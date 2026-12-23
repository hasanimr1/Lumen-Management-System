import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { Database } from '../backend/src/store/db.js';

test('Database creates a local SQLite .db file, performs CRUD, and persists back to disk', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lumen-db-test-'));
  const tmpDbPath = path.join(tmpDir, 'academy.db');

  const store = new Database(tmpDbPath);
  const initialCount = store.getAll('students').length;
  assert.ok(initialCount >= 10, 'Seed data should have at least 10 students');

  // Verify genuine SQLite .db binary header on disk
  const header = fs.readFileSync(tmpDbPath).subarray(0, 15).toString('utf-8');
  assert.equal(header, 'SQLite format 3');

  const created = store.create(
    'students',
    {
      name: 'Test Student',
      fatherName: 'Test Father',
      classGrade: 'Class 9',
      batchId: 'bat-1',
      parentWhatsapp: '0300-0000000',
      monthlyFee: 5000,
      discountPercent: 10,
      status: 'Active',
    },
    'stu'
  );
  assert.ok(created.id.startsWith('stu-'));
  store.close();

  // Reload from .db file on disk to verify persistence
  const reloadedStore = new Database(tmpDbPath);
  const fetched = reloadedStore.getById('students', created.id);
  assert.equal(fetched?.name, 'Test Student');
  assert.equal(reloadedStore.getAll('students').length, initialCount + 1);

  // Update & persist
  const updated = reloadedStore.update('students', created.id, { status: 'Inactive' });
  assert.equal(updated?.status, 'Inactive');

  // Delete & persist
  const removed = reloadedStore.remove('students', created.id);
  assert.equal(removed?.id, created.id);
  reloadedStore.close();

  const finalStore = new Database(tmpDbPath);
  assert.equal(finalStore.getAll('students').length, initialCount);
  finalStore.close();

  fs.rmSync(tmpDir, { recursive: true, force: true });
});
