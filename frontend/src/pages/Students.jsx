import { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Users,
  MessageCircle,
  LayoutList,
  LayoutGrid,
  Sparkles,
  GraduationCap,
  FolderPlus,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLiveSync } from '../hooks/useLiveSync';
import { buildWhatsAppUrl } from '../utils/whatsapp';
import {
  STUDENT_COLUMNS,
  downloadCsv,
  downloadExcelWorkbook,
  mapStudentsForExport,
} from '../utils/exportData';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { BatchModal } from '../components/ui/BatchModal';
import { ExportMenu } from '../components/ui/ExportMenu';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Drawer } from '../components/ui/Drawer';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';

const CLASS_OPTIONS = Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`);

const AVATAR_TONES = [
  'bg-teal-100 text-teal-800 dark:bg-teal-500/20 dark:text-teal-200',
  'bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-200',
  'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200',
  'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200',
  'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200',
];

function getInitials(name) {
  return String(name || 'S')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

function getStatusAccent(status) {
  if (status === 'Active') return 'bg-emerald-500';
  if (status === '3-Day Demo') return 'bg-amber-500';
  return 'bg-slate-400';
}

export function Students() {
  const { canManageAcademy } = useAuth();
  const [students, setStudents] = useState([]);
  const [batches, setBatches] = useState([]);
  const [batchOccupancy, setBatchOccupancy] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters & Layout
  const [search, setSearch] = useState('');
  const [batchFilter, setBatchFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [viewMode, setViewMode] = useState('rows'); // 'rows' | 'cards'

  // Drawer Add/Edit state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [form, setForm] = useState({
    name: '',
    fatherName: '',
    classGrade: 'Class 10',
    batchId: '',
    parentWhatsapp: '',
    monthlyFee: 5500,
    discountPercent: 0,
    status: 'Active',
  });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [editingBatch, setEditingBatch] = useState(null);
  const [deleteBatchTarget, setDeleteBatchTarget] = useState(null);

  const loadData = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const [stuRes, batRes] = await Promise.all([api.get('/students'), api.get('/batches')]);
      setStudents(stuRes.students || []);
      setBatchOccupancy(stuRes.batchOccupancy || []);
      setBatches(batRes.batches || []);
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load students');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useLiveSync(() => {
    loadData({ silent: true });
  });

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (batchFilter !== 'all' && s.batchId !== batchFilter) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const match =
          s.name.toLowerCase().includes(q) ||
          (s.fatherName || '').toLowerCase().includes(q) ||
          (s.parentWhatsapp || '').toLowerCase().includes(q) ||
          (s.classGrade || '').toLowerCase().includes(q) ||
          (s.batchName || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [students, batchFilter, statusFilter, search]);

  const statusCounts = useMemo(() => {
    return {
      all: students.length,
      Active: students.filter((s) => s.status === 'Active').length,
      '3-Day Demo': students.filter((s) => s.status === '3-Day Demo').length,
      Inactive: students.filter((s) => s.status === 'Inactive').length,
    };
  }, [students]);

  const openAddDrawer = () => {
    setEditingStudent(null);
    setForm({
      name: '',
      fatherName: '',
      classGrade: 'Class 10',
      batchId: (batchFilter !== 'all' ? batchFilter : batches[0]?.id) || '',
      parentWhatsapp: '',
      monthlyFee: 5500,
      discountPercent: 0,
      status: 'Active',
    });
    setDrawerOpen(true);
  };

  const openEditDrawer = (student) => {
    setEditingStudent(student);
    setForm({
      name: student.name,
      fatherName: student.fatherName || '',
      classGrade: student.classGrade || 'Class 10',
      batchId: student.batchId || batches[0]?.id || '',
      parentWhatsapp: student.parentWhatsapp || '',
      monthlyFee: student.monthlyFee ?? 5500,
      discountPercent: student.discountPercent ?? 0,
      status: student.status || 'Active',
    });
    setDrawerOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingStudent) {
        await api.put(`/students/${editingStudent.id}`, form);
      } else {
        await api.post('/students', form);
      }
      setDrawerOpen(false);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await api.delete(`/students/${deleteTarget.id}`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const openNewBatchModal = () => {
    setEditingBatch(null);
    setBatchModalOpen(true);
  };

  const openEditBatchModal = (batch) => {
    setEditingBatch(batch);
    setBatchModalOpen(true);
  };

  const handleDeleteBatch = async () => {
    if (!deleteBatchTarget) return;
    setSaving(true);
    try {
      const deletedId = deleteBatchTarget.id;
      await api.delete(`/batches/${deletedId}`);
      setDeleteBatchTarget(null);
      if (batchFilter === deletedId) {
        setBatchFilter('all');
      }
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const selectedOccupancy = batchOccupancy.find((b) => b.batchId === form.batchId);
  const netFeePreview = Math.round(
    (Number(form.monthlyFee) || 0) * (1 - Math.min(100, Math.max(0, Number(form.discountPercent) || 0)) / 100)
  );

  return (
    <div className="space-y-5">
      {/* Vibrant Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#061B3F] to-[#0E8F96] text-white px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-white">Students Directory</h2>
          <p className="text-xs sm:text-sm text-teal-100 mt-0.5">
            {canManageAcademy
              ? `${students.length} enrolled profiles · Filter by batch, class level, sibling discounts, and parent WhatsApp.`
              : `${students.length} enrolled profiles · Filter by batch, class level, and parent WhatsApp.`}
          </p>
        </div>
        {canManageAcademy && (
          <div className="flex flex-wrap items-center gap-2.5">
            <ExportMenu
              tone="banner"
              disabled={filteredStudents.length === 0}
              onExportCsv={() =>
                downloadCsv(
                  `lumen-students-${new Date().toISOString().slice(0, 10)}.csv`,
                  STUDENT_COLUMNS,
                  mapStudentsForExport(filteredStudents)
                )
              }
              onExportExcel={() =>
                downloadExcelWorkbook(
                  `lumen-students-${new Date().toISOString().slice(0, 10)}.xlsx`,
                  [
                    {
                      name: 'Students',
                      columns: STUDENT_COLUMNS,
                      rows: mapStudentsForExport(filteredStudents),
                    },
                  ]
                )
              }
            />
            <Button variant="secondary" onClick={openNewBatchModal}>
              <FolderPlus className="w-4 h-4" />
              <span>New Batch</span>
            </Button>
            <Button variant="primary" onClick={openAddDrawer}>
              <Plus className="w-4 h-4" />
              <span>Add Student</span>
            </Button>
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 px-4 py-3 rounded-lg text-sm"
        >
          {error}
        </div>
      )}

      {/* Interactive Batch & Class Level Filter Strip */}
      <div className="flex gap-3 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setBatchFilter('all')}
          className={`shrink-0 rounded-2xl px-4 py-3 border text-left transition-all cursor-pointer min-w-[165px] ${
            batchFilter === 'all'
              ? 'bg-[#061B3F] text-white border-[#061B3F] dark:bg-teal-600 dark:border-teal-500 shadow-md'
              : 'bg-white/95 dark:bg-slate-900/90 text-[#061B3F] dark:text-slate-100 border-slate-200 dark:border-slate-800 hover:border-teal-300 dark:hover:border-teal-700'
          }`}
        >
          <p
            className={`text-[11px] font-display font-semibold uppercase tracking-wider ${
              batchFilter === 'all' ? 'text-teal-200 dark:text-teal-100' : 'text-slate-400'
            }`}
          >
            All Batches
          </p>
          <p className="text-lg font-bold mt-0.5 tabular-nums">{students.length} Students</p>
        </button>

        {batches.map((b) => {
          const occ = b.occupancy || { occupied: 0 };
          const active = batchFilter === b.id;
          return (
            <div
              key={b.id}
              className={`shrink-0 rounded-2xl px-4 py-3 border transition-all min-w-[235px] flex flex-col justify-between gap-2 ${
                active
                  ? 'bg-[#0E8F96] text-white border-[#0E8F96] shadow-md'
                  : 'bg-white/95 dark:bg-slate-900/90 text-[#061B3F] dark:text-slate-100 border-slate-200 dark:border-slate-800 hover:border-teal-300 dark:hover:border-teal-700'
              }`}
            >
              <button
                type="button"
                onClick={() => setBatchFilter(active ? 'all' : b.id)}
                className="w-full text-left cursor-pointer focus:outline-none space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-display font-bold truncate max-w-[155px]">
                    {b.name}
                  </span>
                  <span
                    className={`text-[11px] font-display font-semibold tabular-nums shrink-0 ${
                      active ? 'text-teal-50' : 'text-[#0E8F96] dark:text-teal-300'
                    }`}
                  >
                    {occ.occupied} {occ.occupied === 1 ? 'student' : 'students'}
                  </span>
                </div>
                <div
                  className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                    active ? 'text-teal-50' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <GraduationCap
                    className={`w-3.5 h-3.5 shrink-0 ${
                      active ? 'text-teal-100' : 'text-[#0E8F96] dark:text-teal-400'
                    }`}
                  />
                  <span className="truncate max-w-[190px]">
                    Class Level: {b.classLevel || 'All Classes (1–12)'}
                  </span>
                </div>
              </button>

              {canManageAcademy && (
                <div
                  className={`flex items-center justify-end gap-1 pt-1.5 border-t ${
                    active ? 'border-white/20' : 'border-slate-100 dark:border-slate-800'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => openEditBatchModal(b)}
                    aria-label={`Edit batch ${b.name}`}
                    title={`Edit ${b.name}`}
                    className={`p-1 rounded-md transition-colors cursor-pointer ${
                      active
                        ? 'text-white/90 hover:bg-white/20 hover:text-white'
                        : 'text-slate-500 dark:text-slate-400 hover:text-[#0E8F96] dark:hover:text-teal-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteBatchTarget(b)}
                    aria-label={`Delete batch ${b.name}`}
                    title={`Delete ${b.name}`}
                    className={`p-1 rounded-md transition-colors cursor-pointer ${
                      active
                        ? 'text-white/90 hover:bg-rose-500/80 hover:text-white'
                        : 'text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {canManageAcademy && (
          <button
            type="button"
            onClick={openNewBatchModal}
            className="shrink-0 rounded-2xl px-4 py-3 border border-dashed border-[#0E8F96]/60 dark:border-teal-500/50 bg-teal-50/50 dark:bg-teal-500/10 text-[#0E8F96] dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-500/20 text-left transition-all cursor-pointer min-w-[155px] flex flex-col justify-center"
          >
            <span className="inline-flex items-center gap-1.5 text-xs font-display font-bold">
              <Plus className="w-3.5 h-3.5" />
              <span>New Batch</span>
            </span>
            <span className="text-[11px] opacity-80 mt-0.5">Name &amp; class level</span>
          </button>
        )}
      </div>

      {/* Search, Status Pills & Layout Switcher */}
      <Card padding="p-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Search students"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student, father, class, or WhatsApp..."
              className="w-full pl-10 pr-4 py-2 text-sm border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0E8F96]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Status Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90">
              {['all', 'Active', '3-Day Demo', 'Inactive'].map((st) => {
                const active = statusFilter === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-display font-semibold transition-all cursor-pointer tabular-nums ${
                      active
                        ? 'bg-white dark:bg-slate-700 text-[#061B3F] dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-[#061B3F] dark:hover:text-white'
                    }`}
                  >
                    {st === 'all' ? 'All' : st} ({statusCounts[st] ?? 0})
                  </button>
                );
              })}
            </div>

            {/* Rows / Cards Toggle */}
            <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90">
              <button
                type="button"
                onClick={() => setViewMode('rows')}
                aria-label="Pill rows view"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-display font-semibold transition-all cursor-pointer ${
                  viewMode === 'rows'
                    ? 'bg-white dark:bg-slate-700 text-[#061B3F] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5" />
                <span>Rows</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                aria-label="Cards grid view"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-display font-semibold transition-all cursor-pointer ${
                  viewMode === 'cards'
                    ? 'bg-white dark:bg-slate-700 text-[#061B3F] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Cards</span>
              </button>
            </div>
          </div>
        </div>
      </Card>

      {/* Redesigned Student Directory */}
      {loading ? (
        <Card>
          <p className="text-sm text-slate-500 dark:text-slate-400">Loading students...</p>
        </Card>
      ) : filteredStudents.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No matching students"
          description={
            canManageAcademy
              ? 'Try clearing your search or status filter, or add a new student.'
              : 'Try clearing your search or status filter.'
          }
          actionLabel={canManageAcademy ? 'Add Student' : undefined}
          onAction={canManageAcademy ? openAddDrawer : undefined}
        />
      ) : viewMode === 'rows' ? (
        /* Modern Floating Pill-Row Directory */
        <div className="space-y-2.5">
          {/* Subtle Column Guide on Desktop */}
          <div className="hidden lg:grid lg:grid-cols-12 gap-4 px-5 py-1.5 text-[11px] font-display font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            <span className="col-span-4">Student &amp; Guardian</span>
            <span className="col-span-3">Batch &amp; Class</span>
            <span className={canManageAcademy ? 'col-span-2' : 'col-span-3'}>Parent WhatsApp</span>
            {canManageAcademy && <span className="col-span-1 text-right">Net Fee</span>}
            <span className="col-span-2 text-right">
              {canManageAcademy ? 'Status & Actions' : 'Status'}
            </span>
          </div>

          {filteredStudents.map((student, idx) => {
            const net = Math.round(
              (student.monthlyFee || 0) * (1 - (student.discountPercent || 0) / 100)
            );
            const tone = AVATAR_TONES[idx % AVATAR_TONES.length];
            const accent = getStatusAccent(student.status);
            const waUrl = buildWhatsAppUrl(
              student.parentWhatsapp,
              `Assalam-o-Alaikum from Lumen Scholars Academy (Lalkurti, Rawalpindi) regarding ${student.name} (${student.classGrade}).`
            );

            return (
              <div
                key={student.id}
                className="relative rounded-2xl bg-white/95 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 px-4 sm:px-5 py-3.5 shadow-[0_6px_18px_-14px_rgba(15,23,42,0.16)] hover:border-teal-300 dark:hover:border-teal-700/80 transition-all overflow-hidden"
              >
                <span className={`absolute left-0 top-3 bottom-3 w-1 rounded-r-full ${accent}`} />

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-4 items-center pl-2">
                  {/* Avatar + Name + Father */}
                  <div className="lg:col-span-4 flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-display font-bold shrink-0 ${tone}`}
                    >
                      {getInitials(student.name)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-display font-bold text-[#061B3F] dark:text-slate-100 truncate">
                        {student.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        S/D of {student.fatherName || '—'}
                      </p>
                    </div>
                  </div>

                  {/* Batch & Class Chips */}
                  <div className="lg:col-span-3 flex flex-wrap items-center gap-1.5 min-w-0">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[#061B3F] dark:text-slate-200 text-xs font-display font-semibold">
                      <GraduationCap className="w-3 h-3 text-[#0E8F96]" />
                      {student.classGrade}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 text-xs font-medium truncate max-w-[200px]">
                      {student.batchName}
                    </span>
                  </div>

                  {/* Parent WhatsApp Link */}
                  <div className={canManageAcademy ? 'lg:col-span-2' : 'lg:col-span-3'}>
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 text-xs font-medium tabular-nums transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{student.parentWhatsapp}</span>
                    </a>
                  </div>

                  {/* Monthly Fee + Discount (Admin & Principal only) */}
                  {canManageAcademy && (
                    <div className="lg:col-span-1 lg:text-right tabular-nums">
                      <p className="text-sm font-display font-bold text-[#061B3F] dark:text-slate-100 whitespace-nowrap">
                        PKR {net.toLocaleString('en-PK')}
                      </p>
                      {student.discountPercent > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-display font-semibold text-[#0E8F96] dark:text-teal-300">
                          <Sparkles className="w-2.5 h-2.5" />
                          {student.discountPercent}% off
                        </span>
                      )}
                    </div>
                  )}

                  {/* Status + Actions */}
                  <div className="lg:col-span-2 flex items-center justify-between lg:justify-end gap-2">
                    <StatusBadge status={student.status} />
                    {canManageAcademy && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditDrawer(student)}
                          aria-label={`Edit ${student.name}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-display font-semibold text-slate-600 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:text-[#0E8F96] dark:hover:text-teal-300 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(student)}
                          aria-label={`Delete ${student.name}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Profile Cards Grid View */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredStudents.map((student, idx) => {
            const net = Math.round(
              (student.monthlyFee || 0) * (1 - (student.discountPercent || 0) / 100)
            );
            const tone = AVATAR_TONES[idx % AVATAR_TONES.length];
            const waUrl = buildWhatsAppUrl(
              student.parentWhatsapp,
              `Assalam-o-Alaikum from Lumen Scholars Academy (Lalkurti, Rawalpindi) regarding ${student.name} (${student.classGrade}).`
            );

            return (
              <Card key={student.id} className="flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-full flex items-center justify-center text-sm font-display font-bold shrink-0 ${tone}`}
                    >
                      {getInitials(student.name)}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-display font-bold text-[#061B3F] dark:text-slate-100 truncate">
                        {student.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        S/D of {student.fatherName || '—'}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={student.status} />
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex flex-wrap gap-1.5">
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[#061B3F] dark:text-slate-200 font-display font-semibold">
                      {student.classGrade}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 font-medium">
                      {student.batchName}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-medium tabular-nums hover:underline"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>{student.parentWhatsapp}</span>
                    </a>
                    {canManageAcademy && (
                      <div className="text-right tabular-nums">
                        <span className="font-display font-bold text-[#061B3F] dark:text-slate-100">
                          PKR {net.toLocaleString('en-PK')}
                        </span>
                        {student.discountPercent > 0 && (
                          <span className="ml-1.5 text-[10px] text-[#0E8F96] dark:text-teal-300 font-semibold">
                            (-{student.discountPercent}%)
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {canManageAcademy && (
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <Button size="sm" variant="secondary" onClick={() => openEditDrawer(student)}>
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </Button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(student)}
                      aria-label={`Delete ${student.name}`}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {canManageAcademy && (
        <>
          {/* Slide-over Drawer for Add / Edit Student */}
          <Drawer
            open={drawerOpen}
            onClose={() => setDrawerOpen(false)}
            title={editingStudent ? 'Edit Student Profile' : 'Add New Student'}
            subtitle="Evening coaching enrollment · Lumen Scholars Academy"
          >
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="stu-name"
                  className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
                >
                  Student Name
                </label>
                <input
                  id="stu-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
                />
              </div>

              <div>
                <label
                  htmlFor="stu-father"
                  className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
                >
                  Father&apos;s Name
                </label>
                <input
                  id="stu-father"
                  type="text"
                  required
                  value={form.fatherName}
                  onChange={(e) => setForm({ ...form, fatherName: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="stu-class"
                    className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
                  >
                    Class (1–12)
                  </label>
                  <select
                    id="stu-class"
                    value={form.classGrade}
                    onChange={(e) => setForm({ ...form, classGrade: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg bg-white dark:bg-slate-900 focus:outline-none focus:border-[#0E8F96]"
                  >
                    {CLASS_OPTIONS.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="stu-status"
                    className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
                  >
                    Status
                  </label>
                  <select
                    id="stu-status"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg bg-white dark:bg-slate-900 focus:outline-none focus:border-[#0E8F96]"
                  >
                    <option value="Active">Active</option>
                    <option value="3-Day Demo">3-Day Demo</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="stu-batch"
                  className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
                >
                  Batch
                </label>
                <select
                  id="stu-batch"
                  required
                  value={form.batchId}
                  onChange={(e) => setForm({ ...form, batchId: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg bg-white dark:bg-slate-900 focus:outline-none focus:border-[#0E8F96]"
                >
                  {!form.batchId && (
                    <option value="">Select a batch...</option>
                  )}
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} — {b.classLevel || 'All Classes (1–12)'}
                    </option>
                  ))}
                </select>
                {selectedOccupancy && (
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {selectedOccupancy.occupied}{' '}
                    {selectedOccupancy.occupied === 1 ? 'student' : 'students'} enrolled in this batch
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="stu-whatsapp"
                  className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
                >
                  Parent WhatsApp
                </label>
                <input
                  id="stu-whatsapp"
                  type="text"
                  required
                  value={form.parentWhatsapp}
                  onChange={(e) => setForm({ ...form, parentWhatsapp: e.target.value })}
                  placeholder="0300-5142289"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="stu-fee"
                    className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
                  >
                    Monthly Fee (PKR)
                  </label>
                  <input
                    id="stu-fee"
                    type="number"
                    min="0"
                    required
                    value={form.monthlyFee}
                    onChange={(e) => setForm({ ...form, monthlyFee: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg tabular-nums focus:outline-none focus:border-[#0E8F96]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="stu-discount"
                    className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
                  >
                    Discount (%)
                  </label>
                  <input
                    id="stu-discount"
                    type="number"
                    min="0"
                    max="100"
                    value={form.discountPercent}
                    onChange={(e) => setForm({ ...form, discountPercent: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg tabular-nums focus:outline-none focus:border-[#0E8F96]"
                  />
                </div>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 rounded-lg px-4 py-3 flex items-center justify-between text-sm">
                <span className="text-slate-600 dark:text-slate-300">Net Monthly Payable</span>
                <span className="font-display font-bold text-[#061B3F] dark:text-slate-100 tabular-nums">
                  PKR {netFeePreview.toLocaleString('en-PK')}
                </span>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#E2E8F0] dark:border-slate-800">
                <Button variant="secondary" onClick={() => setDrawerOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving ? 'Saving...' : editingStudent ? 'Update Student' : 'Save Student'}
                </Button>
              </div>
            </form>
          </Drawer>

          <ConfirmDialog
            open={Boolean(deleteTarget)}
            onClose={() => setDeleteTarget(null)}
            onConfirm={handleDelete}
            title="Delete Student"
            message={`Are you sure you want to remove ${deleteTarget?.name || 'this student'} from the directory?`}
            loading={saving}
          />

          <BatchModal
            open={batchModalOpen}
            onClose={() => {
              setBatchModalOpen(false);
              setEditingBatch(null);
            }}
            editingBatch={editingBatch}
            onDeleteRequest={(b) => setDeleteBatchTarget(b)}
            onSaved={async (savedBatch) => {
              await loadData();
              if (savedBatch?.id) {
                setBatchFilter(savedBatch.id);
              }
            }}
          />

          <ConfirmDialog
            open={Boolean(deleteBatchTarget)}
            onClose={() => setDeleteBatchTarget(null)}
            onConfirm={handleDeleteBatch}
            title="Delete Batch"
            message={`Delete "${deleteBatchTarget?.name || 'this batch'}"? Enrolled students will stay in the directory marked as Unassigned, and schedule slots for this batch will be removed.`}
            loading={saving}
          />
        </>
      )}
    </div>
  );
}
