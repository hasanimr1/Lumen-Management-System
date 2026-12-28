/**
 * Pure business logic helpers for Lumen Scholars Academy.
 * Kept decoupled from Express routes and React UI for fast deterministic unit testing.
 */

/**
 * Calculate net payable monthly fee in PKR after applying sibling/friend discount percentage.
 * @param {number} monthlyFee
 * @param {number} discountPercent
 * @returns {number}
 */
export function calculateNetFee(monthlyFee, discountPercent = 0) {
  const fee = Number(monthlyFee) || 0;
  const discount = Math.min(100, Math.max(0, Number(discountPercent) || 0));
  if (fee <= 0) return 0;
  return Math.round(fee - (fee * discount) / 100);
}

/**
 * Compute batch seat occupancy, excluding Inactive students.
 * @param {string} batchId
 * @param {Array<{ batchId: string, status: string }>} students
 * @param {Array<{ id: string, maxCapacity?: number }>} batches
 * @returns {{ occupied: number, maxCapacity: number, remaining: number, isFull: boolean }}
 */
export function getBatchOccupancy(batchId, students = [], batches = []) {
  const batch = batches.find((b) => b.id === batchId);
  const maxCapacity = Number(batch?.maxCapacity) || 20;
  const occupied = students.filter(
    (s) => s.batchId === batchId && s.status !== 'Inactive'
  ).length;
  const remaining = Math.max(0, maxCapacity - occupied);
  return {
    occupied,
    maxCapacity,
    remaining,
    isFull: occupied >= maxCapacity,
  };
}

/**
 * Compute attendance percentage from an array of attendance entries.
 * Counts 'Present' and 'Late' as attended; ignores 'Unmarked' in percentage denominator.
 * @param {Array<{ status: string }>} entries
 * @returns {{ total: number, present: number, absent: number, leave: number, marked: number, unmarked: number, percentage: number }}
 */
export function calculateAttendanceStats(entries = []) {
  const total = entries.length;
  if (total === 0) {
    return { total: 0, present: 0, absent: 0, leave: 0, marked: 0, unmarked: 0, percentage: 0 };
  }
  const present = entries.filter((e) => e.status === 'Present' || e.status === 'Late').length;
  const absent = entries.filter((e) => e.status === 'Absent').length;
  const leave = entries.filter((e) => e.status === 'Leave').length;
  const marked = present + absent + leave;
  const unmarked = Math.max(0, total - marked);
  const percentage = marked > 0 ? Math.round((present / marked) * 100) : 0;
  return { total, present, absent, leave, marked, unmarked, percentage };
}

/**
 * Compute percentage and academic grade letter for a test score.
 * @param {number} obtained
 * @param {number} total
 * @returns {{ percentage: number, grade: string }}
 */
export function calculateTestResult(obtained, total) {
  const tot = Number(total) || 0;
  const obt = Math.max(0, Number(obtained) || 0);
  if (tot <= 0) {
    return { percentage: 0, grade: 'N/A' };
  }
  const percentage = Math.min(100, Math.round((obt / tot) * 100));
  let grade = 'F';
  if (percentage >= 90) grade = 'A+';
  else if (percentage >= 80) grade = 'A';
  else if (percentage >= 70) grade = 'B';
  else if (percentage >= 60) grade = 'C';
  else if (percentage >= 50) grade = 'D';
  return { percentage, grade };
}

/**
 * Normalize a 24h time string like "15:00" or "17:30" into 12h display ("3:00 PM").
 * @param {string} time24
 * @returns {string}
 */
export function formatTime12h(time24) {
  if (!time24 || typeof time24 !== 'string' || !time24.includes(':')) {
    return time24 || '';
  }
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return time24;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

/**
 * Return local YYYY-MM-DD date string.
 * @param {Date} [date]
 * @returns {string}
 */
export function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Return current billing month label (e.g. "December 2026").
 * @param {Date} [date]
 * @returns {string}
 */
export function getCurrentBillingMonth(date = new Date()) {
  return date.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}
