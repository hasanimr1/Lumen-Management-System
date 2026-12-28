import { Router } from 'express';
import { db } from '../store/db.js';
import { formatTime12h } from '../utils/calculations.js';

const router = Router();

/**
 * GET /api/schedules
 * Returns weekly schedule slots (Mon-Sat, 4:00 PM - 8:00 PM).
 */
router.get('/', (req, res) => {
  const { teacherId, batchId, day } = req.query;
  const schedules = db.getAll('schedules');
  const batches = db.getAll('batches');
  const teachers = db.getAll('teachers');

  const filtered = schedules.filter((slot) => {
    if (teacherId && slot.teacherId !== teacherId) return false;
    if (batchId && slot.batchId !== batchId) return false;
    if (day && slot.day !== day) return false;
    return true;
  });

  const enriched = filtered
    .map((slot) => {
      const batch = batches.find((b) => b.id === slot.batchId);
      const teacher = teachers.find((t) => t.id === slot.teacherId);
      return {
        ...slot,
        batchName: batch?.name || 'Batch',
        classLevel: batch?.classLevel || '',
        teacherName: teacher?.name || 'TBA',
        startTimeFormatted: formatTime12h(slot.startTime),
        endTimeFormatted: formatTime12h(slot.endTime),
      };
    })
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  res.json({ schedules: enriched });
});

/**
 * POST /api/schedules
 */
router.post('/', (req, res) => {
  const { batchId, subject, teacherId, day, startTime, endTime, room } = req.body || {};
  if (!batchId || !subject || !day || !startTime || !endTime) {
    return res.status(400).json({
      error: 'Batch, Subject, Day, Start Time, and End Time are required.',
    });
  }

  const slot = db.create(
    'schedules',
    {
      batchId,
      subject: String(subject).trim(),
      teacherId: teacherId || '',
      day,
      startTime,
      endTime,
      room: String(room || 'Room A').trim(),
    },
    'sch'
  );

  return res.status(201).json({ schedule: slot });
});

/**
 * PUT /api/schedules/:id
 */
router.put('/:id', (req, res) => {
  const { id } = req.params;
  const existing = db.getById('schedules', id);
  if (!existing) {
    return res.status(404).json({ error: 'Schedule slot not found.' });
  }

  const updated = db.update('schedules', id, {
    batchId: req.body.batchId !== undefined ? String(req.body.batchId).trim() : existing.batchId,
    subject: req.body.subject !== undefined ? String(req.body.subject).trim() || existing.subject : existing.subject,
    teacherId: req.body.teacherId !== undefined ? String(req.body.teacherId).trim() : existing.teacherId,
    day: req.body.day !== undefined ? String(req.body.day).trim() || existing.day : existing.day,
    startTime: req.body.startTime !== undefined ? String(req.body.startTime).trim() : existing.startTime,
    endTime: req.body.endTime !== undefined ? String(req.body.endTime).trim() : existing.endTime,
    room: req.body.room !== undefined ? String(req.body.room).trim() : existing.room,
  });

  return res.json({ schedule: updated });
});

/**
 * DELETE /api/schedules/:id
 */
router.delete('/:id', (req, res) => {
  const removed = db.remove('schedules', req.params.id);
  if (!removed) {
    return res.status(404).json({ error: 'Schedule slot not found.' });
  }
  return res.json({ deleted: removed });
});

export default router;
