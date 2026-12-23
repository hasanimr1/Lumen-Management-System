import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatBillingMonth,
  parseBillingMonth,
  shiftBillingMonth,
  compareBillingMonthsDesc,
  buildBillingMonthOptions,
} from '../frontend/src/utils/billingMonths';

test('formatBillingMonth and parseBillingMonth round-trip accurately', () => {
  const dec = formatBillingMonth(new Date(2026, 11, 11));
  assert.equal(dec, 'December 2026');
  assert.deepEqual(parseBillingMonth(dec), { year: 2026, monthIndex: 11 });
  assert.equal(parseBillingMonth('Invalid'), null);
});

test('shiftBillingMonth crosses year boundaries backward and forward cleanly', () => {
  assert.equal(shiftBillingMonth('January 2026', -1), 'December 2025');
  assert.equal(shiftBillingMonth('December 2026', 1), 'January 2027');
  assert.equal(shiftBillingMonth('December 2026', -12), 'December 2025');
});

test('buildBillingMonthOptions includes 24 past months, stored months, and sorts chronologically newest first', () => {
  const options = buildBillingMonthOptions({
    currentDate: new Date(2026, 11, 11),
    selectedMonth: 'March 2024',
    storedMonths: ['November 2026', 'October 2025', 'December 2026'],
    pastCount: 24,
    futureCount: 3,
  });

  assert.equal(options[0], 'March 2027');
  assert.ok(options.includes('December 2026'));
  assert.ok(options.includes('November 2026'));
  assert.ok(options.includes('January 2025'));
  assert.ok(options.includes('March 2024'));
  assert.ok(options.indexOf('January 2027') < options.indexOf('December 2026'));
  assert.ok(options.indexOf('December 2026') < options.indexOf('November 2026'));
  assert.ok(options.indexOf('November 2026') < options.indexOf('October 2025'));
  assert.equal(compareBillingMonthsDesc('November 2026', 'January 2027') > 0, true);
});
