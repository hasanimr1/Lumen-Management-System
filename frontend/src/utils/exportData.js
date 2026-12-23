import * as XLSX from 'xlsx';

/**
 * Escape a single cell for RFC-4180 CSV compliance.
 */
export function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Convert an array of objects + column specs into a UTF-8 BOM CSV string.
 * @param {{ key: string, label: string }[]} columns
 * @param {Record<string, any>[]} rows
 */
export function rowsToCsv(columns, rows) {
  const header = columns.map((c) => escapeCsvCell(c.label)).join(',');
  const lines = rows.map((row) =>
    columns.map((c) => escapeCsvCell(row?.[c.key] ?? '')).join(',')
  );
  return `\uFEFF${[header, ...lines].join('\r\n')}`;
}

/**
 * Build a formatted worksheet with auto-fitted column widths from column specs and rows.
 */
export function buildSheetFromRows(columns, rows) {
  const mapped = rows.map((row) => {
    const obj = {};
    for (const col of columns) {
      obj[col.label] = row?.[col.key] ?? '';
    }
    return obj;
  });

  const ws =
    mapped.length > 0
      ? XLSX.utils.json_to_sheet(mapped)
      : XLSX.utils.aoa_to_sheet([columns.map((c) => c.label)]);

  ws['!cols'] = columns.map((col) => {
    const maxLen = mapped.reduce((max, r) => {
      const len = String(r[col.label] ?? '').length;
      return Math.max(max, len);
    }, col.label.length);
    return { wch: Math.min(44, Math.max(12, maxLen + 3)) };
  });

  return ws;
}

/**
 * Build an in-memory .xlsx binary buffer for one or more sheets.
 * @param {{ name: string, columns: { key: string, label: string }[], rows: Record<string, any>[] }[]} sheets
 */
export function buildWorkbookBuffer(sheets) {
  const wb = XLSX.utils.book_new();
  const usedNames = new Set();

  for (const sheet of sheets) {
    // Excel sheet names max 31 chars and cannot include []:*?/\
    let cleanName = String(sheet.name || 'Sheet')
      .replace(/[[\]:*?/\\]/g, ' ')
      .trim()
      .slice(0, 31);
    if (!cleanName) cleanName = 'Sheet';
    let finalName = cleanName;
    let suffix = 2;
    while (usedNames.has(finalName)) {
      finalName = `${cleanName.slice(0, 27)} (${suffix++})`;
    }
    usedNames.add(finalName);

    const ws = buildSheetFromRows(sheet.columns, sheet.rows);
    XLSX.utils.book_append_sheet(wb, ws, finalName);
  }

  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Trigger browser CSV download.
 */
export function downloadCsv(filename, columns, rows) {
  const csv = rowsToCsv(columns, rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

/**
 * Trigger browser Excel (.xlsx) download.
 */
export function downloadExcelWorkbook(filename, sheets) {
  const buffer = buildWorkbookBuffer(sheets);
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(blob, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

/* ---------------- Dataset Column Definitions & Row Mappers ---------------- */

export const STUDENT_COLUMNS = [
  { key: 'name', label: 'Student Name' },
  { key: 'fatherName', label: 'Father Name' },
  { key: 'classGrade', label: 'Class' },
  { key: 'batchName', label: 'Batch' },
  { key: 'parentWhatsapp', label: 'Parent WhatsApp' },
  { key: 'monthlyFee', label: 'Monthly Fee (PKR)' },
  { key: 'discountPercent', label: 'Discount (%)' },
  { key: 'netMonthlyFee', label: 'Net Payable (PKR)' },
  { key: 'status', label: 'Status' },
];

export function mapStudentsForExport(students) {
  return (students || []).map((s) => {
    const fee = Number(s.monthlyFee) || 0;
    const disc = Math.min(100, Math.max(0, Number(s.discountPercent) || 0));
    return {
      name: s.name || '',
      fatherName: s.fatherName || '',
      classGrade: s.classGrade || '',
      batchName: s.batchName || '',
      parentWhatsapp: s.parentWhatsapp || '',
      monthlyFee: fee,
      discountPercent: disc,
      netMonthlyFee: s.netMonthlyFee ?? Math.round(fee * (1 - disc / 100)),
      status: s.status || 'Active',
    };
  });
}

export const DEMO_COLUMNS = [
  { key: 'studentName', label: 'Student Name' },
  { key: 'fatherName', label: 'Father Name' },
  { key: 'classGrade', label: 'Class' },
  { key: 'parentWhatsapp', label: 'Parent WhatsApp' },
  { key: 'demoStartDate', label: 'Demo Start Date' },
  { key: 'status', label: 'Status' },
  { key: 'notes', label: 'Notes' },
];

export function mapDemosForExport(demos) {
  return (demos || []).map((d) => ({
    studentName: d.studentName || '',
    fatherName: d.fatherName || '',
    classGrade: d.classGrade || '',
    parentWhatsapp: d.parentWhatsapp || '',
    demoStartDate: d.demoStartDate || '',
    status: d.status || 'In Demo',
    notes: d.notes || '',
  }));
}

export const FEE_COLUMNS = [
  { key: 'studentName', label: 'Student Name' },
  { key: 'classGrade', label: 'Class' },
  { key: 'batchName', label: 'Batch' },
  { key: 'month', label: 'Month' },
  { key: 'monthlyFee', label: 'Base Fee (PKR)' },
  { key: 'discountPercent', label: 'Discount (%)' },
  { key: 'netPayable', label: 'Net Payable (PKR)' },
  { key: 'status', label: 'Status' },
  { key: 'paidDate', label: 'Paid Date' },
  { key: 'receiptNo', label: 'Receipt No' },
  { key: 'parentWhatsapp', label: 'Parent WhatsApp' },
];

export function mapFeesForExport(fees) {
  return (fees || []).map((f) => ({
    studentName: f.studentName || '',
    classGrade: f.classGrade || '',
    batchName: f.batchName || '',
    month: f.month || '',
    monthlyFee: Number(f.monthlyFee) || 0,
    discountPercent: Number(f.discountPercent) || 0,
    netPayable: Number(f.netPayable) || 0,
    status: f.status || 'Unpaid',
    paidDate: f.paidDate || '',
    receiptNo: f.receiptNo || '',
    parentWhatsapp: f.parentWhatsapp || '',
  }));
}

export const ATTENDANCE_COLUMNS = [
  { key: 'date', label: 'Date' },
  { key: 'batchName', label: 'Batch' },
  { key: 'studentName', label: 'Student Name' },
  { key: 'classGrade', label: 'Class' },
  { key: 'status', label: 'Attendance Status' },
  { key: 'parentWhatsapp', label: 'Parent WhatsApp' },
];

export function mapAttendanceForExport(records, fallbackBatchName = '', fallbackDate = '') {
  return (records || []).map((r) => ({
    date: r.date || fallbackDate || '',
    batchName: r.batchName || fallbackBatchName || '',
    studentName: r.studentName || '',
    classGrade: r.classGrade || '',
    status: r.status || 'Unmarked',
    parentWhatsapp: r.parentWhatsapp || '',
  }));
}

export const TEACHER_COLUMNS = [
  { key: 'name', label: 'Teacher Name' },
  { key: 'phone', label: 'Phone' },
  { key: 'email', label: 'Email' },
  { key: 'subjects', label: 'Subjects' },
  { key: 'assignedBatches', label: 'Assigned Batches' },
  { key: 'status', label: 'Status' },
];

export function mapTeachersForExport(teachers) {
  return (teachers || []).map((t) => ({
    name: t.name || '',
    phone: t.phone || '',
    email: t.email || '',
    subjects: Array.isArray(t.subjects) ? t.subjects.join(', ') : t.subjects || '',
    assignedBatches:
      t.assignedBatchNames ||
      (Array.isArray(t.assignedBatches) ? t.assignedBatches.map((b) => b.name).join(', ') : ''),
    status: t.status || 'Active',
  }));
}

export const SCHEDULE_COLUMNS = [
  { key: 'day', label: 'Day' },
  { key: 'timing', label: 'Evening Timing' },
  { key: 'subject', label: 'Subject' },
  { key: 'batchName', label: 'Batch' },
  { key: 'teacherName', label: 'Teacher' },
  { key: 'room', label: 'Room' },
];

export function mapSchedulesForExport(schedules) {
  return (schedules || []).map((s) => ({
    day: s.day || '',
    timing:
      s.startTimeFormatted && s.endTimeFormatted
        ? `${s.startTimeFormatted} – ${s.endTimeFormatted}`
        : `${s.startTime || ''} – ${s.endTime || ''}`,
    subject: s.subject || '',
    batchName: s.batchName || '',
    teacherName: s.teacherName || '',
    room: s.room || '',
  }));
}

export const BATCH_COLUMNS = [
  { key: 'name', label: 'Batch Name' },
  { key: 'classLevel', label: 'Class Level' },
  { key: 'timing', label: 'Evening Timing' },
  { key: 'room', label: 'Room' },
  { key: 'teacherName', label: 'Lead Teacher' },
  { key: 'occupiedSeats', label: 'Enrolled Students' },
  { key: 'maxCapacity', label: 'Max Capacity' },
];

export function mapBatchesForExport(batches) {
  return (batches || []).map((b) => ({
    name: b.name || '',
    classLevel: b.classLevel || '',
    timing: b.timing || '',
    room: b.room || '',
    teacherName: b.teacherName || '',
    occupiedSeats: b.occupiedSeats ?? b.occupancy?.occupied ?? 0,
    maxCapacity: b.maxCapacity ?? b.occupancy?.maxCapacity ?? 20,
  }));
}

export const TEST_MARKS_COLUMNS = [
  { key: 'testTitle', label: 'Test Title' },
  { key: 'subject', label: 'Subject' },
  { key: 'date', label: 'Test Date' },
  { key: 'batchName', label: 'Batch' },
  { key: 'studentName', label: 'Student Name' },
  { key: 'classGrade', label: 'Class' },
  { key: 'obtainedMarks', label: 'Obtained Marks' },
  { key: 'totalMarks', label: 'Total Marks' },
  { key: 'percentage', label: 'Percentage (%)' },
  { key: 'grade', label: 'Grade' },
  { key: 'remarks', label: 'Teacher Remarks' },
];
