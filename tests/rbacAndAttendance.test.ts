import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import { createApiApp } from '../backend/src/app.js';
import { db } from '../backend/src/store/db.js';
import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
} from '../backend/src/utils/authCrypto.js';

test('authCrypto hashes passwords with scrypt and signs verifiable session tokens', () => {
  const hash1 = hashPassword('secret123');
  const hash2 = hashPassword('secret123');
  assert.notEqual(hash1, hash2); // unique salt per password
  assert.equal(verifyPassword('secret123', hash1), true);
  assert.equal(verifyPassword('wrongpass', hash1), false);

  const token = signSessionToken({ id: 'usr-1', role: 'teacher', teacherId: 'tch-1' });
  db.reload();
  const claims = verifySessionToken(token);
  assert.equal(claims?.sub, 'usr-1');
  assert.equal(claims?.role, 'teacher');
  assert.equal(claims?.teacherId, 'tch-1');
  assert.equal(verifySessionToken(`${token}tampered`), null);
});

test('RBAC enforces Admin/Principal parity, Teacher scoping, and Unmarked initial attendance', async () => {
  const app = createApiApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;

  const createdUserIds: string[] = [];
  const createdTeacherIds: string[] = [];
  const testDate = '2099-01-15';
  const targetBatchId = db.getAll('batches')[0]?.id || 'bat-1';
  const suffix = Date.now();

  try {
    // 0. Username check endpoint rejects invalid format and reports free username
    const badCheckRes = await fetch(`${baseUrl}/api/auth/check-username?username=1bad`);
    assert.equal(badCheckRes.status, 200);
    const badCheckBody = (await badCheckRes.json()) as { valid: boolean; available: boolean };
    assert.equal(badCheckBody.valid, false);
    assert.equal(badCheckBody.available, false);

    const adminUsername = `adm_${suffix}`;
    const principalUsername = `pri.${suffix}`;
    const teacherUsername = `tch_${suffix}`;
    const newTeacherUsername = `ntch_${suffix}`;

    const freeCheckRes = await fetch(
      `${baseUrl}/api/auth/check-username?username=${encodeURIComponent(adminUsername)}`
    );
    const freeCheckBody = (await freeCheckRes.json()) as {
      valid: boolean;
      available: boolean;
      normalized: string;
    };
    assert.equal(freeCheckBody.valid, true);
    assert.equal(freeCheckBody.available, true);
    assert.equal(freeCheckBody.normalized, adminUsername);

    // Reject malformed username and mismatched passwords on signup
    const badSignupRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Bad User',
        username: 'bad..name',
        password: 'password123',
        confirmPassword: 'password123',
        role: 'admin',
      }),
    });
    assert.equal(badSignupRes.status, 400);

    const mismatchRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Mismatch User',
        username: `mismatch_${suffix}`,
        password: 'password123',
        confirmPassword: 'different123',
        role: 'admin',
      }),
    });
    assert.equal(mismatchRes.status, 400);

    // 1. Signup Admin, Principal, and Teacher with unique usernames
    const adminRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Admin',
        username: adminUsername,
        password: 'password123',
        confirmPassword: 'password123',
        role: 'admin',
      }),
    });
    assert.equal(adminRes.status, 201);
    const adminData = (await adminRes.json()) as {
      token: string;
      user: { id: string; role: string; username: string };
    };
    assert.equal(adminData.user.username, adminUsername);
    createdUserIds.push(adminData.user.id);

    // Duplicate username (even with different casing / leading @) MUST be rejected with 409
    const dupRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Duplicate Admin',
        username: `@${adminUsername.toUpperCase()}`,
        password: 'password123',
        confirmPassword: 'password123',
        role: 'admin',
      }),
    });
    assert.equal(dupRes.status, 409);

    const takenCheckRes = await fetch(
      `${baseUrl}/api/auth/check-username?username=${encodeURIComponent(adminUsername.toUpperCase())}`
    );
    const takenCheckBody = (await takenCheckRes.json()) as { valid: boolean; available: boolean };
    assert.equal(takenCheckBody.valid, true);
    assert.equal(takenCheckBody.available, false);

    const principalRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Principal',
        username: principalUsername,
        password: 'password123',
        confirmPassword: 'password123',
        role: 'principal',
      }),
    });
    assert.equal(principalRes.status, 201);
    const principalData = (await principalRes.json()) as {
      token: string;
      user: { id: string; role: string };
    };
    createdUserIds.push(principalData.user.id);

    // Signup Teacher matching Sir Tariq Mahmood (tch-1) by name
    const teacherRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Sir Tariq Mahmood',
        username: teacherUsername,
        password: 'password123',
        confirmPassword: 'password123',
        role: 'teacher',
      }),
    });
    assert.equal(teacherRes.status, 201);
    const teacherData = (await teacherRes.json()) as {
      token: string;
      user: { id: string; role: string; teacherId: string };
    };
    createdUserIds.push(teacherData.user.id);
    assert.equal(teacherData.user.teacherId, 'tch-1');

    // Also signup a brand-new teacher to confirm auto-created teacher profile and isolated pay history
    const newTeacherRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: `Brand New Teacher ${suffix}`,
        username: newTeacherUsername,
        password: 'password123',
        confirmPassword: 'password123',
        role: 'teacher',
      }),
    });
    assert.equal(newTeacherRes.status, 201);
    const newTeacherData = (await newTeacherRes.json()) as {
      token: string;
      user: { id: string; teacherId: string };
    };
    createdUserIds.push(newTeacherData.user.id);
    if (newTeacherData.user.teacherId) {
      createdTeacherIds.push(newTeacherData.user.teacherId);
    }

    // Verify login works with username (case-insensitive / @-tolerant) and rejects wrong password
    const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: principalUsername,
        password: 'wrong-password',
      }),
    });
    assert.equal(badLogin.status, 401);

    const goodLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: `@${principalUsername.toUpperCase()}`,
        password: 'password123',
      }),
    });
    assert.equal(goodLogin.status, 200);

    // 2. Admin & Principal have identical access to all management modules
    for (const token of [adminData.token, principalData.token]) {
      const headers = { Authorization: `Bearer ${token}` };
      const [dash, fees, demos, teachers, exp] = await Promise.all([
        fetch(`${baseUrl}/api/dashboard`, { headers }),
        fetch(`${baseUrl}/api/fees`, { headers }),
        fetch(`${baseUrl}/api/demos`, { headers }),
        fetch(`${baseUrl}/api/teachers`, { headers }),
        fetch(`${baseUrl}/api/export/snapshot`, { headers }),
      ]);
      assert.equal(dash.status, 200);
      assert.equal(fees.status, 200);
      assert.equal(demos.status, 200);
      assert.equal(teachers.status, 200);
      assert.equal(exp.status, 200);
    }

    // 3. Teacher is blocked (403) from all non-teacher modules and write operations
    const teacherHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${teacherData.token}`,
    };
    const forbiddenEndpoints = [
      { method: 'GET', path: '/api/dashboard' },
      { method: 'GET', path: '/api/demos' },
      { method: 'GET', path: '/api/fees' },
      { method: 'GET', path: '/api/teachers' },
      { method: 'GET', path: '/api/schedules' },
      { method: 'GET', path: '/api/tests' },
      { method: 'GET', path: '/api/export/snapshot' },
      { method: 'GET', path: '/api/teacher-payments' },
      { method: 'POST', path: '/api/students', body: { name: 'X' } },
      { method: 'POST', path: '/api/batches', body: { name: 'X' } },
    ];
    for (const ep of forbiddenEndpoints) {
      const r = await fetch(`${baseUrl}${ep.path}`, {
        method: ep.method,
        headers: teacherHeaders,
        body: ep.body ? JSON.stringify(ep.body) : undefined,
      });
      assert.equal(r.status, 403, `Expected 403 for teacher ${ep.method} ${ep.path}`);
    }

    // 4. Teacher can view students WITHOUT monthlyFee or discountPercent
    const stuRes = await fetch(`${baseUrl}/api/students`, { headers: teacherHeaders });
    assert.equal(stuRes.status, 200);
    const stuBody = (await stuRes.json()) as {
      students: Array<Record<string, unknown>>;
    };
    assert.ok(stuBody.students.length > 0);
    assert.equal(stuBody.students[0].monthlyFee, undefined);
    assert.equal(stuBody.students[0].discountPercent, undefined);

    // 5. Teacher Pay History is strictly scoped to own teacherId
    const myPayRes = await fetch(`${baseUrl}/api/teacher-payments/my`, { headers: teacherHeaders });
    assert.equal(myPayRes.status, 200);
    const myPayBody = (await myPayRes.json()) as {
      payments: Array<{ teacherId: string }>;
    };
    assert.ok(myPayBody.payments.length > 0);
    assert.ok(myPayBody.payments.every((p) => p.teacherId === 'tch-1'));

    const isolatedPayRes = await fetch(`${baseUrl}/api/teacher-payments/my`, {
      headers: { Authorization: `Bearer ${newTeacherData.token}` },
    });
    assert.equal(isolatedPayRes.status, 200);
    const isolatedPayBody = (await isolatedPayRes.json()) as { payments: Array<unknown> };
    assert.equal(isolatedPayBody.payments.length, 0);

    // 6. Attendance starts every student as 'Unmarked' each day and persists only marked rows
    const initialAttRes = await fetch(
      `${baseUrl}/api/attendance?batchId=${encodeURIComponent(targetBatchId)}&date=${testDate}`,
      { headers: teacherHeaders }
    );
    assert.equal(initialAttRes.status, 200);
    const initialAttBody = (await initialAttRes.json()) as {
      alreadySaved: boolean;
      records: Array<{ studentId: string; status: string }>;
      stats: { unmarked: number; marked: number; total: number };
    };
    assert.equal(initialAttBody.alreadySaved, false);
    assert.ok(initialAttBody.records.length > 0);
    assert.ok(initialAttBody.records.every((r) => r.status === 'Unmarked'));
    assert.equal(initialAttBody.stats.unmarked, initialAttBody.records.length);
    assert.equal(initialAttBody.stats.marked, 0);

    // Mark only the first student Present, keep rest Unmarked
    const entriesToSave = initialAttBody.records.map((r, idx) => ({
      studentId: r.studentId,
      status: idx === 0 ? 'Present' : 'Unmarked',
    }));
    const saveRes = await fetch(`${baseUrl}/api/attendance/bulk`, {
      method: 'POST',
      headers: teacherHeaders,
      body: JSON.stringify({
        batchId: targetBatchId,
        date: testDate,
        entries: entriesToSave,
      }),
    });
    assert.equal(saveRes.status, 200);
    const saveBody = (await saveRes.json()) as { savedCount: number };
    assert.equal(saveBody.savedCount, 1);

    const reloadedAttRes = await fetch(
      `${baseUrl}/api/attendance?batchId=${encodeURIComponent(targetBatchId)}&date=${testDate}`,
      { headers: teacherHeaders }
    );
    const reloadedAttBody = (await reloadedAttRes.json()) as {
      records: Array<{ studentId: string; status: string }>;
    };
    assert.equal(reloadedAttBody.records[0].status, 'Present');
    for (let i = 1; i < reloadedAttBody.records.length; i += 1) {
      assert.equal(reloadedAttBody.records[i].status, 'Unmarked');
    }
  } finally {
    // Clean up test attendance, temporary teachers, and temporary users
    const beforeLen = db.data.attendance.length;
    db.data.attendance = db.data.attendance.filter(
      (a: { date?: string }) => a.date !== testDate
    );
    if (db.data.attendance.length !== beforeLen) {
      db.persist();
    }
    for (const tid of createdTeacherIds) {
      db.remove('teachers', tid);
    }
    for (const uid of createdUserIds) {
      db.remove('users', uid);
    }
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
