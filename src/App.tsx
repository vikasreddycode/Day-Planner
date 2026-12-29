import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  CalendarDays,
  CheckSquare,
  FileUp,
  Flag,
  History,
  Image as ImageIcon,
  Keyboard,
  LayoutDashboard,
  LineChart,
  LogOut,
  MessageSquare,
  PenLine,
  Play,
  Settings,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Mascot } from './components/Mascot';
import { OverviewView } from './components/OverviewView';
import { JournalView } from './components/JournalView';
import { CalendarView } from './components/CalendarView';
import { DaySheetView } from './components/DaySheetView';
import { TomorrowView } from './components/TomorrowView';
import { AnalystView } from './components/AnalystView';
import { InsightsView } from './components/InsightsView';
import { GalleryView, HistoryView } from './components/GalleryHistoryViews';
import { IcsImportModal } from './components/IcsImportModal';
import SettingsModal from './components/SettingsModal';
import OnboardingModal from './components/OnboardingModal';
import PrivacyModal from './components/PrivacyModal';
import ShortcutsModal from './components/ShortcutsModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAWidgets';
import { auth, googleProvider, testConnection } from './lib/firebase';
import {
  addDaySheetItem,
  addIcsFeed,
  addScheduleItem,
  addTomorrowTask,
  batchAddDaySheetItems,
  batchImportIcsEvents,
  deleteAllUserData,
  deleteDaySheetItem,
  deleteIcsFeed,
  deleteJournalEntry,
  deleteManyDocs,
  deleteScheduleItem,
  deleteTomorrowTask,
  ensureUserProfile,
  loadUserWorkspace,
  replaceRoutines,
  saveJournalEntry,
  saveUserPreferences,
  toggleDaySheetItem,
  toggleScheduleItem,
  toggleTomorrowTask,
  updateDaySheetNote,
  updateIcsFeedSync,
  updateJournalTasks,
  updateJournalTomorrowNote,
  updateTomorrowPriority,
  updateUserTheme,
} from './lib/db';
import { deletePhotoVault, loadPhotoVault, savePhotoVault } from './lib/photoStore';
import { buildDemoDataset } from './lib/demoData';
import { parseIcsContent, ParsedIcsEvent } from './lib/icsParser';
import {
  createDefaultPrefs,
  DaySheetItem,
  DEFAULT_ROUTINE,
  IcsFeed,
  JournalEntry,
  makeDocId,
  NavPage,
  ROLE_PRESETS,
  RolePreset,
  RoutineItem,
  ScheduleItem,
  TaskItem,
  ThemeMode,
  TomorrowTask,
  UserPreferences,
  UserProfile,
} from './lib/types';
import { lastDays, todayStr } from './lib/dates';
import { getPendingJournalTasks } from './lib/analyst';

const NAV_ITEMS: { id: NavPage; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'journal', label: 'Journal', icon: PenLine },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'sheet', label: 'Day Sheet', icon: CheckSquare },
  { id: 'tomorrow', label: 'Tomorrow', icon: Flag },
  { id: 'analyst', label: 'Analyst', icon: MessageSquare },
  { id: 'insights', label: 'Insights', icon: LineChart },
  { id: 'gallery', label: 'Gallery', icon: ImageIcon },
  { id: 'history', label: 'History', icon: History },
];

const THEME_COLORS: Record<ThemeMode, string> = {
  '': '#0d0b21',
  cyber: '#071318',
  sunset: '#160b1d',
  light: '#f4f6fb',
};

function applyThemeToDom(theme: ThemeMode, fontScale: UserPreferences['fontScale']) {
  const root = document.documentElement;
  if (theme) root.setAttribute('data-theme', theme);
  else root.removeAttribute('data-theme');
  if (fontScale && fontScale !== 'normal') root.setAttribute('data-font-scale', fontScale);
  else root.removeAttribute('data-font-scale');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEME_COLORS[theme] || '#0d0b21');
}

function MainApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [isDemo, setIsDemo] = useState(false);

  const [loadingData, setLoadingData] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [prefs, setPrefs] = useState<UserPreferences>(() => createDefaultPrefs('local'));
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [schedule, setSchedule] = useState<ScheduleItem[]>([]);
  const [daySheet, setDaySheet] = useState<DaySheetItem[]>([]);
  const [tomorrowTasks, setTomorrowTasks] = useState<TomorrowTask[]>([]);
  const [routines, setRoutines] = useState<RoutineItem[]>([]);
  const [icsFeeds, setIcsFeeds] = useState<IcsFeed[]>([]);
  const [photosMap, setPhotosMap] = useState<Record<string, string[]>>({});

  const [page, setPage] = useState<NavPage>('dashboard');
  const [journalDate, setJournalDate] = useState(todayStr());
  const [calDate, setCalDate] = useState(todayStr());
  const [sheetDate, setSheetDate] = useState(todayStr());
  const [draftTasksOverride, setDraftTasksOverride] = useState<TaskItem[] | null>(null);

  const [icsModalOpen, setIcsModalOpen] = useState(false);
  const [icsModalDate, setIcsModalDate] = useState(todayStr());
  const [icsModalTarget, setIcsModalTarget] = useState<'both' | 'calendar' | 'sheet'>('both');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  const [toastMsg, setToastMsg] = useState('');
  const autoSyncedRef = useRef(false);
  const notifiedRef = useRef<Set<string>>(new Set());

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(''), 2800);
    return () => clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (u) setIsDemo(false);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const uid = isDemo ? 'demo-user' : user?.uid;

  useEffect(() => {
    applyThemeToDom(profile?.theme ?? '', prefs.fontScale);
  }, [profile?.theme, prefs.fontScale]);

  useEffect(() => {
    document.title = `${prefs.workspaceName || 'Daymark'} — Daily Performance & Schedule`;
  }, [prefs.workspaceName]);

  const enterDemoMode = () => {
    const d = buildDemoDataset();
    setIsDemo(true);
    setProfile(d.profile);
    setPrefs(d.prefs);
    setEntries(d.entries);
    setSchedule(d.schedule);
    setDaySheet(d.daySheet);
    setTomorrowTasks(d.tomorrowTasks);
    setRoutines(d.routines);
    setIcsFeeds([]);
    setPhotosMap({});
    setShowOnboarding(false);
    setPage('dashboard');
    applyThemeToDom(d.profile.theme, d.prefs.fontScale);
    showToast('Exploring Demo Mode — sign in anytime to save your own data');
  };

  useEffect(() => {
    if (!authReady || isDemo) return;
    if (!user) {
      setProfile(null);
      setPrefs(createDefaultPrefs('local'));
      setEntries([]);
      setSchedule([]);
      setDaySheet([]);
      setTomorrowTasks([]);
      setRoutines([]);
      setIcsFeeds([]);
      setPhotosMap({});
      setShowOnboarding(false);
      autoSyncedRef.current = false;
      applyThemeToDom('', 'normal');
      return;
    }

    let active = true;
    const activeUid = user.uid;
    setLoadingData(true);
    (async () => {
      try {
        const [prof, data, localPhotos] = await Promise.all([
          ensureUserProfile(activeUid, user.displayName || '', user.email || ''),
          loadUserWorkspace(activeUid),
          loadPhotoVault(activeUid),
        ]);
        if (!active) return;
        setProfile(prof);
        setPrefs(data.prefs);
        setEntries(data.entries);
        setSchedule(data.schedule);
        setDaySheet(data.daySheet);
        setTomorrowTasks(data.tomorrowTasks);
        setRoutines(data.routines);
        setIcsFeeds(data.icsFeeds);
        setPhotosMap(localPhotos);
        applyThemeToDom(prof.theme, data.prefs.fontScale);
        if (!data.prefs.onboarded && data.entries.length === 0 && data.schedule.length === 0) {
          setShowOnboarding(true);
        }
      } catch (err) {
        console.error(err);
        if (active) showToast('Could not load cloud data. Check connection.');
      } finally {
        if (active) setLoadingData(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [authReady, isDemo, user, showToast]);

  const syncSingleFeed = useCallback(
    async (feed: IcsFeed, quiet = false) => {
      if (isDemo || !user) return;
      try {
        const resp = await fetch('/api/fetch-ics', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: feed.url }),
        });
        const data = (await resp.json()) as { ics?: string; error?: string };
        if (!resp.ok || !data.ics) {
          if (!quiet) showToast(data.error || `Could not sync ${feed.name}`);
          return;
        }
        const events = parseIcsContent(data.ics, todayStr());
        const { addedSchedule, addedSheet } = await batchImportIcsEvents(
          user.uid,
          events,
          'calendar',
          schedule,
          daySheet
        );
        if (addedSchedule.length) {
          setSchedule((prev) =>
            [...prev, ...addedSchedule].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
          );
        }
        if (addedSheet.length) {
          setDaySheet((prev) =>
            [...prev, ...addedSheet].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
          );
        }
        const stamp = new Date().toLocaleString(undefined, {
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        });
        await updateIcsFeedSync(user.uid, feed.id, stamp);
        setIcsFeeds((prev) => prev.map((f) => (f.id === feed.id ? { ...f, lastSynced: stamp } : f)));
        if (!quiet) {
          showToast(
            addedSchedule.length
              ? `Synced ${addedSchedule.length} new event(s) from ${feed.name}`
              : `${feed.name} is up to date`
          );
        }
      } catch {
        if (!quiet) showToast(`Sync failed for ${feed.name}`);
      }
    },
    [isDemo, user, schedule, daySheet, showToast]
  );

  // Auto-sync live feeds once per session load
  useEffect(() => {
    if (isDemo || !user || loadingData || autoSyncedRef.current || !icsFeeds.length) return;
    const autoFeeds = icsFeeds.filter((f) => f.autoSync);
    if (!autoFeeds.length) return;
    autoSyncedRef.current = true;
    (async () => {
      for (const feed of autoFeeds) {
        await syncSingleFeed(feed, true);
      }
    })();
  }, [isDemo, user, loadingData, icsFeeds, syncSingleFeed]);

  // In-app browser Notification checker (upcoming blocks + daily journal reminder)
  useEffect(() => {
    if (!uid || typeof Notification === 'undefined') return;
    const timer = window.setInterval(() => {
      if (Notification.permission !== 'granted') return;
      const now = new Date();
      const tStr = todayStr();
      const curMin = now.getHours() * 60 + now.getMinutes();
      const curHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      if (prefs.reminderTime && prefs.reminderTime === curHHMM) {
        const key = `journal_${tStr}_${curHHMM}`;
        if (!notifiedRef.current.has(key)) {
          notifiedRef.current.add(key);
          new Notification(`${prefs.workspaceName} — Daily Check-in`, {
            body: 'Time to log your day, rating, and tomorrow’s #1 priority.',
            icon: '/pwa-192x192.png',
          });
        }
      }

      schedule
        .filter((s) => s.date === tStr && !s.done)
        .forEach((ev) => {
          const [h, m] = ev.time.split(':').map(Number);
          const evMin = h * 60 + m;
          const diff = evMin - curMin;
          if (diff === 10) {
            const key = `ev_${ev.id}_${tStr}`;
            if (!notifiedRef.current.has(key)) {
              notifiedRef.current.add(key);
              new Notification(`Starting in 10 min: ${ev.title}`, {
                body: ev.location || `${prefs.workspaceName} schedule reminder`,
                icon: '/pwa-192x192.png',
              });
            }
          }
        });
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [uid, prefs.reminderTime, prefs.workspaceName, schedule]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        setIcsModalOpen(false);
        setSettingsOpen(false);
        setPrivacyOpen(false);
        setShortcutsOpen(false);
        return;
      }
      if (inField || e.metaKey || e.ctrlKey || e.altKey || (!user && !isDemo)) return;

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
      } else if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        setSettingsOpen(true);
      } else if (e.key.toLowerCase() === 'i') {
        e.preventDefault();
        setIcsModalDate(page === 'calendar' ? calDate : page === 'sheet' ? sheetDate : todayStr());
        setIcsModalTarget('both');
        setIcsModalOpen(true);
      } else if (/^[1-9]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        if (NAV_ITEMS[idx]) setPage(NAV_ITEMS[idx].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [user, isDemo, page, calDate, sheetDate]);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed. Please try again.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (isDemo) {
      setIsDemo(false);
      showToast('Exited Demo Mode');
      return;
    }
    await signOut(auth);
    showToast('Signed out');
  };

  const handleTheme = async (theme: ThemeMode) => {
    if (!profile) return;
    setProfile({ ...profile, theme });
    applyThemeToDom(theme, prefs.fontScale);
    if (!isDemo && user) {
      await updateUserTheme(user.uid, theme);
    }
    showToast(`Theme set to ${theme || 'aurora'}`);
  };

  const handleSavePrefs = async (nextPrefs: UserPreferences, applyRoutinePreset?: RolePreset) => {
    if (isDemo || !user) {
      setPrefs(nextPrefs);
      if (applyRoutinePreset) {
        setRoutines(
          ROLE_PRESETS[applyRoutinePreset].routine.map((r, i) => ({
            ...r,
            id: `rt_${i}`,
            ownerId: 'demo-user',
          }))
        );
      }
      showToast('Settings updated');
      return;
    }
    const saved = await saveUserPreferences(user.uid, nextPrefs);
    setPrefs(saved);
    if (applyRoutinePreset) {
      const created = await replaceRoutines(
        user.uid,
        routines.map((r) => r.id),
        ROLE_PRESETS[applyRoutinePreset].routine
      );
      setRoutines(created);
    }
    showToast('Workspace settings saved');
  };

  const handleOnboardingComplete = async (
    nextPrefs: UserPreferences,
    action: 'routine' | 'ics' | 'fresh'
  ) => {
    const presetRoutine = ROLE_PRESETS[nextPrefs.rolePreset].routine;
    setShowOnboarding(false);
    await handleSavePrefs(nextPrefs, nextPrefs.rolePreset);
    if (action === 'routine' && user && !isDemo) {
      const created = await batchAddDaySheetItems(
        user.uid,
        presetRoutine.map((r) => ({ ...r, date: todayStr(), done: false }))
      );
      setDaySheet((prev) =>
        [...prev, ...created].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
      );
      setPage('sheet');
      showToast('Starter routine loaded into Today');
    } else if (action === 'ics') {
      openIcsModal(todayStr(), 'both');
    }
  };

  const openIcsModal = (date: string, target: 'both' | 'calendar' | 'sheet' = 'both') => {
    setIcsModalDate(date);
    setIcsModalTarget(target);
    setIcsModalOpen(true);
  };

  const handleIcsImport = async (events: ParsedIcsEvent[], target: 'both' | 'calendar' | 'sheet') => {
    if (!uid) return;
    if (isDemo) {
      const newSch: ScheduleItem[] =
        target === 'sheet'
          ? []
          : events.map((ev) => ({
              id: makeDocId('dics'),
              ownerId: uid,
              date: ev.date,
              time: ev.time,
              endTime: ev.endTime,
              title: ev.title,
              location: ev.location,
              description: ev.description,
              cat: ev.cat,
              prio: ev.prio,
              source: 'ics',
              icsUid: ev.uid,
              done: false,
            }));
      const newSht: DaySheetItem[] =
        target === 'calendar'
          ? []
          : events.map((ev) => ({
              id: makeDocId('dsics'),
              ownerId: uid,
              date: ev.date,
              time: ev.time,
              task: ev.title,
              cat: ev.cat,
              prio: ev.prio,
              note: ev.location ? `@ ${ev.location}` : 'Imported from .ics',
              done: false,
            }));
      if (newSch.length) setSchedule((p) => [...p, ...newSch].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)));
      if (newSht.length) setDaySheet((p) => [...p, ...newSht].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)));
      showToast(`Imported ${events.length} demo event(s)`);
      return;
    }

    const { addedSchedule, addedSheet } = await batchImportIcsEvents(
      uid,
      events,
      target,
      schedule,
      daySheet
    );
    if (addedSchedule.length) {
      setSchedule((prev) =>
        [...prev, ...addedSchedule].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
      );
    }
    if (addedSheet.length) {
      setDaySheet((prev) =>
        [...prev, ...addedSheet].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
      );
    }
    const summary = [
      addedSchedule.length ? `${addedSchedule.length} Calendar` : '',
      addedSheet.length ? `${addedSheet.length} Day Sheet` : '',
    ]
      .filter(Boolean)
      .join(' & ');
    showToast(summary ? `Imported ${summary} item(s)` : 'All selected events were already added');
  };

  const handleSaveEntry = async (
    entry: Omit<JournalEntry, 'ownerId' | 'rating'>,
    isExisting: boolean
  ) => {
    if (!uid) return;
    if (isDemo) {
      const saved: JournalEntry = {
        ...entry,
        ownerId: uid,
        rating: Math.max(1, Math.min(10, 5 + entry.positiveCount - entry.negativeCount)),
      };
      setEntries((prev) => {
        const idx = prev.findIndex((x) => x.date === saved.date);
        const next = idx >= 0 ? prev.map((x, i) => (i === idx ? saved : x)) : [...prev, saved];
        return next.sort((a, b) => a.date.localeCompare(b.date));
      });
      showToast('Updated in Demo Mode (sign in to save permanently)');
      return;
    }
    const saved = await saveJournalEntry(uid, entry, isExisting);
    setEntries((prev) => {
      const idx = prev.findIndex((x) => x.date === saved.date);
      const next = idx >= 0 ? prev.map((x, i) => (i === idx ? saved : x)) : [...prev, saved];
      return next.sort((a, b) => a.date.localeCompare(b.date));
    });
    if (saved.date === todayStr() && saved.tomorrow && profile) {
      setProfile({ ...profile, tomorrowPriority: saved.tomorrow });
      await updateTomorrowPriority(uid, saved.tomorrow);
    }
    showToast('Journal entry saved');
  };

  const handleDeleteEntry = async (date: string) => {
    if (!uid) return;
    if (!isDemo) await deleteJournalEntry(uid, date);
    setEntries((prev) => prev.filter((x) => x.date !== date));
    showToast('Entry deleted');
  };

  const handleSavePhotos = (date: string, photos: string[]) => {
    if (!uid) return;
    const next = { ...photosMap, [date]: photos };
    if (!photos.length) delete next[date];
    setPhotosMap(next);
    if (!isDemo) {
      void savePhotoVault(uid, next).then((ok) => {
        if (!ok) showToast('Device storage full — try fewer or smaller photos');
      });
    }
  };

  const handleExportJson = () => {
    const slug = prefs.workspaceName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'daymark';
    const payload = JSON.stringify(
      {
        app: prefs.workspaceName,
        exportedAt: new Date().toISOString(),
        profile,
        prefs,
        entries,
        schedule,
        daySheet,
        tomorrowTasks,
        routines,
        icsFeeds,
      },
      null,
      2
    );
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
    a.download = `${slug}-backup-${todayStr()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    showToast('Backup JSON downloaded');
  };

  const handleDeleteAllData = async () => {
    if (isDemo) {
      enterDemoMode();
      showToast('Demo workspace reset');
      return;
    }
    if (!user) return;
    await deleteAllUserData(user.uid);
    await deletePhotoVault(user.uid);
    await signOut(auth);
    showToast('All account data erased');
  };

  const badges = useMemo(() => {
    const tStr = todayStr();
    return {
      calendar: schedule.filter((s) => s.date === tStr && !s.done).length,
      sheet: daySheet.filter((r) => r.date === tStr && !r.done).length,
      tomorrow:
        tomorrowTasks.filter((t) => !t.done).length + getPendingJournalTasks(entries).length,
    };
  }, [schedule, daySheet, tomorrowTasks, entries]);

  const photoCountThisWeek = useMemo(() => {
    const d7 = new Set(lastDays(7));
    return Object.entries(photosMap).reduce(
      (acc, [date, list]) => (d7.has(date) ? acc + list.length : acc),
      0
    );
  }, [photosMap]);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <Mascot mood="steady" className="w-16 h-16 mx-auto" />
          <p className="text-sm text-[var(--muted)]">Loading Daymark...</p>
        </div>
      </div>
    );
  }

  if (!user && !isDemo) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="surface-card rounded-3xl p-8 max-w-md w-full space-y-6 shadow-2xl">
          <div className="flex items-center gap-4">
            <Mascot mood="victory" className="w-16 h-16 shrink-0" />
            <div>
              <h1 className="text-2xl font-extrabold brand-gradient tracking-tight">
                Daymark
              </h1>
              <p className="text-xs text-[var(--muted)] font-mono-data">
                Daily journal, calendar &amp; focus vault
              </p>
            </div>
          </div>

          <p className="text-sm text-[var(--muted)] leading-relaxed">
            Track habits, plan your time-blocked day from <strong className="text-[var(--ink-strong)]">.ics files or live calendar URLs</strong>, review weekly recaps, and keep your data privately synced across devices.
          </p>

          {authError && (
            <div className="rounded-xl px-4 py-3 text-xs bg-rose-500/15 border border-rose-500/40 text-rose-400">
              {authError}
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void handleGoogleSignIn()}
              className="btn-primary w-full py-3 rounded-xl text-sm cursor-pointer disabled:opacity-60"
            >
              {authBusy ? 'Signing in...' : 'Continue with Google'}
            </button>
            <button
              type="button"
              onClick={enterDemoMode}
              className="btn-secondary w-full py-2.5 rounded-xl text-xs cursor-pointer inline-flex items-center justify-center gap-2"
            >
              <Play className="w-3.5 h-3.5 text-[var(--lime)]" />
              Try Demo Mode (no sign-in needed)
            </button>
          </div>

          <div className="flex flex-col items-center gap-2">
            <PWAInstallButton />
            <p className="text-[11px] text-[var(--muted)] text-center">
              Private per-account cloud sync · Photos stay on your device ·{' '}
              <button
                type="button"
                onClick={() => setPrivacyOpen(true)}
                className="text-[var(--blue)] hover:underline cursor-pointer"
              >
                Privacy &amp; Terms
              </button>
            </p>
          </div>
        </div>
        <PrivacyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
        <OfflineIndicator />
      </div>
    );
  }

  const pageTitles: Record<NavPage, [string, string]> = {
    dashboard: [`${prefs.workspaceName} · Overview`, 'Your life, in focus.'],
    journal: ['Daily reflection', 'Make today count.'],
    calendar: ['Time-blocked calendar', 'Schedule your day.'],
    sheet: ['Execution matrix', 'Tick off your day.'],
    tomorrow: ['Tomorrow & prior tasks', 'Plan tomorrow tonight.'],
    analyst: ['Data analyst', 'Ask your data anything.'],
    insights: ['Weekly analytics', 'See the patterns.'],
    gallery: ['Memory lane', 'Your days, remembered.'],
    history: ['Personal archive', 'Every day adds up.'],
  };

  const [eyebrow, title] = pageTitles[page];
  const displayName = profile?.displayName || user?.displayName || 'Explorer';
  const currentTheme = profile?.theme ?? '';

  return (
    <div className="min-h-screen grid grid-cols-1 md:grid-cols-[248px_1fr]">
      {/* Desktop Sidebar */}
      <aside className="surface-sidebar hidden md:flex flex-col sticky top-0 h-screen border-r backdrop-blur-xl px-4 py-5 overflow-y-auto">
        <div className="px-2 pb-5">
          <p className="font-display text-lg font-extrabold brand-gradient leading-tight truncate">
            {prefs.workspaceName}
          </p>
          <p className="font-mono-data text-[10px] text-[var(--muted)] mt-1">
            {isDemo ? 'Interactive demo preview' : 'Cloud-synced workspace'}
          </p>
        </div>

        <nav className="grid gap-1" aria-label="Primary navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = page === id;
            const badge =
              id === 'calendar' ? badges.calendar : id === 'sheet' ? badges.sheet : id === 'tomorrow' ? badges.tomorrow : 0;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setPage(id)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[var(--panel-2)] border border-[var(--blue)]/50 text-[var(--ink-strong)]'
                    : 'border border-transparent text-[var(--muted)] hover:text-[var(--ink-strong)] hover:bg-[var(--panel-2)]/50'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[var(--lime)]' : ''}`} />
                <span>{label}</span>
                {badge > 0 && (
                  <span className="ml-auto font-mono-data text-[11px] text-[var(--red)] font-semibold">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto pt-4 border-t border-[var(--line)] space-y-2.5">
          <div className="grid grid-cols-4 gap-1">
            {(
              [
                ['', 'A', 'Aurora'],
                ['light', 'L', 'Light'],
                ['cyber', 'C', 'Cyber'],
                ['sunset', 'S', 'Sunset'],
              ] as [ThemeMode, string, string][]
            ).map(([val, short, label]) => (
              <button
                key={label}
                type="button"
                title={`${label} theme`}
                onClick={() => void handleTheme(val)}
                className={`py-1.5 rounded-lg text-[10px] font-mono-data border cursor-pointer transition ${
                  currentTheme === val
                    ? 'bg-[var(--lime)] text-[#111526] border-transparent font-bold'
                    : 'bg-[var(--input-bg)] border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink-strong)]'
                }`}
              >
                {short}
              </button>
            ))}
          </div>

          <PWAInstallButton compact />

          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="btn-secondary flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-[11px] cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              Settings
            </button>
            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              title="Keyboard shortcuts (?)"
              aria-label="Keyboard shortcuts"
              className="btn-secondary px-2.5 py-2 rounded-xl text-[11px] cursor-pointer"
            >
              <Keyboard className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="surface-sub rounded-xl p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[var(--lime)] truncate">{displayName}</p>
              <p className="text-[10px] font-mono-data text-[var(--muted)] truncate">
                {isDemo ? 'Demo session' : user?.email}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="btn-secondary p-2 rounded-lg cursor-pointer shrink-0"
              title={isDemo ? 'Exit demo' : 'Sign out'}
              aria-label={isDemo ? 'Exit demo' : 'Sign out'}
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="px-4 sm:px-6 lg:px-10 py-6 pb-24 md:pb-12 max-w-[1400px] w-full mx-auto">
        {isDemo && (
          <div className="mb-4 surface-sub rounded-2xl px-4 py-2.5 border-[var(--lime)]/50 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[var(--ink-strong)]">
              <strong className="text-[var(--lime)] mr-1.5">Demo Mode</strong>
              You&apos;re exploring sample data — changes reset on refresh.
            </span>
            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              className="btn-primary px-3.5 py-1.5 rounded-xl text-xs cursor-pointer whitespace-nowrap"
            >
              Sign in with Google to save
            </button>
          </div>
        )}

        <header className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <p className="font-mono-data text-[11px] text-[var(--lime)] tracking-wider">
              {eyebrow}
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold heading-gradient mt-0.5">
              {title}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openIcsModal(page === 'calendar' ? calDate : page === 'sheet' ? sheetDate : todayStr())}
              className="btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs text-[var(--blue)] cursor-pointer whitespace-nowrap"
            >
              <FileUp className="w-3.5 h-3.5" />
              Import .ics
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="md:hidden btn-secondary p-2 rounded-xl cursor-pointer"
              aria-label="Workspace settings"
            >
              <Settings className="w-4 h-4" />
            </button>
            <span className="hidden sm:inline font-mono-data text-xs text-[var(--muted)]">
              {new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}
            </span>
          </div>
        </header>

        {loadingData ? (
          <div className="space-y-4">
            <div className="h-44 rounded-3xl bg-[var(--panel)] border border-[var(--line)] animate-pulse" />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-28 rounded-2xl bg-[var(--panel)] border border-[var(--line)] animate-pulse" />
              ))}
            </div>
          </div>
        ) : (
          <>
            {page === 'dashboard' && (
              <OverviewView
                entries={entries}
                schedule={schedule}
                photoCountThisWeek={photoCountThisWeek}
                prefs={prefs}
                onNavigate={setPage}
                onEditOrLogDate={(d) => {
                  setJournalDate(d);
                  setPage('journal');
                }}
                onOpenIcsImport={(d) => openIcsModal(d, 'both')}
              />
            )}

            {page === 'journal' && (
              <JournalView
                uid={uid || 'local'}
                date={journalDate}
                entries={entries}
                prefs={prefs}
                draftTasksOverride={draftTasksOverride}
                onClearDraftTasksOverride={() => setDraftTasksOverride(null)}
                photosForDate={photosMap[journalDate] || []}
                onSavePhotos={handleSavePhotos}
                onDateChange={setJournalDate}
                onSaveEntry={handleSaveEntry}
                onToast={showToast}
                isDemo={isDemo}
              />
            )}

            {page === 'calendar' && (
              <CalendarView
                entries={entries}
                schedule={schedule}
                icsFeeds={icsFeeds}
                prefs={prefs}
                selectedDate={calDate}
                onSelectDate={setCalDate}
                onAddSchedule={async (item) => {
                  if (!uid) return;
                  if (isDemo) {
                    const created: ScheduleItem = { ...item, id: makeDocId('dsch'), ownerId: uid };
                    setSchedule((prev) =>
                      [...prev, created].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
                    );
                    showToast('Added in Demo Mode');
                    return;
                  }
                  const created = await addScheduleItem(uid, item);
                  setSchedule((prev) =>
                    [...prev, created].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
                  );
                  showToast('Scheduled in Calendar');
                }}
                onToggleSchedule={async (id, done) => {
                  if (!uid) return;
                  if (!isDemo) await toggleScheduleItem(uid, id, done);
                  setSchedule((prev) => prev.map((s) => (s.id === id ? { ...s, done } : s)));
                }}
                onDeleteSchedule={async (id) => {
                  if (!uid) return;
                  if (!isDemo) await deleteScheduleItem(uid, id);
                  setSchedule((prev) => prev.filter((s) => s.id !== id));
                  showToast('Event deleted');
                }}
                onSendToSheet={async (item) => {
                  if (!uid) return;
                  const exists = daySheet.some(
                    (r) => r.date === item.date && r.time === item.time && r.task === item.title
                  );
                  if (!exists) {
                    const payload = {
                      date: item.date,
                      time: item.time,
                      task: item.title,
                      cat: item.cat,
                      prio: item.prio,
                      note: item.location ? `@ ${item.location}` : 'From Calendar',
                      done: item.done,
                    };
                    const created: DaySheetItem = isDemo
                      ? { ...payload, id: makeDocId('dsht'), ownerId: uid }
                      : await addDaySheetItem(uid, payload);
                    setDaySheet((prev) =>
                      [...prev, created].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
                    );
                  }
                  showToast('Sent to Day Sheet');
                }}
                onOpenSheetForDate={(d) => {
                  setSheetDate(d);
                  setPage('sheet');
                }}
                onOpenIcsImport={(d) => openIcsModal(d, 'both')}
                onSyncAllFeeds={async () => {
                  for (const f of icsFeeds) await syncSingleFeed(f);
                }}
                onToast={showToast}
              />
            )}

            {page === 'sheet' && (
              <DaySheetView
                sheet={daySheet}
                prefs={prefs}
                selectedDate={sheetDate}
                onSelectDate={setSheetDate}
                onAddRow={async (item) => {
                  if (!uid) return;
                  const created: DaySheetItem = isDemo
                    ? { ...item, id: makeDocId('dsht'), ownerId: uid }
                    : await addDaySheetItem(uid, item);
                  setDaySheet((prev) =>
                    [...prev, created].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
                  );
                  showToast('Row added to Day Sheet');
                }}
                onToggleRow={async (id, done) => {
                  if (!uid) return;
                  if (!isDemo) await toggleDaySheetItem(uid, id, done);
                  setDaySheet((prev) => prev.map((r) => (r.id === id ? { ...r, done } : r)));
                }}
                onUpdateNote={async (id, note) => {
                  if (!uid) return;
                  if (!isDemo) await updateDaySheetNote(uid, id, note);
                  setDaySheet((prev) => prev.map((r) => (r.id === id ? { ...r, note } : r)));
                }}
                onDeleteRow={async (id) => {
                  if (!uid) return;
                  if (!isDemo) await deleteDaySheetItem(uid, id);
                  setDaySheet((prev) => prev.filter((r) => r.id !== id));
                }}
                onPullFromCalendar={async () => {
                  if (!uid) return;
                  const calItems = schedule.filter((s) => s.date === sheetDate);
                  if (!calItems.length) {
                    showToast('No calendar tasks on this date');
                    return;
                  }
                  const toAdd = calItems
                    .filter(
                      (c) =>
                        !daySheet.some(
                          (r) => r.date === sheetDate && r.time === c.time && r.task === c.title
                        )
                    )
                    .map((c) => ({
                      date: sheetDate,
                      time: c.time,
                      task: c.title,
                      cat: c.cat,
                      prio: c.prio,
                      note: c.location ? `@ ${c.location}` : 'From Calendar',
                      done: c.done,
                    }));
                  if (!toAdd.length) {
                    showToast('Calendar tasks already in sheet');
                    return;
                  }
                  const created = isDemo
                    ? toAdd.map((x) => ({ ...x, id: makeDocId('dsht'), ownerId: uid }))
                    : await batchAddDaySheetItems(uid, toAdd);
                  setDaySheet((prev) =>
                    [...prev, ...created].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
                  );
                  showToast(`Pulled ${created.length} task(s) from Calendar`);
                }}
                onLoadRoutine={async () => {
                  if (!uid) return;
                  const tpl = routines.length ? routines : DEFAULT_ROUTINE;
                  const toAdd = tpl
                    .filter((t) => !daySheet.some((r) => r.date === sheetDate && r.task === t.task))
                    .map((t) => ({
                      date: sheetDate,
                      time: t.time,
                      task: t.task,
                      cat: t.cat,
                      prio: t.prio,
                      note: t.note,
                      done: false,
                    }));
                  if (!toAdd.length) {
                    showToast('Routine already loaded for this date');
                    return;
                  }
                  const created = isDemo
                    ? toAdd.map((x) => ({ ...x, id: makeDocId('dsht'), ownerId: uid }))
                    : await batchAddDaySheetItems(uid, toAdd);
                  setDaySheet((prev) =>
                    [...prev, ...created].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
                  );
                  showToast(`Loaded ${created.length} routine rows`);
                }}
                onSaveAsRoutine={async () => {
                  if (!uid) return;
                  const rows = daySheet.filter((r) => r.date === sheetDate);
                  if (!rows.length) {
                    showToast('Add rows to the sheet first');
                    return;
                  }
                  const nextItems = rows.map((r) => ({
                    time: r.time,
                    task: r.task,
                    cat: r.cat,
                    prio: r.prio,
                    note: r.note,
                  }));
                  const created = isDemo
                    ? nextItems.map((x) => ({ ...x, id: makeDocId('drtn'), ownerId: uid }))
                    : await replaceRoutines(uid, routines.map((r) => r.id), nextItems);
                  setRoutines(created);
                  showToast('Saved current rows as Daily Routine');
                }}
                onSyncToJournal={() => {
                  const rows = daySheet.filter((r) => r.date === sheetDate);
                  if (!rows.length) {
                    showToast('Nothing on this day sheet yet');
                    return;
                  }
                  setJournalDate(sheetDate);
                  setDraftTasksOverride(rows.map((r) => ({ text: r.task, done: r.done })));
                  setPage('journal');
                  showToast('Synced sheet tasks to Journal — save to confirm');
                }}
                onClearChecked={async () => {
                  if (!uid) return;
                  const ids = daySheet.filter((r) => r.date === sheetDate && r.done).map((r) => r.id);
                  if (!ids.length) return;
                  if (!isDemo) await deleteManyDocs(uid, 'daySheet', ids);
                  setDaySheet((prev) => prev.filter((r) => !ids.includes(r.id)));
                  showToast('Cleared checked rows');
                }}
                onOpenIcsImport={(d) => openIcsModal(d, 'sheet')}
              />
            )}

            {page === 'tomorrow' && (
              <TomorrowView
                entries={entries}
                tomorrowTasks={tomorrowTasks}
                tomorrowPriority={profile?.tomorrowPriority || ''}
                prefs={prefs}
                onSavePriority={async (p) => {
                  if (!uid || !profile) return;
                  setProfile({ ...profile, tomorrowPriority: p });
                  if (!isDemo) {
                    await updateTomorrowPriority(uid, p);
                    const tEntry = entries.find((e) => e.date === todayStr());
                    if (tEntry) {
                      await updateJournalTomorrowNote(uid, todayStr(), p);
                    }
                  }
                  setEntries((prev) =>
                    prev.map((e) => (e.date === todayStr() ? { ...e, tomorrow: p } : e))
                  );
                  showToast("Tomorrow's #1 priority saved");
                }}
                onAddTask={async (task) => {
                  if (!uid) return;
                  const created: TomorrowTask = isDemo
                    ? { ...task, id: makeDocId('dtmr'), ownerId: uid }
                    : await addTomorrowTask(uid, task);
                  setTomorrowTasks((prev) => [...prev, created]);
                  showToast('Task queued for tomorrow');
                }}
                onToggleTask={async (id, done) => {
                  if (!uid) return;
                  if (!isDemo) await toggleTomorrowTask(uid, id, done);
                  setTomorrowTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done } : t)));
                }}
                onDeleteTask={async (id) => {
                  if (!uid) return;
                  if (!isDemo) await deleteTomorrowTask(uid, id);
                  setTomorrowTasks((prev) => prev.filter((t) => t.id !== id));
                }}
                onClearDone={async () => {
                  if (!uid) return;
                  const ids = tomorrowTasks.filter((t) => t.done).map((t) => t.id);
                  if (!isDemo) await deleteManyDocs(uid, 'tomorrowTasks', ids);
                  setTomorrowTasks((prev) => prev.filter((t) => !t.done));
                  showToast('Cleared completed tasks');
                }}
                onPushToJournal={(openTasks) => {
                  if (!openTasks.length) {
                    showToast('No open tasks in tomorrow queue');
                    return;
                  }
                  setJournalDate(todayStr());
                  setDraftTasksOverride(openTasks.map((t) => ({ text: t.text, done: false })));
                  setPage('journal');
                  showToast(`Added ${openTasks.length} task(s) to today's checklist`);
                }}
                onCompletePriorTask={async (date, idx) => {
                  if (!uid) return;
                  const target = entries.find((e) => e.date === date);
                  if (!target) return;
                  const nextItems = target.taskItems.map((t, i) => (i === idx ? { ...t, done: true } : t));
                  const nextCount = Math.max(target.tasks, nextItems.filter((x) => x.done).length);
                  if (!isDemo) await updateJournalTasks(uid, date, nextItems, nextCount);
                  setEntries((prev) =>
                    prev.map((e) => (e.date === date ? { ...e, taskItems: nextItems, tasks: nextCount } : e))
                  );
                  showToast('Completed prior task');
                }}
                onMovePriorToTomorrow={async (date, idx, text) => {
                  if (!uid) return;
                  if (!tomorrowTasks.some((t) => t.text.toLowerCase() === text.toLowerCase())) {
                    const created: TomorrowTask = isDemo
                      ? { id: makeDocId('dtmr'), ownerId: uid, text, cat: 'work', prio: 'high', done: false }
                      : await addTomorrowTask(uid, { text, cat: 'work', prio: 'high', done: false });
                    setTomorrowTasks((prev) => [...prev, created]);
                  }
                  const target = entries.find((e) => e.date === date);
                  if (target) {
                    const nextItems = target.taskItems.map((t, i) => (i === idx ? { ...t, done: true } : t));
                    const nextCount = Math.max(target.tasks, nextItems.filter((x) => x.done).length);
                    if (!isDemo) await updateJournalTasks(uid, date, nextItems, nextCount);
                    setEntries((prev) =>
                      prev.map((e) => (e.date === date ? { ...e, taskItems: nextItems, tasks: nextCount } : e))
                    );
                  }
                  showToast("Moved to Tomorrow's queue");
                }}
              />
            )}

            {page === 'analyst' && (
              <AnalystView
                ctx={{
                  displayName,
                  workspaceName: prefs.workspaceName,
                  currency: prefs.currency,
                  timeFormat: prefs.timeFormat,
                  primaryLabel: prefs.primaryLabel,
                  secondaryLabel: prefs.secondaryLabel,
                  entries,
                  schedule,
                  daySheet,
                  tomorrowTasks,
                  tomorrowPriority: profile?.tomorrowPriority || '',
                }}
              />
            )}

            {page === 'insights' && (
              <InsightsView entries={entries} prefs={prefs} displayName={displayName} />
            )}

            {page === 'gallery' && (
              <GalleryView
                entries={entries}
                photosMap={photosMap}
                onAddPhotoClick={() => setPage('journal')}
              />
            )}

            {page === 'history' && (
              <HistoryView
                entries={entries}
                prefs={prefs}
                onEdit={(d) => {
                  setJournalDate(d);
                  setPage('journal');
                }}
                onDelete={handleDeleteEntry}
                onExportJson={handleExportJson}
              />
            )}
          </>
        )}
      </main>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Mobile navigation"
        className="surface-sidebar md:hidden fixed bottom-0 inset-x-0 z-30 backdrop-blur-lg border-t flex overflow-x-auto px-1 py-1.5 gap-0.5"
      >
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = page === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setPage(id)}
              className={`flex flex-col items-center justify-center gap-0.5 min-w-[62px] py-1.5 px-1 rounded-xl text-[10px] shrink-0 cursor-pointer ${
                active ? 'text-[var(--lime)] bg-[var(--panel-2)]' : 'text-[var(--muted)]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-[58px]">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <IcsImportModal
        open={icsModalOpen}
        defaultDate={icsModalDate}
        defaultTarget={icsModalTarget}
        existingSchedule={schedule}
        existingSheet={daySheet}
        prefs={prefs}
        icsFeeds={icsFeeds}
        onClose={() => setIcsModalOpen(false)}
        onImport={handleIcsImport}
        onSaveFeed={async (name, url, autoSync) => {
          if (!user || isDemo) return;
          const saved = await addIcsFeed(user.uid, { name, url, autoSync, lastSynced: 'Just now' });
          setIcsFeeds((prev) => [...prev, saved]);
          showToast(`Saved live feed "${saved.name}"`);
        }}
        onSyncFeed={async (feed) => {
          await syncSingleFeed(feed);
        }}
        onDeleteFeed={async (id) => {
          if (!user || isDemo) return;
          await deleteIcsFeed(user.uid, id);
          setIcsFeeds((prev) => prev.filter((f) => f.id !== id));
          showToast('Removed live feed');
        }}
        isDemo={isDemo}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        prefs={prefs}
        theme={currentTheme}
        onChangeTheme={(t) => void handleTheme(t)}
        onSavePrefs={handleSavePrefs}
        onExportJson={handleExportJson}
        onOpenPrivacy={() => setPrivacyOpen(true)}
        onDeleteAllData={handleDeleteAllData}
        isDemo={isDemo}
      />

      <OnboardingModal
        open={showOnboarding && !isDemo && Boolean(user)}
        prefs={prefs}
        theme={currentTheme}
        onChangeTheme={(t) => void handleTheme(t)}
        onComplete={handleOnboardingComplete}
      />

      <PrivacyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <OfflineIndicator />

      {/* Toast */}
      {toastMsg && (
        <div
          role="status"
          className="fixed top-5 right-5 z-[80] px-4 py-2.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-[var(--lime)] to-[var(--blue)] text-[#111526] shadow-xl"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
