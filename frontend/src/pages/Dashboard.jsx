import { useEffect, useMemo, useState } from 'react';
import {
  Users,
  UserPlus,
  ClipboardCheck,
  Wallet,
  Award,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Palette,
  BookOpen,
  FileSpreadsheet,
  Sparkles,
  GraduationCap,
  CalendarDays,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLiveSync } from '../hooks/useLiveSync';
import { getThemePreset } from '../utils/moduleTheme';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const EVENT_BAR_COLORS = ['bg-violet-500', 'bg-sky-500', 'bg-emerald-500', 'bg-amber-500'];
const AVATAR_COLORS = [
  'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300',
  'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
];

function toIsoDate(year, monthZeroIndexed, day) {
  const mm = String(monthZeroIndexed + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

function buildSmoothSplinePath(points) {
  if (!points.length) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function Dashboard({ onNavigate, onOpenCustomize, onOpenExport }) {
  const { preferences } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [chartMetric, setChartMetric] = useState('collected');
  const [hoveredIdx, setHoveredIdx] = useState(null);

  // Live clock + live real-time calendar initialization
  const [now, setNow] = useState(() => new Date());
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());
  const [selectedDay, setSelectedDay] = useState(() => new Date().getDate());

  const isDark = Boolean(preferences?.darkMode);
  const preset = getThemePreset(preferences?.themePreset, isDark);
  const compact = Boolean(preferences?.compactMode);

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  const fetchDashboard = () => {
    return api
      .get('/dashboard')
      .then((res) => {
        setData(res);
        setError('');
      })
      .catch((err) => {
        setError(err.message || 'Failed to load dashboard');
      })
      .finally(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    setLoading(true);
    fetchDashboard();
  }, []);

  useLiveSync(() => {
    fetchDashboard();
  });

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(d);
    }
    return cells;
  }, [calYear, calMonth]);

  const calendarEvents = data?.calendarEvents || [];
  const eventsByDate = useMemo(() => {
    const map = {};
    for (const evt of calendarEvents) {
      if (!evt.date) continue;
      if (!map[evt.date]) map[evt.date] = [];
      map[evt.date].push(evt);
    }
    return map;
  }, [calendarEvents]);

  const todayIso = toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
  const selectedIso = toIsoDate(calYear, calMonth, selectedDay);
  const selectedDateObj = new Date(calYear, calMonth, selectedDay, 12, 0, 0);
  const selectedDayName = WEEKDAYS[selectedDateObj.getDay()] || 'Monday';
  const selectedDateEvents = eventsByDate[selectedIso] || [];

  const liveClockStr = now.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  const jumpToToday = () => {
    const d = new Date();
    setNow(d);
    setCalYear(d.getFullYear());
    setCalMonth(d.getMonth());
    setSelectedDay(d.getDate());
  };

  const handlePrevMonth = () => {
    setSelectedDay(1);
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear((y) => y - 1);
    } else {
      setCalMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    setSelectedDay(1);
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear((y) => y + 1);
    } else {
      setCalMonth((m) => m + 1);
    }
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-3 space-y-3.5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-36 rounded-[26px] bg-white/75 dark:bg-slate-800/70 animate-pulse" />
          ))}
        </div>
        <div className="lg:col-span-6 space-y-4">
          <div className="h-64 rounded-[28px] bg-white/80 dark:bg-slate-800/70 animate-pulse" />
          <div className="grid grid-cols-2 gap-4">
            <div className="h-72 rounded-[28px] bg-white/80 dark:bg-slate-800/70 animate-pulse" />
            <div className="h-72 rounded-[28px] bg-white/80 dark:bg-slate-800/70 animate-pulse" />
          </div>
        </div>
        <div className="lg:col-span-3 space-y-4">
          <div className="h-64 rounded-[28px] bg-white/80 dark:bg-slate-800/70 animate-pulse" />
          <div className="h-40 rounded-[28px] bg-white/80 dark:bg-slate-800/70 animate-pulse" />
          <div className="h-36 rounded-[28px] bg-slate-800/30 animate-pulse" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 rounded-3xl p-5 text-sm">
        {error}
      </div>
    );
  }

  const kpis = data?.kpis || {};
  const counts = data?.counts || {};
  const teachersList = data?.teachersList || [];
  const weeklySchedules = data?.weeklySchedules || [];
  const batchSummaries = data?.batchSummaries || [];
  const recentTests = data?.recentTests || [];
  const recentDemos = data?.recentDemos || [];
  const chartSeries = data?.chartSeries || [];

  const filteredClasses = weeklySchedules.filter((s) => s.day === selectedDayName);
  const totalOccupiedSeats = batchSummaries.reduce(
    (sum, b) => sum + (b.occupancy?.occupied || 0),
    0
  );
  const totalMaxSeats = batchSummaries.reduce(
    (sum, b) => sum + (b.occupancy?.maxCapacity || 20),
    0
  );

  // Prepare SVG Spline coordinates
  const effectiveMetric = chartMetric;
  const rawValues = chartSeries.map((pt) =>
    effectiveMetric === 'attendance' ? pt.attendancePercent : pt.collected
  );
  const maxVal =
    effectiveMetric === 'attendance' ? 100 : Math.max(12000, ...rawValues, 10000);
  const svgW = 520;
  const svgH = 152;
  const padL = 44;
  const padR = 20;
  const padT = 16;
  const padB = 26;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const splinePoints = chartSeries.map((item, idx) => {
    const val = effectiveMetric === 'attendance' ? item.attendancePercent : item.collected;
    const x =
      chartSeries.length > 1
        ? padL + (idx / (chartSeries.length - 1)) * plotW
        : padL + plotW / 2;
    const y = padT + plotH - (Math.min(val, maxVal) / maxVal) * plotH;
    return { ...item, val, x, y };
  });

  const splinePath = buildSmoothSplinePath(splinePoints);
  const areaPath =
    splinePoints.length > 1
      ? `${splinePath} L ${splinePoints[splinePoints.length - 1].x} ${padT + plotH} L ${splinePoints[0].x} ${padT + plotH} Z`
      : '';

  const yTicks =
    effectiveMetric === 'attendance'
      ? [0, 25, 50, 75, 100]
      : [0, Math.round(maxVal * 0.33), Math.round(maxVal * 0.66), maxVal];

  // 4 Pastel Stat Cards (with rich jewel gradients in dark mode)
  const leftCards = [
    {
      id: 'students',
      target: 'students',
      title: 'Active Students',
      value: `${kpis.activeStudentsCount ?? 0}`,
      chipText: `${totalOccupiedSeats}/${totalMaxSeats} Seats`,
      chipAccent: 'text-violet-300',
      subText: `${counts.batchesCount ?? 4} Batches`,
      bgClass:
        'bg-[#DCD8FE] hover:bg-[#D2CCFD] dark:bg-gradient-to-br dark:from-violet-600 dark:to-indigo-700 dark:hover:from-violet-500 dark:hover:to-indigo-600 dark:border dark:border-violet-400/35',
      icon: Users,
      Watermark: BookOpen,
    },
    {
      id: 'attendance',
      target: 'attendance',
      title: "Today's Attendance",
      value: `${kpis.todayAttendancePercent ?? 0}%`,
      chipText: `${kpis.attendancePresentCount ?? 0}/${kpis.attendanceTotalCount ?? 0} Present`,
      chipAccent: 'text-sky-300',
      subText: 'Roll Call',
      bgClass:
        'bg-[#CBE8FF] hover:bg-[#BDE0FE] dark:bg-gradient-to-br dark:from-sky-600 dark:to-blue-700 dark:hover:from-sky-500 dark:hover:to-blue-600 dark:border dark:border-sky-400/35',
      icon: ClipboardCheck,
      Watermark: GraduationCap,
    },
    {
      id: 'demos',
      target: 'demos',
      title: '3-Day Demos',
      value: `${kpis.demoStudentsCount ?? 0}`,
      chipText: 'Active Trials',
      chipAccent: 'text-emerald-300',
      subText: 'Convert Seat',
      bgClass:
        'bg-[#D6F5D6] hover:bg-[#C6F0C6] dark:bg-gradient-to-br dark:from-emerald-600 dark:to-teal-700 dark:hover:from-emerald-500 dark:hover:to-teal-600 dark:border dark:border-emerald-400/35',
      icon: UserPlus,
      Watermark: Users,
    },
    {
      id: 'fees',
      target: 'fees',
      title: 'Due Fees',
      value: `PKR ${Number(kpis.pendingFeesTotal || 0).toLocaleString('en-PK')}`,
      chipText: `${kpis.unpaidFeesCount ?? 0} Unpaid`,
      chipAccent: 'text-amber-300',
      subText: 'Dec 2026',
      bgClass:
        'bg-[#FCE0D2] hover:bg-[#FAD2BF] dark:bg-gradient-to-br dark:from-orange-500 dark:to-rose-600 dark:hover:from-orange-400 dark:hover:to-rose-500 dark:border dark:border-orange-300/35',
      icon: Wallet,
      Watermark: Award,
    },
  ];

  const showFeesPanel = preferences?.showFeesPanel !== false;
  const showBatchPanel = preferences?.showBatchPanel !== false;
  const showTestsPanel = preferences?.showTestsPanel !== false;

  return (
    <div className={`grid grid-cols-1 lg:grid-cols-12 ${compact ? 'gap-3.5' : 'gap-4'} items-stretch`}>
      {/* LEFT COLUMN: 4 Pastel / Jewel Module Jump Cards */}
      <div className="lg:col-span-3 flex flex-col gap-3.5">
        {leftCards.map((card) => {
          const Icon = card.icon;
          const Watermark = card.Watermark;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => onNavigate(card.target)}
              className={`group relative overflow-hidden rounded-[26px] ${
                compact ? 'p-3.5 min-h-[130px]' : 'p-4 min-h-[144px]'
              } text-left transition-all hover:-translate-y-0.5 cursor-pointer flex flex-col justify-between shadow-[0_8px_24px_-14px_rgba(15,23,42,0.16)] ${card.bgClass}`}
            >
              <Watermark
                className="w-24 h-24 absolute -right-2 bottom-2 text-slate-900/[0.06] dark:text-white/[0.14] pointer-events-none transition-transform group-hover:scale-105"
                strokeWidth={1.5}
              />

              <div className="relative z-10 flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-[#111827] dark:bg-slate-950/55 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <Icon className="w-4 h-4" />
                </span>
                <span className="text-xs font-display font-semibold text-slate-700 dark:text-white/95 truncate">
                  {card.title}
                </span>
              </div>

              <div className="relative z-10 my-1.5">
                <p className="text-2xl sm:text-[26px] font-display font-bold text-[#0F172A] dark:text-white leading-tight tabular-nums tracking-tight">
                  {card.value}
                </p>
              </div>

              <div className="relative z-10 inline-flex items-center gap-1.5 bg-[#111827] dark:bg-slate-950/70 text-white rounded-full px-3 py-1 text-[11px] font-display font-semibold w-fit shadow-xs">
                <span className={card.chipAccent}>▲ {card.chipText}</span>
                <span className="text-slate-300 font-normal">· {card.subText}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* CENTER COLUMN: Spline Chart + Teachers & Evening Classes */}
      <div className="lg:col-span-6 flex flex-col gap-4">
        {showFeesPanel && (
          <section className="bg-white/95 dark:bg-slate-900/90 backdrop-blur-md rounded-[28px] p-5 shadow-[0_12px_32px_-16px_rgba(15,23,42,0.12)] border border-white dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-display font-bold text-[#0F172A] dark:text-white whitespace-nowrap">
                  {effectiveMetric === 'attendance' ? 'Batch Attendance' : 'Fee Statistic'}
                </h2>
                <div className="inline-flex rounded-full bg-slate-100 dark:bg-slate-800 p-0.5 text-[11px] font-display font-semibold">
                  <button
                    type="button"
                    onClick={() => setChartMetric('collected')}
                    className={`px-2.5 py-0.5 rounded-full cursor-pointer transition-colors ${
                      chartMetric === 'collected'
                        ? 'bg-white dark:bg-slate-700 text-[#0F172A] dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                    }`}
                  >
                    Fees
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMetric('attendance')}
                    className={`px-2.5 py-0.5 rounded-full cursor-pointer transition-colors ${
                      chartMetric === 'attendance'
                        ? 'bg-white dark:bg-slate-700 text-[#0F172A] dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                    }`}
                  >
                    Attendance
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('fees')}
                className="inline-flex items-center gap-3 bg-[#111827] dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white rounded-full px-3.5 py-1.5 text-[11px] font-display font-semibold cursor-pointer transition-colors"
              >
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-violet-400" />
                  <span>
                    {effectiveMetric === 'attendance'
                      ? `Today: ${kpis.todayAttendancePercent ?? 0}%`
                      : `Collected: PKR ${Number(kpis.collectedFeesTotal || 0).toLocaleString('en-PK')}`}
                  </span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-orange-400" />
                  <span>
                    Due: PKR {Number(kpis.pendingFeesTotal || 0).toLocaleString('en-PK')}
                  </span>
                </span>
              </button>
            </div>

            <div className="relative w-full">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-[170px] overflow-visible"
                role="img"
                aria-label="Academy fee and attendance trend across batches"
              >
                <defs>
                  <linearGradient id="splineAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={preset.chartStroke} stopOpacity="0.24" />
                    <stop offset="100%" stopColor={preset.chartStroke} stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {yTicks.map((tick) => {
                  const y = padT + plotH - (tick / maxVal) * plotH;
                  const label =
                    effectiveMetric === 'attendance'
                      ? `${tick}%`
                      : tick >= 1000
                        ? `${Math.round(tick / 1000)}k`
                        : `${tick}`;
                  return (
                    <g key={tick}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={svgW - padR}
                        y2={y}
                        stroke={isDark ? '#1E293B' : '#F1F5F9'}
                        strokeWidth="1"
                      />
                      <text
                        x={padL - 8}
                        y={y + 3}
                        textAnchor="end"
                        className="fill-slate-400 dark:fill-slate-500 text-[10px] font-sans tabular-nums"
                      >
                        {label}
                      </text>
                    </g>
                  );
                })}

                {areaPath && <path d={areaPath} fill="url(#splineAreaGrad)" />}

                {splinePath && (
                  <path
                    d={splinePath}
                    fill="none"
                    stroke={preset.chartStroke}
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                )}

                {splinePoints.map((pt, idx) => (
                  <g
                    key={pt.id}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onClick={() => onNavigate('fees')}
                  >
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={hoveredIdx === idx ? 6 : 4}
                      fill={isDark ? '#0F172A' : '#ffffff'}
                      stroke={preset.chartStroke}
                      strokeWidth="2.5"
                    />
                    <text
                      x={pt.x}
                      y={svgH - 6}
                      textAnchor="middle"
                      className="fill-slate-400 dark:fill-slate-400 text-[10px] font-sans"
                    >
                      {pt.label}
                    </text>
                  </g>
                ))}
              </svg>

              {hoveredIdx !== null && splinePoints[hoveredIdx] && (
                <div className="absolute top-1 right-2 bg-[#111827] dark:bg-slate-800 text-white text-[11px] font-display px-3 py-1.5 rounded-xl shadow-lg pointer-events-none border border-slate-700">
                  <p className="font-bold">{splinePoints[hoveredIdx].fullName}</p>
                  <p className="text-slate-300">
                    Collected: PKR {splinePoints[hoveredIdx].collected.toLocaleString('en-PK')} ·
                    Due: PKR {splinePoints[hoveredIdx].pending.toLocaleString('en-PK')} · Att:{' '}
                    {splinePoints[hoveredIdx].attendancePercent}%
                  </p>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Bottom 2-Column Split: Academy Teachers & Evening Classes */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1">
          <section className="bg-white/95 dark:bg-slate-900/90 backdrop-blur-md rounded-[28px] p-5 shadow-[0_12px_32px_-16px_rgba(15,23,42,0.12)] border border-white dark:border-slate-800 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-3.5">
                <h2 className="text-base font-display font-bold text-[#0F172A] dark:text-white">
                  Academy Teachers
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('teachers')}
                  aria-label="Open Teachers"
                  className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-violet-100 dark:hover:bg-violet-900/50 text-slate-600 dark:text-slate-300 hover:text-violet-700 flex items-center justify-center cursor-pointer transition-colors"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2.5">
                {teachersList.map((teacher, idx) => {
                  const initials = teacher.name
                    .replace(/^(Sir|Miss|Dr\.?)\s+/i, '')
                    .split(/\s+/)
                    .map((w) => w[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase();
                  const primarySubject = teacher.subjects?.[0] || 'Science';
                  return (
                    <button
                      key={teacher.id}
                      type="button"
                      onClick={() => onNavigate('teachers')}
                      className="w-full flex items-center justify-between gap-2.5 bg-[#F6F8FC] dark:bg-slate-800/80 hover:bg-violet-50/70 dark:hover:bg-slate-800 rounded-2xl px-3 py-2.5 text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-full font-display font-bold text-xs flex items-center justify-center shrink-0 ${
                            AVATAR_COLORS[idx % AVATAR_COLORS.length]
                          }`}
                        >
                          {initials}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-display font-bold text-[#0F172A] dark:text-white truncate">
                            {teacher.name}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {teacher.phone}
                          </p>
                        </div>
                      </div>
                      <span className="text-[11px] font-display font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-700 px-2.5 py-1 rounded-full shadow-2xs shrink-0">
                        {primarySubject}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {showBatchPanel && (
              <button
                type="button"
                onClick={() => onNavigate('students')}
                className="mt-3 w-full flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-violet-50 dark:bg-violet-950/50 hover:bg-violet-100/80 dark:hover:bg-violet-900/50 text-xs font-display font-semibold text-violet-900 dark:text-violet-200 cursor-pointer transition-colors"
              >
                <span>Batch Seat Capacity</span>
                <span className="tabular-nums text-violet-700 dark:text-violet-300">
                  {totalOccupiedSeats}/{totalMaxSeats} Seats Occupied →
                </span>
              </button>
            )}
          </section>

          <section className="bg-white/95 dark:bg-slate-900/90 backdrop-blur-md rounded-[28px] p-5 shadow-[0_12px_32px_-16px_rgba(15,23,42,0.12)] border border-white dark:border-slate-800 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-3.5">
                <div className="min-w-0">
                  <h2 className="text-base font-display font-bold text-[#0F172A] dark:text-white truncate">
                    Evening Classes
                  </h2>
                  <p className="text-[11px] font-display font-medium text-sky-700 dark:text-sky-400">
                    {selectedDayName} · {selectedIso}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('schedules')}
                  className="text-xs font-display font-semibold text-slate-500 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white cursor-pointer whitespace-nowrap"
                >
                  View All
                </button>
              </div>

              {filteredClasses.length === 0 ? (
                <div className="bg-[#F6F8FC] dark:bg-slate-800/70 rounded-2xl p-5 text-center text-xs text-slate-500 dark:text-slate-400">
                  No evening classes scheduled on {selectedDayName}. Select Mon–Sat on the calendar.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredClasses.slice(0, 4).map((slot, idx) => (
                    <div
                      key={slot.id}
                      className="flex items-center justify-between gap-2.5 bg-[#F6F8FC] dark:bg-slate-800/80 hover:bg-sky-50/70 dark:hover:bg-slate-800 rounded-2xl px-3 py-2.5 transition-colors"
                    >
                      <div className="flex items-stretch gap-2.5 min-w-0">
                        <span
                          className={`w-1 rounded-full shrink-0 ${
                            EVENT_BAR_COLORS[idx % EVENT_BAR_COLORS.length]
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                            {slot.startTimeFormatted} – {slot.endTimeFormatted}
                          </p>
                          <p className="text-xs font-display font-bold text-[#0F172A] dark:text-white truncate">
                            {slot.subject}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                            {slot.batchName} · {slot.room}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate('attendance')}
                        className="px-3 py-1 rounded-full bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 hover:border-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 text-[11px] font-display font-semibold text-[#0F172A] dark:text-slate-100 cursor-pointer shrink-0 shadow-2xs"
                      >
                        Roll Call
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* RIGHT COLUMN: Working Live Calendar + Upcoming Tests + Dark Feature Card */}
      <div className="lg:col-span-3 flex flex-col gap-4">
        <section className="bg-white/95 dark:bg-slate-900/90 backdrop-blur-md rounded-[28px] p-4 shadow-[0_12px_32px_-16px_rgba(15,23,42,0.12)] border border-white dark:border-slate-800">
          <div className="space-y-1 mb-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-display font-bold text-[#0F172A] dark:text-white whitespace-nowrap">
                Live Calendar
              </h2>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={jumpToToday}
                  className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-orange-100 dark:hover:bg-orange-950/50 text-[10px] font-display font-bold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  aria-label="Previous month"
                  className="w-6 h-6 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  aria-label="Next month"
                  className="w-6 h-6 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap">
                {MONTH_NAMES[calMonth]} {calYear}
              </p>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-display font-bold tabular-nums whitespace-nowrap">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                {liveClockStr}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 text-center text-[11px] font-display font-semibold text-slate-500 dark:text-slate-400 mb-1">
            <span>Su</span>
            <span>Mo</span>
            <span>Tu</span>
            <span>We</span>
            <span>Th</span>
            <span>Fr</span>
            <span>Sa</span>
          </div>

          <div className="grid grid-cols-7 gap-y-0.5 text-center">
            {calendarCells.map((day, idx) => {
              if (!day) {
                return <span key={`empty-${idx}`} className="h-7" />;
              }
              const cellIso = toIsoDate(calYear, calMonth, day);
              const isSelected = day === selectedDay;
              const isRealToday = cellIso === todayIso;
              const dayEvents = eventsByDate[cellIso] || [];
              const hasTest = dayEvents.some((e) => e.type === 'test');
              const hasDemo = dayEvents.some((e) => e.type === 'demo');
              const hasAtt = dayEvents.some((e) => e.type === 'attendance');

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  title={
                    dayEvents.length > 0
                      ? dayEvents.map((e) => e.title).join(' · ')
                      : `${cellIso}`
                  }
                  className={`relative mx-auto w-7 h-7 rounded-full text-xs font-display flex items-center justify-center cursor-pointer transition-colors tabular-nums ${
                    isSelected
                      ? 'bg-[#EA580C] text-white font-bold shadow-xs'
                      : isRealToday
                        ? 'ring-1 ring-[#EA580C] text-[#EA580C] font-bold hover:bg-orange-50 dark:hover:bg-orange-950/40'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium'
                  }`}
                >
                  {day}
                  {dayEvents.length > 0 && !isSelected && (
                    <span className="absolute -bottom-0.5 flex items-center gap-0.5">
                      {hasTest && <span className="w-1 h-1 rounded-full bg-violet-500" />}
                      {hasDemo && <span className="w-1 h-1 rounded-full bg-amber-500" />}
                      {hasAtt && <span className="w-1 h-1 rounded-full bg-emerald-500" />}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Selected Day Live Event Strip */}
          <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px]">
            <span className="text-slate-600 dark:text-slate-300 truncate">
              {selectedDateEvents.length > 0
                ? `${selectedDateEvents[0].title}${
                    selectedDateEvents.length > 1 ? ` +${selectedDateEvents.length - 1}` : ''
                  }`
                : `${selectedDayName}: ${filteredClasses.length} evening classes`}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('schedules')}
              className="inline-flex items-center gap-1 text-violet-700 dark:text-violet-400 font-display font-semibold hover:underline shrink-0 cursor-pointer"
            >
              <CalendarDays className="w-3 h-3" />
              <span>Full</span>
            </button>
          </div>
        </section>

        {/* Middle Section: Upcoming Tests */}
        {showTestsPanel && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-base font-display font-bold text-[#0F172A] dark:text-white">
                Upcoming &amp; Tests
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="text-xs font-display font-semibold text-slate-500 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white flex items-center gap-0.5 cursor-pointer"
              >
                <span>View All</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {recentTests.slice(0, 2).map((test, idx) => {
              const isViolet = idx === 0;
              return (
                <button
                  key={test.id}
                  type="button"
                  onClick={() => onNavigate('reports')}
                  className="w-full bg-white/95 dark:bg-slate-900/90 hover:bg-white dark:hover:bg-slate-800 rounded-2xl p-3 flex items-center justify-between gap-2.5 shadow-[0_8px_20px_-12px_rgba(15,23,42,0.12)] border border-white dark:border-slate-800 text-left transition-all hover:-translate-y-0.5 cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0 ${
                        isViolet ? 'bg-[#7C3AED]' : 'bg-[#EA580C]'
                      }`}
                    >
                      {isViolet ? (
                        <Award className="w-5 h-5" />
                      ) : (
                        <FileSpreadsheet className="w-5 h-5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-display font-bold text-[#0F172A] dark:text-white truncate">
                        {test.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {test.subject} ·{' '}
                        {test.avgPercentage !== null ? `Avg ${test.avgPercentage}%` : test.date}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              );
            })}
          </section>
        )}

        {/* Bottom Dark Feature Card */}
        <section className="relative overflow-hidden bg-[#0F172A] dark:bg-slate-900 dark:border dark:border-slate-700/80 text-white rounded-[28px] p-5 shadow-[0_14px_32px_-12px_rgba(15,23,42,0.35)] flex-1 flex flex-col justify-between">
          <BookOpen
            className="w-24 h-24 absolute -right-4 -bottom-4 text-white/[0.06] pointer-events-none"
            strokeWidth={1.4}
          />
          <div className="relative z-10 flex items-center justify-between gap-2 mb-3">
            <span className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-[#F2B12B]" />
            </span>
            <button
              type="button"
              onClick={onOpenCustomize}
              title="Customize Theme & Academy Info"
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer transition-colors"
            >
              <Palette className="w-4 h-4" />
            </button>
          </div>

          <div className="relative z-10 mb-3">
            <h3 className="text-base font-display font-bold text-white">
              {kpis.upcomingTestSeriesTitle ? '20th Dec Test Series' : 'Quick Desk Actions'}
            </h3>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              {recentDemos.length} active 3-day demos · {kpis.unpaidFeesCount ?? 0} unpaid fees ready to collect.
            </p>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="px-3.5 py-1.5 rounded-full bg-[#F2B12B] hover:bg-[#e5a41e] text-[#0F172A] text-xs font-display font-bold cursor-pointer transition-colors whitespace-nowrap"
            >
              Mark Attendance
            </button>
            <button
              type="button"
              onClick={onOpenExport}
              className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-display font-semibold cursor-pointer transition-colors whitespace-nowrap"
            >
              Export Data
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
