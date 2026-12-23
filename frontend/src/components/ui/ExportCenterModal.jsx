import { useEffect, useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  Database,
  Download,
  Users,
  UserPlus,
  Wallet,
  ClipboardCheck,
  GraduationCap,
  CalendarClock,
  Layers,
  Award,
} from 'lucide-react';
import { api, getAuthToken } from '../../api/client';
import { useLiveSync } from '../../hooks/useLiveSync';
import { Modal } from './Modal';
import {
  ATTENDANCE_COLUMNS,
  BATCH_COLUMNS,
  DEMO_COLUMNS,
  FEE_COLUMNS,
  SCHEDULE_COLUMNS,
  STUDENT_COLUMNS,
  TEACHER_COLUMNS,
  TEST_MARKS_COLUMNS,
  downloadCsv,
  downloadExcelWorkbook,
  mapAttendanceForExport,
  mapBatchesForExport,
  mapDemosForExport,
  mapFeesForExport,
  mapSchedulesForExport,
  mapStudentsForExport,
  mapTeachersForExport,
} from '../../utils/exportData';

export function ExportCenterModal({ open, onClose }) {
  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(false);
  const [downloadingDb, setDownloadingDb] = useState(false);
  const [error, setError] = useState('');

  const loadSnapshot = ({ silent = false } = {}) => {
    if (!open) return;
    if (!silent) setLoading(true);
    setError('');
    api
      .get('/export/snapshot')
      .then((res) => setSnapshot(res))
      .catch((err) => setError(err.message || 'Unable to prepare export data'))
      .finally(() => {
        if (!silent) setLoading(false);
      });
  };

  useEffect(() => {
    if (!open) return;
    loadSnapshot();
  }, [open]);

  useLiveSync(() => loadSnapshot({ silent: true }), { enabled: open });

  const todayStamp = new Date().toISOString().slice(0, 10);

  const datasets = snapshot
    ? [
        {
          id: 'students',
          label: 'Students Directory',
          count: snapshot.students?.length || 0,
          icon: Users,
          columns: STUDENT_COLUMNS,
          rows: mapStudentsForExport(snapshot.students),
          sheetName: 'Students',
        },
        {
          id: 'demos',
          label: '3-Day Free Demos',
          count: snapshot.demos?.length || 0,
          icon: UserPlus,
          columns: DEMO_COLUMNS,
          rows: mapDemosForExport(snapshot.demos),
          sheetName: '3-Day Demos',
        },
        {
          id: 'fees',
          label: 'Monthly Fees Ledger',
          count: snapshot.fees?.length || 0,
          icon: Wallet,
          columns: FEE_COLUMNS,
          rows: mapFeesForExport(snapshot.fees),
          sheetName: 'Fees Ledger',
        },
        {
          id: 'attendance',
          label: 'Attendance Records',
          count: snapshot.attendance?.length || 0,
          icon: ClipboardCheck,
          columns: ATTENDANCE_COLUMNS,
          rows: mapAttendanceForExport(snapshot.attendance),
          sheetName: 'Attendance',
        },
        {
          id: 'teachers',
          label: 'Teachers Directory',
          count: snapshot.teachers?.length || 0,
          icon: GraduationCap,
          columns: TEACHER_COLUMNS,
          rows: mapTeachersForExport(snapshot.teachers),
          sheetName: 'Teachers',
        },
        {
          id: 'batches',
          label: 'Evening Batches',
          count: snapshot.batches?.length || 0,
          icon: Layers,
          columns: BATCH_COLUMNS,
          rows: mapBatchesForExport(snapshot.batches),
          sheetName: 'Batches',
        },
        {
          id: 'schedules',
          label: 'Weekly Schedules',
          count: snapshot.schedules?.length || 0,
          icon: CalendarClock,
          columns: SCHEDULE_COLUMNS,
          rows: mapSchedulesForExport(snapshot.schedules),
          sheetName: 'Schedules',
        },
        {
          id: 'tests',
          label: 'Weekly Test Marks',
          count: (snapshot.tests || []).reduce((sum, t) => sum + (t.marksRows?.length || 0), 0),
          icon: Award,
          columns: TEST_MARKS_COLUMNS,
          rows: (snapshot.tests || []).flatMap((t) => t.marksRows || []),
          sheetName: 'Test Marks',
        },
      ]
    : [];

  const handleFullExcelExport = () => {
    if (!datasets.length) return;
    downloadExcelWorkbook(
      `lumen-scholars-academy-${todayStamp}.xlsx`,
      datasets.map((d) => ({ name: d.sheetName, columns: d.columns, rows: d.rows }))
    );
  };

  const handleDownloadDb = async () => {
    setDownloadingDb(true);
    setError('');
    try {
      const base = import.meta.env.VITE_API_BASE_URL || '/api';
      const token = getAuthToken();
      const response = await fetch(`${base}/export/db`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!response.ok) {
        const errBody = await response.json().catch(() => null);
        throw new Error(errBody?.error || 'Unable to download academy.db');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'lumen-scholars-academy.db';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message || 'Unable to download academy.db');
    } finally {
      setDownloadingDb(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Export Academy Data"
      subtitle="Download clean Excel (.xlsx), CSV spreadsheets, or your local academy.db file"
      maxWidth="max-w-3xl"
    >
      <div className="space-y-4">
        {error && (
          <div
            role="alert"
            className="bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 px-4 py-3 rounded-lg text-sm"
          >
            {error}
          </div>
        )}

        {/* 1-Click Full Backup Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            disabled={loading || !datasets.length}
            onClick={handleFullExcelExport}
            className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-50 text-left shadow-sm"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-display font-bold truncate">Full Academy Excel (.xlsx)</p>
                <p className="text-[11px] text-emerald-100 truncate">All 8 sheets in one workbook</p>
              </div>
            </div>
            <Download className="w-4 h-4 shrink-0" />
          </button>

          <button
            type="button"
            disabled={downloadingDb}
            onClick={handleDownloadDb}
            className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-slate-900 dark:bg-slate-800 text-white hover:bg-slate-800 dark:hover:bg-slate-700 transition-colors text-left shadow-sm border border-slate-800 dark:border-slate-700 cursor-pointer disabled:opacity-60"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                <Database className="w-5 h-5 text-amber-400" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-display font-bold truncate">
                  {downloadingDb ? 'Downloading .db...' : 'Download Local .db File'}
                </p>
                <p className="text-[11px] text-slate-300 truncate">SQLite backup (academy.db)</p>
              </div>
            </div>
            <Download className="w-4 h-4 shrink-0" />
          </button>
        </div>

        {/* Individual Module Spreadsheets */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {loading ? (
            <p className="col-span-full text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
              Preparing academy records from academy.db...
            </p>
          ) : (
            datasets.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2.5 px-3.5 py-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/75 border border-[#E2E8F0] dark:border-slate-700"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-[#0E8F96] dark:text-teal-300" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-display font-semibold text-[#061B3F] dark:text-slate-100 truncate">
                        {item.label}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {item.count} {item.count === 1 ? 'record' : 'records'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        downloadCsv(
                          `lumen-${item.id}-${todayStamp}.csv`,
                          item.columns,
                          item.rows
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-display font-semibold bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-[#061B3F] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-600 cursor-pointer transition-colors"
                    >
                      <FileText className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300" />
                      <span>CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadExcelWorkbook(`lumen-${item.id}-${todayStamp}.xlsx`, [
                          { name: item.sheetName, columns: item.columns, rows: item.rows },
                        ])
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-display font-semibold bg-emerald-50 dark:bg-emerald-500/20 border border-emerald-200 dark:border-emerald-700/50 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-500/30 cursor-pointer transition-colors"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Excel</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
}
