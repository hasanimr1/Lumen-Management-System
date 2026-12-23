import { Router } from 'express';
import { db } from '../store/db.js';
import { getBatchOccupancy } from '../utils/calculations.js';
import { requireAdminOrPrincipal } from '../middleware/auth.js';

const router = Router();

/**
 * GET /api/batches
 * Returns batches enriched with teacher details and live seat occupancy.
 */
router.get('/', (_req, res) => {
  const batches = db.getAll('batches');
  const teachers = db.getAll('teachers');
  const students = db.getAll('students');

  const enriched = batches.map((batch) => {
    const teacher = teachers.find((t) => t.id === batch.teacherId);
    const occupancy = getBatchOccupancy(batch.id, students, batches);
    return {
      ...batch,
      teacherName: teacher?.name || 'TBA',
      occupancy,
    };
  });

  res.json({ batches: enriched });
});

/**
 * POST /api/batches
 * Only Batch Name is required; optional studentIds immediately assigns those students to the new batch.
 */
router.post('/', requireAdminOrPrincipal, (req, res) => {
  const { name, classLevel, maxCapacity, teacherId, room, timing, isTestSeries, studentIds } =
    req.body || {};
  const trimmedName = String(name || '').trim();
  if (!trimmedName) {
    return res.status(400).json({ error: 'Batch Name is required.' });
  }

  const batch = db.create(
    'batches',
    {
      name: trimmedName,
      classLevel: String(classLevel || 'All Classes (1–12)').trim() || 'All Classes (1–12)',
      maxCapacity: Math.max(1, Math.min(30, Number(maxCapacity) || 20)),
      teacherId: teacherId || '',
      room: String(room || 'Room A').trim() || 'Room A',
      timing: String(timing || '4:00 PM – 8:00 PM').trim() || '4:00 PM – 8:00 PM',
      isTestSeries: Boolean(isTestSeries),
    },
    'bat'
  );

  let assignedCount = 0;
  if (Array.isArray(studentIds) && studentIds.length > 0) {
    const targetIds = new Set(studentIds.map((id) => String(id)));
    const allStudents = db.getAll('students');
    for (const student of allStudents) {
      if (targetIds.has(student.id)) {
        student.batchId = batch.id;
        assignedCount += 1;
      }
    }
    if (assignedCount > 0) {
      db.persist();
    }
  }

  const teachers = db.getAll('teachers');
  const students = db.getAll('students');
  const teacher = teachers.find((t) => t.id === batch.teacherId);
  const occupancy = getBatchOccupancy(batch.id, students, db.getAll('batches'));

  return res.status(201).json({
    batch: {
      ...batch,
      teacherName: teacher?.name || 'TBA',
      occupancy,
    },
    assignedCount,
  });
});

/**
 * PUT /api/batches/:id
 */
router.put('/:id', requireAdminOrPrincipal, (req, res) => {
  const { id } = req.params;
  const existing = db.getById('batches', id);
  if (!existing) {
    return res.status(404).json({ error: 'Batch not found.' });
  }

  const nextName =
    req.body?.name !== undefined ? String(req.body.name).trim() : existing.name;
  if (!nextName) {
    return res.status(400).json({ error: 'Batch Name is required.' });
  }

  const updated = db.update('batches', id, {
    name: nextName,
    classLevel: req.body?.classLevel ?? existing.classLevel,
    maxCapacity:
      req.body?.maxCapacity !== undefined
        ? Math.max(1, Math.min(30, Number(req.body.maxCapacity) || 20))
        : existing.maxCapacity,
    teacherId: req.body?.teacherId ?? existing.teacherId,
    room: req.body?.room ?? existing.room,
    timing: req.body?.timing ?? existing.timing,
    isTestSeries:
      req.body?.isTestSeries !== undefined
        ? Boolean(req.body.isTestSeries)
        : existing.isTestSeries,
  });

  if (Array.isArray(req.body?.studentIds)) {
    const targetIds = new Set(req.body.studentIds.map((sid) => String(sid)));
    let changed = false;
    for (const student of db.getAll('students')) {
      if (targetIds.has(student.id) && student.batchId !== id) {
        student.batchId = id;
        changed = true;
      } else if (!targetIds.has(student.id) && student.batchId === id) {
        student.batchId = '';
        changed = true;
      }
    }
    if (changed) {
      db.persist();
    }
  } else if (Array.isArray(req.body?.addStudentIds) && req.body.addStudentIds.length > 0) {
    const targetIds = new Set(req.body.addStudentIds.map((sid) => String(sid)));
    let changed = false;
    for (const student of db.getAll('students')) {
      if (targetIds.has(student.id) && student.batchId !== id) {
        student.batchId = id;
        changed = true;
      }
    }
    if (changed) {
      db.persist();
    }
  }

  const teachers = db.getAll('teachers');
  const students = db.getAll('students');
  const teacher = teachers.find((t) => t.id === updated.teacherId);
  const occupancy = getBatchOccupancy(updated.id, students, db.getAll('batches'));

  return res.json({
    batch: {
      ...updated,
      teacherName: teacher?.name || 'TBA',
      occupancy,
    },
  });
});

/**
 * DELETE /api/batches/:id
 * Deletes the batch, unassigns any enrolled students (preserving their profiles),
 * and cleans up timetable slots tied to that batch.
 */
router.delete('/:id', requireAdminOrPrincipal, (req, res) => {
  const { id } = req.params;
  const removed = db.remove('batches', id);
  if (!removed) {
    return res.status(404).json({ error: 'Batch not found.' });
  }

  let unassignedStudentsCount = 0;
  for (const student of db.getAll('students')) {
    if (student.batchId === id) {
      student.batchId = '';
      unassignedStudentsCount += 1;
    }
  }

  const existingSchedules = db.getAll('schedules');
  const retainedSchedules = existingSchedules.filter((slot) => slot.batchId !== id);
  const removedSchedulesCount = existingSchedules.length - retainedSchedules.length;
  if (removedSchedulesCount > 0) {
    db.data.schedules = retainedSchedules;
  }

  if (unassignedStudentsCount > 0 || removedSchedulesCount > 0) {
    db.persist();
  }

  return res.json({
    deleted: removed,
    unassignedStudentsCount,
    removedSchedulesCount,
  });
});

export default router;
