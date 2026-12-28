import { Router } from 'express';
import { db } from '../store/db.js';
import { getLocalDateString } from '../utils/calculations.js';
import { ensureCurrentMonthFeeForStudent } from './students.js';

const router = Router();

/**
 * GET /api/demos
 * List all 3-day free demo enquiries.
 */
router.get('/', (_req, res) => {
  const demos = [...db.getAll('demos')].sort((a, b) =>
    (b.demoStartDate || '').localeCompare(a.demoStartDate || '')
  );
  res.json({ demos });
});

/**
 * POST /api/demos
 * Create a new 3-day free demo enquiry.
 */
router.post('/', (req, res) => {
  const { studentName, fatherName, parentWhatsapp, classGrade, demoStartDate, notes } =
    req.body || {};

  if (!studentName || !parentWhatsapp || !classGrade) {
    return res.status(400).json({
      error: 'Student Name, Parent WhatsApp, and Class (1–12) are required.',
    });
  }

  const demo = db.create(
    'demos',
    {
      studentName: String(studentName).trim(),
      fatherName: String(fatherName || '').trim(),
      parentWhatsapp: String(parentWhatsapp).trim(),
      classGrade: String(classGrade).trim(),
      demoStartDate: demoStartDate || getLocalDateString(),
      notes: String(notes || '').trim(),
      status: 'In Demo',
      convertedStudentId: null,
    },
    'demo'
  );

  return res.status(201).json({ demo });
});

/**
 * PUT /api/demos/:id
 * Update demo notes, status, or details.
 */
router.put('/:id', (req, res) => {
  const { id } = req.params;
  const existing = db.getById('demos', id);
  if (!existing) {
    return res.status(404).json({ error: 'Demo enquiry not found.' });
  }

  const updated = db.update('demos', id, {
    studentName: req.body.studentName ?? existing.studentName,
    fatherName: req.body.fatherName ?? existing.fatherName,
    parentWhatsapp: req.body.parentWhatsapp ?? existing.parentWhatsapp,
    classGrade: req.body.classGrade ?? existing.classGrade,
    demoStartDate: req.body.demoStartDate ?? existing.demoStartDate,
    notes: req.body.notes ?? existing.notes,
    status: req.body.status ?? existing.status,
  });

  return res.json({ demo: updated });
});

/**
 * POST /api/demos/:id/convert
 * One-click Convert to Active Student: moves prospective student into selected batch.
 */
router.post('/:id/convert', (req, res) => {
  const { id } = req.params;
  const demo = db.getById('demos', id);
  if (!demo) {
    return res.status(404).json({ error: 'Demo enquiry not found.' });
  }

  const { batchId, fatherName, monthlyFee, discountPercent } = req.body || {};
  if (!batchId) {
    return res.status(400).json({ error: 'Please select a batch to enroll the student.' });
  }

  const batch = db.getById('batches', batchId);
  if (!batch) {
    return res.status(404).json({ error: 'Selected batch not found.' });
  }

  // If a linked 3-Day Demo student already exists, promote that profile; otherwise create one
  let student = demo.convertedStudentId
    ? db.getById('students', demo.convertedStudentId)
    : null;

  if (student) {
    student = db.update('students', student.id, {
      name: demo.studentName,
      fatherName: fatherName || student.fatherName || demo.fatherName || 'Parent / Guardian',
      classGrade: demo.classGrade,
      batchId,
      parentWhatsapp: demo.parentWhatsapp,
      monthlyFee: Number(monthlyFee) || student.monthlyFee || 5000,
      discountPercent: Number(discountPercent ?? student.discountPercent) || 0,
      status: 'Active',
    });
  } else {
    student = db.create(
      'students',
      {
        name: demo.studentName,
        fatherName: fatherName || demo.fatherName || 'Parent / Guardian',
        classGrade: demo.classGrade,
        batchId,
        parentWhatsapp: demo.parentWhatsapp,
        monthlyFee: Number(monthlyFee) || 5000,
        discountPercent: Number(discountPercent) || 0,
        status: 'Active',
        admissionDate: getLocalDateString(),
        demoId: demo.id,
      },
      'stu'
    );
  }

  ensureCurrentMonthFeeForStudent(student);

  const updatedDemo = db.update('demos', demo.id, {
    status: 'Converted',
    convertedStudentId: student.id,
    fatherName: student.fatherName,
  });

  return res.json({
    demo: updatedDemo,
    student,
  });
});

/**
 * DELETE /api/demos/:id
 */
router.delete('/:id', (req, res) => {
  const removed = db.remove('demos', req.params.id);
  if (!removed) {
    return res.status(404).json({ error: 'Demo enquiry not found.' });
  }
  return res.json({ deleted: removed });
});

export default router;
