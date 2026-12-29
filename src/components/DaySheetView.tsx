import React, { useState } from 'react';
import { FileUp, Plus, Trash2 } from 'lucide-react';
import { Category, DaySheetItem, Priority, UserPreferences } from '../lib/types';
import { fmtDate, fmtTime, todayStr, tomorrowStr } from '../lib/dates';

interface Props {
  sheet: DaySheetItem[];
  prefs: UserPreferences;
  selectedDate: string;
  onSelectDate: (d: string) => void;
  onAddRow: (item: Omit<DaySheetItem, 'id' | 'ownerId'>) => Promise<void>;
  onToggleRow: (id: string, done: boolean) => Promise<void>;
  onUpdateNote: (id: string, note: string) => Promise<void>;
  onDeleteRow: (id: string) => Promise<void>;
  onPullFromCalendar: () => Promise<void>;
  onLoadRoutine: () => Promise<void>;
  onSaveAsRoutine: () => Promise<void>;
  onSyncToJournal: () => void;
  onClearChecked: () => Promise<void>;
  onOpenIcsImport: (d: string) => void;
}

export function DaySheetView({
  sheet,
  prefs,
  selectedDate,
  onSelectDate,
  onAddRow,
  onToggleRow,
  onUpdateNote,
  onDeleteRow,
  onPullFromCalendar,
  onLoadRoutine,
  onSaveAsRoutine,
  onSyncToJournal,
  onClearChecked,
  onOpenIcsImport,
}: Props) {
  const [filter, setFilter] = useState<'all' | 'open' | 'done' | 'high'>('all');
  const [time, setTime] = useState('09:00');
  const [task, setTask] = useState('');
  const [cat, setCat] = useState<Category>('work');
  const [prio, setPrio] = useState<Priority>('high');
  const [note, setNote] = useState('');
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});

  const rows = sheet
    .filter((r) => r.date === selectedDate)
    .sort((a, b) => a.time.localeCompare(b.time));
  const doneCnt = rows.filter((r) => r.done).length;
  const pct = rows.length ? Math.round((doneCnt / rows.length) * 100) : 0;

  const visible = rows.filter((r) => {
    if (filter === 'open') return !r.done;
    if (filter === 'done') return r.done;
    if (filter === 'high') return r.prio === 'high';
    return true;
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task.trim()) return;
    await onAddRow({
      date: selectedDate,
      time: time || '09:00',
      task: task.trim(),
      cat,
      prio,
      note: note.trim(),
      done: false,
    });
    setTask('');
    setNote('');
  };

  return (
    <div className="surface-card rounded-3xl p-6 space-y-5 animate-page">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono-data text-[11px] text-[var(--lime)] tracking-wider">
            Day execution matrix
          </p>
          <h2 className="text-xl font-bold text-[var(--ink-strong)] mt-0.5">
            Checkbox Sheet · {fmtDate(selectedDate)}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && onSelectDate(e.target.value)}
            className="vdm-input rounded-xl px-3 py-1.5 text-xs font-mono-data"
          />
          <button
            type="button"
            onClick={() => onSelectDate(todayStr())}
            className="btn-secondary px-3 py-1.5 rounded-xl text-xs cursor-pointer whitespace-nowrap"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => onSelectDate(tomorrowStr())}
            className="btn-secondary px-3 py-1.5 rounded-xl text-xs cursor-pointer whitespace-nowrap"
          >
            Tomorrow
          </button>
        </div>
      </div>

      {/* Progress & Filter */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono-data text-xs text-[var(--ink-strong)]">
            {doneCnt} / {rows.length} checked ({pct}%)
          </span>
          <div className="surface-sub inline-flex p-1 rounded-xl gap-0.5">
            {(['all', 'open', 'done', 'high'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer transition whitespace-nowrap ${
                  filter === f ? 'bg-[var(--panel-2)] text-[var(--lime)]' : 'text-[var(--muted)] hover:text-[var(--ink-strong)]'
                }`}
              >
                {f === 'all' ? 'All' : f === 'open' ? 'To Do' : f === 'done' ? 'Checked' : 'High Prio'}
              </button>
            ))}
          </div>
        </div>
        <div className="h-2.5 rounded-full bg-[var(--input-bg)] border border-[var(--line)] overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[var(--pink)] via-[var(--blue)] to-[var(--lime)] transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onOpenIcsImport(selectedDate)}
          className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs cursor-pointer whitespace-nowrap"
        >
          <FileUp className="w-3.5 h-3.5" />
          Import .ics
        </button>
        <button
          type="button"
          onClick={() => void onPullFromCalendar()}
          className="btn-secondary px-3.5 py-2 rounded-xl text-xs cursor-pointer whitespace-nowrap"
        >
          Pull Calendar Tasks
        </button>
        <button
          type="button"
          onClick={() => void onLoadRoutine()}
          className="btn-secondary px-3.5 py-2 rounded-xl text-xs cursor-pointer whitespace-nowrap"
        >
          Load Daily Routine
        </button>
        <button
          type="button"
          onClick={() => void onSaveAsRoutine()}
          className="btn-secondary px-3.5 py-2 rounded-xl text-xs cursor-pointer whitespace-nowrap"
        >
          Save as Routine
        </button>
        <button
          type="button"
          onClick={onSyncToJournal}
          className="btn-secondary px-3.5 py-2 rounded-xl text-xs cursor-pointer whitespace-nowrap"
        >
          Sync Checked to Journal
        </button>
        <button
          type="button"
          onClick={() => void onClearChecked()}
          className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-rose-500/15 border border-rose-500/40 text-rose-400 hover:brightness-110 cursor-pointer whitespace-nowrap"
        >
          Clear Checked
        </button>
      </div>

      {/* Add Row Form */}
      <form
        onSubmit={(e) => void handleAdd(e)}
        className="surface-sub grid grid-cols-1 md:grid-cols-[110px_1.6fr_110px_100px_1fr_auto] gap-2 p-3 rounded-2xl"
      >
        <input
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
          className="vdm-input rounded-xl px-2.5 py-2 text-xs font-mono-data"
        />
        <input
          value={task}
          onChange={(e) => setTask(e.target.value)}
          placeholder="Task or habit to execute..."
          required
          className="vdm-input rounded-xl px-3 py-2 text-xs"
        />
        <select
          value={cat}
          onChange={(e) => setCat(e.target.value as Category)}
          className="vdm-input rounded-xl px-2.5 py-2 text-xs"
        >
          <option value="work">{prefs.catLabels.work}</option>
          <option value="study">{prefs.catLabels.study}</option>
          <option value="health">{prefs.catLabels.health}</option>
          <option value="personal">{prefs.catLabels.personal}</option>
        </select>
        <select
          value={prio}
          onChange={(e) => setPrio(e.target.value as Priority)}
          className="vdm-input rounded-xl px-2.5 py-2 text-xs"
        >
          <option value="high">High</option>
          <option value="normal">Normal</option>
        </select>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Note (optional)"
          className="vdm-input rounded-xl px-3 py-2 text-xs"
        />
        <button
          type="submit"
          className="btn-primary inline-flex items-center justify-center gap-1 px-4 py-2 rounded-xl text-xs cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" /> Add
        </button>
      </form>

      {/* Matrix Table */}
      {visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--line)] p-10 text-center text-sm text-[var(--muted)]">
          {rows.length
            ? 'No rows match the selected filter.'
            : 'No rows on this day yet. Add a row above, import an .ics file, pull from Calendar, or load your daily routine.'}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[var(--line)]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[var(--surface-sub)] text-[var(--muted)] font-mono-data text-[10px] border-b border-[var(--line)]">
                <th className="py-3 px-3 w-12 text-center">Done</th>
                <th className="py-3 px-3 w-24">Time</th>
                <th className="py-3 px-3">Task / Habit</th>
                <th className="py-3 px-3 w-24">Category</th>
                <th className="py-3 px-3 w-20">Priority</th>
                <th className="py-3 px-3 w-52">Note</th>
                <th className="py-3 px-3 w-12 text-center">Del</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr
                  key={row.id}
                  className={`border-b border-[var(--line)]/50 transition ${
                    row.done ? 'bg-emerald-500/10' : 'hover:bg-[var(--panel-2)]/40'
                  }`}
                >
                  <td className="py-2.5 px-3 text-center">
                    <input
                      type="checkbox"
                      checked={row.done}
                      onChange={(e) => void onToggleRow(row.id, e.target.checked)}
                      className="w-5 h-5 accent-[var(--lime)] cursor-pointer align-middle"
                    />
                  </td>
                  <td className="py-2.5 px-3 font-mono-data text-[var(--blue)] whitespace-nowrap">
                    {fmtTime(row.time, prefs.timeFormat)}
                  </td>
                  <td
                    className={`py-2.5 px-3 font-semibold text-sm ${
                      row.done ? 'line-through text-[var(--muted)]' : 'text-[var(--ink-strong)]'
                    }`}
                  >
                    {row.task}
                  </td>
                  <td className="py-2.5 px-3 text-[var(--muted)]">{prefs.catLabels[row.cat]}</td>
                  <td
                    className={`py-2.5 px-3 font-mono-data ${
                      row.prio === 'high' ? 'text-[var(--red)] font-semibold' : 'text-[var(--muted)]'
                    }`}
                  >
                    {row.prio === 'high' ? 'High' : 'Normal'}
                  </td>
                  <td className="py-2 px-3">
                    <input
                      value={draftNotes[row.id] ?? row.note}
                      onChange={(e) =>
                        setDraftNotes((prev) => ({ ...prev, [row.id]: e.target.value }))
                      }
                      onBlur={() => {
                        const val = draftNotes[row.id];
                        if (val !== undefined && val !== row.note) {
                          void onUpdateNote(row.id, val);
                        }
                      }}
                      placeholder="Add note..."
                      className="w-full bg-transparent border border-transparent focus:border-[var(--blue)] focus:bg-[var(--input-bg)] rounded-lg px-2 py-1 text-xs text-[var(--ink)] outline-none"
                    />
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <button
                      type="button"
                      onClick={() => void onDeleteRow(row.id)}
                      className="p-1.5 rounded-lg text-[var(--red)] hover:bg-[var(--red)]/15 cursor-pointer"
                      aria-label={`Delete ${row.task}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
