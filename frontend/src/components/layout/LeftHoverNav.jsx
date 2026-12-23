import { useEffect, useRef, useState } from 'react';
import {
  Home,
  UserPlus,
  Users,
  GraduationCap,
  CalendarClock,
  ClipboardCheck,
  Wallet,
  FileSpreadsheet,
  Banknote,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { MODULE_THEMES } from '../../utils/moduleTheme';
import { AcademyCrest } from '../ui/AcademyCrest';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Home', icon: Home },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'demos', label: '3-Day Demos', icon: UserPlus },
  { id: 'attendance', label: 'Attendance', icon: ClipboardCheck },
  { id: 'fees', label: 'Fees', icon: Wallet },
  { id: 'schedules', label: 'Schedules', icon: CalendarClock },
  { id: 'teachers', label: 'Teachers', icon: GraduationCap },
  { id: 'reports', label: 'Tests & Reports', icon: FileSpreadsheet },
];

export const TEACHER_NAV_ITEMS = [
  { id: 'attendance', label: 'Attendance', icon: ClipboardCheck },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'my-pay', label: 'Pay History', icon: Banknote },
];

export const ALL_NAV_ITEMS = [...NAV_ITEMS, { id: 'my-pay', label: 'Pay History', icon: Banknote }];

export function LeftHoverNav({ activePage, onNavigate, mobileOpen = false, onCloseMobile }) {
  const { academy, canManageAcademy } = useAuth();
  const [hoveredOpen, setHoveredOpen] = useState(false);
  const closeTimerRef = useRef(null);

  const isOpen = hoveredOpen || mobileOpen;
  const visibleItems = canManageAcademy ? NAV_ITEMS : TEACHER_NAV_ITEMS;
  const homePage = canManageAcademy ? 'dashboard' : 'attendance';

  const clearCloseTimer = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const handleOpen = () => {
    clearCloseTimer();
    setHoveredOpen(true);
  };

  const handleScheduleClose = () => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setHoveredOpen(false);
    }, 180);
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setHoveredOpen(false);
        onCloseMobile?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onCloseMobile]);

  useEffect(() => () => clearCloseTimer(), []);

  const nameParts = (academy?.name || 'Lumen Scholars').trim().split(/\s+/);
  const brandTop = nameParts[0] || 'Lumen';
  const brandBottom = nameParts[1] || 'Scholars';

  return (
    <>
      <div
        data-testid="left-hover-sensor"
        onMouseEnter={handleOpen}
        onMouseLeave={handleScheduleClose}
        className="fixed left-0 top-14 bottom-4 w-5 z-40 no-print"
      >
        <button
          type="button"
          onClick={handleOpen}
          aria-label="Open navigation menu"
          aria-expanded={isOpen}
          title="Hover left edge for navigation menu"
          className={`fixed left-1.5 top-1/2 -translate-y-1/2 w-5 h-16 rounded-full bg-[#0D0D0F]/85 dark:bg-slate-800/90 text-white/80 hover:text-white border border-white/15 shadow-lg backdrop-blur-md flex items-center justify-center transition-all duration-200 cursor-pointer ${
            isOpen ? 'opacity-0 pointer-events-none -translate-x-3' : 'opacity-90 hover:w-6'
          }`}
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[1px] lg:hidden no-print"
          onClick={() => {
            setHoveredOpen(false);
            onCloseMobile?.();
          }}
          aria-hidden="true"
        />
      )}

      <aside
        data-testid="left-hover-nav"
        aria-hidden={!isOpen}
        onMouseEnter={handleOpen}
        onMouseLeave={handleScheduleClose}
        onFocus={handleOpen}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) {
            handleScheduleClose();
          }
        }}
        className={`fixed left-0 top-0 bottom-0 z-50 w-[88px] bg-[#0B0B0D]/95 backdrop-blur-xl text-white rounded-r-3xl border-r border-white/10 shadow-[14px_0_42px_-8px_rgba(0,0,0,0.55)] flex flex-col items-center justify-between py-5 px-3 transition-transform duration-200 ease-out no-print ${
          isOpen ? 'translate-x-0 pointer-events-auto' : '-translate-x-full pointer-events-none'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            onNavigate(homePage);
            onCloseMobile?.();
          }}
          aria-label={canManageAcademy ? 'Go to Home' : 'Go to Attendance'}
          title={academy?.name || 'Lumen Scholars Academy'}
          className="w-11 h-11 rounded-full bg-white flex items-center justify-center shadow-md hover:scale-105 transition-transform cursor-pointer shrink-0"
        >
          <AcademyCrest variant="crest" className="w-7 h-7" />
        </button>

        <nav
          aria-label="Primary navigation"
          className="flex flex-col items-center gap-2.5 my-3 py-1"
        >
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            const mod = MODULE_THEMES[item.id] || MODULE_THEMES.dashboard;

            return (
              <div key={item.id} className="relative group">
                <button
                  type="button"
                  onClick={() => {
                    onNavigate(item.id);
                    onCloseMobile?.();
                  }}
                  aria-label={item.label}
                  aria-current={isActive ? 'page' : undefined}
                  tabIndex={isOpen ? 0 : -1}
                  className={`relative w-11 h-11 rounded-2xl flex items-center justify-center transition-all duration-150 cursor-pointer ${
                    isActive
                      ? 'bg-white text-[#0B0B0D] shadow-[0_6px_18px_rgba(255,255,255,0.22)] scale-[1.03]'
                      : 'bg-[#242428] text-slate-200 hover:bg-[#323238] hover:text-white hover:scale-105'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px]" strokeWidth={2} />
                  {isActive && (
                    <span
                      className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full"
                      style={{ backgroundColor: mod.dotHex }}
                    />
                  )}
                </button>

                <span className="pointer-events-none absolute left-[calc(100%+14px)] top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-xl bg-[#141418] border border-white/10 text-white text-xs font-display font-semibold whitespace-nowrap shadow-xl opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 group-focus-within:opacity-100 group-focus-within:translate-x-0 transition-all duration-150 z-50">
                  {item.label}
                </span>
              </div>
            );
          })}
        </nav>

        <div className="text-center leading-tight shrink-0 px-1 select-none">
          <p className="text-xs font-display font-bold text-white tracking-tight">{brandTop}</p>
          <p className="text-xs font-display font-bold text-slate-300 tracking-tight">
            {brandBottom}
          </p>
        </div>
      </aside>
    </>
  );
}
