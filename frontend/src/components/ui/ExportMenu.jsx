import { FileSpreadsheet, FileText } from 'lucide-react';

/**
 * Reusable compact CSV / Excel export pill pair for module headers.
 */
export function ExportMenu({ onExportCsv, onExportExcel, disabled = false, tone = 'dark' }) {
  const baseBtn =
    tone === 'banner'
      ? 'bg-white/15 hover:bg-white/25 text-white border-white/20'
      : 'bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-[#061B3F] dark:text-slate-100 border-slate-200 dark:border-slate-700';

  return (
    <div className="inline-flex items-center gap-1.5">
      <button
        type="button"
        onClick={onExportCsv}
        disabled={disabled}
        title="Export as CSV"
        aria-label="Export CSV"
        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-display font-semibold transition-colors cursor-pointer disabled:opacity-50 ${baseBtn}`}
      >
        <FileText className="w-3.5 h-3.5" />
        <span>CSV</span>
      </button>
      <button
        type="button"
        onClick={onExportExcel}
        disabled={disabled}
        title="Export as Excel (.xlsx)"
        aria-label="Export Excel"
        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-display font-semibold transition-colors cursor-pointer disabled:opacity-50 ${baseBtn}`}
      >
        <FileSpreadsheet className="w-3.5 h-3.5" />
        <span>Excel</span>
      </button>
    </div>
  );
}
