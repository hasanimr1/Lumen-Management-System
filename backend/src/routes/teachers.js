import { Router } from 'express';
import { db } from '../store/db.js';

const router = Router();

/**
 * GET /api/teachers
 * Returns teachers enriched with their assigned batches.
 */
router.get('/', (_req, res) => {
  const teachers = db.getAll('teachers');
  const batches = db.getAll('batches');

  const enriched = teachers.map((teacher) => ({
    ...teacher,
    assignedBatches: batches
      .filter((b) => b.teacherId === teacher.id)
      .map((b) => ({ id: b.id, name: b.name, timing: b.timing })),
  }));

  res.json({ teachers: enriched });
});

const VALID_TEACHER_STATUSES = new Set(['Active', 'Inactive']);

/**
 * POST /api/teachers
 */
router.post('/', (req, res) => {
  const { name, phone, email, subjects, status } = req.body || {};
  const trimmedName = String(name || '').trim();
  const trimmedPhone = String(phone || '').trim();
  if (!trimmedName || !trimmedPhone) {
    return res.status(400).json({ error: 'Teacher Name and Phone are required.' });
  }

  const normalizedSubjects = Array.isArray(subjects)
    ? subjects.map((s) => String(s).trim()).filter(Boolean)
    : String(subjects || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

  const normalizedStatus = VALID_TEACHER_STATUSES.has(status) ? status : 'Active';

  const teacher = db.create(
    'teachers',
    {
      name: trimmedName,
      phone: trimmedPhone,
      email: String(email || '').trim(),
      subjects: normalizedSubjects,
      status: normalizedStatus,
    },
    'tch'
  );

  return res.status(201).json({ teacher });
});

/**
 * PUT /api/teachers/:id
 */
router.put('/:id', (req, res) => {
  const { id } = req.params;
  const existing = db.getById('teachers', id);
  if (!existing) {
    return res.status(404).json({ error: 'Teacher not found.' });
  }

  let normalizedSubjects = existing.subjects;
  if (req.body.subjects !== undefined) {
    normalizedSubjects = Array.isArray(req.body.subjects)
      ? req.body.subjects
      : String(req.body.subjects)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
  }

  const updated = db.update('teachers', id, {
    name: req.body.name !== undefined ? String(req.body.name).trim() || existing.name : existing.name,
    phone: req.body.phone !== undefined ? String(req.body.phone).trim() || existing.phone : existing.phone,
    email: req.body.email !== undefined ? String(req.body.email).trim() : existing.email,
    subjects: normalizedSubjects,
    status: VALID_TEACHER_STATUSES.has(req.body.status) ? req.body.status : existing.status,
  });

  return res.json({ teacher: updated });
});

/**
 * DELETE /api/teachers/:id
 */
router.delete('/:id', (req, res) => {
  const removed = db.remove('teachers', req.params.id);
  if (!removed) {
    return res.status(404).json({ error: 'Teacher not found.' });
  }
  return res.json({ deleted: removed });
});

export default router;
