import { useEffect, useState } from 'react';
import { Plus, MessageCircle, ArrowRightCircle, Trash2, UserPlus } from 'lucide-react';
import { api } from '../api/client';
import { useLiveSync } from '../hooks/useLiveSync';
import { buildDemoFollowUpWhatsAppUrl } from '../utils/whatsapp';
import {
  DEMO_COLUMNS,
  downloadCsv,
  downloadExcelWorkbook,
  mapDemosForExport,
} from '../utils/exportData';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { ExportMenu } from '../components/ui/ExportMenu';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';

const CLASS_OPTIONS = Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`);

export function Demos() {
  const [demos, setDemos] = useState([]);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Add Demo modal state
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    studentName: '',
    fatherName: '',
    parentWhatsapp: '',
    classGrade: 'Class 9',
    demoStartDate: new Date().toISOString().slice(0, 10),
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);

  // Convert to Active Student modal state
  const [convertTarget, setConvertTarget] = useState(null);
  const [convertForm, setConvertForm] = useState({
    batchId: '',
    fatherName: '',
    monthlyFee: 5000,
    discountPercent: 0,
  });

  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadData = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const [demoRes, batchRes] = await Promise.all([api.get('/demos'), api.get('/batches')]);
      setDemos(demoRes.demos || []);
      setBatches(batchRes.batches || []);
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load demo enquiries');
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

  const handleAddDemo = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/demos', form);
      setAddOpen(false);
      setForm({
        studentName: '',
        fatherName: '',
        parentWhatsapp: '',
        classGrade: 'Class 9',
        demoStartDate: new Date().toISOString().slice(0, 10),
        notes: '',
      });
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const openConvertModal = (demo) => {
    setConvertTarget(demo);
    setConvertForm({
      batchId: batches[0]?.id || '',
      fatherName: demo.fatherName || '',
      monthlyFee: 5000,
      discountPercent: 0,
    });
  };

  const handleConvertSubmit = async (e) => {
    e.preventDefault();
    if (!convertTarget) return;
    setSubmitting(true);
    try {
      await api.post(`/demos/${convertTarget.id}/convert`, convertForm);
      setConvertTarget(null);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await api.delete(`/demos/${deleteTarget.id}`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const selectedBatchInfo = batches.find((b) => b.id === convertForm.batchId);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-gradient-to-r from-amber-600 to-orange-500 text-white px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-white">3-Day Free Demo & Enquiries</h2>
          <p className="text-xs sm:text-sm text-amber-100 mt-0.5">
            Track walk-in enquiries and convert trial students into evening batches in one click.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <ExportMenu
            tone="banner"
            disabled={demos.length === 0}
            onExportCsv={() =>
              downloadCsv(
                `lumen-demos-${new Date().toISOString().slice(0, 10)}.csv`,
                DEMO_COLUMNS,
                mapDemosForExport(demos)
              )
            }
            onExportExcel={() =>
              downloadExcelWorkbook(
                `lumen-demos-${new Date().toISOString().slice(0, 10)}.xlsx`,
                [{ name: '3-Day Demos', columns: DEMO_COLUMNS, rows: mapDemosForExport(demos) }]
              )
            }
          />
          <Button variant="primary" onClick={() => setAddOpen(true)}>
            <Plus className="w-4 h-4" />
            <span>Add Demo Enquiry</span>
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
          <p className="text-sm text-slate-500 dark:text-slate-400">Loading 3-day demo enquiries...</p>
        </Card>
      ) : demos.length === 0 ? (
        <EmptyState
          icon={UserPlus}
          title="No 3-day demo enquiries yet"
          description="Log prospective students visiting Lumen Scholars Academy for their 3-day free evening trial."
          actionLabel="Add First Enquiry"
          onAction={() => setAddOpen(true)}
        />
      ) : (
        <Card padding="p-0" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/70 text-xs font-display font-semibold text-slate-500 dark:text-slate-400">
                  <th className="px-6 py-3.5">Student & Parent</th>
                  <th className="px-6 py-3.5">Class</th>
                  <th className="px-6 py-3.5">Demo Start</th>
                  <th className="px-6 py-3.5">Notes</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800 text-sm">
                {demos.map((demo) => (
                  <tr key={demo.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-6 py-4">
                      <p className="font-display font-semibold text-[#061B3F] dark:text-slate-100">
                        {demo.studentName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        {demo.parentWhatsapp}
                      </p>
                    </td>
                    <td className="px-6 py-4 text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      {demo.classGrade}
                    </td>
                    <td className="px-6 py-4 text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                      {demo.demoStartDate}
                    </td>
                    <td className="px-6 py-4 text-slate-600 dark:text-slate-300 max-w-xs">
                      <p className="line-clamp-2">{demo.notes || '—'}</p>
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={demo.status} />
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <a
                          href={buildDemoFollowUpWhatsAppUrl(demo)}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Follow up with ${demo.studentName} on WhatsApp`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-display font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </a>
                        {demo.status !== 'Converted' && (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => openConvertModal(demo)}
                          >
                            <ArrowRightCircle className="w-3.5 h-3.5" />
                            <span>Convert to Active Student</span>
                          </Button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(demo)}
                          aria-label={`Delete ${demo.studentName}`}
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Add Demo Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="New 3-Day Free Demo Enquiry"
        subtitle="Prospective student for evening classes (4:00 PM – 8:00 PM)"
      >
        <form onSubmit={handleAddDemo} className="space-y-4">
          <div>
            <label
              htmlFor="demo-student-name"
              className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
            >
              Student Name
            </label>
            <input
              id="demo-student-name"
              type="text"
              required
              value={form.studentName}
              onChange={(e) => setForm({ ...form, studentName: e.target.value })}
              placeholder="e.g., Hassan Ali"
              className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="demo-father-name"
                className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
              >
                Father&apos;s Name
              </label>
              <input
                id="demo-father-name"
                type="text"
                value={form.fatherName}
                onChange={(e) => setForm({ ...form, fatherName: e.target.value })}
                placeholder="e.g., Muhammad Ali"
                className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
              />
            </div>

            <div>
              <label
                htmlFor="demo-whatsapp"
                className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
              >
                Parent WhatsApp
              </label>
              <input
                id="demo-whatsapp"
                type="text"
                required
                value={form.parentWhatsapp}
                onChange={(e) => setForm({ ...form, parentWhatsapp: e.target.value })}
                placeholder="0300-1234567"
                className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="demo-class"
                className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
              >
                Class (1–12)
              </label>
              <select
                id="demo-class"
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
                htmlFor="demo-start-date"
                className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
              >
                Demo Start Date
              </label>
              <input
                id="demo-start-date"
                type="date"
                required
                value={form.demoStartDate}
                onChange={(e) => setForm({ ...form, demoStartDate: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="demo-notes"
              className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
            >
              Notes
            </label>
            <textarea
              id="demo-notes"
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Subjects requested, school background, or parent preferences..."
              className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? 'Saving...' : 'Save Demo Enquiry'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Convert to Active Student Modal */}
      <Modal
        open={Boolean(convertTarget)}
        onClose={() => setConvertTarget(null)}
        title="Convert to Active Student"
        subtitle={convertTarget ? `Enroll ${convertTarget.studentName} (${convertTarget.classGrade})` : ''}
      >
        <form onSubmit={handleConvertSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="convert-batch"
              className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
            >
              Select Evening Batch
            </label>
            <select
              id="convert-batch"
              required
              value={convertForm.batchId}
              onChange={(e) => setConvertForm({ ...convertForm, batchId: e.target.value })}
              className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg bg-white dark:bg-slate-900 focus:outline-none focus:border-[#0E8F96]"
            >
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.occupancy?.occupied ?? 0}/{b.occupancy?.maxCapacity ?? b.maxCapacity} seats)
                </option>
              ))}
            </select>
            {selectedBatchInfo?.occupancy?.isFull && (
              <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/15 px-3 py-2 rounded-lg mt-2">
                Warning: This batch has reached its {selectedBatchInfo.maxCapacity}-student cap.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="convert-father"
              className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
            >
              Father&apos;s Name
            </label>
            <input
              id="convert-father"
              type="text"
              required
              value={convertForm.fatherName}
              onChange={(e) => setConvertForm({ ...convertForm, fatherName: e.target.value })}
              placeholder="Father / Guardian full name"
              className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="convert-fee"
                className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
              >
                Monthly Fee (PKR)
              </label>
              <input
                id="convert-fee"
                type="number"
                min="0"
                required
                value={convertForm.monthlyFee}
                onChange={(e) => setConvertForm({ ...convertForm, monthlyFee: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg tabular-nums focus:outline-none focus:border-[#0E8F96]"
              />
            </div>

            <div>
              <label
                htmlFor="convert-discount"
                className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
              >
                Sibling/Friend Discount (%)
              </label>
              <input
                id="convert-discount"
                type="number"
                min="0"
                max="100"
                value={convertForm.discountPercent}
                onChange={(e) =>
                  setConvertForm({ ...convertForm, discountPercent: e.target.value })
                }
                className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg tabular-nums focus:outline-none focus:border-[#0E8F96]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setConvertTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? 'Enrolling...' : 'Confirm & Enroll Student'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Demo Enquiry"
        message={`Remove ${deleteTarget?.studentName || 'this inquiry'} from the 3-day demo tracker?`}
        loading={submitting}
      />
    </div>
  );
}
