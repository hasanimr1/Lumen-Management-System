const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function formatBillingMonth(date = new Date()) {
  const safeDate = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  return `${MONTH_NAMES[safeDate.getMonth()]} ${safeDate.getFullYear()}`;
}

export function parseBillingMonth(label) {
  const match = String(label || '')
    .trim()
    .match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (!match) return null;
  const monthIndex = MONTH_NAMES.findIndex(
    (m) => m.toLowerCase() === match[1].toLowerCase()
  );
  if (monthIndex === -1) return null;
  const year = Number(match[2]);
  if (!Number.isFinite(year)) return null;
  return { year, monthIndex };
}

export function shiftBillingMonth(label, delta) {
  const parsed = parseBillingMonth(label);
  const base = parsed
    ? new Date(parsed.year, parsed.monthIndex, 1)
    : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  base.setMonth(base.getMonth() + Number(delta || 0));
  return formatBillingMonth(base);
}

export function compareBillingMonthsDesc(a, b) {
  const pa = parseBillingMonth(a);
  const pb = parseBillingMonth(b);
  if (pa && pb) {
    if (pa.year !== pb.year) return pb.year - pa.year;
    return pb.monthIndex - pa.monthIndex;
  }
  if (pa) return -1;
  if (pb) return 1;
  return String(b).localeCompare(String(a));
}

/**
 * @param {{
 *   currentDate?: Date;
 *   selectedMonth?: string;
 *   storedMonths?: string[];
 *   pastCount?: number;
 *   futureCount?: number;
 * }} [options]
 */
export function buildBillingMonthOptions({
  currentDate = new Date(),
  selectedMonth = '',
  storedMonths = [],
  pastCount = 24,
  futureCount = 6,
} = {}) {
  const set = new Set();
  const baseYear = currentDate.getFullYear();
  const baseMonth = currentDate.getMonth();

  for (let offset = -pastCount; offset <= futureCount; offset += 1) {
    set.add(formatBillingMonth(new Date(baseYear, baseMonth + offset, 1)));
  }

  for (const m of storedMonths || []) {
    if (m && String(m).trim()) set.add(String(m).trim());
  }

  if (selectedMonth && String(selectedMonth).trim()) {
    set.add(String(selectedMonth).trim());
  }

  return Array.from(set).sort(compareBillingMonthsDesc);
}
