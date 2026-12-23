import { useEffect, useMemo, useState } from 'react';
import { Search, Users, Check, Trash2 } from 'lucide-react';
import { api } from '../../api/client';
import { Modal } from './Modal';
import { Button } from './Button';

/**
 * Reusable Create / Edit Batch modal.
 * Captures Batch Name, Class Level, and optional student enrollment checklist.
 */
export function BatchModal({ open, onClose, editingBatch = null, onSaved, onDeleteRequest = null }) {
  const [name, setName] = useState('');
  const [classLevel, setClassLevel] = useState('');

  const [students, setStudents] = useState([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [studentSearch, setStudentSearch] = useState('');

  const [loadingLists, setLoadingLists] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;

    setError('');
    setStudentSearch('');
    if (editingBatch) {
      setName(editingBatch.name || '');
      setClassLevel(editingBatch.classLevel || '');
    } else {
      setName('');
      setClassLevel('');
      setSelectedStudentIds([]);
    }

    setLoadingLists(true);
    api
      .get('/students')
      .then((stuRes) => {
        const list = stuRes.students || [];
        setStudents(list);
        if (editingBatch) {
          setSelectedStudentIds(
            list.filter((s) => s.batchId === editingBatch.id).map((s) => s.id)
          );
        }
      })
      .catch(() => {})
      .finally(() => setLoadingLists(false));
  }, [open, editingBatch]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.classGrade || '').toLowerCase().includes(q) ||
        (s.batchName || '').toLowerCase().includes(q)
    );
  }, [students, studentSearch]);

  const toggleStudent = (id) => {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Please enter a Batch Name.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const payload = {
        name: trimmedName,
        classLevel: classLevel.trim() || 'All Classes (1–12)',
        studentIds: selectedStudentIds,
      };
      const res = editingBatch
        ? await api.put(`/batches/${editingBatch.id}`, payload)
        : await api.post('/batches', payload);
      onClose();
      if (onSaved) await onSaved(res.batch);
    } catch (err) {
      setError(err.message || 'Unable to save batch');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingBatch ? 'Edit Batch & Students' : 'Create New Batch'}
      subtitle="Enter batch name and class level — optionally pick students to add right away"
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 px-3.5 py-2.5 rounded-lg text-xs font-medium"
          >
            {error}
          </div>
        )}

        {/* Batch Name & Class Level */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label
              htmlFor="batch-modal-name"
              className="block text-sm font-display font-semibold text-[#061B3F] dark:text-slate-100 mb-1.5"
            >
              Batch Name <span className="text-rose-500">*</span>
            </label>
            <input
              id="batch-modal-name"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Class 10 Evening Group B"
              className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0E8F96]"
            />
          </div>

          <div>
            <label
              htmlFor="batch-modal-level"
              className="block text-sm font-display font-semibold text-[#061B3F] dark:text-slate-100 mb-1.5"
            >
              Class Level
            </label>
            <input
              id="batch-modal-level"
              type="text"
              value={classLevel}
              onChange={(e) => setClassLevel(e.target.value)}
              placeholder="e.g., Class 9–10"
              className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-[#0E8F96]"
            />
          </div>
        </div>

        {/* Add Students Checklist */}
        <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-700/80 bg-[#F8FAFC] dark:bg-slate-800/60 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#0E8F96]" />
              <span className="text-xs font-display font-semibold text-[#061B3F] dark:text-slate-100">
                {editingBatch ? 'Batch Students (check or uncheck)' : 'Add Students to This Batch'}
              </span>
            </div>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-display font-bold bg-teal-100 text-teal-800 dark:bg-teal-500/20 dark:text-teal-200 tabular-nums">
              {selectedStudentIds.length} selected
            </span>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Filter students to add to batch"
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              placeholder="Search student name or class..."
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-[#E2E8F0] rounded-lg bg-white focus:outline-none focus:border-[#0E8F96]"
            />
          </div>

          <div className="max-h-44 overflow-y-auto space-y-1 pr-1">
            {loadingLists ? (
              <p className="text-xs text-slate-400 py-3 text-center">Loading students...</p>
            ) : filteredStudents.length === 0 ? (
              <p className="text-xs text-slate-400 py-3 text-center">
                No matching students. You can still create the batch and add students afterwards.
              </p>
            ) : (
              filteredStudents.map((stu) => {
                const checked = selectedStudentIds.includes(stu.id);
                return (
                  <label
                    key={stu.id}
                    className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                      checked
                        ? 'bg-teal-50/90 border-teal-300 dark:bg-teal-500/20 dark:border-teal-600'
                        : 'bg-white dark:bg-slate-900/70 border-slate-200/80 dark:border-slate-700 hover:border-teal-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleStudent(stu.id)}
                        className="sr-only"
                      />
                      <span
                        className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                          checked
                            ? 'bg-[#0E8F96] border-[#0E8F96] text-white'
                            : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3" />}
                      </span>
                      <span className="font-display font-semibold text-[#061B3F] dark:text-slate-100 truncate">
                        {stu.name}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                        {stu.classGrade}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[135px]">
                      {stu.batchName || 'Unassigned'}
                    </span>
                  </label>
                );
              })
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
          <div>
            {editingBatch && onDeleteRequest && (
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => {
                  onClose();
                  onDeleteRequest(editingBatch);
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Batch</span>
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : editingBatch ? 'Update Batch' : 'Create Batch'}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
