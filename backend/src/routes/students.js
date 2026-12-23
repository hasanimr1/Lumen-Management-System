import { Router } from 'express';
import { db } from '../store/db.js';
import { getBatchOccupancy, getLocalDateString } from '../utils/calculations.js';
import { isStaffManagerRole, requireAdminOrPrincipal } from '../middleware/auth.js';

const router = Router();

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

  if (!name || !classGrade || !batchId || !parentWhatsapp) {
    return res.status(400).json({
      error: 'Student Name, Class, Batch, and Parent WhatsApp are required.',
    });
  }

  const student = db.create(
    'students',
    {
      name: String(name).trim(),
      fatherName: String(fatherName || '').trim(),
      classGrade: String(classGrade).trim(),
      batchId,
      parentWhatsapp: String(parentWhatsapp).trim(),
      monthlyFee: Number(monthlyFee) || 5000,
      discountPercent: Math.min(100, Math.max(0, Number(discountPercent) || 0)),
      status: status || 'Active',
      admissionDate: getLocalDateString(),
    },
    'stu'
  );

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
    name: req.body.name ?? existing.name,
    fatherName: req.body.fatherName ?? existing.fatherName,
    classGrade: req.body.classGrade ?? existing.classGrade,
    batchId: req.body.batchId ?? existing.batchId,
    parentWhatsapp: req.body.parentWhatsapp ?? existing.parentWhatsapp,
    monthlyFee:
      req.body.monthlyFee !== undefined ? Number(req.body.monthlyFee) : existing.monthlyFee,
    discountPercent:
      req.body.discountPercent !== undefined
        ? Math.min(100, Math.max(0, Number(req.body.discountPercent) || 0))
        : existing.discountPercent,
    status: req.body.status ?? existing.status,
  });

  return res.json({ student: updated });
});

/**
 * DELETE /api/students/:id
 */
router.delete('/:id', requireAdminOrPrincipal, (req, res) => {
  const removed = db.remove('students', req.params.id);
  if (!removed) {
    return res.status(404).json({ error: 'Student not found.' });
  }
  return res.json({ deleted: removed });
});

export default router;
