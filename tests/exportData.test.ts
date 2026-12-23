import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {
  escapeCsvCell,
  rowsToCsv,
  buildWorkbookBuffer,
  mapStudentsForExport,
  STUDENT_COLUMNS,
  FEE_COLUMNS,
  mapFeesForExport,
} from '../frontend/src/utils/exportData.js';

test('escapeCsvCell handles commas, quotes, newlines, and nullish values per RFC-4180', () => {
  assert.equal(escapeCsvCell(''), '');
  assert.equal(escapeCsvCell(null), '');
  assert.equal(escapeCsvCell(undefined), '');
  assert.equal(escapeCsvCell(4500), '4500');
  assert.equal(escapeCsvCell('Hamza, Class 9'), '"Hamza, Class 9"');
  assert.equal(escapeCsvCell('He said "Present"'), '"He said ""Present"""');
  assert.equal(escapeCsvCell('Line1\nLine2'), '"Line1\nLine2"');
});

test('rowsToCsv prepends UTF-8 BOM and outputs CRLF-delimited header + rows', () => {
  const cols = [
    { key: 'name', label: 'Student Name' },
    { key: 'notes', label: 'Notes' },
  ];
  const csv = rowsToCsv(cols, [
    { name: 'Ayesha Khan', notes: 'Morning, Evening' },
    { name: 'Ali Raza', notes: 'Clean' },
  ]);

  assert.ok(csv.startsWith('\uFEFF'), 'CSV should start with UTF-8 BOM for Excel');
  const lines = csv.slice(1).split('\r\n');
  assert.equal(lines.length, 3);
  assert.equal(lines[0], 'Student Name,Notes');
  assert.equal(lines[1], 'Ayesha Khan,"Morning, Evening"');
  assert.equal(lines[2], 'Ali Raza,Clean');
});

test('mapStudentsForExport calculates netMonthlyFee accurately with sibling discounts', () => {
  const mapped = mapStudentsForExport([
    {
      name: 'Zainab Tariq',
      fatherName: 'Tariq Mahmood',
      classGrade: 'Class 10',
      batchName: 'Matric Science',
      parentWhatsapp: '0300-1234567',
      monthlyFee: 6000,
      discountPercent: 25,
      status: 'Active',
    },
    {
      name: 'Bilal Ahmed',
      monthlyFee: 5000,
      discountPercent: 0,
    },
  ]);

  assert.equal(mapped[0].netMonthlyFee, 4500);
  assert.equal(mapped[1].netMonthlyFee, 5000);
  assert.equal(mapped[1].status, 'Active');
});

test('buildWorkbookBuffer produces a valid multi-sheet .xlsx workbook readable by SheetJS', () => {
  const students = mapStudentsForExport([
    {
      name: 'Hira Fatima',
      fatherName: 'Sultan Ahmed',
      classGrade: 'Class 9',
      batchName: '9th Science',
      parentWhatsapp: '0321-7654321',
      monthlyFee: 5500,
      discountPercent: 10,
      status: 'Active',
    },
  ]);
  const fees = mapFeesForExport([
    {
      studentName: 'Hira Fatima',
      classGrade: 'Class 9',
      batchName: '9th Science',
      month: '2026-12',
      monthlyFee: 5500,
      discountPercent: 10,
      netPayable: 4950,
      status: 'Paid',
      paidDate: '2026-12-05',
      receiptNo: 'LSA-202612-001',
      parentWhatsapp: '0321-7654321',
    },
  ]);

  const buffer = buildWorkbookBuffer([
    { name: 'Students: Directory [2026]', columns: STUDENT_COLUMNS, rows: students },
    { name: 'Students: Directory [2026]', columns: STUDENT_COLUMNS, rows: [] },
    { name: 'Fees & Receipts', columns: FEE_COLUMNS, rows: fees },
  ]);

  const wb = XLSX.read(buffer, { type: 'array' });
  assert.equal(wb.SheetNames.length, 3);
  assert.ok(!/[[\]:*?/\\]/.test(wb.SheetNames[0]), 'Invalid Excel sheet characters stripped');
  assert.notEqual(wb.SheetNames[0], wb.SheetNames[1], 'Duplicate sheet names deduplicated');

  const parsedStudents = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]]);
  assert.equal(parsedStudents.length, 1);
  assert.equal(parsedStudents[0]['Student Name'], 'Hira Fatima');
  assert.equal(parsedStudents[0]['Net Payable (PKR)'], 4950);

  const parsedFees = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets['Fees & Receipts']);
  assert.equal(parsedFees.length, 1);
  assert.equal(parsedFees[0]['Receipt No'], 'LSA-202612-001');
});
