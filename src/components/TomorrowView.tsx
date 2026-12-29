import React, { useEffect, useState } from 'react';
import { ArrowRight, Plus, Star, Trash2 } from 'lucide-react';
import { Category, JournalEntry, Priority, TomorrowTask, UserPreferences } from '../lib/types';
import { fmtDate, todayStr, tomorrowStr, yesterdayStr } from '../lib/dates';
import { getPendingJournalTasks } from '../lib/analyst';

interface Props {
  entries: JournalEntry[];
  tomorrowTasks: TomorrowTask[];
  tomorrowPriority: string;
  prefs: UserPreferences;
  onSavePriority: (p: string) => Promise<void>;
  onAddTask: (t: Omit<TomorrowTask, 'id' | 'ownerId'>) => Promise<void>;
  onToggleTask: (id: string, done: boolean) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
  onClearDone: () => Promise<void>;
  onPushToJournal: (openTasks: TomorrowTask[]) => void;
  onCompletePriorTask: (date: string, idx: number) => Promise<void>;
  onMovePriorToTomorrow: (date: string, idx: number, text: string) => Promise<void>;
}

export function TomorrowView({
  entries,
  tomorrowTasks,
  tomorrowPriority,
  prefs,
  onSavePriority,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onClearDone,
  onPushToJournal,
  onCompletePriorTask,
  onMovePriorToTomorrow,
}: Props) {
  const tEntry = entries.find((e) => e.date === todayStr());
  const yEntry = entries.find((e) => e.date === yesterdayStr());
  const [prioDraft, setPrioDraft] = useState(tomorrowPriority || tEntry?.tomorrow || '');
  const [taskText, setTaskText] = useState('');
  const [cat, setCat] = useState<Category>('work');
  const [prio, setPrio] = useState<Priority>('high');

  useEffect(() => {
    setPrioDraft(tomorrowPriority || tEntry?.tomorrow || '');
  }, [tomorrowPriority, tEntry?.tomorrow]);

  const pendingCarried = getPendingJournalTasks(entries);
  const openTomorrow = tomorrowTasks.filter((t) => !t.done);
  const sortedQueue = [...tomorrowTasks].sort(
    (a, b) => Number(a.done) - Number(b.done) || (a.prio === 'high' ? -1 : 1)
  );

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskText.trim()) return;
    await onAddTask({ text: taskText.trim(), cat, prio, done: false });
    setTaskText('');
  };

  return (
    <div className="space-y-5 animate-page">
      <div className="hero-banner rounded-3xl p-6">
        <p className="font-mono-data text-[11px] hero-kicker tracking-wider">
          Tomorrow&apos;s game plan
        </p>
        <h2 className="text-2xl font-bold hero-ink mt-1">Lock in what needs to be done prior.</h2>
        <p className="text-sm hero-sub mt-1.5 max-w-2xl">
          Set tomorrow&apos;s non-negotiable priority, queue key tasks, and clear any unfinished items carried over from earlier logs.
        </p>
      </div>

      {yEntry?.tomorrow && (
        <div className="surface-sub rounded-2xl px-5 py-3.5 border-[var(--blue)]/50 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm">
            <span className="font-mono-data text-[11px] text-[var(--lime)] mr-2.5">
              Set yesterday for today
            </span>
            <span className="text-[var(--ink-strong)]">{yEntry.tomorrow}</span>
          </div>
          <button
            type="button"
            onClick={() => void onSavePriority(yEntry.tomorrow)}
            className="btn-secondary px-3.5 py-1.5 rounded-xl text-xs cursor-pointer whitespace-nowrap"
          >
            Copy to tomorrow
          </button>
        </div>
      )}

      {/* Priority Card */}
      <div className="surface-card rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[var(--ink-strong)]">Tomorrow&apos;s #1 priority</h3>
            <p className="text-xs text-[var(--muted)] font-mono-data">Target date: {fmtDate(tomorrowStr())}</p>
          </div>
          <span className="font-mono-data text-xs text-[var(--muted)]">
            {openTomorrow.length} tomorrow · {pendingCarried.length} prior
          </span>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <input
            value={prioDraft}
            onChange={(e) => setPrioDraft(e.target.value)}
            placeholder="What is the ONE non-negotiable thing to finish tomorrow?"
            className="vdm-input flex-1 min-w-[220px] rounded-xl px-3.5 py-2.5 text-sm"
          />
          <button
            type="button"
            onClick={() => void onSavePriority(prioDraft)}
            className="btn-primary px-4 py-2.5 rounded-xl text-xs cursor-pointer whitespace-nowrap"
          >
            Save priority
          </button>
        </div>
      </div>

      {/* Two Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <div className="surface-card rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="text-base font-bold text-[var(--ink-strong)]">Tomorrow&apos;s task queue</h3>
            <p className="text-xs text-[var(--muted)]">Prior tasks queued for tomorrow</p>
          </div>
          <form onSubmit={(e) => void handleAdd(e)} className="space-y-2">
            <input
              value={taskText}
              onChange={(e) => setTaskText(e.target.value)}
              placeholder="e.g. Finish key deliverable before 11 AM"
              required
              className="vdm-input w-full rounded-xl px-3 py-2.5 text-sm"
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
                className="btn-primary inline-flex items-center gap-1 px-4 py-2 rounded-xl text-xs cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
          </form>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onPushToJournal(openTomorrow)}
              className="btn-secondary px-3 py-1.5 rounded-xl text-xs cursor-pointer whitespace-nowrap"
            >
              Send to today&apos;s journal
            </button>
            <button
              type="button"
              onClick={() => void onClearDone()}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-500/15 border border-rose-500/40 text-rose-400 cursor-pointer whitespace-nowrap"
            >
              Clear done
            </button>
          </div>

          <div className="space-y-2">
            {sortedQueue.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--line)] p-6 text-center text-xs text-[var(--muted)]">
                No tasks queued for tomorrow yet.
              </div>
            ) : (
              sortedQueue.map((task) => (
                <div
                  key={task.id}
                  className="surface-sub rounded-xl p-3 flex items-center gap-2.5"
                >
                  <input
                    type="checkbox"
                    checked={task.done}
                    onChange={(e) => void onToggleTask(task.id, e.target.checked)}
                    className="accent-[var(--lime)] w-4 h-4 cursor-pointer shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium ${task.done ? 'line-through text-[var(--muted)]' : 'text-[var(--ink-strong)]'}`}>
                      {task.text}
                    </p>
                    <p className="text-[11px] text-[var(--muted)] font-mono-data">
                      {prefs.catLabels[task.cat]} · {task.prio}
                    </p>
                  </div>
                  <button
                    type="button"
                    title="Promote to #1 priority"
                    onClick={() => void onSavePriority(task.text)}
                    className="p-1.5 rounded-lg text-[var(--gold)] hover:bg-[var(--panel-2)] cursor-pointer"
                  >
                    <Star className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Delete task"
                    onClick={() => void onDeleteTask(task.id)}
                    className="p-1.5 rounded-lg text-[var(--red)] hover:bg-[var(--red)]/15 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="surface-card rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="text-base font-bold text-[var(--ink-strong)]">Pending prior tasks</h3>
            <p className="text-xs text-[var(--muted)]">Unfinished checklist items carried over from earlier logs</p>
          </div>
          <div className="space-y-2">
            {pendingCarried.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--line)] p-6 text-center text-xs text-[var(--muted)]">
                Zero unfinished tasks from earlier logs. Clean slate.
              </div>
            ) : (
              pendingCarried.map((item) => (
                <div
                  key={`${item.date}-${item.idx}`}
                  className="surface-sub rounded-xl p-3 flex items-center gap-2.5"
                >
                  <input
                    type="checkbox"
                    checked={false}
                    onChange={() => void onCompletePriorTask(item.date, item.idx)}
                    className="accent-[var(--lime)] w-4 h-4 cursor-pointer shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[var(--ink-strong)]">{item.text}</p>
                    <p className="text-[11px] text-[var(--muted)] font-mono-data">{fmtDate(item.date)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onMovePriorToTomorrow(item.date, item.idx, item.text)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--blue)] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Tomorrow <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
