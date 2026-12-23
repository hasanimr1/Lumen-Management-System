import {
  LayoutDashboard,
  UserPlus,
  Users,
  GraduationCap,
  CalendarClock,
  ClipboardCheck,
  Wallet,
  FileSpreadsheet,
  Palette,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { MODULE_THEMES, getThemePreset } from '../../utils/moduleTheme';
import { AcademyCrest } from '../ui/AcademyCrest';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Home Overview', icon: LayoutDashboard, roles: ['admin', 'teacher'] },
  { id: 'demos', label: '3-Day Demos', icon: UserPlus, roles: ['admin'] },
  { id: 'students', label: 'Students', icon: Users, roles: ['admin'] },
  { id: 'teachers', label: 'Teachers', icon: GraduationCap, roles: ['admin'] },
  { id: 'schedules', label: 'Batches & Schedules', icon: CalendarClock, roles: ['admin', 'teacher'] },
  { id: 'attendance', label: 'Daily Attendance', icon: ClipboardCheck, roles: ['admin', 'teacher'] },
  { id: 'fees', label: 'Fees & Discounts', icon: Wallet, roles: ['admin'] },
  { id: 'reports', label: 'Tests & Report Cards', icon: FileSpreadsheet, roles: ['admin', 'teacher'] },
];

export function Sidebar({
  activePage,
  onNavigate,
  role,
  mobileOpen,
  onCloseMobile,
  onOpenCustomize,
}) {
  const { academy, preferences } = useAuth();
  const preset = getThemePreset(preferences?.themePreset);
  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(role));

  const sidebarContent = (
    <div
      className="flex flex-col h-full text-white w-64"
      style={{ backgroundColor: preset.sidebarBg }}
    >
      <div className="flex items-center justify-between gap-3 px-5 py-5 border-b border-white/15">
        <div className="flex items-center gap-3 min-w-0">
          <AcademyCrest className="w-9 h-9 shrink-0" />
          <div className="min-w-0">
            <p className="font-display font-bold text-sm leading-tight text-white truncate">
              {academy?.name || 'Lumen Scholars'}
            </p>
            <p className="text-xs text-slate-300 truncate mt-0.5">
              {academy?.timings || '4:00–8:00 PM'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 px-3.5 py-4 space-y-1.5 overflow-y-auto">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          const mod = MODULE_THEMES[item.id] || MODULE_THEMES.dashboard;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                onCloseMobile();
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-display font-medium transition-all cursor-pointer text-left ${
                isActive
                  ? `${mod.badgeBg} text-white shadow-sm`
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span
                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                  isActive ? 'bg-white/20 text-white' : `${mod.badgeBg} text-white`
                }`}
              >
                <Icon className="w-4 h-4" />
              </span>
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/15 space-y-3">
        <button
          type="button"
          onClick={() => {
            onOpenCustomize?.();
            onCloseMobile();
          }}
          className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-display font-semibold text-white transition-colors cursor-pointer"
        >
          <Palette className="w-4 h-4 text-[#F2B12B]" />
          <span>Customize Colors & Layout</span>
        </button>
        <div className="text-xs text-slate-300 px-1">
          <p className="font-display font-medium text-white truncate">
            {academy?.tagline || 'Learn with Confidence'}
          </p>
          <p className="mt-0.5 text-slate-400">Classes 1–12 · Max 20/Batch</p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div
            className="fixed inset-0 bg-[#061B3F]/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
}
