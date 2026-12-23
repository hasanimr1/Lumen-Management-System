import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateNetFee,
  getBatchOccupancy,
  calculateAttendanceStats,
  calculateTestResult,
  formatTime12h,
} from '../backend/src/utils/calculations.js';
import {
  formatPakistanPhone,
  buildWhatsAppUrl,
  buildAbsentWhatsAppUrl,
  buildFeeReminderWhatsAppUrl,
  buildDemoFollowUpWhatsAppUrl,
  buildReportCardWhatsAppUrl,
} from '../frontend/src/utils/whatsapp.js';

test('calculateNetFee applies sibling/friend discount accurately and clamps bounds', () => {
  assert.equal(calculateNetFee(5500, 0), 5500);
  assert.equal(calculateNetFee(5500, 10), 4950);
  assert.equal(calculateNetFee(5500, 15), 4675);
  assert.equal(calculateNetFee(4000, 20), 3200);
  assert.equal(calculateNetFee(5000, 120), 0);
  assert.equal(calculateNetFee(5000, -10), 5000);
});

test('getBatchOccupancy excludes Inactive students and flags capacity limit', () => {
  const batches = [{ id: 'b1', maxCapacity: 3 }];
  const students = [
    { id: 's1', batchId: 'b1', status: 'Active' },
    { id: 's2', batchId: 'b1', status: '3-Day Demo' },
    { id: 's3', batchId: 'b1', status: 'Inactive' },
  ];

  const occ1 = getBatchOccupancy('b1', students, batches);
  assert.equal(occ1.occupied, 2);
  assert.equal(occ1.maxCapacity, 3);
  assert.equal(occ1.remaining, 1);
  assert.equal(occ1.isFull, false);

  students.push({ id: 's4', batchId: 'b1', status: 'Active' });
  const occ2 = getBatchOccupancy('b1', students, batches);
  assert.equal(occ2.occupied, 3);
  assert.equal(occ2.remaining, 0);
  assert.equal(occ2.isFull, true);
});

test('calculateAttendanceStats computes present, absent, leave, and percentage', () => {
  const empty = calculateAttendanceStats([]);
  assert.equal(empty.percentage, 0);

  const stats = calculateAttendanceStats([
    { status: 'Present' },
    { status: 'Present' },
    { status: 'Absent' },
    { status: 'Leave' },
  ]);
  assert.equal(stats.total, 4);
  assert.equal(stats.present, 2);
  assert.equal(stats.absent, 1);
  assert.equal(stats.leave, 1);
  assert.equal(stats.percentage, 50);
});

test('calculateTestResult computes percentage and grade letters', () => {
  assert.deepEqual(calculateTestResult(45, 50), { percentage: 90, grade: 'A+' });
  assert.deepEqual(calculateTestResult(40, 50), { percentage: 80, grade: 'A' });
  assert.deepEqual(calculateTestResult(36, 50), { percentage: 72, grade: 'B' });
  assert.deepEqual(calculateTestResult(20, 50), { percentage: 40, grade: 'F' });
});

test('formatTime12h converts 24h evening timings cleanly', () => {
  assert.equal(formatTime12h('15:00'), '3:00 PM');
  assert.equal(formatTime12h('17:30'), '5:30 PM');
  assert.equal(formatTime12h('20:00'), '8:00 PM');
});

test('WhatsApp deep link helpers format Pakistani numbers (+92) and encode messages', () => {
  assert.equal(formatPakistanPhone('0300-5142289'), '923005142289');
  assert.equal(formatPakistanPhone('+92 333 5219804'), '923335219804');

  const url = buildWhatsAppUrl('0300-5142289', 'Hello Parent');
  assert.equal(url, 'https://wa.me/923005142289?text=Hello%20Parent');

  const absentUrl = buildAbsentWhatsAppUrl({
    studentName: 'Hamza Raza',
    parentWhatsapp: '0300-5142289',
    batchName: '20th Dec Board Test Series',
    date: '2026-12-07',
  });
  assert.ok(absentUrl.startsWith('https://wa.me/923005142289?text='));
  assert.ok(absentUrl.includes('Hamza%20Raza'));
  assert.ok(absentUrl.includes('Absent'));

  const feeUrl = buildFeeReminderWhatsAppUrl({
    studentName: 'Zainab Tariq',
    parentWhatsapp: '0321-5534012',
    month: 'December 2026',
    netPayable: 5000,
  });
  assert.ok(feeUrl.startsWith('https://wa.me/923215534012?text='));
  assert.ok(feeUrl.includes('5%2C000') || feeUrl.includes('5000'));

  const demoUrl = buildDemoFollowUpWhatsAppUrl({
    studentName: 'Bilal Haider',
    parentWhatsapp: '0315-5048821',
    classGrade: 'Class 11',
    demoStartDate: '2026-12-07',
  });
  assert.ok(demoUrl.startsWith('https://wa.me/923155048821?text='));

  const reportUrl = buildReportCardWhatsAppUrl({
    studentName: 'Hamza Raza',
    parentWhatsapp: '0300-5142289',
    testTitle: 'Physics Ch 1',
    subject: 'Physics',
    date: '2026-12-05',
    obtainedMarks: 45,
    totalMarks: 50,
    percentage: 90,
    grade: 'A+',
    attendancePercent: 100,
    remarks: 'Excellent',
  });
  assert.ok(reportUrl.startsWith('https://wa.me/923005142289?text='));
  assert.ok(reportUrl.includes('Huma%20Sultan'));
});
