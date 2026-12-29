import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileUp,
  MapPin,
  Plus,
  RefreshCw,
  Send,
  Trash2,
} from 'lucide-react';
import {
  Category,
  IcsFeed,
  JournalEntry,
  Priority,
  ScheduleItem,
  UserPreferences,
} from '../lib/types';
import { fmtDate, fmtTime, todayStr } from '../lib/dates';
import { exportScheduleToIcs } from '../lib/icsParser';

interface Props {
  entries: JournalEntry[];
  schedule: ScheduleItem[];
  icsFeeds: IcsFeed[];
  prefs: UserPreferences;
  selectedDate: string;
  onSelectDate: (d: string) => void;
  onAddSchedule: (item: Omit<ScheduleItem, 'id' | 'ownerId'>) => Promise<void>;
  onToggleSchedule: (id: string, done: boolean) => Promise<void>;
  onDeleteSchedule: (id: string) => Promise<void>;
  onSendToSheet: (item: ScheduleItem) => Promise<void>;
  onOpenSheetForDate: (d: string) => void;
  onOpenIcsImport: (d: string) => void;
  onSyncAllFeeds: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function CalendarView({
  entries,
  schedule,
  icsFeeds,
  prefs,
  selectedDate,
  onSelectDate,
  onAddSchedule,
  onToggleSchedule,
  onDeleteSchedule,
  onSendToSheet,
  onOpenSheetForDate,
  onOpenIcsImport,
  onSyncAllFeeds,
  onToast,
}: Props) {
  const initialDate = new Date(`${selectedDate}T12:00:00`);
  const [calYear, setCalYear] = useState(initialDate.getFullYear());
  const [calMonth, setCalMonth] = useState(initialDate.getMonth());
  const [time, setTime] = useState('09:00');
  const [endTime, setEndTime] = useState('');
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [cat, setCat] = useState<Category>('work');
  const [prio, setPrio] = useState<Priority>('high');
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const tStr = todayStr();
  const mDate = new Date(calYear, calMonth, 1);
  const firstDayOffset = prefs.weekStart === 'mon' ? (mDate.getDay() + 6) % 7 : mDate.getDay();
  const start = new Date(calYear, calMonth, 1 - firstDayOffset);
  const dayNames =
    prefs.weekStart === 'mon'
      ? ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']
      : ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

  const cells = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { date: d, ds };
  });

  const dayItems = schedule
    .filter((s) => s.date === selectedDate)
    .sort((a, b) => a.time.localeCompare(b.time));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onAddSchedule({
        date: selectedDate,
        time: time || '09:00',
        endTime: endTime || '',
        title: title.trim(),
        location: location.trim(),
        description: '',
        cat,
        prio,
        source: 'manual',
        icsUid: '',
        done: false,
      });
      setTitle('');
      setLocation('');
      setEndTime('');
    } finally {
      setSaving(false);
    }
  };

  const handleExportIcs = () => {
    if (!schedule.length) {
      onToast('No scheduled events to export yet');
      return;
    }
    const ics = exportScheduleToIcs(schedule);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${prefs.workspaceName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-schedule-${tStr}.ics`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    onToast('Exported schedule as .ics file');
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      await onSyncAllFeeds();
    } finally {
      setSyncing(false);
    }
  };

  const prevMonth = () => {
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear((y) => y - 1);
    } else {
      setCalMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear((y) => y + 1);
    } else {
      setCalMonth((m) => m + 1);
    }
  };

  const jumpToday = () => {
    const now = new Date();
    setCalYear(now.getFullYear());
    setCalMonth(now.getMonth());
    onSelectDate(todayStr());
  };

  return (
    <div className="space-y-5 animate-page">
      {/* Banner */}
      <div className="hero-banner rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-xl">
          <p className="font-mono-data text-[11px] hero-kicker tracking-wider">
            Time-blocked Calendar
          </p>
          <h2 className="text-2xl font-bold hero-ink mt-1">
            Schedule what happens, and when.
          </h2>
          <p className="text-sm hero-sub mt-1.5">
            Add tasks at exact times, import an <code className="font-mono-data hero-kicker">.ics</code> file, or subscribe to a live Google, Apple, or Outlook calendar URL.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onOpenIcsImport(selectedDate)}
            className="bg-[#c4ff6d] text-[#111526] font-extrabold inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs cursor-pointer whitespace-nowrap"
          >
            <FileUp className="w-4 h-4" />
            Import / Live URL
          </button>
          {icsFeeds.length > 0 && (
            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleSync()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-white/15 border border-white/25 text-white hover:bg-white/25 cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
              Sync {icsFeeds.length} Feed{icsFeeds.length > 1 ? 's' : ''}
            </button>
          )}
          <button
            type="button"
            onClick={handleExportIcs}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-white/15 border border-white/25 text-white hover:bg-white/25 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Export .ics
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.15fr_0.85fr] gap-5 items-start">
        {/* Month Grid */}
        <div className="surface-card rounded-2xl p-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h3 className="text-lg font-bold text-[var(--ink-strong)]">
              {mDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            </h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={prevMonth}
                className="btn-secondary w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={jumpToday}
                className="btn-primary px-3 py-1.5 rounded-lg text-xs cursor-pointer whitespace-nowrap"
              >
                Today
              </button>
              <button
                type="button"
                onClick={nextMonth}
                className="btn-secondary w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 mb-1.5 text-center font-mono-data text-[10px] text-[var(--muted)]">
            {dayNames.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {cells.map(({ date, ds }) => {
              const otherMonth = date.getMonth() !== calMonth;
              const isToday = ds === tStr;
              const isSelected = ds === selectedDate;
              const entry = entries.find((e) => e.date === ds);
              const items = schedule.filter((s) => s.date === ds);
              const openCnt = items.filter((s) => !s.done).length;
              return (
                <button
                  key={ds}
                  type="button"
                  onClick={() => onSelectDate(ds)}
                  className={`min-h-[68px] p-2 rounded-xl border text-left flex flex-col justify-between transition cursor-pointer ${
                    isSelected
                      ? 'border-2 border-[var(--blue)] bg-[var(--panel-2)]'
                      : isToday
                        ? 'border-[var(--lime)] bg-[var(--lime)]/10'
                        : 'border-[var(--line)]/80 bg-[var(--surface-sub)] hover:border-[var(--blue)]'
                  } ${otherMonth ? 'opacity-35' : ''}`}
                >
                  <span
                    className={`font-display font-mono-data text-xs font-bold ${
                      isToday ? 'bg-[var(--lime)] text-[#111526] px-1.5 py-0.5 rounded-md' : 'text-[var(--ink-strong)]'
                    }`}
                  >
                    {date.getDate()}
                  </span>
                  <div className="flex items-center justify-between gap-1 w-full mt-1">
                    {entry ? (
                      <span
                        title={`Journal rating: ${entry.rating}/10`}
                        className={`w-2 h-2 rounded-full ${
                          entry.rating >= 6
                            ? 'bg-[var(--lime)]'
                            : entry.rating <= 4
                              ? 'bg-[var(--red)]'
                              : 'bg-[var(--blue)]'
                        }`}
                      />
                    ) : (
                      <span />
                    )}
                    {items.length > 0 && (
                      <span className="font-mono-data text-[10px] text-[var(--blue)] font-semibold">
                        {openCnt > 0 ? `${openCnt}` : `✓${items.length}`}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-[var(--muted)] mt-3">
            Colored dots reflect journal scores (green = win 6+, blue = steady 5, rose = tough 1–4). Numbers show open scheduled events.
          </p>
        </div>

        {/* Selected Day Panel */}
        <div className="surface-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold text-[var(--ink-strong)]">{fmtDate(selectedDate)}</h3>
              <p className="text-xs text-[var(--muted)] font-mono-data">
                {dayItems.length} scheduled · {dayItems.filter((x) => x.done).length} done
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenIcsImport(selectedDate)}
                className="btn-secondary px-3 py-1.5 rounded-lg text-xs text-[var(--blue)] cursor-pointer whitespace-nowrap"
              >
                Import .ics
              </button>
              <button
                type="button"
                onClick={() => onOpenSheetForDate(selectedDate)}
                className="btn-secondary px-3 py-1.5 rounded-lg text-xs cursor-pointer whitespace-nowrap"
              >
                Open Sheet
              </button>
            </div>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-2.5">
            <div className="grid grid-cols-[1fr_1fr] gap-2">
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                required
                aria-label="Start time"
                className="vdm-input rounded-xl px-3 py-2 text-xs font-mono-data"
              />
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                aria-label="End time (optional)"
                className="vdm-input rounded-xl px-3 py-2 text-xs font-mono-data"
              />
            </div>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Event or task title (e.g. Focus Block / Standup)"
              required
              className="vdm-input w-full rounded-xl px-3 py-2.5 text-sm"
            />
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location or link note (optional)"
              className="vdm-input w-full rounded-xl px-3 py-2 text-xs"
            />
            <div className="flex flex-wrap gap-2">
              <select
                value={cat}
                onChange={(e) => setCat(e.target.value as Category)}
                className="vdm-input flex-1 rounded-xl px-3 py-2 text-xs"
              >
                <option value="work">{prefs.catLabels.work}</option>
                <option value="study">{prefs.catLabels.study}</option>
                <option value="health">{prefs.catLabels.health}</option>
                <option value="personal">{prefs.catLabels.personal}</option>
              </select>
              <select
                value={prio}
                onChange={(e) => setPrio(e.target.value as Priority)}
                className="vdm-input flex-1 rounded-xl px-3 py-2 text-xs"
              >
                <option value="high">High priority</option>
                <option value="normal">Normal</option>
              </select>
              <button
                type="submit"
                disabled={saving}
                className="btn-primary px-4 py-2 rounded-xl text-xs cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" /> Schedule
              </button>
            </div>
          </form>

          {/* Daily Event List */}
          <div className="space-y-2 pt-2 border-t border-[var(--line)]">
            {dayItems.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--line)] p-7 text-center text-xs text-[var(--muted)]">
                No tasks scheduled for {fmtDate(selectedDate)}. Add one above or import an <code className="text-[var(--blue)]">.ics</code> file.
              </div>
            ) : (
              dayItems.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-xl border p-3 transition flex items-start gap-3 ${
                    item.done
                      ? 'bg-emerald-500/10 border-emerald-500/35'
                      : 'surface-sub'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={item.done}
                    onChange={(e) => void onToggleSchedule(item.id, e.target.checked)}
                    className="accent-[var(--lime)] w-4 h-4 mt-1 cursor-pointer shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-mono-data text-xs font-semibold text-[var(--blue)] whitespace-nowrap">
                        {fmtTime(item.time, prefs.timeFormat)}
                        {item.endTime ? `–${fmtTime(item.endTime, prefs.timeFormat)}` : ''}
                      </span>
                      <span
                        className={`text-sm font-semibold ${
                          item.done ? 'line-through text-[var(--muted)]' : 'text-[var(--ink-strong)]'
                        }`}
                      >
                        {item.title}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--muted)] mt-1">
                      <span>{prefs.catLabels[item.cat]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.prio === 'high' ? 'High' : 'Normal'}</span>
                      {item.source === 'ics' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-data text-[var(--purple)]">from .ics</span>
                        </>
                      )}
                      {item.location && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 truncate max-w-[200px]">
                            <MapPin className="w-3 h-3 shrink-0" />
                            {item.location}
                          </span>
                        </>
                      )}
                    </div>
                    {item.description && (
                      <p className="text-[11px] text-[var(--muted)] mt-1 line-clamp-2">
                        {item.description}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title="Send to Day Sheet"
                      onClick={() => void onSendToSheet(item)}
                      className="p-1.5 rounded-lg text-[var(--blue)] hover:bg-[var(--panel-2)] cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Delete event"
                      onClick={() => void onDeleteSchedule(item.id)}
                      className="p-1.5 rounded-lg text-[var(--red)] hover:bg-[var(--red)]/15 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
