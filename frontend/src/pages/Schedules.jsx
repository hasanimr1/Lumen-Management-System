import { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  Pencil,
  Clock,
  Users,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Sparkles,
  Award,
  UserPlus,
  ClipboardCheck,
} from 'lucide-react';
import { api } from '../api/client';
import { useLiveSync } from '../hooks/useLiveSync';
import {
  BATCH_COLUMNS,
  SCHEDULE_COLUMNS,
  downloadCsv,
  downloadExcelWorkbook,
  mapBatchesForExport,
  mapSchedulesForExport,
} from '../utils/exportData';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { BatchModal } from '../components/ui/BatchModal';
import { ExportMenu } from '../components/ui/ExportMenu';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const FULL_WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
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

function toIsoDate(year, monthZeroIndexed, day) {
  const mm = String(monthZeroIndexed + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function Schedules() {
  const [schedules, setSchedules] = useState([]);
  const [batches, setBatches] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [calendarEvents, setCalendarEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // View Mode ('calendar' | 'weekly')
  const [viewMode, setViewMode] = useState('calendar');

  // Live clock & active calendar date state
  const [now, setNow] = useState(() => new Date());
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());
  const [selectedDay, setSelectedDay] = useState(() => new Date().getDate());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  // Add Schedule Slot modal
  const [slotOpen, setSlotOpen] = useState(false);
  const [slotForm, setSlotForm] = useState({
    batchId: '',
    subject: '',
    teacherId: '',
    day: 'Monday',
    startTime: '16:00',
    endTime: '17:30',
    room: 'Room A (Hall)',
  });

  // Add/Edit Batch modal
  const [batchOpen, setBatchOpen] = useState(false);
  const [editingBatch, setEditingBatch] = useState(null);

  const [deleteSlotTarget, setDeleteSlotTarget] = useState(null);
  const [deleteBatchTarget, setDeleteBatchTarget] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadData = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const [schRes, batRes, tchRes, dashRes] = await Promise.all([
        api.get('/schedules'),
        api.get('/batches'),
        api.get('/teachers'),
        api.get('/dashboard'),
      ]);
      setSchedules(schRes.schedules || []);
      setBatches(batRes.batches || []);
      setTeachers(tchRes.teachers || []);
      setCalendarEvents(dashRes.calendarEvents || []);
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load schedules');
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

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return cells;
  }, [calYear, calMonth]);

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
  const selectedDayName = FULL_WEEKDAYS[selectedDateObj.getDay()] || 'Monday';
  const selectedDateEvents = eventsByDate[selectedIso] || [];
  const selectedDaySlots = schedules.filter((s) => s.day === selectedDayName);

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

  const openAddSlot = (defaultDay = 'Monday') => {
    const safeDay = DAYS.includes(defaultDay) ? defaultDay : 'Monday';
    setSlotForm({
      batchId: batches[0]?.id || '',
      subject: '',
      teacherId: teachers[0]?.id || '',
      day: safeDay,
      startTime: '16:00',
      endTime: '17:30',
      room: batches[0]?.room || 'Room A (Hall)',
    });
    setSlotOpen(true);
  };

  const handleSaveSlot = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/schedules', slotForm);
      setSlotOpen(false);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSlot = async () => {
    if (!deleteSlotTarget) return;
    setSaving(true);
    try {
      await api.delete(`/schedules/${deleteSlotTarget.id}`);
      setDeleteSlotTarget(null);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const openAddBatch = () => {
    setEditingBatch(null);
    setBatchOpen(true);
  };

  const openEditBatch = (batch) => {
    setEditingBatch(batch);
    setBatchOpen(true);
  };

  const handleDeleteBatch = async () => {
    if (!deleteBatchTarget) return;
    setSaving(true);
    try {
      await api.delete(`/batches/${deleteBatchTarget.id}`);
      setDeleteBatchTarget(null);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-sky-700 to-cyan-600 text-white px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-lg sm:text-xl font-bold text-white">
              Live Calendar &amp; Evening Timetable
            </h2>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-sky-50 text-xs font-display font-semibold tabular-nums">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Live · {liveClockStr}</span>
            </span>
          </div>
          <p className="text-xs sm:text-sm text-sky-100 mt-1">
            Interactive monthly schedule with live dates, tests, 3-day demos, and Mon–Sat classes (4:00 PM – 8:00 PM).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* View Mode Toggle */}
          <div className="inline-flex items-center p-1 rounded-xl bg-white/15 backdrop-blur-sm">
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-display font-semibold transition-all cursor-pointer ${
                viewMode === 'calendar'
                  ? 'bg-white text-[#061B3F] shadow-sm'
                  : 'text-white/90 hover:text-white'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Live Calendar</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('weekly')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-display font-semibold transition-all cursor-pointer ${
                viewMode === 'weekly'
                  ? 'bg-white text-[#061B3F] shadow-sm'
                  : 'text-white/90 hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Weekly Grid</span>
            </button>
          </div>

          <ExportMenu
            tone="banner"
            disabled={schedules.length === 0}
            onExportCsv={() =>
              downloadCsv(
                `lumen-schedules-${new Date().toISOString().slice(0, 10)}.csv`,
                SCHEDULE_COLUMNS,
                mapSchedulesForExport(schedules)
              )
            }
            onExportExcel={() =>
              downloadExcelWorkbook(
                `lumen-schedules-${new Date().toISOString().slice(0, 10)}.xlsx`,
                [
                  { name: 'Weekly Schedules', columns: SCHEDULE_COLUMNS, rows: mapSchedulesForExport(schedules) },
                  { name: 'Batches', columns: BATCH_COLUMNS, rows: mapBatchesForExport(batches) },
                ]
              )
            }
          />
          <Button variant="secondary" onClick={openAddBatch}>
            <Plus className="w-4 h-4" />
            <span>New Batch</span>
          </Button>
          <Button variant="primary" onClick={() => openAddSlot(selectedDayName)}>
            <Plus className="w-4 h-4" />
            <span>Add Schedule Slot</span>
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
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Loading live calendar &amp; timetable...
          </p>
        </Card>
      ) : viewMode === 'calendar' ? (
        /* LIVE MONTHLY CALENDAR + SELECTED DAY AGENDA PANEL */
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Monthly Live Calendar Grid */}
          <Card className="xl:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E2E8F0] dark:border-slate-800">
              <div>
                <h3 className="text-lg font-bold text-[#061B3F] dark:text-slate-100">
                  {MONTH_NAMES[calMonth]} {calYear}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Click any date to inspect evening classes, tests, and demo enquiries.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={jumpToToday}
                  className="px-3 py-1.5 rounded-lg text-xs font-display font-semibold bg-teal-50 text-[#0E8F96] hover:bg-teal-100 dark:bg-teal-500/15 dark:text-teal-300 dark:hover:bg-teal-500/25 transition-colors cursor-pointer"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  aria-label="Previous month"
                  className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  aria-label="Next month"
                  className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Weekday Header */}
            <div className="grid grid-cols-7 gap-2 text-center">
              {SHORT_WEEKDAYS.map((wd) => (
                <div
                  key={wd}
                  className="text-[11px] font-display font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 py-1"
                >
                  {wd}
                </div>
              ))}
            </div>

            {/* Day Cells */}
            <div className="grid grid-cols-7 gap-2">
              {calendarCells.map((dayNum, idx) => {
                if (!dayNum) {
                  return <div key={`blank-${idx}`} className="h-20 sm:h-24 rounded-xl" />;
                }

                const cellIso = toIsoDate(calYear, calMonth, dayNum);
                const cellDateObj = new Date(calYear, calMonth, dayNum, 12, 0, 0);
                const cellWeekday = FULL_WEEKDAYS[cellDateObj.getDay()];
                const classCount = schedules.filter((s) => s.day === cellWeekday).length;
                const dayEvents = eventsByDate[cellIso] || [];

                const isToday = cellIso === todayIso;
                const isSelected = dayNum === selectedDay;
                const isSunday = cellDateObj.getDay() === 0;

                return (
                  <button
                    key={cellIso}
                    type="button"
                    onClick={() => setSelectedDay(dayNum)}
                    aria-label={`${MONTH_NAMES[calMonth]} ${dayNum}, ${calYear}`}
                    className={`min-h-[86px] sm:min-h-[108px] rounded-xl p-2 text-left flex flex-col justify-between gap-1 border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#0E8F96] bg-[#0E8F96]/10 dark:bg-teal-500/20 ring-2 ring-[#0E8F96]/30'
                        : isToday
                        ? 'border-orange-400 bg-orange-50/70 dark:bg-orange-500/15 dark:border-orange-500/50'
                        : isSunday
                        ? 'border-slate-100 dark:border-slate-800/70 bg-slate-50/60 dark:bg-slate-800/30 opacity-80 hover:opacity-100'
                        : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/60 hover:border-teal-300 dark:hover:border-teal-700'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-display font-bold tabular-nums ${
                          isToday
                            ? 'bg-orange-500 text-white'
                            : isSelected
                            ? 'bg-[#0E8F96] text-white'
                            : 'text-[#061B3F] dark:text-slate-200'
                        }`}
                      >
                        {dayNum}
                      </span>
                      {classCount > 0 && (
                        <span className="text-[10px] font-display font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/15 px-1.5 py-0.5 rounded-md tabular-nums">
                          {classCount}c
                        </span>
                      )}
                    </div>

                    <div className="space-y-0.5 w-full overflow-hidden">
                      {dayEvents.slice(0, 2).map((evt) => {
                        const badgeColor =
                          evt.type === 'test'
                            ? 'bg-violet-100 text-violet-800 dark:bg-violet-500/25 dark:text-violet-200'
                            : evt.type === 'demo'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/25 dark:text-amber-200'
                            : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-200';
                        return (
                          <div
                            key={evt.id}
                            className={`text-[10px] leading-tight font-medium px-1.5 py-0.5 rounded truncate ${badgeColor}`}
                          >
                            {evt.title}
                          </div>
                        );
                      })}
                      {dayEvents.length > 2 && (
                        <p className="text-[10px] leading-tight text-slate-500 dark:text-slate-400 font-medium px-1">
                          +{dayEvents.length - 2} more
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Event Legend */}
            <div className="flex flex-wrap items-center gap-4 pt-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-violet-500" />
                <span>Tests &amp; Assessments</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                <span>3-Day Free Demos</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span>Attendance Logged</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
                <span>Mon–Sat Classes (count)</span>
              </span>
            </div>
          </Card>

          {/* Selected Date Agenda Panel */}
          <Card className="xl:col-span-4 space-y-4">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#E2E8F0] dark:border-slate-800">
              <div>
                <p className="text-[11px] font-display font-semibold uppercase tracking-wider text-[#0E8F96]">
                  Selected Date Agenda
                </p>
                <h3 className="text-base font-bold text-[#061B3F] dark:text-slate-100 mt-0.5">
                  {selectedDayName}, {MONTH_NAMES[calMonth].slice(0, 3)} {selectedDay}, {calYear}
                </h3>
              </div>
              {selectedIso === todayIso && (
                <span className="px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300 text-[11px] font-display font-bold">
                  Today
                </span>
              )}
            </div>

            {/* Special Events on Date */}
            <div className="space-y-2">
              <p className="text-xs font-display font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Date Events ({selectedDateEvents.length})
              </p>
              {selectedDateEvents.length === 0 ? (
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 px-3.5 py-3 text-xs text-slate-500 dark:text-slate-400">
                  No tests, demo starts, or attendance snapshots on this date.
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedDateEvents.map((evt) => {
                    const Icon =
                      evt.type === 'test'
                        ? Award
                        : evt.type === 'demo'
                        ? UserPlus
                        : ClipboardCheck;
                    const tint =
                      evt.type === 'test'
                        ? 'bg-violet-50 border-violet-200 text-violet-800 dark:bg-violet-500/15 dark:border-violet-500/30 dark:text-violet-200'
                        : evt.type === 'demo'
                        ? 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-500/15 dark:border-amber-500/30 dark:text-amber-200'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-500/15 dark:border-emerald-500/30 dark:text-emerald-200';
                    return (
                      <div key={evt.id} className={`rounded-xl border px-3.5 py-2.5 flex items-start gap-2.5 ${tint}`}>
                        <Icon className="w-4 h-4 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="text-xs font-display font-bold truncate">{evt.title}</p>
                          <p className="text-[11px] opacity-85 truncate">{evt.subtitle}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Evening Classes on Weekday */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-display font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  {selectedDayName} Evening Classes ({selectedDaySlots.length})
                </p>
                {DAYS.includes(selectedDayName) && (
                  <button
                    type="button"
                    onClick={() => openAddSlot(selectedDayName)}
                    className="inline-flex items-center gap-1 text-xs font-display font-semibold text-[#0E8F96] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Slot</span>
                  </button>
                )}
              </div>

              {selectedDayName === 'Sunday' ? (
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 p-4 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>Sunday — Weekly off (evening coaching runs Mon–Sat, 4:00 PM – 8:00 PM).</span>
                </div>
              ) : selectedDaySlots.length === 0 ? (
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 p-4 text-xs text-slate-500 dark:text-slate-400">
                  No classes scheduled for {selectedDayName}.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                  {selectedDaySlots.map((slot) => (
                    <div
                      key={slot.id}
                      className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/75 border border-[#E2E8F0] dark:border-slate-700/70 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-display font-semibold text-[#0E8F96] dark:text-teal-300 tabular-nums">
                          <Clock className="w-3.5 h-3.5" />
                          <span>
                            {slot.startTimeFormatted} – {slot.endTimeFormatted}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setDeleteSlotTarget(slot)}
                          aria-label={`Delete ${slot.subject} on ${selectedDayName}`}
                          className="p-1 rounded text-slate-400 hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-sm font-display font-semibold text-[#061B3F] dark:text-slate-100">
                        {slot.subject}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {slot.batchName} · {slot.room}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {slot.teacherName}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </div>
      ) : (
        /* WEEKLY TIMETABLE GRID (Monday - Saturday) */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {DAYS.map((day) => {
            const daySlots = schedules.filter((s) => s.day === day);
            return (
              <Card key={day} className="flex flex-col">
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E2E8F0] dark:border-slate-800">
                  <h3 className="text-base font-bold text-[#061B3F] dark:text-slate-100">{day}</h3>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {daySlots.length} {daySlots.length === 1 ? 'class' : 'classes'}
                    </span>
                    <button
                      type="button"
                      onClick={() => openAddSlot(day)}
                      aria-label={`Add slot on ${day}`}
                      className="p-1 rounded-md text-[#0E8F96] hover:bg-teal-50 dark:hover:bg-teal-500/15 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {daySlots.length === 0 ? (
                  <p className="text-xs text-slate-400 dark:text-slate-500 py-4">
                    No evening classes scheduled.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {daySlots.map((slot) => (
                      <div
                        key={slot.id}
                        className="p-3.5 rounded-lg bg-[#F8FAFC] dark:bg-slate-800/75 border border-[#E2E8F0] dark:border-slate-700/70 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-display font-semibold text-[#0E8F96] dark:text-teal-300 tabular-nums">
                            <Clock className="w-3.5 h-3.5" />
                            <span>
                              {slot.startTimeFormatted} – {slot.endTimeFormatted}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setDeleteSlotTarget(slot)}
                            aria-label={`Delete ${slot.subject} on ${day}`}
                            className="p-1 rounded text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p className="text-sm font-display font-semibold text-[#061B3F] dark:text-slate-100">
                          {slot.subject}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          {slot.batchName} · {slot.room}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {slot.teacherName}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Batches Directory Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-[#061B3F] dark:text-slate-100">
              Evening Batches &amp; Seat Caps
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Small batches capped at 15–20 students for focused personal attention.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {batches.map((batch) => {
            const occ = batch.occupancy || { occupied: 0, maxCapacity: batch.maxCapacity || 20 };
            return (
              <Card key={batch.id} className="flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h4 className="text-base font-bold text-[#061B3F] dark:text-slate-100">
                      {batch.name}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {batch.classLevel} · {batch.room} · {batch.timing}
                    </p>
                    <p className="text-xs text-[#0E8F96] dark:text-teal-300 font-medium mt-1">
                      Faculty: {batch.teacherName}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="inline-flex items-center gap-1.5 text-xs font-display font-semibold text-[#061B3F] dark:text-slate-100 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-lg tabular-nums">
                      <Users className="w-3.5 h-3.5 text-[#0E8F96]" />
                      <span>
                        {occ.occupied}/{occ.maxCapacity} seats
                      </span>
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E2E8F0] dark:border-slate-800">
                  <Button size="sm" variant="secondary" onClick={() => openEditBatch(batch)}>
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit Batch</span>
                  </Button>
                  <button
                    type="button"
                    onClick={() => setDeleteBatchTarget(batch)}
                    aria-label={`Delete ${batch.name}`}
                    className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Add Schedule Slot Modal */}
      <Modal
        open={slotOpen}
        onClose={() => setSlotOpen(false)}
        title="Add Schedule Slot"
        subtitle="Evening hours: 4:00 PM (16:00) – 8:00 PM (20:00)"
      >
        <form onSubmit={handleSaveSlot} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="sch-batch"
                className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
              >
                Batch
              </label>
              <select
                id="sch-batch"
                required
                value={slotForm.batchId}
                onChange={(e) => setSlotForm({ ...slotForm, batchId: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg bg-white dark:bg-slate-900 focus:outline-none focus:border-[#0E8F96]"
              >
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="sch-day"
                className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
              >
                Day
              </label>
              <select
                id="sch-day"
                value={slotForm.day}
                onChange={(e) => setSlotForm({ ...slotForm, day: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg bg-white dark:bg-slate-900 focus:outline-none focus:border-[#0E8F96]"
              >
                {DAYS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="sch-subject"
                className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
              >
                Subject
              </label>
              <input
                id="sch-subject"
                type="text"
                required
                value={slotForm.subject}
                onChange={(e) => setSlotForm({ ...slotForm, subject: e.target.value })}
                placeholder="e.g., Physics Numericals"
                className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
              />
            </div>

            <div>
              <label
                htmlFor="sch-teacher"
                className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
              >
                Teacher
              </label>
              <select
                id="sch-teacher"
                value={slotForm.teacherId}
                onChange={(e) => setSlotForm({ ...slotForm, teacherId: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg bg-white dark:bg-slate-900 focus:outline-none focus:border-[#0E8F96]"
              >
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="sch-start"
                className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
              >
                Start Time
              </label>
              <input
                id="sch-start"
                type="time"
                required
                value={slotForm.startTime}
                onChange={(e) => setSlotForm({ ...slotForm, startTime: e.target.value })}
                className="w-full px-3 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
              />
            </div>

            <div>
              <label
                htmlFor="sch-end"
                className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
              >
                End Time
              </label>
              <input
                id="sch-end"
                type="time"
                required
                value={slotForm.endTime}
                onChange={(e) => setSlotForm({ ...slotForm, endTime: e.target.value })}
                className="w-full px-3 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
              />
            </div>

            <div>
              <label
                htmlFor="sch-room"
                className="block text-sm font-display font-medium text-[#061B3F] dark:text-slate-200 mb-1.5"
              >
                Room
              </label>
              <input
                id="sch-room"
                type="text"
                required
                value={slotForm.room}
                onChange={(e) => setSlotForm({ ...slotForm, room: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0E8F96]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setSlotOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Slot'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add/Edit Batch Modal (Name required + optional students & details) */}
      <BatchModal
        open={batchOpen}
        onClose={() => setBatchOpen(false)}
        editingBatch={editingBatch}
        onDeleteRequest={(b) => setDeleteBatchTarget(b)}
        onSaved={loadData}
      />

      <ConfirmDialog
        open={Boolean(deleteSlotTarget)}
        onClose={() => setDeleteSlotTarget(null)}
        onConfirm={handleDeleteSlot}
        title="Delete Schedule Slot"
        message={`Remove ${deleteSlotTarget?.subject || 'this class'} on ${deleteSlotTarget?.day || ''}?`}
        loading={saving}
      />

      <ConfirmDialog
        open={Boolean(deleteBatchTarget)}
        onClose={() => setDeleteBatchTarget(null)}
        onConfirm={handleDeleteBatch}
        title="Delete Batch"
        message={`Delete "${deleteBatchTarget?.name || ''}"? Enrolled students will stay in the directory marked as Unassigned, and schedule slots for this batch will be removed.`}
        loading={saving}
      />
    </div>
  );
}
