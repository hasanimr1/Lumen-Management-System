import { Router } from 'express';
import { db } from '../store/db.js';
import {
  calculateAttendanceStats,
  calculateTestResult,
  formatTime12h,
  getBatchOccupancy,
  getLocalDateString,
} from '../utils/calculations.js';

const router = Router();

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

/**
 * GET /api/dashboard
 * Returns Today at a Glance KPIs, Today's Evening Classes, Unpaid Fees, Demos, Tests, and Preferences.
 */
router.get('/', (req, res) => {
  const { teacherId, date } = req.query;
  const targetDate = date || getLocalDateString();
  const parsedDate = new Date(`${targetDate}T12:00:00`);
  const dayName = WEEKDAYS[parsedDate.getDay()] || 'Monday';

  const students = db.getAll('students');
  const demos = db.getAll('demos');
  const batches = db.getAll('batches');
  const teachers = db.getAll('teachers');
  const schedules = db.getAll('schedules');
  const attendance = db.getAll('attendance');
  const fees = db.getAll('fees');
  const tests = db.getAll('tests');

  const relevantBatches = teacherId
    ? batches.filter((b) => b.teacherId === teacherId)
    : batches;
  const relevantBatchIds = new Set(relevantBatches.map((b) => b.id));

  const scopedStudents = teacherId
    ? students.filter((s) => relevantBatchIds.has(s.batchId))
    : students;

  const activeStudentsCount = scopedStudents.filter((s) => s.status === 'Active').length;

  const activeDemoRecords = demos.filter((d) => d.status === 'In Demo');
  const linkedDemoIds = new Set(activeDemoRecords.map((d) => d.id));
  const unlinkedDemoStudents = scopedStudents.filter(
    (s) => s.status === '3-Day Demo' && (!s.demoId || !linkedDemoIds.has(s.demoId))
  );
  const demoStudentsCount = teacherId
    ? scopedStudents.filter((s) => s.status === '3-Day Demo').length
    : activeDemoRecords.length + unlinkedDemoStudents.length;

  const scopedAttendance = teacherId
    ? attendance.filter((a) => relevantBatchIds.has(a.batchId))
    : attendance;

  let todayAttendance = scopedAttendance.filter((a) => a.date === targetDate);
  let attendanceDateLabel = targetDate;
  if (todayAttendance.length === 0 && scopedAttendance.length > 0) {
    const latestDate = scopedAttendance
      .map((a) => a.date)
      .sort()
      .reverse()[0];
    todayAttendance = scopedAttendance.filter((a) => a.date === latestDate);
    attendanceDateLabel = latestDate;
  }
  const attendanceStats = calculateAttendanceStats(todayAttendance);

  const unpaidFeesRaw = fees.filter((f) => f.status === 'Unpaid');
  const pendingFeesTotal = unpaidFeesRaw.reduce((sum, f) => sum + (Number(f.netPayable) || 0), 0);
  const unpaidFees = unpaidFeesRaw.slice(0, 5).map((fee) => {
    const stu = students.find((s) => s.id === fee.studentId);
    const bat = batches.find((b) => b.id === stu?.batchId);
    return {
      ...fee,
      studentName: stu?.name || 'Student',
      classGrade: stu?.classGrade || '',
      batchName: bat?.name || '',
      parentWhatsapp: stu?.parentWhatsapp || '',
    };
  });

  const upcomingTests = tests
    .filter((t) => t.date >= targetDate)
    .sort((a, b) => a.date.localeCompare(b.date));
  const testSeriesBatch = batches.find((b) => b.isTestSeries || b.name.includes('20th Dec'));

  const recentTests = [...tests]
    .filter((t) => (teacherId ? relevantBatchIds.has(t.batchId) : true))
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    .slice(0, 3)
    .map((t) => {
      const bat = batches.find((b) => b.id === t.batchId);
      const graded = (t.marks || []).filter(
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
      return {
        id: t.id,
        title: t.title,
        subject: t.subject,
        date: t.date,
        totalMarks: t.totalMarks,
        batchName: bat?.name || '',
        gradedCount: graded.length,
        avgPercentage,
      };
    });

  const todayClasses = schedules
    .filter((s) => {
      const matchesDay = s.day === dayName;
      const matchesTeacher = teacherId
        ? s.teacherId === teacherId || relevantBatchIds.has(s.batchId)
        : true;
      return matchesDay && matchesTeacher;
    })
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
    .map((slot) => {
      const batch = batches.find((b) => b.id === slot.batchId);
      const teacher = teachers.find((t) => t.id === slot.teacherId);
      const occupancy = getBatchOccupancy(slot.batchId, students, batches);
      return {
        ...slot,
        startTimeFormatted: formatTime12h(slot.startTime),
        endTimeFormatted: formatTime12h(slot.endTime),
        batchName: batch?.name || 'Batch',
        classLevel: batch?.classLevel || '',
        teacherName: teacher?.name || 'TBA',
        occupancy,
      };
    });

  const paidFeesRaw = fees.filter((f) => f.status === 'Paid');
  const collectedFeesTotal = paidFeesRaw.reduce((sum, f) => sum + (Number(f.netPayable) || 0), 0);

  // Build real batch-wise fee & attendance series for the dashboard spline chart
  const chartSeries = batches.map((b) => {
    const batchStudentIds = new Set(students.filter((s) => s.batchId === b.id).map((s) => s.id));
    const batchFees = fees.filter((f) => batchStudentIds.has(f.studentId));
    const collected = batchFees
      .filter((f) => f.status === 'Paid')
      .reduce((sum, f) => sum + (Number(f.netPayable) || 0), 0);
    const pending = batchFees
      .filter((f) => f.status === 'Unpaid')
      .reduce((sum, f) => sum + (Number(f.netPayable) || 0), 0);
    const batchAtt = attendance.filter((a) => a.batchId === b.id);
    const attPct = batchAtt.length > 0 ? calculateAttendanceStats(batchAtt).percentage : 85;
    const words = b.name.split('(')[0].trim().split(/\s+/);
    const shortLabel = words.slice(0, 2).join(' ').replace(/^20th Dec$/i, 'Board Series');
    return {
      id: b.id,
      label: shortLabel,
      fullName: b.name,
      collected,
      pending,
      total: collected + pending,
      attendancePercent: attPct,
    };
  });

  const teachersList = teachers
    .filter((t) => t.status === 'Active')
    .map((t) => ({
      id: t.id,
      name: t.name,
      email: t.email,
      phone: t.phone,
      subjects: t.subjects || [],
      batchCount: batches.filter((b) => b.teacherId === t.id).length,
    }));

  const weeklySchedules = schedules
    .filter((s) => (teacherId ? s.teacherId === teacherId || relevantBatchIds.has(s.batchId) : true))
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
    .map((slot) => {
      const batch = batches.find((b) => b.id === slot.batchId);
      const teacher = teachers.find((t) => t.id === slot.teacherId);
      const occupancy = getBatchOccupancy(slot.batchId, students, batches);
      return {
        ...slot,
        startTimeFormatted: formatTime12h(slot.startTime),
        endTimeFormatted: formatTime12h(slot.endTime),
        batchName: batch?.name || 'Batch',
        classLevel: batch?.classLevel || '',
        teacherName: teacher?.name || 'TBA',
        occupancy,
      };
    });

  const batchSummaries = relevantBatches.map((batch) => ({
    ...batch,
    teacherName: teachers.find((t) => t.id === batch.teacherId)?.name || 'TBA',
    occupancy: getBatchOccupancy(batch.id, students, batches),
  }));

  // Aggregate real date-bound events for the Live Calendar
  const calendarEvents = [];
  tests.forEach((t) => {
    if (teacherId && !relevantBatchIds.has(t.batchId)) return;
    const bat = batches.find((b) => b.id === t.batchId);
    calendarEvents.push({
      id: `evt-${t.id}`,
      date: t.date,
      type: 'test',
      title: t.title,
      subtitle: `${bat?.name || 'Batch'} · ${t.subject} (${t.totalMarks} marks)`,
    });
  });
  if (!teacherId) {
    demos.forEach((d) => {
      if (d.status === 'In Demo') {
        calendarEvents.push({
          id: `evt-${d.id}`,
          date: d.demoStartDate,
          type: 'demo',
          title: `3-Day Demo: ${d.studentName}`,
          subtitle: `${d.classGrade} · Started ${d.demoStartDate}`,
        });
      }
    });
  }
  const uniqueAttDates = [...new Set(scopedAttendance.map((a) => a.date))];
  uniqueAttDates.forEach((attDate) => {
    const dayRecords = scopedAttendance.filter((a) => a.date === attDate);
    const stats = calculateAttendanceStats(dayRecords);
    calendarEvents.push({
      id: `evt-att-${attDate}`,
      date: attDate,
      type: 'attendance',
      title: `Attendance Logged (${stats.percentage}%)`,
      subtitle: `${stats.present}/${stats.total} students present`,
    });
  });

  res.json({
    academy: db.data.academy,
    preferences: db.data.preferences || {
      themePreset: 'lumen',
      darkMode: false,
      compactMode: false,
      showBatchPanel: true,
      showFeesPanel: true,
      showTestsPanel: true,
    },
    counts: {
      teachersCount: teachers.filter((t) => t.status === 'Active').length,
      batchesCount: batches.length,
      schedulesCount: schedules.length,
      testsCount: tests.length,
    },
    date: targetDate,
    dayName,
    kpis: {
      activeStudentsCount,
      demoStudentsCount,
      todayAttendancePercent: attendanceStats.percentage,
      attendancePresentCount: attendanceStats.present,
      attendanceTotalCount: attendanceStats.total,
      attendanceDateLabel,
      pendingFeesTotal,
      collectedFeesTotal,
      totalBilledFees: collectedFeesTotal + pendingFeesTotal,
      unpaidFeesCount: unpaidFeesRaw.length,
      paidFeesCount: paidFeesRaw.length,
      upcomingTestSeriesTitle:
        upcomingTests[0]?.title || testSeriesBatch?.name || '20th Dec Board Test Series',
      upcomingTestDate: upcomingTests[0]?.date || '2026-12-20',
      upcomingTestsCount: upcomingTests.length,
    },
    todayClasses,
    weeklySchedules,
    teachersList,
    chartSeries,
    calendarEvents,
    batchSummaries,
    recentDemos: activeDemoRecords.slice(0, 4),
    unpaidFees,
    recentTests,
  });
});

/**
 * PUT /api/dashboard/settings
 * Persist personal customization preferences and academy branding to db.json.
 */
router.put('/settings', (req, res) => {
  const { academy, preferences } = req.body || {};

  if (academy && typeof academy === 'object') {
    db.data.academy = {
      ...db.data.academy,
      name: academy.name !== undefined ? String(academy.name).trim() || db.data.academy.name : db.data.academy.name,
      tagline: academy.tagline !== undefined ? String(academy.tagline).trim() : db.data.academy.tagline,
      address: academy.address !== undefined ? String(academy.address).trim() : db.data.academy.address,
      timings: academy.timings !== undefined ? String(academy.timings).trim() : db.data.academy.timings,
      principal: academy.principal !== undefined ? String(academy.principal).trim() : db.data.academy.principal,
    };
  }

  if (preferences && typeof preferences === 'object') {
    db.data.preferences = {
      ...(db.data.preferences || {}),
      ...preferences,
    };
  }

  db.persist();

  res.json({
    academy: db.data.academy,
    preferences: db.data.preferences,
  });
});

export default router;
