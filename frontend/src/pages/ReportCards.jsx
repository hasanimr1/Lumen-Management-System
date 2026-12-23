import { useEffect, useRef, useState } from 'react';
import { Plus, Save, Printer, MessageCircle, FileSpreadsheet, Award } from 'lucide-react';
import { api } from '../api/client';
import { useLiveSync } from '../hooks/useLiveSync';
import { buildReportCardWhatsAppUrl } from '../utils/whatsapp';
import {
  TEST_MARKS_COLUMNS,
  downloadCsv,
  downloadExcelWorkbook,
} from '../utils/exportData';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { ExportMenu } from '../components/ui/ExportMenu';
import { Modal } from '../components/ui/Modal';
import { AcademyCrest } from '../components/ui/AcademyCrest';
import { EmptyState } from '../components/ui/EmptyState';

function computeGrade(obtained, total) {
  if (obtained === '' || obtained === null || obtained === undefined) return '—';
  const tot = Number(total) || 0;
  if (tot <= 0) return '—';
  const pct = Math.min(100, Math.round((Number(obtained) / tot) * 100));
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B';
  if (pct >= 60) return 'C';
  if (pct >= 50) return 'D';
  return 'F';
}

export function ReportCards() {
  const [tests, setTests] = useState([]);
  const [batches, setBatches] = useState([]);
  const [students, setStudents] = useState([]);
  const [selectedTestId, setSelectedTestId] = useState('');
  const [activeTab, setActiveTab] = useState('marks'); // 'marks' | 'report'
  const [marksDraft, setMarksDraft] = useState({});

  // Report card state
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [report, setReport] = useState(null);
  const [loadingReport, setLoadingReport] = useState(false);

  // Create test modal
  const [createOpen, setCreateOpen] = useState(false);
  const [testForm, setTestForm] = useState({
    title: '',
    batchId: '',
    subject: 'Physics',
    date: new Date().toISOString().slice(0, 10),
    totalMarks: 50,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const dirtyDraftRef = useRef(false);
  const draftTestIdRef = useRef('');

  const loadAll = async (preferredTestId, { silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const [testRes, batRes, stuRes] = await Promise.all([
        api.get('/tests'),
        api.get('/batches'),
        api.get('/students'),
      ]);

      const allBatches = batRes.batches || [];
      const allTests = testRes.tests || [];

      setBatches(allBatches);
      setStudents(stuRes.students || []);
      setTests(allTests);

      const defaultGraded = allTests.find((t) => t.gradedCount > 0) || allTests[0];
      const nextTestId = preferredTestId || selectedTestId || defaultGraded?.id || '';
      setSelectedTestId(nextTestId);
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load tests');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  useLiveSync(() => {
    loadAll(undefined, { silent: true });
  });

  const activeTest = tests.find((t) => t.id === selectedTestId) || null;
  const batchStudents = activeTest
    ? students.filter((s) => s.batchId === activeTest.batchId && s.status !== 'Inactive')
    : [];

  // Initialize marks draft whenever selected test or students change
  useEffect(() => {
    if (!activeTest) return;
    const isSameTestWithDirtyDraft =
      dirtyDraftRef.current && draftTestIdRef.current === selectedTestId;

    setMarksDraft((prev) => {
      const map = {};
      for (const stu of batchStudents) {
        if (isSameTestWithDirtyDraft && prev[stu.id]) {
          map[stu.id] = prev[stu.id];
        } else {
          const existing = (activeTest.marks || []).find((m) => m.studentId === stu.id);
          map[stu.id] = {
            obtainedMarks:
              existing?.obtainedMarks !== null && existing?.obtainedMarks !== undefined
                ? existing.obtainedMarks
                : '',
            remarks: existing?.remarks || '',
          };
        }
      }
      return map;
    });

    if (!isSameTestWithDirtyDraft) {
      dirtyDraftRef.current = false;
      draftTestIdRef.current = selectedTestId;
    }

    if (batchStudents.length > 0 && !batchStudents.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(batchStudents[0].id);
    }
  }, [selectedTestId, tests, students]);

  // Fetch printable report card when viewing report tab
  useEffect(() => {
    if (activeTab !== 'report' || !selectedTestId || !selectedStudentId) return;
    setLoadingReport(true);
    api
      .get(`/tests/${encodeURIComponent(selectedTestId)}/report/${encodeURIComponent(selectedStudentId)}`)
      .then((res) => {
        setReport(res.report);
        setError('');
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoadingReport(false));
  }, [activeTab, selectedTestId, selectedStudentId]);

  const handleCreateTest = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.post('/tests', testForm);
      setCreateOpen(false);
      dirtyDraftRef.current = false;
      setTestForm({
        title: '',
        batchId: batches[0]?.id || '',
        subject: 'Physics',
        date: new Date().toISOString().slice(0, 10),
        totalMarks: 50,
      });
      await loadAll(res.test?.id);
      setNotice('Weekly test created. Enter student marks below.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMarks = async () => {
    if (!activeTest) return;
    setSaving(true);
    setNotice('');
    try {
      const marksPayload = batchStudents.map((stu) => ({
        studentId: stu.id,
        obtainedMarks:
          marksDraft[stu.id]?.obtainedMarks === '' ? null : marksDraft[stu.id]?.obtainedMarks,
        remarks: marksDraft[stu.id]?.remarks || '',
      }));
      await api.put(`/tests/${activeTest.id}/marks`, { marks: marksPayload });
      dirtyDraftRef.current = false;
      await loadAll(activeTest.id);
      setNotice('Test marks and teacher remarks saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const openStudentReport = (studentId) => {
    setSelectedStudentId(studentId);
    setActiveTab('report');
  };

  const buildActiveTestExportRows = () => {
    if (!activeTest) return [];
    return batchStudents.map((stu) => {
      const entry = marksDraft[stu.id] || { obtainedMarks: '', remarks: '' };
      const tot = Number(activeTest.totalMarks) || 0;
      const obt = entry.obtainedMarks === '' || entry.obtainedMarks === null ? '' : Number(entry.obtainedMarks);
      const pct = obt !== '' && tot > 0 ? Math.min(100, Math.round((obt / tot) * 100)) : '';
      return {
        testTitle: activeTest.title,
        subject: activeTest.subject,
        date: activeTest.date,
        batchName: activeTest.batchName,
        studentName: stu.name,
        classGrade: stu.classGrade,
        obtainedMarks: obt,
        totalMarks: tot,
        percentage: pct,
        grade: computeGrade(entry.obtainedMarks, tot),
        remarks: entry.remarks || '',
      };
    });
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-gradient-to-r from-indigo-700 to-blue-600 text-white px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-white">
            Weekly Tests &amp; Printable Report Cards
          </h2>
          <p className="text-xs sm:text-sm text-indigo-100 mt-0.5">
            Record weekly test scores, teacher remarks, and generate printable A4 parent report cards.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <ExportMenu
            tone="banner"
            disabled={!activeTest || batchStudents.length === 0}
            onExportCsv={() =>
              downloadCsv(
                `lumen-test-marks-${activeTest?.date || 'export'}.csv`,
                TEST_MARKS_COLUMNS,
                buildActiveTestExportRows()
              )
            }
            onExportExcel={() =>
              downloadExcelWorkbook(
                `lumen-test-marks-${activeTest?.date || 'export'}.xlsx`,
                [
                  {
                    name: 'Test Marks',
                    columns: TEST_MARKS_COLUMNS,
                    rows: buildActiveTestExportRows(),
                  },
                ]
              )
            }
          />
          <Button
            variant="primary"
            onClick={() => {
              setTestForm({
                title: '',
                batchId: batches[0]?.id || '',
                subject: 'Physics',
                date: new Date().toISOString().slice(0, 10),
                totalMarks: 50,
              });
              setCreateOpen(true);
            }}
          >
            <Plus className="w-4 h-4" />
            <span>Create Weekly Test</span>
          </Button>
        </div>
      </div>

      {/* Test Selection & Mode Toggle */}
      <Card padding="p-4" className="no-print">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex-1 max-w-xl">
            <label
              htmlFor="select-test"
              className="block text-xs font-display font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5"
            >
              Select Test
            </label>
            <select
              id="select-test"
              value={selectedTestId}
              onChange={(e) => {
                setSelectedTestId(e.target.value);
                setNotice('');
              }}
              className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg bg-white dark:bg-slate-900 focus:outline-none focus:border-[#0E8F96]"
            >
              {tests.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} · {t.batchName} ({t.date})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start md:self-end">
            <button
              type="button"
              onClick={() => setActiveTab('marks')}
              className={`px-4 py-2 text-xs font-display font-semibold rounded-md transition-colors cursor-pointer ${
                activeTab === 'marks'
                  ? 'bg-white dark:bg-slate-700 text-[#061B3F] dark:text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#061B3F] dark:hover:text-white'
              }`}
            >
              Marks Entry
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('report')}
              className={`px-4 py-2 text-xs font-display font-semibold rounded-md transition-colors cursor-pointer ${
                activeTab === 'report'
                  ? 'bg-white dark:bg-slate-700 text-[#061B3F] dark:text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#061B3F] dark:hover:text-white'
              }`}
            >
              A4 Report Card
            </button>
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
          <p className="text-sm text-slate-500 dark:text-slate-400">Loading tests and marks...</p>
        </Card>
      ) : !activeTest ? (
        <EmptyState
          icon={FileSpreadsheet}
          title="No weekly tests yet"
          description="Create a weekly test or 20th Dec Board Test Series evaluation to record marks."
          actionLabel="Create Weekly Test"
          onAction={() => setCreateOpen(true)}
        />
      ) : activeTab === 'marks' ? (
        <Card padding="p-0" className="overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E8F0] dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#061B3F] dark:text-slate-100">
                {activeTest.title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {activeTest.batchName} · {activeTest.subject} · Date: {activeTest.date} · Total
                Marks: {activeTest.totalMarks}
              </p>
            </div>
            <Button variant="primary" onClick={handleSaveMarks} disabled={saving}>
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Marks'}</span>
            </Button>
          </div>

          {batchStudents.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No active students enrolled in this batch yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/70 text-xs font-display font-semibold text-slate-500 dark:text-slate-400">
                    <th className="px-6 py-3.5">Student</th>
                    <th className="px-6 py-3.5 w-36">
                      Obtained (/ {activeTest.totalMarks})
                    </th>
                    <th className="px-6 py-3.5 w-24">Grade</th>
                    <th className="px-6 py-3.5">Teacher Remarks</th>
                    <th className="px-6 py-3.5 text-right">Report Card</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800 text-sm">
                  {batchStudents.map((stu) => {
                    const entry = marksDraft[stu.id] || { obtainedMarks: '', remarks: '' };
                    const grade = computeGrade(entry.obtainedMarks, activeTest.totalMarks);
                    return (
                      <tr key={stu.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="px-6 py-4">
                          <p className="font-display font-semibold text-[#061B3F] dark:text-slate-100">
                            {stu.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {stu.classGrade}
                          </p>
                        </td>
                        <td className="px-6 py-4">
                          <input
                            type="number"
                            min="0"
                            max={activeTest.totalMarks}
                            aria-label={`Marks for ${stu.name}`}
                            value={entry.obtainedMarks}
                            onChange={(e) => {
                              dirtyDraftRef.current = true;
                              draftTestIdRef.current = selectedTestId;
                              setMarksDraft((prev) => ({
                                ...prev,
                                [stu.id]: { ...entry, obtainedMarks: e.target.value },
                              }));
                            }}
                            placeholder="0"
                            className="w-24 px-3 py-1.5 text-sm border border-[#E2E8F0] rounded-lg tabular-nums focus:outline-none focus:border-[#0E8F96]"
                          />
                        </td>
                        <td className="px-6 py-4 font-display font-bold text-[#061B3F] dark:text-slate-100 tabular-nums">
                          {grade}
                        </td>
                        <td className="px-6 py-4">
                          <input
                            type="text"
                            aria-label={`Remarks for ${stu.name}`}
                            value={entry.remarks}
                            onChange={(e) => {
                              dirtyDraftRef.current = true;
                              draftTestIdRef.current = selectedTestId;
                              setMarksDraft((prev) => ({
                                ...prev,
                                [stu.id]: { ...entry, remarks: e.target.value },
                              }));
                            }}
                            placeholder="e.g., Good conceptual clarity..."
                            className="w-full min-w-[200px] px-3 py-1.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
                          />
                        </td>
                        <td className="px-6 py-4 text-right">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => openStudentReport(stu.id)}
                          >
                            <Award className="w-3.5 h-3.5 text-[#0E8F96]" />
                            <span>View Report</span>
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : (
        /* A4 Report Card View */
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
            <div className="flex items-center gap-3">
              <label
                htmlFor="report-student"
                className="text-xs font-display font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider whitespace-nowrap"
              >
                Student
              </label>
              <select
                id="report-student"
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="px-3.5 py-2 text-sm border border-[#E2E8F0] rounded-lg bg-white dark:bg-slate-900 focus:outline-none focus:border-[#0E8F96]"
              >
                {batchStudents.map((stu) => (
                  <option key={stu.id} value={stu.id}>
                    {stu.name} ({stu.classGrade})
                  </option>
                ))}
              </select>
            </div>

            {report && (
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href={buildReportCardWhatsAppUrl({
                    studentName: report.student.name,
                    parentWhatsapp: report.student.parentWhatsapp,
                    testTitle: report.test.title,
                    subject: report.test.subject,
                    date: report.test.date,
                    obtainedMarks: report.marks.obtainedMarks,
                    totalMarks: report.marks.totalMarks,
                    percentage: report.marks.percentage,
                    grade: report.marks.grade,
                    attendancePercent: report.attendance.percentage,
                    remarks: report.marks.remarks,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-display font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-700/40 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 rounded-lg transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Send Report on WhatsApp</span>
                </a>
                <Button variant="primary" onClick={() => window.print()}>
                  <Printer className="w-4 h-4" />
                  <span>Print / Save PDF</span>
                </Button>
              </div>
            )}
          </div>

          {loadingReport || !report ? (
            <Card className="no-print">
              <p className="text-sm text-slate-500">Generating A4 report card preview...</p>
            </Card>
          ) : (
            <div className="print-only-sheet relative max-w-3xl mx-auto bg-white text-[#061B3F] border border-[#E2E8F0] rounded-2xl p-8 sm:p-10 space-y-8 overflow-hidden">
              {/* Official Report Card Letterhead */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b-2 border-[#061B3F]">
                <div className="space-y-1.5">
                  <AcademyCrest
                    variant="letterhead"
                    className="h-14 sm:h-16 w-auto"
                    alt="Lumen Scholars Academy — Lalkurti, Rawalpindi"
                  />
                  <p className="text-xs text-slate-500">
                    {report.academy?.tagline || 'Learn with Confidence'} · Evening Coaching Session (4:00 PM – 8:00 PM)
                  </p>
                </div>
                <div className="sm:text-right shrink-0">
                  <span className="inline-block px-3 py-1 rounded-full bg-[#061B3F] text-[#F2B12B] text-[11px] font-display font-bold uppercase tracking-wider">
                    Progress Report Card
                  </span>
                  <p className="text-xs text-slate-500 mt-1.5 tabular-nums">
                    Issued: {report.test.date}
                  </p>
                </div>
              </div>

              {/* Student Particulars */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-5 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Student Name</p>
                  <p className="font-display font-bold text-[#061B3F] mt-0.5">
                    {report.student.name}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Father&apos;s Name</p>
                  <p className="font-display font-semibold text-[#061B3F] mt-0.5">
                    {report.student.fatherName || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Class & Batch</p>
                  <p className="font-medium text-slate-700 mt-0.5">
                    {report.student.classGrade} · {report.batch.name}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Monthly Attendance</p>
                  <p className="font-display font-bold text-[#0E8F96] mt-0.5 tabular-nums">
                    {report.attendance.percentage}% ({report.attendance.present}/
                    {report.attendance.total} classes)
                  </p>
                </div>
              </div>

              {/* Assessment Score Table */}
              <div>
                <h4 className="text-xs font-display font-semibold text-slate-500 uppercase tracking-wider mb-3">
                  Weekly Assessment Summary
                </h4>
                <div className="border border-[#E2E8F0] rounded-xl overflow-hidden">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-[#061B3F] text-white text-xs font-display">
                        <th className="px-5 py-3">Assessment / Subject</th>
                        <th className="px-5 py-3 text-right">Total Marks</th>
                        <th className="px-5 py-3 text-right">Obtained</th>
                        <th className="px-5 py-3 text-right">Percentage</th>
                        <th className="px-5 py-3 text-right">Grade</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="bg-white">
                        <td className="px-5 py-4">
                          <p className="font-display font-semibold text-[#061B3F]">
                            {report.test.title}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Subject: {report.test.subject} · Faculty: {report.teacherName}
                          </p>
                        </td>
                        <td className="px-5 py-4 text-right tabular-nums">
                          {report.marks.totalMarks}
                        </td>
                        <td className="px-5 py-4 text-right font-bold text-[#061B3F] tabular-nums">
                          {report.marks.obtainedMarks ?? 'Pending'}
                        </td>
                        <td className="px-5 py-4 text-right font-semibold text-[#0E8F96] tabular-nums">
                          {report.marks.percentage}%
                        </td>
                        <td className="px-5 py-4 text-right font-display font-bold text-[#061B3F]">
                          {report.marks.grade}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Teacher Remarks */}
              <div className="border border-[#E2E8F0] rounded-xl p-5">
                <p className="text-xs font-display font-semibold text-slate-500 uppercase tracking-wider">
                  Teacher&apos;s Remarks
                </p>
                <p className="text-sm text-[#061B3F] mt-2 leading-relaxed">
                  {report.marks.remarks}
                </p>
              </div>

              {/* Signatures Block */}
              <div className="grid grid-cols-2 gap-8 pt-8 border-t border-[#E2E8F0] text-sm">
                <div>
                  <div className="h-8 border-b border-slate-300 w-44 mb-2" />
                  <p className="font-display font-semibold text-[#061B3F]">
                    {report.teacherName}
                  </p>
                  <p className="text-xs text-slate-500">Subject Instructor</p>
                </div>

                <div className="flex flex-col items-end text-right">
                  <div className="h-8 border-b border-slate-300 w-48 mb-2" />
                  <p className="font-display font-semibold text-[#061B3F]">
                    {report.principalName || 'Huma Sultan'}
                  </p>
                  <p className="text-xs text-slate-500">
                    Principal · Lumen Scholars Academy
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create Weekly Test Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Weekly Test"
        subtitle="Schedule assessment and record marks"
      >
        <form onSubmit={handleCreateTest} className="space-y-4">
          <div>
            <label
              htmlFor="test-title"
              className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
            >
              Test Title
            </label>
            <input
              id="test-title"
              type="text"
              required
              value={testForm.title}
              onChange={(e) => setTestForm({ ...testForm, title: e.target.value })}
              placeholder="e.g., Physics Ch 2 Weekly Test"
              className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="test-batch"
                className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
              >
                Batch
              </label>
              <select
                id="test-batch"
                required
                value={testForm.batchId}
                onChange={(e) => setTestForm({ ...testForm, batchId: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg bg-white dark:bg-slate-900 focus:outline-none focus:border-[#0E8F96]"
              >
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="test-subject"
                className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
              >
                Subject
              </label>
              <input
                id="test-subject"
                type="text"
                required
                value={testForm.subject}
                onChange={(e) => setTestForm({ ...testForm, subject: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="test-date"
                className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
              >
                Test Date
              </label>
              <input
                id="test-date"
                type="date"
                required
                value={testForm.date}
                onChange={(e) => setTestForm({ ...testForm, date: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
              />
            </div>

            <div>
              <label
                htmlFor="test-total"
                className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
              >
                Total Marks
              </label>
              <input
                id="test-total"
                type="number"
                min="1"
                required
                value={testForm.totalMarks}
                onChange={(e) => setTestForm({ ...testForm, totalMarks: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg tabular-nums focus:outline-none focus:border-[#0E8F96]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Creating...' : 'Create Test'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
