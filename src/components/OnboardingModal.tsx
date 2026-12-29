import { useState } from 'react';
import { Check, FileUp, Sparkles } from 'lucide-react';
import {
  CURRENCIES,
  CurrencyCode,
  LIMITS,
  ROLE_PRESETS,
  RolePreset,
  ThemeMode,
  UserPreferences,
} from '../lib/types';

interface OnboardingModalProps {
  open: boolean;
  prefs: UserPreferences;
  theme: ThemeMode;
  onChangeTheme: (t: ThemeMode) => void;
  onComplete: (nextPrefs: UserPreferences, action: 'routine' | 'ics' | 'fresh') => Promise<void>;
}

export default function OnboardingModal({
  open,
  prefs,
  theme,
  onChangeTheme,
  onComplete,
}: OnboardingModalProps) {
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<UserPreferences>(prefs);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const selectPreset = (preset: RolePreset) => {
    const p = ROLE_PRESETS[preset];
    setDraft((prev) => ({
      ...prev,
      rolePreset: preset,
      primaryLabel: p.primaryLabel,
      secondaryLabel: p.secondaryLabel,
      catLabels: { ...p.catLabels },
      dailyTaskGoal: p.dailyTaskGoal,
      dailyFocusGoal: p.dailyFocusGoal,
      weeklyStudyGoal: p.weeklyStudyGoal,
    }));
  };

  const finish = async (action: 'routine' | 'ics' | 'fresh') => {
    setBusy(true);
    try {
      await onComplete({ ...draft, onboarded: true }, action);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="surface-card w-full max-w-xl rounded-3xl p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[var(--lime)]">
            <Sparkles className="h-4 w-4" />
            Step {step} of 3
          </div>
          <div className="flex gap-1.5">
            {[1, 2, 3].map((n) => (
              <span
                key={n}
                className={`h-1.5 w-8 rounded-full ${
                  n <= step ? 'bg-[var(--blue)]' : 'bg-[var(--line)]'
                }`}
              />
            ))}
          </div>
        </div>

        {step === 1 && (
          <div className="mt-4 space-y-4">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[var(--ink-strong)]">
                Make this space yours
              </h2>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Pick a name, look, and role preset. You can adjust everything later in Settings.
              </p>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                Workspace Name
              </label>
              <input
                type="text"
                maxLength={LIMITS.workspaceName}
                value={draft.workspaceName}
                onChange={(e) => setDraft({ ...draft, workspaceName: e.target.value })}
                placeholder="e.g., Alex's Daymark"
                className="vdm-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                How will you use it?
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {(Object.keys(ROLE_PRESETS) as RolePreset[]).map((key) => {
                  const p = ROLE_PRESETS[key];
                  const active = draft.rolePreset === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => selectPreset(key)}
                      className={`surface-sub rounded-xl p-3 text-left transition ${
                        active ? 'ring-2 ring-[var(--lime)]' : 'hover:border-[var(--blue)]/60'
                      }`}
                    >
                      <div className="text-xs font-bold text-[var(--ink-strong)]">{p.name}</div>
                      <div className="text-[10px] text-[var(--muted)]">{p.description}</div>
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                Theme
              </div>
              <div className="grid grid-cols-4 gap-2">
                {(
                  [
                    { id: '', label: 'Aurora' },
                    { id: 'light', label: 'Light' },
                    { id: 'cyber', label: 'Cyber' },
                    { id: 'sunset', label: 'Sunset' },
                  ] as { id: ThemeMode; label: string }[]
                ).map((th) => (
                  <button
                    key={th.id || 'aurora'}
                    type="button"
                    onClick={() => onChangeTheme(th.id)}
                    className={`rounded-xl border px-2 py-2 text-xs font-semibold ${
                      theme === th.id
                        ? 'border-[var(--blue)] bg-[var(--panel-2)] text-[var(--ink-strong)]'
                        : 'border-[var(--line)] text-[var(--muted)]'
                    }`}
                  >
                    {th.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="btn-primary rounded-xl px-6 py-2.5 text-xs"
              >
                Continue
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="mt-4 space-y-4">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[var(--ink-strong)]">
                Regional & personal targets
              </h2>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Set your currency, clock style, week start, and daily goals.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  Currency
                </label>
                <select
                  value={draft.currency}
                  onChange={(e) => setDraft({ ...draft, currency: e.target.value as CurrencyCode })}
                  className="vdm-input w-full rounded-xl px-3 py-2 text-xs"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  Time Format
                </label>
                <select
                  value={draft.timeFormat}
                  onChange={(e) =>
                    setDraft({ ...draft, timeFormat: e.target.value === '24h' ? '24h' : '12h' })
                  }
                  className="vdm-input w-full rounded-xl px-3 py-2 text-xs"
                >
                  <option value="12h">12-hour</option>
                  <option value="24h">24-hour</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  Week Start
                </label>
                <select
                  value={draft.weekStart}
                  onChange={(e) =>
                    setDraft({ ...draft, weekStart: e.target.value === 'mon' ? 'mon' : 'sun' })
                  }
                  className="vdm-input w-full rounded-xl px-3 py-2 text-xs"
                >
                  <option value="sun">Sunday</option>
                  <option value="mon">Monday</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-[10px] font-semibold text-[var(--muted)]">
                  Tasks / day
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={draft.dailyTaskGoal}
                  onChange={(e) =>
                    setDraft({ ...draft, dailyTaskGoal: Math.max(1, Number(e.target.value) || 1) })
                  }
                  className="vdm-input font-mono-data w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-semibold text-[var(--muted)]">
                  {draft.primaryLabel} / day
                </label>
                <input
                  type="number"
                  min={0}
                  max={24}
                  step={0.5}
                  value={draft.dailyFocusGoal}
                  onChange={(e) =>
                    setDraft({ ...draft, dailyFocusGoal: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="vdm-input font-mono-data w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-semibold text-[var(--muted)]">
                  {draft.secondaryLabel} / wk
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  value={draft.weeklyStudyGoal}
                  onChange={(e) =>
                    setDraft({ ...draft, weeklyStudyGoal: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="vdm-input font-mono-data w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
            </div>
            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="btn-secondary rounded-xl px-4 py-2 text-xs"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="btn-primary rounded-xl px-6 py-2.5 text-xs"
              >
                Continue
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="mt-4 space-y-4">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[var(--ink-strong)]">
                Choose your first move
              </h2>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Ready for Day 1 with the <strong>{ROLE_PRESETS[draft.rolePreset].name}</strong> setup.
              </p>
            </div>
            <div className="space-y-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => finish('routine')}
                className="surface-sub flex w-full items-center justify-between rounded-2xl p-4 text-left transition hover:border-[var(--lime)]"
              >
                <div>
                  <div className="text-sm font-bold text-[var(--ink-strong)]">
                    Load starter daily routine
                  </div>
                  <div className="text-[11px] text-[var(--muted)]">
                    Populates your {ROLE_PRESETS[draft.rolePreset].name.toLowerCase()} template into Today&apos;s Day Sheet.
                  </div>
                </div>
                <Check className="h-5 w-5 text-[var(--lime)]" />
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => finish('ics')}
                className="surface-sub flex w-full items-center justify-between rounded-2xl p-4 text-left transition hover:border-[var(--blue)]"
              >
                <div>
                  <div className="text-sm font-bold text-[var(--ink-strong)]">
                    Import an .ics calendar file or live URL
                  </div>
                  <div className="text-[11px] text-[var(--muted)]">
                    Bring in Google, Outlook, or Apple Calendar events immediately.
                  </div>
                </div>
                <FileUp className="h-5 w-5 text-[var(--blue)]" />
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => finish('fresh')}
                className="btn-secondary w-full rounded-2xl py-3 text-xs"
              >
                Start with a blank slate
              </button>
            </div>
            <div className="flex justify-start pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => setStep(2)}
                className="text-xs text-[var(--muted)] hover:text-[var(--ink-strong)]"
              >
                ← Back
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
