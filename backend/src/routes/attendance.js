import { Router } from 'express';
import { db } from '../store/db.js';
import { calculateAttendanceStats, getLocalDateString } from '../utils/calculations.js';

const router = Router();

const MARKED_STATUSES = new Set(['Present', 'Absent', 'Leave', 'Late']);

/**
 * GET /api/attendance?batchId=...&date=...
 * Loads all non-inactive students in the batch defaulted to 'Unmarked' unless already marked for that date.
 */
router.get('/', (req, res) => {
  const { batchId, date } = req.query;
  const targetDate = date || getLocalDateString();
  const batches = db.getAll('batches');
  const students = db.getAll('students');
  const attendance = db.getAll('attendance');

  const selectedBatchId = batchId || batches[0]?.id;
  if (!selectedBatchId) {
    return res.json({
      batchId: null,
      date: targetDate,
      alreadySaved: false,
      records: [],
      stats: calculateAttendanceStats([]),
    });
  }

  const batchStudents = students.filter(
    (s) => s.batchId === selectedBatchId && s.status !== 'Inactive'
  );

  const existingForDate = attendance.filter(
    (a) => a.batchId === selectedBatchId && a.date === targetDate
  );
  const existingMap = new Map(existingForDate.map((a) => [a.studentId, a]));

  const records = batchStudents.map((student) => {
    const saved = existingMap.get(student.id);
    return {
      studentId: student.id,
      studentName: student.name,
      fatherName: student.fatherName,
      classGrade: student.classGrade,
      parentWhatsapp: student.parentWhatsapp,
      studentStatus: student.status,
      status: saved ? saved.status : 'Unmarked',
    };
  });

  const stats = calculateAttendanceStats(records);

  return res.json({
    batchId: selectedBatchId,
    date: targetDate,
    alreadySaved: existingForDate.length > 0,
    records,
    stats,
  });
});

/**
 * POST /api/attendance/bulk
 * Save marked attendance statuses ('Present' | 'Absent' | 'Leave' | 'Late') for a batch on a specific date.
 * Unmarked students are intentionally not stored so they remain Unmarked.
 */
router.post('/bulk', (req, res) => {
  const { batchId, date, entries } = req.body || {};
  if (!batchId || !date || !Array.isArray(entries)) {
    return res.status(400).json({
      error: 'batchId, date, and entries array are required.',
    });
  }

  const currentAttendance = db.getAll('attendance');
  const retained = currentAttendance.filter(
    (a) => !(a.batchId === batchId && a.date === date)
  );

  const newEntries = entries
    .filter((entry) => entry?.studentId && MARKED_STATUSES.has(entry.status))
    .map((entry) => ({
      id: db.generateId('att'),
      date: String(date),
      batchId: String(batchId),
      studentId: String(entry.studentId),
      status: entry.status,
    }));

  db.data.attendance = [...retained, ...newEntries];
  db.persist();

  const stats = calculateAttendanceStats(newEntries);

  return res.json({
    savedCount: newEntries.length,
    batchId,
    date,
    stats,
  });
});

export default router;
