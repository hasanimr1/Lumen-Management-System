import { Router } from 'express';
import { db } from '../store/db.js';
import {
  calculateAttendanceStats,
  calculateTestResult,
  getLocalDateString,
} from '../utils/calculations.js';

const router = Router();

/**
 * GET /api/tests
 * List all weekly tests with batch & teacher metadata.
 */
router.get('/', (req, res) => {
  const { batchId } = req.query;
  const tests = db.getAll('tests');
  const batches = db.getAll('batches');
  const teachers = db.getAll('teachers');

  const filtered = batchId && batchId !== 'all'
    ? tests.filter((t) => t.batchId === batchId)
    : tests;

  const enriched = filtered
    .map((test) => {
      const batch = batches.find((b) => b.id === test.batchId);
      const teacher = teachers.find((t) => t.id === batch?.teacherId);
      const scored = (test.marks || []).filter(
        (m) => m.obtainedMarks !== null && m.obtainedMarks !== undefined && m.obtainedMarks !== ''
      );
      const avgPct =
        scored.length > 0
          ? Math.round(
              scored.reduce(
                (sum, m) => sum + calculateTestResult(m.obtainedMarks, test.totalMarks).percentage,
                0
              ) / scored.length
            )
          : null;

      return {
        ...test,
        batchName: batch?.name || 'Batch',
        classLevel: batch?.classLevel || '',
        teacherName: teacher?.name || 'Faculty',
        gradedCount: scored.length,
        averagePercentage: avgPct,
      };
    })
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  res.json({ tests: enriched });
});

/**
 * POST /api/tests
 * Create a new weekly test.
 */
router.post('/', (req, res) => {
  const { title, batchId, subject, date, totalMarks } = req.body || {};
  if (!title || !batchId || !totalMarks) {
    return res.status(400).json({
      error: 'Test Title, Batch, and Total Marks are required.',
    });
  }

  const test = db.create(
    'tests',
    {
      title: String(title).trim(),
      batchId,
      subject: String(subject || 'General').trim(),
      date: date || getLocalDateString(),
      totalMarks: Math.max(1, Number(totalMarks) || 50),
      marks: [],
    },
    'test'
  );

  return res.status(201).json({ test });
});

/**
 * PUT /api/tests/:id/marks
 * Save obtained marks and teacher remarks for students in the test.
 */
router.put('/:id/marks', (req, res) => {
  const { id } = req.params;
  const existing = db.getById('tests', id);
  if (!existing) {
    return res.status(404).json({ error: 'Test not found.' });
  }

  const { marks } = req.body || {};
  if (!Array.isArray(marks)) {
    return res.status(400).json({ error: 'marks array is required.' });
  }

  const sanitizedMarks = marks
    .filter((m) => m.studentId)
    .map((m) => ({
      studentId: m.studentId,
      obtainedMarks:
        m.obtainedMarks === '' || m.obtainedMarks === null || m.obtainedMarks === undefined
          ? null
          : Math.min(existing.totalMarks, Math.max(0, Number(m.obtainedMarks) || 0)),
      remarks: String(m.remarks || '').trim(),
    }));

  const updated = db.update('tests', id, { marks: sanitizedMarks });
  return res.json({ test: updated });
});

/**
 * GET /api/tests/:id/report/:studentId
 * Build printable A4 report card payload for a student & test.
 */
router.get('/:id/report/:studentId', (req, res) => {
  const { id, studentId } = req.params;
  const test = db.getById('tests', id);
  if (!test) {
    return res.status(404).json({ error: 'Test not found.' });
  }

  const student = db.getById('students', studentId);
  if (!student) {
    return res.status(404).json({ error: 'Student not found.' });
  }

  const batch = db.getById('batches', test.batchId);
  const teacher = batch?.teacherId ? db.getById('teachers', batch.teacherId) : null;
  const markEntry = (test.marks || []).find((m) => m.studentId === studentId) || {
    obtainedMarks: null,
    remarks: '',
  };

  const obtainedMarks =
    markEntry.obtainedMarks !== null && markEntry.obtainedMarks !== undefined
      ? Number(markEntry.obtainedMarks)
      : 0;
  const result = calculateTestResult(obtainedMarks, test.totalMarks);

  // Compute student's attendance percentage for the test's month (e.g. 2026-12)
  const monthPrefix = (test.date || getLocalDateString()).slice(0, 7);
  const studentAttendance = db
    .getAll('attendance')
    .filter((a) => a.studentId === studentId && (a.date || '').startsWith(monthPrefix));
  const attendanceStats = calculateAttendanceStats(studentAttendance);

  return res.json({
    report: {
      academy: db.data.academy,
      student: {
        id: student.id,
        name: student.name,
        fatherName: student.fatherName,
        classGrade: student.classGrade,
        parentWhatsapp: student.parentWhatsapp,
      },
      batch: {
        id: batch?.id || '',
        name: batch?.name || '',
        timing: batch?.timing || '',
      },
      teacherName: teacher?.name || 'Academy Faculty',
      test: {
        id: test.id,
        title: test.title,
        subject: test.subject,
        date: test.date,
        totalMarks: test.totalMarks,
      },
      marks: {
        obtainedMarks: markEntry.obtainedMarks,
        totalMarks: test.totalMarks,
        percentage: markEntry.obtainedMarks !== null ? result.percentage : 0,
        grade: markEntry.obtainedMarks !== null ? result.grade : 'Pending',
        remarks:
          markEntry.remarks || 'Regular attendance and consistent evening practice.',
      },
      attendance: attendanceStats,
      principalName: db.data.academy.principal,
    },
  });
});

/**
 * DELETE /api/tests/:id
 */
router.delete('/:id', (req, res) => {
  const removed = db.remove('tests', req.params.id);
  if (!removed) {
    return res.status(404).json({ error: 'Test not found.' });
  }
  return res.json({ deleted: removed });
});

export default router;
