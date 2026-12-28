import { Router } from 'express';
import { db } from '../store/db.js';
import {
  calculateNetFee,
  getBatchOccupancy,
  getCurrentBillingMonth,
  getLocalDateString,
} from '../utils/calculations.js';
import { isStaffManagerRole, requireAdminOrPrincipal } from '../middleware/auth.js';

const router = Router();

export function ensureCurrentMonthFeeForStudent(student) {
  if (!student || student.status !== 'Active') return null;
  const month = getCurrentBillingMonth();
  const existing = db
    .getAll('fees')
    .find((f) => f.studentId === student.id && f.month === month);
  const monthlyFee = Number(student.monthlyFee) || 0;
  const discountPercent = Math.min(100, Math.max(0, Number(student.discountPercent) || 0));
  const netPayable = calculateNetFee(monthlyFee, discountPercent);

  if (existing) {
    if (existing.status === 'Unpaid') {
      return db.update('fees', existing.id, {
        monthlyFee,
        discountPercent,
        netPayable,
      });
    }
    return existing;
  }

  return db.create(
    'fees',
    {
      studentId: student.id,
      month,
      monthlyFee,
      discountPercent,
      netPayable,
      status: 'Unpaid',
      paidDate: null,
      receiptNo: null,
    },
    'fee'
  );
}

/**
 * GET /api/students
 * Supports filtering by search, batchId, status. Includes batch names and occupancy info.
 */
router.get('/', (req, res) => {
  const { search, batchId, status } = req.query;
  const students = db.getAll('students');
  const batches = db.getAll('batches');

  const filtered = students.filter((student) => {
    if (batchId && batchId !== 'all' && student.batchId !== batchId) return false;
    if (status && status !== 'all' && student.status !== status) return false;
    if (search) {
      const q = String(search).toLowerCase();
      const match =
        student.name.toLowerCase().includes(q) ||
        (student.fatherName || '').toLowerCase().includes(q) ||
        (student.parentWhatsapp || '').toLowerCase().includes(q) ||
        (student.classGrade || '').toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });

  const canViewFees = isStaffManagerRole(req.user?.role);

  const enriched = filtered.map((student) => {
    const batch = batches.find((b) => b.id === student.batchId);
    if (!canViewFees) {
      const { monthlyFee: _mf, discountPercent: _dp, ...safeStudent } = student;
      return {
        ...safeStudent,
        batchName: batch?.name || 'Unassigned',
      };
    }
    return {
      ...student,
      batchName: batch?.name || 'Unassigned',
    };
  });

  const batchOccupancy = batches.map((b) => ({
    batchId: b.id,
    batchName: b.name,
    ...getBatchOccupancy(b.id, students, batches),
  }));

  res.json({
    students: enriched,
    batchOccupancy,
  });
});

const VALID_STUDENT_STATUSES = new Set(['Active', '3-Day Demo', 'Inactive']);

/**
 * POST /api/students
 * Add a new student.
 */
router.post('/', requireAdminOrPrincipal, (req, res) => {
  const {
    name,
    fatherName,
    classGrade,
    batchId,
    parentWhatsapp,
    monthlyFee,
    discountPercent,
    status,
  } = req.body || {};

  const trimmedName = String(name || '').trim();
  const trimmedClass = String(classGrade || '').trim();
  const trimmedWhatsapp = String(parentWhatsapp || '').trim();

  if (!trimmedName || !trimmedClass || !batchId || !trimmedWhatsapp) {
    return res.status(400).json({
      error: 'Student Name, Class, Batch, and Parent WhatsApp are required.',
    });
  }

  const parsedFee =
    monthlyFee !== undefined && monthlyFee !== '' && Number.isFinite(Number(monthlyFee))
      ? Math.max(0, Number(monthlyFee))
      : 5000;

  const student = db.create(
    'students',
    {
      name: trimmedName,
      fatherName: String(fatherName || '').trim(),
      classGrade: trimmedClass,
      batchId: String(batchId).trim(),
      parentWhatsapp: trimmedWhatsapp,
      monthlyFee: parsedFee,
      discountPercent: Math.min(100, Math.max(0, Number(discountPercent) || 0)),
      status: VALID_STUDENT_STATUSES.has(status) ? status : 'Active',
      admissionDate: getLocalDateString(),
    },
    'stu'
  );

  ensureCurrentMonthFeeForStudent(student);

  return res.status(201).json({ student });
});

/**
 * PUT /api/students/:id
 * Update student profile.
 */
router.put('/:id', requireAdminOrPrincipal, (req, res) => {
  const { id } = req.params;
  const existing = db.getById('students', id);
  if (!existing) {
    return res.status(404).json({ error: 'Student not found.' });
  }

  const updated = db.update('students', id, {
    name: req.body.name !== undefined ? String(req.body.name).trim() || existing.name : existing.name,
    fatherName: req.body.fatherName !== undefined ? String(req.body.fatherName).trim() : existing.fatherName,
    classGrade: req.body.classGrade !== undefined ? String(req.body.classGrade).trim() || existing.classGrade : existing.classGrade,
    batchId: req.body.batchId !== undefined ? String(req.body.batchId).trim() : existing.batchId,
    parentWhatsapp: req.body.parentWhatsapp !== undefined ? String(req.body.parentWhatsapp).trim() || existing.parentWhatsapp : existing.parentWhatsapp,
    monthlyFee:
      req.body.monthlyFee !== undefined && Number.isFinite(Number(req.body.monthlyFee))
        ? Math.max(0, Number(req.body.monthlyFee))
        : existing.monthlyFee,
    discountPercent:
      req.body.discountPercent !== undefined
        ? Math.min(100, Math.max(0, Number(req.body.discountPercent) || 0))
        : existing.discountPercent,
    status: VALID_STUDENT_STATUSES.has(req.body.status) ? req.body.status : existing.status,
  });

  ensureCurrentMonthFeeForStudent(updated);

  return res.json({ student: updated });
});

/**
 * DELETE /api/students/:id
 */
router.delete('/:id', requireAdminOrPrincipal, (req, res) => {
  const { id } = req.params;
  const removed = db.remove('students', id);
  if (!removed) {
    return res.status(404).json({ error: 'Student not found.' });
  }

  let changed = false;
  if (Array.isArray(db.data.fees)) {
    const nextFees = db.data.fees.filter((f) => f.studentId !== id);
    if (nextFees.length !== db.data.fees.length) {
      db.data.fees = nextFees;
      changed = true;
    }
  }
  if (Array.isArray(db.data.attendance)) {
    const nextAtt = db.data.attendance.filter((a) => a.studentId !== id);
    if (nextAtt.length !== db.data.attendance.length) {
      db.data.attendance = nextAtt;
      changed = true;
    }
  }
  if (Array.isArray(db.data.tests)) {
    for (const t of db.data.tests) {
      if (Array.isArray(t.marks)) {
        const nextMarks = t.marks.filter((m) => m.studentId !== id);
        if (nextMarks.length !== t.marks.length) {
          t.marks = nextMarks;
          changed = true;
        }
      }
    }
  }
  if (changed) {
    db.persist();
  }

  return res.json({ deleted: removed });
});

export default router;
