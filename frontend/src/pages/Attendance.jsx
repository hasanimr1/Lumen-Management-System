import { useEffect, useRef, useState } from 'react';
import { Check, MessageCircle, ClipboardCheck, RotateCcw } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLiveSync } from '../hooks/useLiveSync';
import { buildAbsentWhatsAppUrl } from '../utils/whatsapp';
import {
  ATTENDANCE_COLUMNS,
  downloadCsv,
  downloadExcelWorkbook,
  mapAttendanceForExport,
} from '../utils/exportData';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { ExportMenu } from '../components/ui/ExportMenu';
import { StatusBadge } from '../components/ui/StatusBadge';
import { EmptyState } from '../components/ui/EmptyState';

const STATUS_OPTIONS = ['Unmarked', 'Present', 'Absent', 'Leave'];

export function Attendance() {
  const { canManageAcademy } = useAuth();
  const [batches, setBatches] = useState([]);
  const [batchId, setBatchId] = useState('');
  const [date, setDate] = useState(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  });
  const [records, setRecords] = useState([]);
  const [alreadySaved, setAlreadySaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState('');
  const [error, setError] = useState('');
  const dirtyRef = useRef(false);

  const loadBatches = ({ silent = false } = {}) => {
    return api
      .get('/batches')
      .then((res) => {
        const all = res.batches || [];
        setBatches(all);
        setBatchId((prev) => {
          if (prev && all.some((b) => b.id === prev)) return prev;
          return all[0]?.id || '';
        });
        if (all.length === 0 && !silent) {
          setLoading(false);
        }
      })
      .catch((err) => {
        setError(err.message);
        if (!silent) setLoading(false);
      });
  };

  const loadAttendance = (targetBatchId, targetDate, { silent = false } = {}) => {
    if (!targetBatchId || !targetDate) return Promise.resolve();
    if (!silent) {
      setLoading(true);
      setSavedMessage('');
      dirtyRef.current = false;
    }
    return api
      .get(
        `/attendance?batchId=${encodeURIComponent(targetBatchId)}&date=${encodeURIComponent(targetDate)}`
      )
      .then((res) => {
        if (silent && dirtyRef.current) return;
        setRecords(res.records || []);
        setAlreadySaved(Boolean(res.alreadySaved));
        setError('');
      })
      .catch((err) => setError(err.message))
      .finally(() => {
        if (!silent) setLoading(false);
      });
  };

  useEffect(() => {
    loadBatches();
  }, []);

  useEffect(() => {
    loadAttendance(batchId, date);
  }, [batchId, date]);

  useLiveSync(() => {
    loadBatches({ silent: true });
    loadAttendance(batchId, date, { silent: true });
  });

  const setStudentStatus = (studentId, status) => {
    dirtyRef.current = true;
    setSavedMessage('');
    setRecords((prev) =>
      prev.map((r) => (r.studentId === studentId ? { ...r, status } : r))
    );
  };

  const resetAllUnmarked = () => {
    dirtyRef.current = true;
    setSavedMessage('');
    setRecords((prev) => prev.map((r) => ({ ...r, status: 'Unmarked' })));
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      const entries = records.map((r) => ({ studentId: r.studentId, status: r.status }));
      const res = await api.post('/attendance/bulk', { batchId, date, entries });
      dirtyRef.current = false;
      setAlreadySaved((res.savedCount || 0) > 0);
      setSavedMessage(
        res.savedCount > 0
          ? `Saved attendance for ${res.savedCount} of ${records.length} students on ${date}.`
          : `All students reset to Unmarked for ${date}.`
      );
    } catch (err) {
      setError(err.message || 'Failed to save attendance');
    } finally {
      setSaving(false);
    }
  };

  const activeBatch = batches.find((b) => b.id === batchId);
  const unmarkedCount = records.filter((r) => !r.status || r.status === 'Unmarked').length;
  const presentCount = records.filter((r) => r.status === 'Present').length;
  const absentCount = records.filter((r) => r.status === 'Absent').length;
  const leaveCount = records.filter((r) => r.status === 'Leave').length;
  const markedCount = records.length - unmarkedCount;
  const pct = markedCount > 0 ? Math.round((presentCount / markedCount) * 100) : null;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gradient-to-r from-emerald-700 to-teal-600 text-white px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-white">Daily Attendance</h2>
          <p className="text-xs sm:text-sm text-emerald-100 mt-0.5">
            Every student starts as Unmarked each day — mark Present, Absent, or Leave and save.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {canManageAcademy && (
            <ExportMenu
              tone="banner"
              disabled={records.length === 0}
              onExportCsv={() =>
                downloadCsv(
                  `lumen-attendance-${date}.csv`,
                  ATTENDANCE_COLUMNS,
                  mapAttendanceForExport(records, activeBatch?.name, date)
                )
              }
              onExportExcel={() =>
                downloadExcelWorkbook(`lumen-attendance-${date}.xlsx`, [
                  {
                    name: 'Attendance',
                    columns: ATTENDANCE_COLUMNS,
                    rows: mapAttendanceForExport(records, activeBatch?.name, date),
                  },
                ])
              }
            />
          )}
          <Button
            variant="primary"
            size="lg"
            onClick={handleSave}
            disabled={saving || records.length === 0}
          >
            <Check className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Attendance'}</span>
          </Button>
        </div>
      </div>

      {/* Simple Batch, Date & Status Summary Bar */}
      <Card padding="p-4 sm:p-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-end">
          <div className="lg:col-span-4">
            <label
              htmlFor="att-batch"
              className="block text-xs font-display font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5"
            >
              Batch
            </label>
            <select
              id="att-batch"
              value={batchId}
              onChange={(e) => setBatchId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg bg-white dark:bg-slate-900 focus:outline-none focus:border-[#0E8F96]"
            >
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <label
              htmlFor="att-date"
              className="block text-xs font-display font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5"
            >
              Date
            </label>
            <input
              id="att-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
            />
          </div>

          <div className="lg:col-span-5 flex flex-wrap items-center gap-3 text-xs font-display font-semibold bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 rounded-lg px-4 py-2.5 tabular-nums">
            <span className="text-slate-600 dark:text-slate-300">Unmarked: {unmarkedCount}</span>
            <span className="text-emerald-700 dark:text-emerald-300">Present: {presentCount}</span>
            <span className="text-rose-700 dark:text-rose-300">Absent: {absentCount}</span>
            <span className="text-amber-700 dark:text-amber-300">Leave: {leaveCount}</span>
            <span className="ml-auto text-[#0E8F96] dark:text-teal-300">
              {pct === null ? '—' : `${pct}%`}
            </span>
          </div>
        </div>
      </Card>

      {savedMessage && (
        <div
          role="status"
          className="bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-700/40 px-4 py-3 rounded-lg text-sm font-medium"
        >
          {savedMessage}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 px-4 py-3 rounded-lg text-sm"
        >
          {error}
        </div>
      )}

      {loading ? (
        <Card>
          <p className="text-sm text-slate-500 dark:text-slate-400">Loading students...</p>
        </Card>
      ) : records.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="No students in this batch"
          description="Select another batch to take daily attendance."
        />
      ) : (
        <Card padding="p-0" className="overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-display font-semibold text-[#061B3F] dark:text-slate-100">
              {activeBatch?.name} · {records.length} Students
            </p>
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {alreadySaved ? `${markedCount} marked for ${date}` : 'Starts Unmarked'}
              </span>
              {markedCount > 0 && (
                <button
                  type="button"
                  onClick={resetAllUnmarked}
                  className="inline-flex items-center gap-1 text-xs font-display font-semibold text-slate-600 dark:text-slate-300 hover:text-[#061B3F] dark:hover:text-white px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
            {records.map((rec) => (
              <div
                key={rec.studentId}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors"
              >
                <div className="min-w-0 flex items-center gap-2.5 flex-wrap">
                  <p className="text-sm font-display font-semibold text-[#061B3F] dark:text-slate-100">
                    {rec.studentName}
                  </p>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {rec.classGrade}
                  </span>
                  {rec.studentStatus === '3-Day Demo' && <StatusBadge status="3-Day Demo" />}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div
                    role="group"
                    aria-label={`Attendance status for ${rec.studentName}`}
                    className="inline-flex rounded-lg border border-[#E2E8F0] dark:border-slate-700 p-1 bg-[#F8FAFC] dark:bg-slate-800"
                  >
                    {STATUS_OPTIONS.map((statusOpt) => {
                      const active = (rec.status || 'Unmarked') === statusOpt;
                      let activeClass =
                        'text-slate-600 dark:text-slate-300 hover:text-[#061B3F] dark:hover:text-white';
                      if (active && statusOpt === 'Unmarked') {
                        activeClass = 'bg-slate-700 dark:bg-slate-600 text-white';
                      } else if (active && statusOpt === 'Present') {
                        activeClass = 'bg-emerald-600 text-white';
                      } else if (active && statusOpt === 'Absent') {
                        activeClass = 'bg-rose-600 text-white';
                      } else if (active && statusOpt === 'Leave') {
                        activeClass = 'bg-amber-500 text-white';
                      }

                      return (
                        <button
                          key={statusOpt}
                          type="button"
                          onClick={() => setStudentStatus(rec.studentId, statusOpt)}
                          aria-pressed={active}
                          className={`px-3 py-1.5 text-xs font-display font-semibold rounded-md transition-colors cursor-pointer min-h-[34px] ${activeClass}`}
                        >
                          {statusOpt}
                        </button>
                      );
                    })}
                  </div>

                  {canManageAcademy && rec.status === 'Absent' && (
                    <a
                      href={buildAbsentWhatsAppUrl({
                        studentName: rec.studentName,
                        parentWhatsapp: rec.parentWhatsapp,
                        batchName: activeBatch?.name,
                        date,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Notify parent of ${rec.studentName} on WhatsApp`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-display font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 rounded-lg transition-colors whitespace-nowrap min-h-[34px]"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="px-5 py-4 border-t border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC]/80 dark:bg-slate-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
              {savedMessage ? (
                <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                  {savedMessage}
                </span>
              ) : (
                `${markedCount} of ${records.length} marked · ${date}`
              )}
            </p>
            <Button
              variant="primary"
              size="lg"
              onClick={handleSave}
              disabled={saving || records.length === 0}
              className="w-full sm:w-auto"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Attendance'}</span>
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
