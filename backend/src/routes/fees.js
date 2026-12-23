import { Router } from 'express';
import { db } from '../store/db.js';
import { calculateNetFee, getLocalDateString } from '../utils/calculations.js';

const router = Router();

/**
 * GET /api/fees
 * Returns fee records filtered by month and status, enriched with student info and summary totals.
 */
router.get('/', (req, res) => {
  const { month, status } = req.query;
  const fees = db.getAll('fees');
  const students = db.getAll('students');
  const batches = db.getAll('batches');

  const MONTH_ORDER = {
    january: 0,
    february: 1,
    march: 2,
    april: 3,
    may: 4,
    june: 5,
    july: 6,
    august: 7,
    september: 8,
    october: 9,
    november: 10,
    december: 11,
  };
  const parseMonthSortKey = (label) => {
    const match = String(label || '').trim().match(/^([A-Za-z]+)\s+(\d{4})$/);
    if (!match) return -1;
    const mIdx = MONTH_ORDER[match[1].toLowerCase()];
    return mIdx === undefined ? -1 : Number(match[2]) * 12 + mIdx;
  };

  const months = Array.from(new Set(fees.map((f) => f.month))).sort(
    (a, b) => parseMonthSortKey(b) - parseMonthSortKey(a)
  );
  const currentMonthLabel = new Date().toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
  const activeMonth = month && month !== 'all' ? month : months[0] || currentMonthLabel;

  const monthRecords = fees.filter((f) =>
    month === 'all' ? true : f.month === activeMonth
  );

  const filtered = monthRecords.filter((f) => {
    if (status && status !== 'all' && f.status !== status) return false;
    return true;
  });

  const enriched = filtered.map((fee) => {
    const student = students.find((s) => s.id === fee.studentId);
    const batch = batches.find((b) => b.id === student?.batchId);
    return {
      ...fee,
      studentName: student?.name || 'Former Student',
      fatherName: student?.fatherName || '',
      classGrade: student?.classGrade || '',
      batchName: batch?.name || '',
      parentWhatsapp: student?.parentWhatsapp || '',
    };
  });

  const totalBilled = monthRecords.reduce((sum, f) => sum + (Number(f.netPayable) || 0), 0);
  const totalCollected = monthRecords
    .filter((f) => f.status === 'Paid')
    .reduce((sum, f) => sum + (Number(f.netPayable) || 0), 0);
  const totalPending = monthRecords
    .filter((f) => f.status === 'Unpaid')
    .reduce((sum, f) => sum + (Number(f.netPayable) || 0), 0);

  res.json({
    fees: enriched,
    months,
    activeMonth,
    summary: {
      totalBilled,
      totalCollected,
      totalPending,
      paidCount: monthRecords.filter((f) => f.status === 'Paid').length,
      unpaidCount: monthRecords.filter((f) => f.status === 'Unpaid').length,
    },
  });
});

/**
 * POST /api/fees/generate
 * Generate monthly fee vouchers for all Active students for the given month (idempotent per student/month).
 */
router.post('/generate', (req, res) => {
  const month = String(req.body?.month || 'December 2026').trim();
  const students = db.getAll('students');
  const existingFees = db.getAll('fees');

  const existingSet = new Set(
    existingFees.filter((f) => f.month === month).map((f) => f.studentId)
  );

  const activeStudents = students.filter((s) => s.status === 'Active');
  const created = [];

  for (const student of activeStudents) {
    if (existingSet.has(student.id)) continue;
    const netPayable = calculateNetFee(student.monthlyFee, student.discountPercent);
    const record = db.create(
      'fees',
      {
        studentId: student.id,
        month,
        monthlyFee: Number(student.monthlyFee) || 0,
        discountPercent: Number(student.discountPercent) || 0,
        netPayable,
        status: 'Unpaid',
        paidDate: null,
        receiptNo: null,
      },
      'fee'
    );
    created.push(record);
  }

  return res.status(201).json({
    month,
    createdCount: created.length,
    created,
  });
});

/**
 * PATCH /api/fees/:id/pay
 * Mark a fee voucher as Paid and issue a receipt number.
 */
router.patch('/:id/pay', (req, res) => {
  const { id } = req.params;
  const existing = db.getById('fees', id);
  if (!existing) {
    return res.status(404).json({ error: 'Fee record not found.' });
  }

  const paidDate = req.body?.paidDate || getLocalDateString();
  const paidCount = db.getAll('fees').filter((f) => f.status === 'Paid').length + 1;
  const yyyymm = paidDate.slice(0, 7).replace('-', '');
  const receiptNo = existing.receiptNo || `LSA-${yyyymm}-${String(paidCount).padStart(3, '0')}`;

  const updated = db.update('fees', id, {
    status: 'Paid',
    paidDate,
    receiptNo,
  });

  return res.json({ fee: updated });
});

/**
 * DELETE /api/fees/:id
 */
router.delete('/:id', (req, res) => {
  const removed = db.remove('fees', req.params.id);
  if (!removed) {
    return res.status(404).json({ error: 'Fee record not found.' });
  }
  return res.json({ deleted: removed });
});

export default router;
