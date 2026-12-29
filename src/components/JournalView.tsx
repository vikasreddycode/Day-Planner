import React, { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Mascot, MascotMood } from './Mascot';
import {
  calcRating,
  isSafeDataImage,
  JournalEntry,
  TaskItem,
  UserPreferences,
} from '../lib/types';
import { currencySymbol, fmtDate, yesterdayStr } from '../lib/dates';

interface Props {
  uid: string;
  date: string;
  entries: JournalEntry[];
  prefs: UserPreferences;
  draftTasksOverride: TaskItem[] | null;
  onClearDraftTasksOverride: () => void;
  photosForDate: string[];
  onSavePhotos: (date: string, photos: string[]) => void;
  onDateChange: (date: string) => void;
  onSaveEntry: (entry: Omit<JournalEntry, 'ownerId' | 'rating'>, isExisting: boolean) => Promise<void>;
  onToast: (msg: string) => void;
  isDemo: boolean;
}

function compressImage(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 900;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height);
      res(c.toDataURL('image/jpeg', 0.76));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      rej(new Error('Failed to load image'));
    };
    img.src = url;
  });
}

export function JournalView({
  uid,
  date,
  entries,
  prefs,
  draftTasksOverride,
  onClearDraftTasksOverride,
  photosForDate,
  onSavePhotos,
  onDateChange,
  onSaveEntry,
  onToast,
  isDemo,
}: Props) {
  const existing = entries.find((e) => e.date === date);
  const yFocus = entries.find((e) => e.date === yesterdayStr())?.tomorrow || '';
  const draftKey = `daymark_journal_draft_${uid}_${date}`;

  const [positiveCount, setPositiveCount] = useState(0);
  const [negativeCount, setNegativeCount] = useState(0);
  const [positiveNotes, setPositiveNotes] = useState('');
  const [negativeNotes, setNegativeNotes] = useState('');
  const [tasks, setTasks] = useState(0);
  const [jobHours, setJobHours] = useState(0);
  const [studyHours, setStudyHours] = useState(0);
  const [learnedCount, setLearnedCount] = useState(0);
  const [spending, setSpending] = useState(0);
  const [mistakeCount, setMistakeCount] = useState(0);
  const [taskItems, setTaskItems] = useState<TaskItem[]>([]);
  const [newTask, setNewTask] = useState('');
  const [learning, setLearning] = useState('');
  const [mistakes, setMistakes] = useState('');
  const [reflection, setReflection] = useState('');
  const [tomorrow, setTomorrow] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const [hydratedKey, setHydratedKey] = useState('');

  useEffect(() => {
    if (!isDemo) {
      try {
        const rawDraft = localStorage.getItem(draftKey);
        if (rawDraft && !existing) {
          const d = JSON.parse(rawDraft);
          setPositiveCount(Number(d.positiveCount) || 0);
          setNegativeCount(Number(d.negativeCount) || 0);
          setPositiveNotes(String(d.positiveNotes || ''));
          setNegativeNotes(String(d.negativeNotes || ''));
          setTasks(Number(d.tasks) || 0);
          setJobHours(Number(d.jobHours) || 0);
          setStudyHours(Number(d.studyHours) || 0);
          setLearnedCount(Number(d.learnedCount) || 0);
          setSpending(Number(d.spending) || 0);
          setMistakeCount(Number(d.mistakeCount) || 0);
          setTaskItems(Array.isArray(d.taskItems) ? d.taskItems : []);
          setLearning(String(d.learning || ''));
          setMistakes(String(d.mistakes || ''));
          setReflection(String(d.reflection || ''));
          setTomorrow(String(d.tomorrow || ''));
          setStatus(`Restored offline draft for ${fmtDate(date)}.`);
          setHydratedKey(draftKey);
          return;
        }
      } catch {
        // Ignore broken draft
      }
    }

    if (existing) {
      setPositiveCount(existing.positiveCount);
      setNegativeCount(existing.negativeCount);
      setPositiveNotes(existing.positiveNotes);
      setNegativeNotes(existing.negativeNotes);
      setTasks(existing.tasks);
      setJobHours(existing.jobHours);
      setStudyHours(existing.studyHours);
      setLearnedCount(existing.learnedCount);
      setSpending(existing.spending);
      setMistakeCount(existing.mistakeCount);
      setTaskItems(existing.taskItems.map((t) => ({ ...t })));
      setLearning(existing.learning);
      setMistakes(existing.mistakes);
      setReflection(existing.reflection);
      setTomorrow(existing.tomorrow);
      setStatus(`Editing saved entry for ${fmtDate(date)}.`);
    } else {
      setPositiveCount(0);
      setNegativeCount(0);
      setPositiveNotes('');
      setNegativeNotes('');
      setTasks(0);
      setJobHours(0);
      setStudyHours(0);
      setLearnedCount(0);
      setSpending(0);
      setMistakeCount(0);
      setTaskItems([]);
      setLearning('');
      setMistakes('');
      setReflection('');
      setTomorrow('');
      setStatus('');
    }
    setHydratedKey(draftKey);
  }, [date, existing, draftKey, isDemo]);

  // Auto-save unsaved draft locally for offline resilience
  useEffect(() => {
    if (isDemo || existing || hydratedKey !== draftKey) return;
    const hasContent =
      positiveCount || negativeCount || positiveNotes || negativeNotes ||
      tasks || jobHours || studyHours || learnedCount || spending ||
      mistakeCount || taskItems.length || learning || mistakes || reflection || tomorrow;
    try {
      if (hasContent) {
        localStorage.setItem(
          draftKey,
          JSON.stringify({
            positiveCount,
            negativeCount,
            positiveNotes,
            negativeNotes,
            tasks,
            jobHours,
            studyHours,
            learnedCount,
            spending,
            mistakeCount,
            taskItems,
            learning,
            mistakes,
            reflection,
            tomorrow,
          })
        );
      }
    } catch {
      // Ignore quota errors
    }
  }, [
    isDemo, existing, hydratedKey, draftKey,
    positiveCount, negativeCount, positiveNotes, negativeNotes,
    tasks, jobHours, studyHours, learnedCount, spending,
    mistakeCount, taskItems, learning, mistakes, reflection, tomorrow,
  ]);

  useEffect(() => {
    if (draftTasksOverride && draftTasksOverride.length) {
      setTaskItems((prev) => {
        const merged = [...prev];
        draftTasksOverride.forEach((dt) => {
          const hit = merged.find((m) => m.text === dt.text);
          if (hit) hit.done = hit.done || dt.done;
          else merged.push({ ...dt });
        });
        setTasks(merged.filter((m) => m.done).length);
        return merged;
      });
      onClearDraftTasksOverride();
    }
  }, [draftTasksOverride, onClearDraftTasksOverride]);

  const rating = calcRating(positiveCount, negativeCount);
  const mood: MascotMood = rating <= 4 ? 'tired' : rating <= 7 ? 'steady' : 'victory';
  const tierLabel =
    rating <= 4 ? 'Reset & Recharge (1–4)' : rating <= 7 ? 'Steady Progress (5–7)' : 'Victory Mode (8–10)';
  const tierMsg =
    rating <= 4
      ? 'Low-battery day — reset cleanly tomorrow.'
      : rating <= 7
        ? 'Balanced momentum. Keep stacking honest habits.'
        : 'Strong energy and discipline today.';
  const tierStyle =
    rating <= 4
      ? 'border-[var(--red)]/60 bg-rose-500/10'
      : rating <= 7
        ? 'border-[var(--blue)]/60 bg-sky-500/10'
        : 'border-[var(--lime)]/60 bg-emerald-500/10';

  const handleAddTask = () => {
    const val = newTask.trim();
    if (!val) return;
    setTaskItems((prev) => [...prev, { text: val, done: false }]);
    setNewTask('');
  };

  const handlePhotoUpload = async (files: FileList | null) => {
    if (!files) return;
    const next = [...photosForDate];
    for (const f of Array.from(files)) {
      if (!f.type.startsWith('image/')) continue;
      if (f.size > 12 * 1024 * 1024) {
        onToast('Image too large (>12 MB)');
        continue;
      }
      try {
        const data = await compressImage(f);
        if (isSafeDataImage(data) && next.length < 12) next.push(data);
      } catch {
        // skip broken file
      }
    }
    onSavePhotos(date, next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveEntry(
        {
          date,
          positiveCount,
          negativeCount,
          positiveNotes,
          negativeNotes,
          tasks,
          jobHours,
          studyHours,
          learnedCount,
          spending,
          mistakeCount,
          taskItems,
          learning,
          mistakes,
          reflection,
          tomorrow,
        },
        Boolean(existing)
      );
      try {
        localStorage.removeItem(draftKey);
      } catch {
        // Ignore
      }
      setStatus(isDemo ? `Updated demo preview for ${fmtDate(date)}.` : `Saved to cloud for ${fmtDate(date)}.`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="surface-card rounded-3xl p-6 max-w-4xl space-y-5 animate-page">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-mono-data text-[11px] text-[var(--lime)] tracking-wider">Daily reflection</p>
          <h2 className="text-xl font-bold text-[var(--ink-strong)] mt-0.5">Close the day with intention.</h2>
        </div>
        <span className="font-mono-data text-xs text-[var(--muted)]">{fmtDate(date)}</span>
      </div>

      {yFocus && (
        <div className="surface-sub rounded-xl px-4 py-3 border-[var(--blue)]/40 text-xs text-[var(--ink-strong)]">
          <span className="font-mono-data text-[var(--lime)] mr-2">Yesterday&apos;s priority:</span>
          {yFocus}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="grid gap-1.5">
            <span className="font-mono-data text-[11px] text-[var(--muted)]">Date</span>
            <input
              type="date"
              value={date}
              onChange={(e) => e.target.value && onDateChange(e.target.value)}
              required
              className="vdm-input rounded-xl px-3 py-2.5 text-sm font-mono-data"
            />
          </label>

          <div className="grid gap-1.5">
            <span className="font-mono-data text-[11px] text-[var(--muted)]">Calculated day rating (1–10)</span>
            <div className={`rounded-xl border px-3 py-2 flex items-center gap-3 ${tierStyle}`}>
              <span className="font-display font-mono-data text-xl font-extrabold text-[var(--ink-strong)] whitespace-nowrap">
                {rating.toFixed(1)} / 10
              </span>
              <Mascot mood={mood} className="w-10 h-10 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[var(--ink-strong)]">{tierLabel}</p>
                <p className="text-[11px] text-[var(--muted)] truncate">{tierMsg}</p>
              </div>
            </div>
          </div>

          <label className="grid gap-1.5">
            <span className="font-mono-data text-[11px] text-[var(--muted)]">Positive actions (+1 each)</span>
            <input
              type="number"
              min={0}
              max={500}
              value={positiveCount}
              onChange={(e) => setPositiveCount(Number(e.target.value) || 0)}
              className="vdm-input rounded-xl px-3 py-2.5 text-sm font-mono-data"
            />
          </label>
          <label className="grid gap-1.5">
            <span className="font-mono-data text-[11px] text-[var(--muted)]">Negative actions (−1 each)</span>
            <input
              type="number"
              min={0}
              max={500}
              value={negativeCount}
              onChange={(e) => setNegativeCount(Number(e.target.value) || 0)}
              className="vdm-input rounded-xl px-3 py-2.5 text-sm font-mono-data"
            />
          </label>

          <label className="grid gap-1.5 md:col-span-2">
            <span className="font-mono-data text-[11px] text-[var(--muted)]">Positive things done</span>
            <textarea
              value={positiveNotes}
              onChange={(e) => setPositiveNotes(e.target.value)}
              placeholder="Exercised, studied, finished a hard task, kept a promise..."
              className="vdm-input rounded-xl px-3 py-2.5 text-sm min-h-[82px]"
            />
          </label>

          <label className="grid gap-1.5 md:col-span-2">
            <span className="font-mono-data text-[11px] text-[var(--muted)]">Negative things / setbacks</span>
            <textarea
              value={negativeNotes}
              onChange={(e) => setNegativeNotes(e.target.value)}
              placeholder="Procrastinated, overspent, skipped practice, lost focus..."
              className="vdm-input rounded-xl px-3 py-2.5 text-sm min-h-[82px]"
            />
          </label>

          <label className="grid gap-1.5">
            <span className="font-mono-data text-[11px] text-[var(--muted)]">Tasks completed</span>
            <input
              type="number"
              min={0}
              max={500}
              value={tasks}
              onChange={(e) => setTasks(Number(e.target.value) || 0)}
              className="vdm-input rounded-xl px-3 py-2.5 text-sm font-mono-data"
            />
          </label>
          <label className="grid gap-1.5">
            <span className="font-mono-data text-[11px] text-[var(--muted)]">{prefs.primaryLabel}</span>
            <input
              type="number"
              min={0}
              max={24}
              step="0.5"
              value={jobHours}
              onChange={(e) => setJobHours(Number(e.target.value) || 0)}
              className="vdm-input rounded-xl px-3 py-2.5 text-sm font-mono-data"
            />
          </label>
          <label className="grid gap-1.5">
            <span className="font-mono-data text-[11px] text-[var(--muted)]">{prefs.secondaryLabel}</span>
            <input
              type="number"
              min={0}
              max={24}
              step="0.5"
              value={studyHours}
              onChange={(e) => setStudyHours(Number(e.target.value) || 0)}
              className="vdm-input rounded-xl px-3 py-2.5 text-sm font-mono-data"
            />
          </label>
          <label className="grid gap-1.5">
            <span className="font-mono-data text-[11px] text-[var(--muted)]">New things learned</span>
            <input
              type="number"
              min={0}
              max={500}
              value={learnedCount}
              onChange={(e) => setLearnedCount(Number(e.target.value) || 0)}
              className="vdm-input rounded-xl px-3 py-2.5 text-sm font-mono-data"
            />
          </label>
          <label className="grid gap-1.5">
            <span className="font-mono-data text-[11px] text-[var(--muted)]">
              Money spent today ({currencySymbol(prefs.currency)})
            </span>
            <input
              type="number"
              min={0}
              step="0.01"
              value={spending}
              onChange={(e) => setSpending(Number(e.target.value) || 0)}
              className="vdm-input rounded-xl px-3 py-2.5 text-sm font-mono-data"
            />
          </label>
          <label className="grid gap-1.5">
            <span className="font-mono-data text-[11px] text-[var(--muted)]">Mistakes made</span>
            <input
              type="number"
              min={0}
              max={500}
              value={mistakeCount}
              onChange={(e) => setMistakeCount(Number(e.target.value) || 0)}
              className="vdm-input rounded-xl px-3 py-2.5 text-sm font-mono-data"
            />
          </label>

          {/* Checklist */}
          <div className="md:col-span-2 space-y-2">
            <span className="font-mono-data text-[11px] text-[var(--muted)]">
              Tasks / wins checklist (auto-syncs completed count)
            </span>
            <div className="flex gap-2">
              <input
                value={newTask}
                onChange={(e) => setNewTask(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddTask();
                  }
                }}
                placeholder="e.g. Finished key milestone"
                className="vdm-input flex-1 rounded-xl px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={handleAddTask}
                className="btn-primary inline-flex items-center gap-1 px-4 py-2 rounded-xl text-xs cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
            {taskItems.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {taskItems.map((item, i) => (
                  <div
                    key={`${item.text}-${i}`}
                    className="surface-sub flex items-center gap-3 px-3 py-2.5 rounded-xl"
                  >
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={(e) => {
                        const next = taskItems.map((t, idx) =>
                          idx === i ? { ...t, done: e.target.checked } : t
                        );
                        setTaskItems(next);
                        setTasks(next.filter((t) => t.done).length);
                      }}
                      className="accent-[var(--lime)] w-4 h-4 cursor-pointer"
                    />
                    <span className={`text-sm flex-1 ${item.done ? 'line-through text-[var(--muted)]' : 'text-[var(--ink-strong)]'}`}>
                      {item.text}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = taskItems.filter((_, idx) => idx !== i);
                        setTaskItems(next);
                        if (next.length) setTasks(next.filter((t) => t.done).length);
                      }}
                      className="text-[var(--red)] hover:opacity-80 cursor-pointer"
                      aria-label="Remove task"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <label className="grid gap-1.5 md:col-span-2">
            <span className="font-mono-data text-[11px] text-[var(--muted)]">What did you learn today?</span>
            <textarea
              value={learning}
              onChange={(e) => setLearning(e.target.value)}
              placeholder="A concept, a skill, an insight..."
              className="vdm-input rounded-xl px-3 py-2.5 text-sm min-h-[78px]"
            />
          </label>

          <label className="grid gap-1.5 md:col-span-2">
            <span className="font-mono-data text-[11px] text-[var(--muted)]">Mistakes &amp; lessons</span>
            <textarea
              value={mistakes}
              onChange={(e) => setMistakes(e.target.value)}
              placeholder="What went wrong? What will you do differently next time?"
              className="vdm-input rounded-xl px-3 py-2.5 text-sm min-h-[78px]"
            />
          </label>

          <label className="grid gap-1.5 md:col-span-2">
            <span className="font-mono-data text-[11px] text-[var(--muted)]">Daily reflection</span>
            <textarea
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
              placeholder="What went well? What drained energy? One thing to improve tomorrow?"
              className="vdm-input rounded-xl px-3 py-2.5 text-sm min-h-[78px]"
            />
          </label>

          <label className="grid gap-1.5 md:col-span-2">
            <span className="font-mono-data text-[11px] text-[var(--muted)]">Tomorrow&apos;s #1 priority</span>
            <input
              value={tomorrow}
              onChange={(e) => setTomorrow(e.target.value)}
              placeholder="The #1 thing that matters most tomorrow"
              className="vdm-input rounded-xl px-3 py-2.5 text-sm"
            />
          </label>

          <div className="md:col-span-2 space-y-2">
            <span className="font-mono-data text-[11px] text-[var(--muted)]">
              Photos from today (stored privately on this device via IndexedDB — never uploaded)
            </span>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => {
                void handlePhotoUpload(e.target.files);
                e.target.value = '';
              }}
              className="vdm-input w-full rounded-xl px-3 py-2 text-xs file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:bg-[var(--panel-2)] file:text-[var(--ink-strong)] cursor-pointer"
            />
            {photosForDate.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 pt-1">
                {photosForDate.map((src, i) => (
                  <div
                    key={i}
                    className="aspect-square rounded-xl overflow-hidden relative border border-[var(--line)] bg-[var(--input-bg)]"
                  >
                    <img src={src} alt={`Memory ${i + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => onSavePhotos(date, photosForDate.filter((_, idx) => idx !== i))}
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/75 text-white flex items-center justify-center cursor-pointer"
                      aria-label="Remove photo"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="btn-primary px-5 py-2.5 rounded-xl text-xs cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Saving...' : existing ? 'Update journal entry' : 'Save journal entry'}
          </button>
          <button
            type="button"
            onClick={() => {
              setPositiveCount(0);
              setNegativeCount(0);
              setPositiveNotes('');
              setNegativeNotes('');
              setTasks(0);
              setJobHours(0);
              setStudyHours(0);
              setLearnedCount(0);
              setSpending(0);
              setMistakeCount(0);
              setTaskItems([]);
              setLearning('');
              setMistakes('');
              setReflection('');
              setTomorrow('');
              try {
                localStorage.removeItem(draftKey);
              } catch {
                // Ignore
              }
            }}
            className="btn-secondary px-4 py-2.5 rounded-xl text-xs cursor-pointer"
          >
            Clear form
          </button>
          {status && <span className="text-xs text-[var(--lime)]">{status}</span>}
        </div>
      </form>
    </div>
  );
}
