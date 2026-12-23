import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import { createApiApp } from '../backend/src/app.js';
import { db } from '../backend/src/store/db.js';

test('POST /api/batches requires Admin/Principal auth, creates with only name, and edits/deletes cleanly', async () => {
  const app = createApiApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;

  const studentsBefore = db.getAll('students');
  const firstStudent = studentsBefore[0];
  const secondStudent = studentsBefore[1];
  const originalFirstBatchId = firstStudent?.batchId;
  const originalSecondBatchId = secondStudent?.batchId;
  let createdBatchId = '';
  let tempScheduleId = '';
  let tempAdminId = '';

  try {
    // Reject unauthenticated access
    const unauthRes = await fetch(`${baseUrl}/api/batches`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Unauthorized Batch' }),
    });
    assert.equal(unauthRes.status, 401);

    // Sign up temporary Principal account for authenticated batch CRUD
    const signupRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Batch Test Principal',
        username: `bat_${Date.now()}`,
        password: 'password123',
        confirmPassword: 'password123',
        role: 'principal',
      }),
    });
    assert.equal(signupRes.status, 201);
    const authPayload = (await signupRes.json()) as { token: string; user: { id: string } };
    tempAdminId = authPayload.user.id;
    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authPayload.token}`,
    };

    // Reject empty batch name
    const badRes = await fetch(`${baseUrl}/api/batches`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ name: '   ' }),
    });
    assert.equal(badRes.status, 400);

    // Create batch with ONLY name + optional studentIds
    const okRes = await fetch(`${baseUrl}/api/batches`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        name: 'Evening Test Verification Batch',
        studentIds: firstStudent ? [firstStudent.id] : [],
      }),
    });
    assert.equal(okRes.status, 201);
    const payload = (await okRes.json()) as {
      batch: { id: string; name: string; occupancy?: { occupied: number } };
      assignedCount: number;
    };

    createdBatchId = payload.batch.id;
    assert.equal(payload.batch.name, 'Evening Test Verification Batch');
    if (firstStudent) {
      assert.equal(payload.assignedCount, 1);
      assert.equal(payload.batch.occupancy?.occupied, 1);
      assert.equal(db.getById('students', firstStudent.id)?.batchId, createdBatchId);
    }

    // Edit batch: rename + swap student membership
    const nextStudentIds = secondStudent ? [secondStudent.id] : [];
    const editRes = await fetch(`${baseUrl}/api/batches/${createdBatchId}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({
        name: 'Evening Renamed Batch',
        studentIds: nextStudentIds,
      }),
    });
    assert.equal(editRes.status, 200);
    const editPayload = (await editRes.json()) as {
      batch: { id: string; name: string; occupancy?: { occupied: number } };
    };
    assert.equal(editPayload.batch.name, 'Evening Renamed Batch');
    if (firstStudent) {
      assert.equal(db.getById('students', firstStudent.id)?.batchId, '');
    }
    if (secondStudent) {
      assert.equal(db.getById('students', secondStudent.id)?.batchId, createdBatchId);
      assert.equal(editPayload.batch.occupancy?.occupied, 1);
    }

    // Attach a temporary schedule slot to confirm DELETE cleans it up
    const createdSlot = db.create(
      'schedules',
      {
        batchId: createdBatchId,
        subject: 'Verification Physics',
        teacherId: '',
        day: 'Monday',
        startTime: '17:00',
        endTime: '18:00',
        room: 'Room Z',
      },
      'sch'
    );
    tempScheduleId = createdSlot.id;

    // Delete batch
    const delRes = await fetch(`${baseUrl}/api/batches/${createdBatchId}`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    assert.equal(delRes.status, 200);
    const delPayload = (await delRes.json()) as {
      deleted: { id: string };
      unassignedStudentsCount: number;
      removedSchedulesCount: number;
    };
    assert.equal(delPayload.deleted.id, createdBatchId);
    assert.equal(db.getById('batches', createdBatchId), null);
    assert.equal(delPayload.removedSchedulesCount, 1);
    assert.equal(db.getById('schedules', tempScheduleId), null);
    if (secondStudent) {
      assert.equal(delPayload.unassignedStudentsCount, 1);
      assert.equal(db.getById('students', secondStudent.id)?.batchId, '');
    }
    createdBatchId = '';
    tempScheduleId = '';
  } finally {
    if (firstStudent && originalFirstBatchId !== undefined) {
      db.update('students', firstStudent.id, { batchId: originalFirstBatchId });
    }
    if (secondStudent && originalSecondBatchId !== undefined) {
      db.update('students', secondStudent.id, { batchId: originalSecondBatchId });
    }
    if (tempScheduleId) {
      db.remove('schedules', tempScheduleId);
    }
    if (createdBatchId) {
      db.remove('batches', createdBatchId);
    }
    if (tempAdminId) {
      db.remove('users', tempAdminId);
    }
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
