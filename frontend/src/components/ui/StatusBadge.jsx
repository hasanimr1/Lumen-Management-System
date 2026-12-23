export function StatusBadge({ status }) {
  const normalized = String(status || '').trim();

  let tone = 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
  if (['Active', 'Present', 'Paid', 'Converted'].includes(normalized)) {
    tone = 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300';
  } else if (['Absent', 'Unpaid', 'Inactive'].includes(normalized)) {
    tone = 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300';
  } else if (['3-Day Demo', 'In Demo', 'Pending', 'Leave', 'Late'].includes(normalized)) {
    tone = 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300';
  }

  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap ${tone}`}
    >
      {normalized}
    </span>
  );
}
