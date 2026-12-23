import { useEffect, useState } from 'react';
import { Banknote, CheckCircle2, Clock } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLiveSync } from '../hooks/useLiveSync';
import { Card } from '../components/ui/Card';
import { StatusBadge } from '../components/ui/StatusBadge';
import { EmptyState } from '../components/ui/EmptyState';

export function MyPayHistory() {
  const { user } = useAuth();
  const [teacher, setTeacher] = useState(null);
  const [payments, setPayments] = useState([]);
  const [summary, setSummary] = useState({ totalPaid: 0, totalPending: 0, count: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMyPay = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.get('/teacher-payments/my');
      setTeacher(res.teacher || null);
      setPayments(res.payments || []);
      setSummary(res.summary || { totalPaid: 0, totalPending: 0, count: 0 });
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load pay history');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadMyPay();
  }, []);

  useLiveSync(() => {
    loadMyPay({ silent: true });
  });

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-gradient-to-r from-emerald-700 to-teal-600 text-white px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-white">My Pay History</h2>
          <p className="text-xs sm:text-sm text-emerald-100 mt-0.5">
            {teacher?.name || user?.name}
            {teacher?.subjects?.length ? ` · ${teacher.subjects.join(' · ')}` : ''}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-display font-semibold self-start sm:self-auto">
          <Banknote className="w-3.5 h-3.5" />
          <span>{summary.count} {summary.count === 1 ? 'Record' : 'Records'}</span>
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 px-4 py-3 rounded-lg text-sm"
        >
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card padding="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-display font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Total Paid
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-xl font-display font-bold text-[#061B3F] dark:text-slate-100 mt-2 tabular-nums">
            PKR {Number(summary.totalPaid || 0).toLocaleString('en-PK')}
          </p>
        </Card>

        <Card padding="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-display font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Pending Pay
            </span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-xl font-display font-bold text-[#061B3F] dark:text-slate-100 mt-2 tabular-nums">
            PKR {Number(summary.totalPending || 0).toLocaleString('en-PK')}
          </p>
        </Card>

        <Card padding="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-display font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Latest Month
            </span>
            <Banknote className="w-4 h-4 text-[#0E8F96] dark:text-teal-300" />
          </div>
          <p className="text-base font-display font-bold text-[#061B3F] dark:text-slate-100 mt-2 truncate">
            {payments[0]?.month || 'No payouts yet'}
          </p>
        </Card>
      </div>

      {loading ? (
        <Card>
          <p className="text-sm text-slate-500 dark:text-slate-400">Loading your pay history...</p>
        </Card>
      ) : payments.length === 0 ? (
        <EmptyState
          icon={Banknote}
          title="No pay records yet"
          description="Your monthly honorarium and payout records will appear here once recorded by the Principal or Admin."
        />
      ) : (
        <Card padding="p-0" className="overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-slate-800">
            <h3 className="text-sm font-display font-semibold text-[#061B3F] dark:text-slate-100">
              Salary &amp; Honorarium Ledger
            </h3>
          </div>
          <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
            {payments.map((pay) => (
              <div
                key={pay.id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <p className="text-sm font-display font-bold text-[#061B3F] dark:text-slate-100">
                      {pay.month}
                    </p>
                    <StatusBadge status={pay.status} />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {pay.method || 'Bank Transfer'}
                    {pay.paidDate ? ` · Paid on ${pay.paidDate}` : ' · Pending disbursement'}
                    {pay.notes ? ` · ${pay.notes}` : ''}
                  </p>
                </div>

                <p className="text-base font-display font-bold text-[#061B3F] dark:text-slate-100 tabular-nums shrink-0">
                  PKR {Number(pay.amount || 0).toLocaleString('en-PK')}
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
