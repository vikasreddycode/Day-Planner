import { useEffect, useState } from 'react';
import {
  Bell,
  Download,
  Keyboard,
  Palette,
  Shield,
  Sliders,
  Trash2,
  X,
} from 'lucide-react';
import {
  CURRENCIES,
  CurrencyCode,
  FontScale,
  LIMITS,
  ROLE_PRESETS,
  RolePreset,
  ThemeMode,
  UserPreferences,
} from '../lib/types';

type Tab = 'workspace' | 'trackers' | 'reminders' | 'privacy';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  prefs: UserPreferences;
  theme: ThemeMode;
  onChangeTheme: (t: ThemeMode) => void;
  onSavePrefs: (next: UserPreferences, applyPresetRoutine?: RolePreset) => Promise<void>;
  onExportJson: () => void;
  onOpenPrivacy: () => void;
  onDeleteAllData: () => Promise<void>;
  isDemo: boolean;
}

export default function SettingsModal({
  open,
  onClose,
  prefs,
  theme,
  onChangeTheme,
  onSavePrefs,
  onExportJson,
  onOpenPrivacy,
  onDeleteAllData,
  isDemo,
}: SettingsModalProps) {
  const [tab, setTab] = useState<Tab>('workspace');
  const [draft, setDraft] = useState<UserPreferences>(prefs);
  const [saving, setSaving] = useState(false);
  const [applyRoutinePreset, setApplyRoutinePreset] = useState<RolePreset | undefined>(undefined);
  const [notifState, setNotifState] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (open) {
      setDraft(prefs);
      setApplyRoutinePreset(undefined);
      setDeleteConfirm('');
      if (typeof Notification !== 'undefined') setNotifState(Notification.permission);
    }
  }, [open, prefs]);

  if (!open) return null;

  const applyPreset = (preset: RolePreset) => {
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
    setApplyRoutinePreset(preset);
  };

  const requestNotifications = async () => {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    setNotifState(perm);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSavePrefs(draft, applyRoutinePreset);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (deleteConfirm.trim().toUpperCase() !== 'DELETE') return;
    setDeleting(true);
    try {
      await onDeleteAllData();
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  const themes: { id: ThemeMode; label: string; desc: string; swatch: string }[] = [
    { id: '', label: 'Aurora', desc: 'Deep indigo & cyan glow', swatch: 'linear-gradient(135deg,#0d0b21,#3d2678,#6ee2ff)' },
    { id: 'light', label: 'Light', desc: 'Clean bright paper UI', swatch: 'linear-gradient(135deg,#f8fafc,#e0e7ff,#bae6fd)' },
    { id: 'cyber', label: 'Cyber', desc: 'Teal & electric lime', swatch: 'linear-gradient(135deg,#071318,#142c38,#47f5d2)' },
    { id: 'sunset', label: 'Sunset', desc: 'Plum, rose & warm gold', swatch: 'linear-gradient(135deg,#160b1d,#542f68,#ffd166)' },
  ];

  const tabs: { id: Tab; label: string; icon: typeof Palette }[] = [
    { id: 'workspace', label: 'Workspace & Theme', icon: Palette },
    { id: 'trackers', label: 'Region & Trackers', icon: Sliders },
    { id: 'reminders', label: 'Reminders & Keys', icon: Bell },
    { id: 'privacy', label: 'Data & Privacy', icon: Shield },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm md:p-6"
      onClick={onClose}
    >
      <div
        className="surface-card flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[var(--ink-strong)]">
              Workspace Settings
            </h2>
            <p className="text-[11px] text-[var(--muted)]">
              Tailor branding, theme, currency, time format, goals, and privacy controls.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary rounded-xl p-2"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex gap-1.5 overflow-x-auto border-b border-[var(--line)] px-4 py-2.5">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-[var(--panel-2)] text-[var(--ink-strong)] ring-1 ring-[var(--blue)]/50'
                    : 'text-[var(--muted)] hover:bg-[var(--panel-2)]/60 hover:text-[var(--ink-strong)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {tab === 'workspace' && (
            <>
              <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  Workspace Name
                </label>
                <input
                  type="text"
                  maxLength={LIMITS.workspaceName}
                  value={draft.workspaceName}
                  onChange={(e) => setDraft({ ...draft, workspaceName: e.target.value })}
                  placeholder="Daymark"
                  className="vdm-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
                <p className="mt-1 text-[11px] text-[var(--muted)]">
                  Shown in the sidebar, page title, briefing, and exported reports.
                </p>
              </div>

              <div>
                <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  Color Theme
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {themes.map((th) => {
                    const active = theme === th.id;
                    return (
                      <button
                        key={th.id || 'aurora'}
                        type="button"
                        onClick={() => onChangeTheme(th.id)}
                        className={`surface-sub rounded-2xl p-3 text-left transition ${
                          active ? 'ring-2 ring-[var(--blue)]' : 'hover:border-[var(--blue)]/60'
                        }`}
                      >
                        <div
                          className="mb-2 h-8 w-full rounded-lg border border-black/15"
                          style={{ background: th.swatch }}
                        />
                        <div className="text-xs font-bold text-[var(--ink-strong)]">{th.label}</div>
                        <div className="text-[10px] text-[var(--muted)]">{th.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  Text Size
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['normal', 'comfortable', 'large'] as FontScale[]).map((fs) => (
                    <button
                      key={fs}
                      type="button"
                      onClick={() => setDraft({ ...draft, fontScale: fs })}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold capitalize transition ${
                        draft.fontScale === fs
                          ? 'border-[var(--blue)] bg-[var(--panel-2)] text-[var(--ink-strong)]'
                          : 'border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink-strong)]'
                      }`}
                    >
                      {fs}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  Role Preset (Quick Setup)
                </div>
                <p className="mb-2 text-[11px] text-[var(--muted)]">
                  Updates hour labels, category names, targets, and replaces your starter routine when saved.
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {(Object.keys(ROLE_PRESETS) as RolePreset[]).map((key) => {
                    const p = ROLE_PRESETS[key];
                    const selected = draft.rolePreset === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => applyPreset(key)}
                        className={`surface-sub rounded-xl p-3 text-left transition ${
                          selected ? 'ring-2 ring-[var(--lime)]' : 'hover:border-[var(--blue)]/60'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[var(--ink-strong)]">{p.name}</span>
                          {applyRoutinePreset === key && (
                            <span className="text-[10px] font-semibold text-[var(--lime)]">
                              + routine
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[10px] text-[var(--muted)]">{p.description}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {tab === 'trackers' && (
            <>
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
                    Clock Format
                  </label>
                  <select
                    value={draft.timeFormat}
                    onChange={(e) =>
                      setDraft({ ...draft, timeFormat: e.target.value === '24h' ? '24h' : '12h' })
                    }
                    className="vdm-input w-full rounded-xl px-3 py-2 text-xs"
                  >
                    <option value="12h">12-hour (2:30 PM)</option>
                    <option value="24h">24-hour (14:30)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                    Week Starts On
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

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                    Primary Hours Label
                  </label>
                  <input
                    type="text"
                    maxLength={LIMITS.labelLen}
                    value={draft.primaryLabel}
                    onChange={(e) => setDraft({ ...draft, primaryLabel: e.target.value })}
                    placeholder="e.g., Job hours, Client hours"
                    className="vdm-input w-full rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                    Secondary Hours Label
                  </label>
                  <input
                    type="text"
                    maxLength={LIMITS.labelLen}
                    value={draft.secondaryLabel}
                    onChange={(e) => setDraft({ ...draft, secondaryLabel: e.target.value })}
                    placeholder="e.g., Study hours, Practice hours"
                    className="vdm-input w-full rounded-xl px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  Category Names
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {(['work', 'study', 'health', 'personal'] as const).map((cat) => (
                    <div key={cat}>
                      <label className="mb-1 block text-[10px] capitalize text-[var(--muted)]">
                        {cat} slot
                      </label>
                      <input
                        type="text"
                        maxLength={LIMITS.catLabelLen}
                        value={draft.catLabels[cat]}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            catLabels: { ...draft.catLabels, [cat]: e.target.value },
                          })
                        }
                        className="vdm-input w-full rounded-xl px-2.5 py-2 text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  Personal Targets
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[10px] text-[var(--muted)]">
                      Daily task goal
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
                    <label className="mb-1 block text-[10px] text-[var(--muted)]">
                      Daily {draft.primaryLabel.toLowerCase()} goal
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
                    <label className="mb-1 block text-[10px] text-[var(--muted)]">
                      Weekly {draft.secondaryLabel.toLowerCase()} goal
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
              </div>
            </>
          )}

          {tab === 'reminders' && (
            <>
              <div className="surface-sub rounded-2xl p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[var(--ink-strong)]">
                      Browser Notifications
                    </div>
                    <div className="text-[11px] text-[var(--muted)]">
                      Get nudges 10 minutes before scheduled blocks and at your daily journal time while the app is open.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={requestNotifications}
                    disabled={notifState === 'granted' || notifState === 'unsupported'}
                    className="btn-secondary rounded-xl px-3 py-2 text-xs disabled:opacity-60"
                  >
                    {notifState === 'granted'
                      ? 'Enabled'
                      : notifState === 'denied'
                        ? 'Blocked in browser'
                        : notifState === 'unsupported'
                          ? 'Not supported'
                          : 'Enable Alerts'}
                  </button>
                </div>
                <div className="mt-4">
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                    Daily Journal Reminder Time
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      value={draft.reminderTime}
                      onChange={(e) => setDraft({ ...draft, reminderTime: e.target.value })}
                      className="vdm-input font-mono-data rounded-xl px-3 py-2 text-xs"
                    />
                    {draft.reminderTime && (
                      <button
                        type="button"
                        onClick={() => setDraft({ ...draft, reminderTime: '' })}
                        className="btn-secondary rounded-xl px-3 py-2 text-xs"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="surface-sub rounded-2xl p-4">
                <div className="mb-2 flex items-center gap-2 text-xs font-bold text-[var(--ink-strong)]">
                  <Keyboard className="h-4 w-4 text-[var(--blue)]" />
                  Keyboard Shortcuts
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] text-[var(--muted)]">
                  <div className="flex justify-between">
                    <span>Switch views</span>
                    <kbd className="font-mono-data rounded border border-[var(--line)] px-1.5 py-0.5 text-[var(--ink-strong)]">
                      1–9
                    </kbd>
                  </div>
                  <div className="flex justify-between">
                    <span>Open Settings</span>
                    <kbd className="font-mono-data rounded border border-[var(--line)] px-1.5 py-0.5 text-[var(--ink-strong)]">
                      S
                    </kbd>
                  </div>
                  <div className="flex justify-between">
                    <span>Import Calendar</span>
                    <kbd className="font-mono-data rounded border border-[var(--line)] px-1.5 py-0.5 text-[var(--ink-strong)]">
                      I
                    </kbd>
                  </div>
                  <div className="flex justify-between">
                    <span>Shortcut Cheat Sheet</span>
                    <kbd className="font-mono-data rounded border border-[var(--line)] px-1.5 py-0.5 text-[var(--ink-strong)]">
                      ?
                    </kbd>
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === 'privacy' && (
            <>
              <div className="surface-sub rounded-2xl p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[var(--ink-strong)]">
                      Export All My Data
                    </div>
                    <div className="text-[11px] text-[var(--muted)]">
                      Download a complete JSON backup of your journal entries, schedules, day sheets, routines, and settings.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onExportJson}
                    className="btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download JSON
                  </button>
                </div>
              </div>

              <div className="surface-sub rounded-2xl p-4">
                <div className="text-xs font-bold text-[var(--ink-strong)]">
                  Where Your Data Lives
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--muted)]">
                  Structured records (journal entries, calendar blocks, feeds, and preferences) sync privately to your personal account in Google Cloud Firestore. Progress photos stay strictly on this device inside IndexedDB so they are never uploaded to third-party servers.
                </p>
                <button
                  type="button"
                  onClick={onOpenPrivacy}
                  className="mt-2.5 text-xs font-semibold text-[var(--blue)] hover:underline"
                >
                  Read Privacy Policy & Terms
                </button>
              </div>

              <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-rose-400">
                  <Trash2 className="h-4 w-4" />
                  Delete All My Data
                </div>
                <p className="mt-1 text-[11px] text-[var(--muted)]">
                  {isDemo
                    ? 'In Demo Mode this resets your temporary preview data.'
                    : 'Permanently removes your journal entries, schedule, day sheets, feeds, preferences, profile, and local photos from this browser, then signs you out.'}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={deleteConfirm}
                    onChange={(e) => setDeleteConfirm(e.target.value)}
                    placeholder="Type DELETE to confirm"
                    className="vdm-input flex-1 rounded-xl px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    disabled={deleteConfirm.trim().toUpperCase() !== 'DELETE' || deleting}
                    onClick={handleDelete}
                    className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-rose-500 disabled:opacity-40"
                  >
                    {deleting ? 'Deleting…' : 'Erase Everything'}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--line)] px-5 py-3.5">
          <button type="button" onClick={onClose} className="btn-secondary rounded-xl px-4 py-2 text-xs">
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="btn-primary rounded-xl px-5 py-2 text-xs disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save Settings'}
          </button>
        </div>
      </div>
    </div>
  );
}
