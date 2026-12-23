import fs from 'fs';
import { Router } from 'express';
import { db } from '../store/db.js';
import {
  calculateAttendanceStats,
  calculateNetFee,
  calculateTestResult,
  formatTime12h,
  getBatchOccupancy,
} from '../utils/calculations.js';

const router = Router();

/**
 * GET /api/export/snapshot
 * Returns enriched, export-ready collections from academy.db for CSV / Excel generation.
 */
router.get('/snapshot', (_req, res) => {
  const students = db.getAll('students');
  const demos = db.getAll('demos');
  const teachers = db.getAll('teachers');
  const batches = db.getAll('batches');
  const schedules = db.getAll('schedules');
  const attendance = db.getAll('attendance');
  const fees = db.getAll('fees');
  const tests = db.getAll('tests');

  const enrichedStudents = students.map((s) => {
    const bat = batches.find((b) => b.id === s.batchId);
    return {
      ...s,
      batchName: bat?.name || '',
      netMonthlyFee: calculateNetFee(s.monthlyFee, s.discountPercent),
    };
  });

  const enrichedBatches = batches.map((b) => {
    const tch = teachers.find((t) => t.id === b.teacherId);
    const occ = getBatchOccupancy(b.id, students, batches);
    return {
      ...b,
      teacherName: tch?.name || 'TBA',
      occupiedSeats: occ.occupied,
      maxCapacity: occ.maxCapacity,
    };
  });

  const enrichedTeachers = teachers.map((t) => {
    const assigned = batches.filter((b) => b.teacherId === t.id).map((b) => b.name);
    return {
      ...t,
      assignedBatchNames: assigned.join(', '),
    };
  });

  const enrichedSchedules = schedules.map((slot) => {
    const bat = batches.find((b) => b.id === slot.batchId);
    const tch = teachers.find((t) => t.id === slot.teacherId);
    return {
      ...slot,
      batchName: bat?.name || '',
      teacherName: tch?.name || 'TBA',
      startTimeFormatted: formatTime12h(slot.startTime),
      endTimeFormatted: formatTime12h(slot.endTime),
    };
  });

  const enrichedAttendance = attendance.map((a) => {
    const stu = students.find((s) => s.id === a.studentId);
    const bat = batches.find((b) => b.id === a.batchId);
    return {
      ...a,
      studentName: stu?.name || '',
      classGrade: stu?.classGrade || '',
      batchName: bat?.name || '',
    };
  });

  const enrichedFees = fees.map((f) => {
    const stu = students.find((s) => s.id === f.studentId);
    const bat = batches.find((b) => b.id === stu?.batchId);
    return {
      ...f,
      studentName: stu?.name || '',
      classGrade: stu?.classGrade || '',
      batchName: bat?.name || '',
      parentWhatsapp: stu?.parentWhatsapp || '',
    };
  });

  const enrichedTests = tests.map((t) => {
    const bat = batches.find((b) => b.id === t.batchId);
    const marksList = t.marks || [];
    const graded = marksList.filter(
      (m) => m.obtainedMarks !== null && m.obtainedMarks !== undefined && m.obtainedMarks !== ''
    );
    const avgPercentage =
      graded.length > 0
        ? Math.round(
            graded.reduce(
              (sum, m) => sum + calculateTestResult(m.obtainedMarks, t.totalMarks).percentage,
              0
            ) / graded.length
          )
        : null;
    const marksRows = marksList.map((m) => {
      const stu = students.find((s) => s.id === m.studentId);
      const calc = calculateTestResult(m.obtainedMarks, t.totalMarks);
      const stuAtt = attendance.filter((a) => a.studentId === m.studentId);
      const attPct = stuAtt.length > 0 ? calculateAttendanceStats(stuAtt).percentage : 100;
      return {
        testTitle: t.title,
        subject: t.subject,
        date: t.date,
        batchName: bat?.name || '',
        studentName: stu?.name || m.studentId,
        classGrade: stu?.classGrade || '',
        obtainedMarks: m.obtainedMarks,
        totalMarks: t.totalMarks,
        percentage: calc.percentage,
        grade: calc.grade,
        attendancePercent: attPct,
        remarks: m.remarks || '',
      };
    });

    return {
      ...t,
      batchName: bat?.name || '',
      gradedCount: graded.length,
      avgPercentage,
      marksRows,
    };
  });

  res.json({
    exportedAt: new Date().toISOString(),
    academy: db.data.academy,
    students: enrichedStudents,
    demos,
    teachers: enrichedTeachers,
    batches: enrichedBatches,
    schedules: enrichedSchedules,
    attendance: enrichedAttendance,
    fees: enrichedFees,
    tests: enrichedTests,
  });
});

/**
 * GET /api/export/db
 * Download the raw local academy.db file directly as a local backup.
 */
router.get('/db', (_req, res) => {
  db.persist();
  if (!fs.existsSync(db.dbPath)) {
    return res.status(404).json({ error: 'Local .db file not found.' });
  }
  return res.download(db.dbPath, 'lumen-scholars-academy.db');
});

export default router;
