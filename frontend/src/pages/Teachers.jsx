import { useEffect, useState } from 'react';
import {
  Plus,
  Phone,
  Mail,
  Pencil,
  Trash2,
  GraduationCap,
  Banknote,
  Check,
} from 'lucide-react';
import { api } from '../api/client';
import { useLiveSync } from '../hooks/useLiveSync';
import {
  TEACHER_COLUMNS,
  downloadCsv,
  downloadExcelWorkbook,
  mapTeachersForExport,
} from '../utils/exportData';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { ExportMenu } from '../components/ui/ExportMenu';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';

export function Teachers() {
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    subjects: '',
    status: 'Active',
  });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Pay History Modal State (Admin & Principal)
  const [payTeacher, setPayTeacher] = useState(null);
  const [payRecords, setPayRecords] = useState([]);
  const [payLoading, setPayLoading] = useState(false);
  const [paySaving, setPaySaving] = useState(false);
  const [payForm, setPayForm] = useState({
    month: 'December 2026',
    amount: '',
    status: 'Paid',
    method: 'Bank Transfer',
    notes: '',
  });

  const loadTeachers = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.get('/teachers');
      setTeachers(res.teachers || []);
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load teachers');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const loadTeacherPayments = async (teacherId) => {
    if (!teacherId) return;
    setPayLoading(true);
    try {
      const res = await api.get(`/teacher-payments?teacherId=${encodeURIComponent(teacherId)}`);
      setPayRecords(res.payments || []);
    } catch (err) {
      setError(err.message || 'Failed to load teacher pay history');
    } finally {
      setPayLoading(false);
    }
  };

  useEffect(() => {
    loadTeachers();
  }, []);

  useLiveSync(() => {
    loadTeachers({ silent: true });
    if (payTeacher?.id) {
      loadTeacherPayments(payTeacher.id);
    }
  });

  const openAdd = () => {
    setEditing(null);
    setForm({ name: '', phone: '', email: '', subjects: '', status: 'Active' });
    setModalOpen(true);
  };

  const openEdit = (teacher) => {
    setEditing(teacher);
    setForm({
      name: teacher.name,
      phone: teacher.phone || '',
      email: teacher.email || '',
      subjects: (teacher.subjects || []).join(', '),
      status: teacher.status || 'Active',
    });
    setModalOpen(true);
  };

  const openPayModal = (teacher) => {
    setPayTeacher(teacher);
    setPayForm({
      month: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      amount: '',
      status: 'Paid',
      method: 'Bank Transfer',
      notes: '',
    });
    loadTeacherPayments(teacher.id);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        subjects: form.subjects
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };
      if (editing) {
        await api.put(`/teachers/${editing.id}`, payload);
      } else {
        await api.post('/teachers', payload);
      }
      setModalOpen(false);
      await loadTeachers();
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
      await api.delete(`/teachers/${deleteTarget.id}`);
      setDeleteTarget(null);
      await loadTeachers();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCreatePay = async (e) => {
    e.preventDefault();
    if (!payTeacher) return;
    setPaySaving(true);
    try {
      await api.post('/teacher-payments', {
        teacherId: payTeacher.id,
        month: payForm.month,
        amount: Number(payForm.amount),
        status: payForm.status,
        method: payForm.method,
        notes: payForm.notes,
      });
      setPayForm((prev) => ({ ...prev, amount: '', notes: '' }));
      await loadTeacherPayments(payTeacher.id);
    } catch (err) {
      setError(err.message || 'Failed to save payment record');
    } finally {
      setPaySaving(false);
    }
  };

  const handleMarkPayPaid = async (payId) => {
    if (!payTeacher) return;
    setPaySaving(true);
    try {
      await api.patch(`/teacher-payments/${payId}/pay`, {});
      await loadTeacherPayments(payTeacher.id);
    } catch (err) {
      setError(err.message || 'Failed to mark payout as Paid');
    } finally {
      setPaySaving(false);
    }
  };

  const handleDeletePay = async (payId) => {
    if (!payTeacher) return;
    setPaySaving(true);
    try {
      await api.delete(`/teacher-payments/${payId}`);
      await loadTeacherPayments(payTeacher.id);
    } catch (err) {
      setError(err.message || 'Failed to delete payout');
    } finally {
      setPaySaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-gradient-to-r from-violet-700 to-purple-600 text-white px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-white">Teachers Directory</h2>
          <p className="text-xs sm:text-sm text-violet-100 mt-0.5">
            Faculty profiles, subjects taught, batch assignments, and salary pay history.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <ExportMenu
            tone="banner"
            disabled={teachers.length === 0}
            onExportCsv={() =>
              downloadCsv(
                `lumen-teachers-${new Date().toISOString().slice(0, 10)}.csv`,
                TEACHER_COLUMNS,
                mapTeachersForExport(teachers)
              )
            }
            onExportExcel={() =>
              downloadExcelWorkbook(
                `lumen-teachers-${new Date().toISOString().slice(0, 10)}.xlsx`,
                [{ name: 'Teachers', columns: TEACHER_COLUMNS, rows: mapTeachersForExport(teachers) }]
              )
            }
          />
          <Button variant="primary" onClick={openAdd}>
            <Plus className="w-4 h-4" />
            <span>Add Teacher</span>
          </Button>
        </div>
      </div>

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
          <p className="text-sm text-slate-500 dark:text-slate-400">Loading faculty directory...</p>
        </Card>
      ) : teachers.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="No teachers added yet"
          description="Add faculty members and assign them to evening coaching batches."
          actionLabel="Add Teacher"
          onAction={openAdd}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {teachers.map((teacher) => (
            <Card key={teacher.id} className="flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-[#061B3F] dark:text-slate-100">
                      {teacher.name}
                    </h3>
                    <p className="text-xs text-[#0E8F96] dark:text-teal-300 font-display font-medium mt-1">
                      {(teacher.subjects || []).join(' · ') || 'General Faculty'}
                    </p>
                  </div>
                  <StatusBadge status={teacher.status} />
                </div>

                <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                  <p className="flex items-center gap-2 tabular-nums">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <span>{teacher.phone}</span>
                  </p>
                  {teacher.email && (
                    <p className="flex items-center gap-2 truncate">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{teacher.email}</span>
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-[#E2E8F0] dark:border-slate-800">
                  <p className="text-xs font-display font-semibold text-slate-500 dark:text-slate-400 mb-2">
                    Assigned Batches
                  </p>
                  {teacher.assignedBatches?.length > 0 ? (
                    <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-200">
                      {teacher.assignedBatches.map((b) => (
                        <li key={b.id} className="flex items-center justify-between gap-2">
                          <span className="font-medium truncate">{b.name}</span>
                          <span className="text-slate-400 shrink-0 tabular-nums">{b.timing}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-400 dark:text-slate-500">
                      No batches assigned yet
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E2E8F0] dark:border-slate-800">
                <Button size="sm" variant="secondary" onClick={() => openPayModal(teacher)}>
                  <Banknote className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Pay History</span>
                </Button>
                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant="secondary" onClick={() => openEdit(teacher)}>
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </Button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(teacher)}
                    aria-label={`Delete ${teacher.name}`}
                    className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Teacher Add/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Teacher' : 'Add New Teacher'}
        subtitle="Lumen Scholars Academy Faculty"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="tch-name"
              className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
            >
              Teacher Name
            </label>
            <input
              id="tch-name"
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Sir Usman Khalid"
              className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="tch-phone"
                className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
              >
                Phone Number
              </label>
              <input
                id="tch-phone"
                type="text"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="0300-5123456"
                className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
              />
            </div>

            <div>
              <label
                htmlFor="tch-status"
                className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
              >
                Status
              </label>
              <select
                id="tch-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg bg-white dark:bg-slate-900 focus:outline-none focus:border-[#0E8F96]"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="tch-email"
              className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
            >
              Email
            </label>
            <input
              id="tch-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="teacher@lumenscholars.pk"
              className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
            />
          </div>

          <div>
            <label
              htmlFor="tch-subjects"
              className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
            >
              Assigned Subjects (comma-separated)
            </label>
            <input
              id="tch-subjects"
              type="text"
              value={form.subjects}
              onChange={(e) => setForm({ ...form, subjects: e.target.value })}
              placeholder="Physics, Mathematics"
              className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Update Teacher' : 'Save Teacher'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Teacher Salary & Pay History Modal */}
      <Modal
        open={Boolean(payTeacher)}
        onClose={() => setPayTeacher(null)}
        title={payTeacher ? `Pay History · ${payTeacher.name}` : 'Pay History'}
        subtitle="Record monthly honorarium payments visible to this teacher"
        maxWidth="max-w-2xl"
      >
        <div className="space-y-5">
          <form
            onSubmit={handleCreatePay}
            className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-4 space-y-3"
          >
            <p className="text-xs font-display font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Add Salary / Payout Record
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="pay-month"
                  className="block text-xs font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1"
                >
                  Month
                </label>
                <input
                  id="pay-month"
                  type="text"
                  required
                  value={payForm.month}
                  onChange={(e) => setPayForm({ ...payForm, month: e.target.value })}
                  placeholder="December 2026"
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
                />
              </div>
              <div>
                <label
                  htmlFor="pay-amount"
                  className="block text-xs font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1"
                >
                  Amount (PKR)
                </label>
                <input
                  id="pay-amount"
                  type="number"
                  min="1"
                  required
                  value={payForm.amount}
                  onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                  placeholder="35000"
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg tabular-nums focus:outline-none focus:border-[#0E8F96]"
                />
              </div>
              <div>
                <label
                  htmlFor="pay-status"
                  className="block text-xs font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1"
                >
                  Status
                </label>
                <select
                  id="pay-status"
                  value={payForm.status}
                  onChange={(e) => setPayForm({ ...payForm, status: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg bg-white dark:bg-slate-900 focus:outline-none focus:border-[#0E8F96]"
                >
                  <option value="Paid">Paid</option>
                  <option value="Pending">Pending</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="pay-method"
                  className="block text-xs font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1"
                >
                  Method
                </label>
                <select
                  id="pay-method"
                  value={payForm.method}
                  onChange={(e) => setPayForm({ ...payForm, method: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg bg-white dark:bg-slate-900 focus:outline-none focus:border-[#0E8F96]"
                >
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cash">Cash</option>
                  <option value="Cheque">Cheque</option>
                </select>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
              <input
                type="text"
                value={payForm.notes}
                onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
                placeholder="Optional note (e.g., Evening Physics batches)"
                className="flex-1 px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
              />
              <Button type="submit" variant="primary" size="sm" disabled={paySaving}>
                <Plus className="w-3.5 h-3.5" />
                <span>{paySaving ? 'Saving...' : 'Add Payout'}</span>
              </Button>
            </div>
          </form>

          <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
            {payLoading ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
                Loading payouts...
              </p>
            ) : payRecords.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
                No salary records yet for {payTeacher?.name}.
              </p>
            ) : (
              payRecords.map((rec) => (
                <div
                  key={rec.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-display font-bold text-[#061B3F] dark:text-slate-100">
                        {rec.month}
                      </span>
                      <StatusBadge status={rec.status} />
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {rec.method}
                      {rec.paidDate ? ` · Paid ${rec.paidDate}` : ' · Pending'}
                      {rec.notes ? ` · ${rec.notes}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-display font-bold text-[#061B3F] dark:text-slate-100 tabular-nums">
                      PKR {Number(rec.amount || 0).toLocaleString('en-PK')}
                    </span>
                    {rec.status !== 'Paid' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={paySaving}
                        onClick={() => handleMarkPayPaid(rec.id)}
                      >
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Mark Paid</span>
                      </Button>
                    )}
                    <button
                      type="button"
                      disabled={paySaving}
                      onClick={() => handleDeletePay(rec.id)}
                      aria-label={`Delete payout ${rec.month}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Teacher"
        message={`Remove ${deleteTarget?.name || 'this teacher'} from the faculty directory?`}
        loading={saving}
      />
    </div>
  );
}
