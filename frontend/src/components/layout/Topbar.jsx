import {
  SlidersHorizontal,
  Download,
  ArrowLeft,
  Menu,
  Moon,
  Sun,
  LogOut,
  KeyRound,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getThemePreset } from '../../utils/moduleTheme';
import { AcademyCrest } from '../ui/AcademyCrest';
import { ALL_NAV_ITEMS } from './LeftHoverNav';

const ROLE_LABELS = {
  admin: 'Admin',
  principal: 'Principal',
  teacher: 'Teacher',
};

export function Topbar({
  canGoBack = false,
  previousPage = null,
  onBack,
  onNavigate,
  onOpenCustomize,
  onOpenExport,
  onOpenAccount,
  onOpenMobileMenu,
}) {
  const { academy, preferences, toggleDarkMode, user, role, canManageAcademy, logout } = useAuth();

  const isDark = Boolean(preferences?.darkMode);
  const lightPreset = getThemePreset(preferences?.themePreset, false);

  const nameParts = (academy?.name || 'Lumen Scholars').trim().split(/\s+/);
  const firstWord = nameParts[0] || 'Lumen';
  const restWords = nameParts.slice(1).join(' ') || 'Scholars';

  const previousLabel =
    ALL_NAV_ITEMS.find((item) => item.id === previousPage)?.label || 'previous screen';

  const homeTarget = canManageAcademy ? 'dashboard' : 'attendance';

  return (
    <header className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 pt-4 pb-2 no-print">
      <div className="flex items-center justify-between gap-2 sm:gap-3 transition-colors dark:bg-[#E8EEF8] dark:border dark:border-white/75 dark:rounded-[24px] dark:px-4 dark:py-2.5 dark:shadow-[0_12px_30px_-14px_rgba(0,0,0,0.65)]">
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Toggle navigation drawer"
            title="Navigation menu (or hover left edge)"
            className="lg:hidden w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/95 dark:bg-[#0F172A] border border-white dark:border-slate-700 shadow-sm flex items-center justify-center text-[#0F172A] dark:text-white cursor-pointer shrink-0"
          >
            <Menu className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onBack}
            disabled={!canGoBack}
            aria-label={canGoBack ? `Back to ${previousLabel}` : 'Back (no previous screen)'}
            title={canGoBack ? `Back to ${previousLabel}` : 'No previous screen'}
            className={`inline-flex items-center justify-center gap-1.5 w-9 h-9 sm:w-auto sm:h-10 sm:px-3.5 rounded-full border shadow-sm text-xs font-display font-semibold transition-all shrink-0 ${
              canGoBack
                ? 'bg-white/95 dark:bg-[#0F172A] border-white dark:border-slate-700 text-[#0F172A] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer'
                : 'bg-white/55 dark:bg-slate-900/15 border-white/60 dark:border-slate-400/40 text-slate-400 dark:text-slate-500 opacity-70 cursor-not-allowed'
            }`}
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Back</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate(homeTarget)}
            className="flex items-center gap-2.5 text-left cursor-pointer group min-w-0"
          >
            <AcademyCrest variant="crest" className="h-8 sm:h-9 w-auto shrink-0" />
            <div className="flex items-baseline gap-1 font-display font-extrabold text-base sm:text-xl lg:text-2xl tracking-tight truncate">
              <span style={{ color: lightPreset.brandPrimary }}>{firstWord}</span>
              <span className="text-[#0F172A] truncate">{restWords}</span>
            </div>
            <span className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/80 dark:bg-white/95 border border-white dark:border-slate-300/80 text-[11px] font-display font-semibold text-slate-600 dark:text-slate-700 shadow-xs shrink-0">
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: lightPreset.brandPrimary }}
              />
              {academy?.timings?.split('(')[0]?.trim() || '4:00–8:00 PM'}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {user && (
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/90 dark:bg-[#0F172A] border border-white dark:border-slate-700 shadow-xs text-xs font-display">
              <div className="flex items-baseline gap-1.5 min-w-0">
                <span className="font-semibold text-[#061B3F] dark:text-white truncate max-w-[130px]">
                  {user.name}
                </span>
                {user.username && (
                  <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400 truncate max-w-[110px]">
                    @{user.username}
                  </span>
                )}
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide bg-teal-50 dark:bg-teal-500/20 text-[#0E8F96] dark:text-teal-300 whitespace-nowrap">
                {ROLE_LABELS[role] || role}
              </span>
            </div>
          )}

          {canManageAcademy && (
            <button
              type="button"
              onClick={onOpenExport}
              title="Export Data (Excel / CSV / .db)"
              aria-label="Export Data"
              className="inline-flex items-center justify-center gap-1.5 w-9 h-9 md:w-auto sm:h-10 md:px-3.5 rounded-full bg-white/95 dark:bg-[#0F172A] border border-white dark:border-slate-700 shadow-sm hover:bg-emerald-50 dark:hover:bg-slate-800 text-xs font-display font-semibold text-[#0F172A] dark:text-white hover:text-emerald-700 dark:hover:text-emerald-300 transition-all cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span className="hidden md:inline">Export</span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleDarkMode}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Theme'}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Theme'}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/95 dark:bg-[#0F172A] border border-white dark:border-slate-700 shadow-sm hover:shadow flex items-center justify-center text-[#0F172A] dark:text-amber-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-600" />}
          </button>

          {canManageAcademy && (
            <button
              type="button"
              onClick={onOpenCustomize}
              title="Customize Colors & Layout"
              aria-label="Customize"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/95 dark:bg-[#0F172A] border border-white dark:border-slate-700 shadow-sm hover:shadow flex items-center justify-center text-[#0F172A] dark:text-white hover:bg-amber-50 dark:hover:bg-slate-800 transition-all cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </button>
          )}

          {user && (
            <button
              type="button"
              onClick={onOpenAccount}
              title="Account & Passwords"
              aria-label="Account & Passwords"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/95 dark:bg-[#0F172A] border border-white dark:border-slate-700 shadow-sm hover:shadow flex items-center justify-center text-[#0F172A] dark:text-white hover:bg-teal-50 dark:hover:bg-slate-800 transition-all cursor-pointer"
            >
              <KeyRound className="w-4 h-4 text-[#0E8F96] dark:text-teal-400" />
            </button>
          )}

          {user && (
            <button
              type="button"
              onClick={logout}
              title="Sign Out"
              aria-label="Sign Out"
              className="inline-flex items-center justify-center gap-1.5 w-9 h-9 md:w-auto sm:h-10 md:px-3 rounded-full bg-white/95 dark:bg-[#0F172A] border border-white dark:border-slate-700 shadow-sm hover:bg-rose-50 dark:hover:bg-rose-950/60 text-xs font-display font-semibold text-[#0F172A] dark:text-white hover:text-rose-700 dark:hover:text-rose-300 transition-all cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4 text-rose-500" />
              <span className="hidden lg:inline">Sign Out</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
