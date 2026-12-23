import { useEffect, useMemo, useState } from 'react';
import {
  Wallet,
  CheckCircle2,
  Printer,
  MessageCircle,
  Plus,
  ChevronLeft,
  ChevronRight,
  Calendar,
} from 'lucide-react';
import { api } from '../api/client';
import { useLiveSync } from '../hooks/useLiveSync';
import { buildFeeReminderWhatsAppUrl } from '../utils/whatsapp';
import {
  buildBillingMonthOptions,
  formatBillingMonth,
  shiftBillingMonth,
} from '../utils/billingMonths';
import {
  FEE_COLUMNS,
  downloadCsv,
  downloadExcelWorkbook,
  mapFeesForExport,
} from '../utils/exportData';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { ExportMenu } from '../components/ui/ExportMenu';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { AcademyCrest } from '../components/ui/AcademyCrest';
import { EmptyState } from '../components/ui/EmptyState';

export function Fees() {
  const currentMonth = formatBillingMonth();
  const [fees, setFees] = useState([]);
  const [storedMonths, setStoredMonths] = useState([]);
  const [summary, setSummary] = useState({
    totalBilled: 0,
    totalCollected: 0,
    totalPending: 0,
    paidCount: 0,
    unpaidCount: 0,
  });
  const [month, setMonth] = useState(() => formatBillingMonth());
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [receiptTarget, setReceiptTarget] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadFees = async (targetMonth = month, targetStatus = statusFilter, { silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.get(
        `/fees?month=${encodeURIComponent(targetMonth)}&status=${encodeURIComponent(targetStatus)}`
      );
      setFees(res.fees || []);
      setStoredMonths(res.months || []);
      setSummary(
        res.summary || {
          totalBilled: 0,
          totalCollected: 0,
          totalPending: 0,
          paidCount: 0,
          unpaidCount: 0,
        }
      );
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load fees');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const monthOptions = useMemo(
    () =>
      buildBillingMonthOptions({
        selectedMonth: month,
        storedMonths,
        pastCount: 24,
        futureCount: 6,
      }),
    [month, storedMonths]
  );

  useEffect(() => {
    loadFees(month, statusFilter);
  }, [month, statusFilter]);

  useLiveSync(() => {
    loadFees(month, statusFilter, { silent: true });
  });

  const handleGenerate = async () => {
    setGenerating(true);
    setNotice('');
    try {
      const res = await api.post('/fees/generate', { month });
      setNotice(
        res.createdCount > 0
          ? `Generated ${res.createdCount} monthly fee vouchers for ${month}.`
          : `All active students already have fee vouchers for ${month}.`
      );
      await loadFees(month, statusFilter);
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleMarkPaid = async (feeId) => {
    try {
      await api.patch(`/fees/${feeId}/pay`, {});
      await loadFees(month, statusFilter);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-gradient-to-r from-rose-600 to-pink-600 text-white px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-white">Fees & Discounts Ledger</h2>
          <p className="text-xs sm:text-sm text-rose-100 mt-0.5">
            Monthly fee billing with automatic sibling/friend discount calculation.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <ExportMenu
            tone="banner"
            disabled={fees.length === 0}
            onExportCsv={() =>
              downloadCsv(
                `lumen-fees-${month.toLowerCase().replace(/\s+/g, '-')}.csv`,
                FEE_COLUMNS,
                mapFeesForExport(fees)
              )
            }
            onExportExcel={() =>
              downloadExcelWorkbook(
                `lumen-fees-${month.toLowerCase().replace(/\s+/g, '-')}.xlsx`,
                [{ name: 'Fees Ledger', columns: FEE_COLUMNS, rows: mapFeesForExport(fees) }]
              )
            }
          />
          <Button variant="primary" onClick={handleGenerate} disabled={generating}>
            <Plus className="w-4 h-4" />
            <span>{generating ? 'Generating...' : 'Generate Monthly Fees'}</span>
          </Button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 no-print">
        <Card className="bg-slate-50/90 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700">
          <p className="text-xs font-display font-semibold text-slate-600 dark:text-slate-300">
            Total Billed ({month})
          </p>
          <p className="text-2xl font-bold text-[#061B3F] dark:text-slate-100 mt-2 tabular-nums">
            PKR {Number(summary.totalBilled || 0).toLocaleString('en-PK')}
          </p>
        </Card>
        <Card className="bg-emerald-50/90 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/60">
          <p className="text-xs font-display font-semibold text-emerald-800 dark:text-emerald-300">
            Collected ({summary.paidCount} paid)
          </p>
          <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 mt-2 tabular-nums">
            PKR {Number(summary.totalCollected || 0).toLocaleString('en-PK')}
          </p>
        </Card>
        <Card className="bg-rose-50/90 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/60">
          <p className="text-xs font-display font-semibold text-rose-800 dark:text-rose-300">
            Pending ({summary.unpaidCount} unpaid)
          </p>
          <p className="text-2xl font-bold text-rose-700 dark:text-rose-300 mt-2 tabular-nums">
            PKR {Number(summary.totalPending || 0).toLocaleString('en-PK')}
          </p>
        </Card>
      </div>

      {/* Controls Bar */}
      <Card padding="p-4" className="no-print">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <label
              htmlFor="fee-month"
              className="inline-flex items-center gap-1.5 text-xs font-display font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider whitespace-nowrap"
            >
              <Calendar className="w-3.5 h-3.5 text-rose-500" />
              <span>Billing Month</span>
            </label>

            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => setMonth((prev) => shiftBillingMonth(prev, -1))}
                aria-label="Previous billing month"
                title="View previous month"
                className="p-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <select
                id="fee-month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="px-3.5 py-2 text-sm border border-[#E2E8F0] dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-[#061B3F] dark:text-slate-100 focus:outline-none focus:border-[#0E8F96]"
              >
                {monthOptions.map((m) => (
                  <option key={m} value={m}>
                    {m === currentMonth ? `${m} (Current)` : m}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setMonth((prev) => shiftBillingMonth(prev, 1))}
                aria-label="Next billing month"
                title="View next month"
                className="p-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {month !== currentMonth && (
              <button
                type="button"
                onClick={() => setMonth(currentMonth)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-display font-semibold bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/25 transition-colors cursor-pointer"
              >
                Current Month
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start sm:self-auto">
            {[
              { id: 'all', label: 'All' },
              { id: 'Paid', label: 'Paid' },
              { id: 'Unpaid', label: 'Unpaid' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3.5 py-1.5 text-xs font-display font-semibold rounded-md transition-colors cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-white dark:bg-slate-700 text-[#061B3F] dark:text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-[#061B3F] dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {notice && (
        <div
          role="status"
          className="bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-700/40 px-4 py-3 rounded-lg text-sm no-print"
        >
          {notice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 px-4 py-3 rounded-lg text-sm no-print"
        >
          {error}
        </div>
      )}

      {loading ? (
        <Card className="no-print">
          <p className="text-sm text-slate-500 dark:text-slate-400">Loading fee ledger...</p>
        </Card>
      ) : fees.length === 0 ? (
        <div className="no-print">
          <EmptyState
            icon={Wallet}
            title={`No fee records for ${month}`}
            description="Click Generate Monthly Fees to create fee vouchers for all active students."
            actionLabel="Generate Monthly Fees"
            onAction={handleGenerate}
          />
        </div>
      ) : (
        <Card padding="p-0" className="overflow-hidden no-print">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/70 text-xs font-display font-semibold text-slate-500 dark:text-slate-400">
                  <th className="px-6 py-3.5">Student</th>
                  <th className="px-6 py-3.5">Batch</th>
                  <th className="px-6 py-3.5 text-right">Base Fee</th>
                  <th className="px-6 py-3.5 text-right">Discount</th>
                  <th className="px-6 py-3.5 text-right">Net Payable</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800 text-sm">
                {fees.map((fee) => (
                  <tr key={fee.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-6 py-4">
                      <p className="font-display font-semibold text-[#061B3F] dark:text-slate-100">
                        {fee.studentName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {fee.classGrade} · {fee.parentWhatsapp}
                      </p>
                    </td>
                    <td className="px-6 py-4 text-slate-600 dark:text-slate-300">{fee.batchName}</td>
                    <td className="px-6 py-4 text-right text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                      PKR {Number(fee.monthlyFee).toLocaleString('en-PK')}
                    </td>
                    <td className="px-6 py-4 text-right text-slate-600 dark:text-slate-300 tabular-nums">
                      {fee.discountPercent}%
                    </td>
                    <td className="px-6 py-4 text-right font-semibold text-[#061B3F] dark:text-slate-100 tabular-nums whitespace-nowrap">
                      PKR {Number(fee.netPayable).toLocaleString('en-PK')}
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={fee.status} />
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        {fee.status === 'Unpaid' ? (
                          <>
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={() => handleMarkPaid(fee.id)}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Mark as Paid</span>
                            </Button>
                            <a
                              href={buildFeeReminderWhatsAppUrl(fee)}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Send WhatsApp fee reminder for ${fee.studentName}`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-display font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 hover:bg-amber-100 dark:hover:bg-amber-500/25 rounded-lg transition-colors whitespace-nowrap"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>Reminder</span>
                            </a>
                          </>
                        ) : (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setReceiptTarget(fee)}
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Print Receipt</span>
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Printable Fee Receipt Modal */}
      <Modal
        open={Boolean(receiptTarget)}
        onClose={() => setReceiptTarget(null)}
        title="Fee Payment Receipt"
        maxWidth="max-w-lg"
      >
        {receiptTarget && (
          <div className="space-y-5">
            <div className="print-only-sheet border border-[#E2E8F0] rounded-xl p-6 space-y-5 bg-white text-[#061B3F]">
              <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
                <div>
                  <AcademyCrest
                    variant="letterhead"
                    className="h-11 w-auto"
                    alt="Lumen Scholars Academy — Lalkurti, Rawalpindi"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Learn with Confidence · Evening Campus
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs font-display font-semibold text-[#0E8F96]">
                    OFFICIAL RECEIPT
                  </p>
                  <p className="text-xs text-slate-600 tabular-nums mt-0.5">
                    {receiptTarget.receiptNo || 'LSA-RECEIPT'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Student Name</p>
                  <p className="font-semibold text-[#061B3F]">{receiptTarget.studentName}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Father&apos;s Name</p>
                  <p className="font-semibold text-[#061B3F]">
                    {receiptTarget.fatherName || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Class & Batch</p>
                  <p className="font-medium text-slate-700">
                    {receiptTarget.classGrade} · {receiptTarget.batchName}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Fee Month & Paid Date</p>
                  <p className="font-medium text-slate-700 tabular-nums">
                    {receiptTarget.month} · {receiptTarget.paidDate}
                  </p>
                </div>
              </div>

              <div className="border-t border-b border-[#E2E8F0] py-3 space-y-2 text-sm tabular-nums">
                <div className="flex justify-between">
                  <span className="text-slate-600">Monthly Tuition Fee</span>
                  <span>PKR {Number(receiptTarget.monthlyFee).toLocaleString('en-PK')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Sibling / Friend Discount</span>
                  <span>{receiptTarget.discountPercent}%</span>
                </div>
                <div className="flex justify-between font-bold text-[#061B3F] pt-2 border-t border-[#E2E8F0]">
                  <span>Total Net Paid</span>
                  <span>PKR {Number(receiptTarget.netPayable).toLocaleString('en-PK')}</span>
                </div>
              </div>

              <div className="flex items-end justify-between pt-2 text-xs text-slate-500">
                <span>Evening Campus · 4:00 PM – 8:00 PM</span>
                <div className="text-right">
                  <p className="font-display font-semibold text-[#061B3F]">Huma Sultan</p>
                  <p>Principal Signature</p>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 no-print">
              <Button variant="secondary" onClick={() => setReceiptTarget(null)}>
                Close
              </Button>
              <Button variant="primary" onClick={() => window.print()}>
                <Printer className="w-4 h-4" />
                <span>Print Receipt</span>
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
