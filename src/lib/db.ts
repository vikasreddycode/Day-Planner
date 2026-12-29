import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  calcRating,
  clampNum,
  createDefaultPrefs,
  DaySheetItem,
  IcsFeed,
  isSafeDataImage,
  isValidCat,
  isValidCurrency,
  isValidPrio,
  isValidRolePreset,
  isValidTheme,
  JournalEntry,
  LIMITS,
  makeDocId,
  RoutineItem,
  ScheduleItem,
  TaskItem,
  ThemeMode,
  TomorrowTask,
  trimStr,
  UserPreferences,
  UserProfile,
} from './types';
import { isValidDateStr, isValidTimeStr, todayStr } from './dates';
import type { ParsedIcsEvent } from './icsParser';

function cleanTaskItems(items: TaskItem[]): TaskItem[] {
  return items
    .slice(0, LIMITS.maxTaskItems)
    .map((t) => ({ text: trimStr(t.text, 200), done: Boolean(t.done) }))
    .filter((t) => t.text.length > 0);
}

// === USER PROFILE ===
export async function ensureUserProfile(
  uid: string,
  displayNameRaw: string,
  emailRaw: string
): Promise<UserProfile> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const d = snap.data();
      return {
        ownerId: uid,
        displayName: trimStr(d.displayName || displayNameRaw || 'Explorer', LIMITS.displayName),
        email: trimStr(d.email || emailRaw, LIMITS.email),
        theme: isValidTheme(d.theme) ? d.theme : '',
        tomorrowPriority: trimStr(d.tomorrowPriority, LIMITS.tomorrowPriority),
      };
    }
    const profile: UserProfile = {
      ownerId: uid,
      displayName: trimStr(displayNameRaw || emailRaw.split('@')[0] || 'Explorer', LIMITS.displayName),
      email: trimStr(emailRaw || 'user@example.com', LIMITS.email),
      theme: '',
      tomorrowPriority: '',
    };
    await setDoc(ref, {
      ...profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserTheme(uid: string, theme: ThemeMode): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      theme: isValidTheme(theme) ? theme : '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTomorrowPriority(uid: string, priority: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      tomorrowPriority: trimStr(priority, LIMITS.tomorrowPriority),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// === USER PREFERENCES (workspace branding, currency, goals, labels, onboarding) ===
export async function loadUserPreferences(uid: string): Promise<UserPreferences> {
  const path = `users/${uid}/settings/prefs`;
  const ref = doc(db, 'users', uid, 'settings', 'prefs');
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return createDefaultPrefs(uid);
    const d = snap.data();
    const fallback = createDefaultPrefs(uid, isValidRolePreset(d.rolePreset) ? d.rolePreset : 'professional');
    const cl = d.catLabels && typeof d.catLabels === 'object' ? d.catLabels : {};
    return {
      ownerId: uid,
      workspaceName: trimStr(d.workspaceName || fallback.workspaceName, LIMITS.workspaceName) || 'Daymark',
      currency: isValidCurrency(d.currency) ? d.currency : 'INR',
      timeFormat: d.timeFormat === '24h' ? '24h' : '12h',
      weekStart: d.weekStart === 'mon' ? 'mon' : 'sun',
      fontScale: d.fontScale === 'comfortable' || d.fontScale === 'large' ? d.fontScale : 'normal',
      primaryLabel: trimStr(d.primaryLabel || fallback.primaryLabel, LIMITS.labelLen) || 'Job hours',
      secondaryLabel: trimStr(d.secondaryLabel || fallback.secondaryLabel, LIMITS.labelLen) || 'Study hours',
      catLabels: {
        work: trimStr(cl.work || fallback.catLabels.work, LIMITS.catLabelLen) || 'Work',
        study: trimStr(cl.study || fallback.catLabels.study, LIMITS.catLabelLen) || 'Study',
        health: trimStr(cl.health || fallback.catLabels.health, LIMITS.catLabelLen) || 'Health',
        personal: trimStr(cl.personal || fallback.catLabels.personal, LIMITS.catLabelLen) || 'Personal',
      },
      dailyTaskGoal: clampNum(d.dailyTaskGoal ?? fallback.dailyTaskGoal, 1, 100),
      dailyFocusGoal: clampNum(d.dailyFocusGoal ?? fallback.dailyFocusGoal, 0, 24),
      weeklyStudyGoal: clampNum(d.weeklyStudyGoal ?? fallback.weeklyStudyGoal, 0, 100),
      reminderTime: isValidTimeStr(d.reminderTime) ? d.reminderTime : '',
      rolePreset: isValidRolePreset(d.rolePreset) ? d.rolePreset : 'professional',
      onboarded: Boolean(d.onboarded),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserPreferences(
  uid: string,
  prefs: UserPreferences
): Promise<UserPreferences> {
  const path = `users/${uid}/settings/prefs`;
  const ref = doc(db, 'users', uid, 'settings', 'prefs');
  const clean: UserPreferences = {
    ownerId: uid,
    workspaceName: trimStr(prefs.workspaceName, LIMITS.workspaceName) || 'Daymark',
    currency: isValidCurrency(prefs.currency) ? prefs.currency : 'INR',
    timeFormat: prefs.timeFormat === '24h' ? '24h' : '12h',
    weekStart: prefs.weekStart === 'mon' ? 'mon' : 'sun',
    fontScale: prefs.fontScale === 'comfortable' || prefs.fontScale === 'large' ? prefs.fontScale : 'normal',
    primaryLabel: trimStr(prefs.primaryLabel, LIMITS.labelLen) || 'Focus hours',
    secondaryLabel: trimStr(prefs.secondaryLabel, LIMITS.labelLen) || 'Study hours',
    catLabels: {
      work: trimStr(prefs.catLabels.work, LIMITS.catLabelLen) || 'Work',
      study: trimStr(prefs.catLabels.study, LIMITS.catLabelLen) || 'Study',
      health: trimStr(prefs.catLabels.health, LIMITS.catLabelLen) || 'Health',
      personal: trimStr(prefs.catLabels.personal, LIMITS.catLabelLen) || 'Personal',
    },
    dailyTaskGoal: clampNum(prefs.dailyTaskGoal, 1, 100),
    dailyFocusGoal: clampNum(prefs.dailyFocusGoal, 0, 24),
    weeklyStudyGoal: clampNum(prefs.weeklyStudyGoal, 0, 100),
    reminderTime: isValidTimeStr(prefs.reminderTime) ? prefs.reminderTime : '',
    rolePreset: isValidRolePreset(prefs.rolePreset) ? prefs.rolePreset : 'professional',
    onboarded: Boolean(prefs.onboarded),
  };
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        workspaceName: clean.workspaceName,
        currency: clean.currency,
        timeFormat: clean.timeFormat,
        weekStart: clean.weekStart,
        fontScale: clean.fontScale,
        primaryLabel: clean.primaryLabel,
        secondaryLabel: clean.secondaryLabel,
        catLabels: clean.catLabels,
        dailyTaskGoal: clean.dailyTaskGoal,
        dailyFocusGoal: clean.dailyFocusGoal,
        weeklyStudyGoal: clean.weeklyStudyGoal,
        reminderTime: clean.reminderTime,
        rolePreset: clean.rolePreset,
        onboarded: clean.onboarded,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// === BULK INITIAL LOAD (Bounded one-time reads for quota efficiency) ===
export interface UserWorkspaceData {
  prefs: UserPreferences;
  entries: JournalEntry[];
  schedule: ScheduleItem[];
  daySheet: DaySheetItem[];
  tomorrowTasks: TomorrowTask[];
  routines: RoutineItem[];
  icsFeeds: IcsFeed[];
}

export async function loadUserWorkspace(uid: string): Promise<UserWorkspaceData> {
  const loadCol = async (sub: string, maxDocs: number) => {
    const path = `users/${uid}/${sub}`;
    try {
      const q = query(
        collection(db, 'users', uid, sub),
        where('ownerId', '==', uid),
        limit(maxDocs)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, data: d.data() }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  };

  const [prefs, entryDocs, scheduleDocs, sheetDocs, tomorrowDocs, routineDocs, feedDocs] = await Promise.all([
    loadUserPreferences(uid),
    loadCol('entries', 365),
    loadCol('schedule', 400),
    loadCol('daySheet', 500),
    loadCol('tomorrowTasks', 120),
    loadCol('routines', 40),
    loadCol('icsFeeds', 25),
  ]);

  const entries: JournalEntry[] = entryDocs
    .map(({ id, data: d }) => {
      const date = isValidDateStr(d.date) ? d.date : id;
      if (!isValidDateStr(date)) return null;
      return {
        ownerId: uid,
        date,
        positiveCount: clampNum(d.positiveCount, 0, 500),
        negativeCount: clampNum(d.negativeCount, 0, 500),
        positiveNotes: String(d.positiveNotes || ''),
        negativeNotes: String(d.negativeNotes || ''),
        rating: calcRating(d.positiveCount, d.negativeCount),
        tasks: clampNum(d.tasks, 0, 500),
        jobHours: clampNum(d.jobHours, 0, 24),
        studyHours: clampNum(d.studyHours, 0, 24),
        learnedCount: clampNum(d.learnedCount, 0, 500),
        spending: clampNum(d.spending, 0, 1_000_000_000),
        mistakeCount: clampNum(d.mistakeCount, 0, 500),
        taskItems: Array.isArray(d.taskItems) ? cleanTaskItems(d.taskItems) : [],
        learning: String(d.learning || ''),
        mistakes: String(d.mistakes || ''),
        reflection: String(d.reflection || ''),
        tomorrow: String(d.tomorrow || ''),
      };
    })
    .filter((x): x is JournalEntry => x !== null)
    .sort((a, b) => a.date.localeCompare(b.date));

  const schedule: ScheduleItem[] = scheduleDocs
    .map(({ id, data: d }): ScheduleItem => ({
      id,
      ownerId: uid,
      date: isValidDateStr(d.date) ? d.date : todayStr(),
      time: isValidTimeStr(d.time) ? d.time : '09:00',
      endTime: isValidTimeStr(d.endTime) ? d.endTime : '',
      title: String(d.title || ''),
      location: String(d.location || ''),
      description: String(d.description || ''),
      cat: isValidCat(d.cat) ? d.cat : 'work',
      prio: isValidPrio(d.prio) ? d.prio : 'normal',
      source: d.source === 'ics' ? 'ics' : 'manual',
      icsUid: String(d.icsUid || ''),
      done: Boolean(d.done),
    }))
    .filter((x) => x.title.length > 0)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

  const daySheet: DaySheetItem[] = sheetDocs
    .map(({ id, data: d }) => ({
      id,
      ownerId: uid,
      date: isValidDateStr(d.date) ? d.date : todayStr(),
      time: isValidTimeStr(d.time) ? d.time : '09:00',
      task: String(d.task || ''),
      cat: isValidCat(d.cat) ? d.cat : 'work',
      prio: isValidPrio(d.prio) ? d.prio : 'normal',
      note: String(d.note || ''),
      done: Boolean(d.done),
    }))
    .filter((x) => x.task.length > 0)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

  const tomorrowTasks: TomorrowTask[] = tomorrowDocs
    .map(({ id, data: d }) => ({
      id,
      ownerId: uid,
      text: String(d.text || ''),
      cat: isValidCat(d.cat) ? d.cat : 'work',
      prio: isValidPrio(d.prio) ? d.prio : 'normal',
      done: Boolean(d.done),
    }))
    .filter((x) => x.text.length > 0);

  const routines: RoutineItem[] = routineDocs
    .map(({ id, data: d }) => ({
      id,
      ownerId: uid,
      time: isValidTimeStr(d.time) ? d.time : '09:00',
      task: String(d.task || ''),
      cat: isValidCat(d.cat) ? d.cat : 'work',
      prio: isValidPrio(d.prio) ? d.prio : 'normal',
      note: String(d.note || ''),
    }))
    .filter((x) => x.task.length > 0)
    .sort((a, b) => a.time.localeCompare(b.time));

  const icsFeeds: IcsFeed[] = feedDocs
    .map(({ id, data: d }): IcsFeed => ({
      id,
      ownerId: uid,
      name: String(d.name || 'Calendar Feed'),
      url: String(d.url || ''),
      autoSync: Boolean(d.autoSync),
      lastSynced: String(d.lastSynced || ''),
    }))
    .filter((f) => f.url.length > 0);

  return { prefs, entries, schedule, daySheet, tomorrowTasks, routines, icsFeeds };
}

// === JOURNAL ENTRIES ===
export async function saveJournalEntry(
  uid: string,
  entry: Omit<JournalEntry, 'ownerId' | 'rating'>,
  isExisting: boolean
): Promise<JournalEntry> {
  if (!isValidDateStr(entry.date)) throw new Error('Invalid entry date');
  const path = `users/${uid}/entries/${entry.date}`;
  const clean: JournalEntry = {
    ownerId: uid,
    date: entry.date,
    positiveCount: clampNum(entry.positiveCount, 0, 500),
    negativeCount: clampNum(entry.negativeCount, 0, 500),
    positiveNotes: trimStr(entry.positiveNotes, LIMITS.longText),
    negativeNotes: trimStr(entry.negativeNotes, LIMITS.longText),
    rating: calcRating(entry.positiveCount, entry.negativeCount),
    tasks: clampNum(entry.tasks, 0, 500),
    jobHours: clampNum(entry.jobHours, 0, 24),
    studyHours: clampNum(entry.studyHours, 0, 24),
    learnedCount: clampNum(entry.learnedCount, 0, 500),
    spending: clampNum(entry.spending, 0, 1_000_000_000),
    mistakeCount: clampNum(entry.mistakeCount, 0, 500),
    taskItems: cleanTaskItems(entry.taskItems),
    learning: trimStr(entry.learning, LIMITS.longText),
    mistakes: trimStr(entry.mistakes, LIMITS.longText),
    reflection: trimStr(entry.reflection, LIMITS.longText),
    tomorrow: trimStr(entry.tomorrow, LIMITS.tomorrowPriority),
  };

  try {
    const ref = doc(db, 'users', uid, 'entries', clean.date);
    if (isExisting) {
      await updateDoc(ref, {
        positiveCount: clean.positiveCount,
        negativeCount: clean.negativeCount,
        positiveNotes: clean.positiveNotes,
        negativeNotes: clean.negativeNotes,
        rating: clean.rating,
        tasks: clean.tasks,
        jobHours: clean.jobHours,
        studyHours: clean.studyHours,
        learnedCount: clean.learnedCount,
        spending: clean.spending,
        mistakeCount: clean.mistakeCount,
        taskItems: clean.taskItems,
        learning: clean.learning,
        mistakes: clean.mistakes,
        reflection: clean.reflection,
        tomorrow: clean.tomorrow,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return clean;
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function updateJournalTasks(
  uid: string,
  date: string,
  taskItems: TaskItem[],
  tasksCount: number
): Promise<void> {
  const path = `users/${uid}/entries/${date}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'entries', date), {
      taskItems: cleanTaskItems(taskItems),
      tasks: clampNum(tasksCount, 0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateJournalTomorrowNote(
  uid: string,
  date: string,
  tomorrow: string
): Promise<void> {
  const path = `users/${uid}/entries/${date}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'entries', date), {
      tomorrow: trimStr(tomorrow, LIMITS.tomorrowPriority),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteJournalEntry(uid: string, date: string): Promise<void> {
  const path = `users/${uid}/entries/${date}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'entries', date));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// === SCHEDULE ITEMS ===
export async function addScheduleItem(
  uid: string,
  item: Omit<ScheduleItem, 'id' | 'ownerId'>
): Promise<ScheduleItem> {
  const id = makeDocId('sch');
  const path = `users/${uid}/schedule/${id}`;
  const clean: ScheduleItem = {
    id,
    ownerId: uid,
    date: isValidDateStr(item.date) ? item.date : todayStr(),
    time: isValidTimeStr(item.time) ? item.time : '09:00',
    endTime: isValidTimeStr(item.endTime) ? item.endTime : '',
    title: trimStr(item.title, LIMITS.title) || 'Untitled Task',
    location: trimStr(item.location, LIMITS.location),
    description: trimStr(item.description, LIMITS.description),
    cat: isValidCat(item.cat) ? item.cat : 'work',
    prio: isValidPrio(item.prio) ? item.prio : 'normal',
    source: item.source === 'ics' ? 'ics' : 'manual',
    icsUid: trimStr(item.icsUid, LIMITS.icsUid),
    done: Boolean(item.done),
  };
  const { id: _ignore, ...payload } = clean;
  try {
    await setDoc(doc(db, 'users', uid, 'schedule', id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleScheduleItem(uid: string, id: string, done: boolean): Promise<void> {
  const path = `users/${uid}/schedule/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'schedule', id), {
      done,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteScheduleItem(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/schedule/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'schedule', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// === DAY SHEET ITEMS ===
export async function addDaySheetItem(
  uid: string,
  item: Omit<DaySheetItem, 'id' | 'ownerId'>
): Promise<DaySheetItem> {
  const id = makeDocId('sht');
  const path = `users/${uid}/daySheet/${id}`;
  const clean: DaySheetItem = {
    id,
    ownerId: uid,
    date: isValidDateStr(item.date) ? item.date : todayStr(),
    time: isValidTimeStr(item.time) ? item.time : '09:00',
    task: trimStr(item.task, LIMITS.title) || 'Untitled Task',
    cat: isValidCat(item.cat) ? item.cat : 'work',
    prio: isValidPrio(item.prio) ? item.prio : 'normal',
    note: trimStr(item.note, LIMITS.note),
    done: Boolean(item.done),
  };
  const { id: _ignore, ...payload } = clean;
  try {
    await setDoc(doc(db, 'users', uid, 'daySheet', id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleDaySheetItem(uid: string, id: string, done: boolean): Promise<void> {
  const path = `users/${uid}/daySheet/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'daySheet', id), {
      done,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateDaySheetNote(uid: string, id: string, note: string): Promise<void> {
  const path = `users/${uid}/daySheet/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'daySheet', id), {
      note: trimStr(note, LIMITS.note),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDaySheetItem(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/daySheet/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'daySheet', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteManyDocs(uid: string, sub: 'daySheet' | 'tomorrowTasks' | 'routines', ids: string[]): Promise<void> {
  if (!ids.length) return;
  const path = `users/${uid}/${sub}`;
  try {
    const chunkSize = 400;
    for (let i = 0; i < ids.length; i += chunkSize) {
      const batch = writeBatch(db);
      ids.slice(i, i + chunkSize).forEach((id) => batch.delete(doc(db, 'users', uid, sub, id)));
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// === BATCH ICS IMPORT ===
export async function batchImportIcsEvents(
  uid: string,
  events: ParsedIcsEvent[],
  target: 'calendar' | 'sheet' | 'both',
  existingSchedule: ScheduleItem[],
  existingSheet: DaySheetItem[]
): Promise<{ addedSchedule: ScheduleItem[]; addedSheet: DaySheetItem[] }> {
  const addedSchedule: ScheduleItem[] = [];
  const addedSheet: DaySheetItem[] = [];

  const ops: { ref: ReturnType<typeof doc>; data: Record<string, unknown> }[] = [];

  for (const ev of events) {
    const title = trimStr(ev.title, LIMITS.title);
    if (!title) continue;

    if (target === 'calendar' || target === 'both') {
      const isDup = existingSchedule.some(
        (s) =>
          s.date === ev.date &&
          s.time === ev.time &&
          s.title.toLowerCase() === title.toLowerCase()
      );
      if (!isDup) {
        const id = makeDocId('ics');
        const clean: ScheduleItem = {
          id,
          ownerId: uid,
          date: ev.date,
          time: ev.time,
          endTime: isValidTimeStr(ev.endTime) ? ev.endTime : '',
          title,
          location: trimStr(ev.location, LIMITS.location),
          description: trimStr(ev.description, LIMITS.description),
          cat: isValidCat(ev.cat) ? ev.cat : 'work',
          prio: isValidPrio(ev.prio) ? ev.prio : 'normal',
          source: 'ics',
          icsUid: trimStr(ev.uid, LIMITS.icsUid),
          done: false,
        };
        const { id: _ignore, ...payload } = clean;
        ops.push({
          ref: doc(db, 'users', uid, 'schedule', id),
          data: { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
        });
        addedSchedule.push(clean);
      }
    }

    if (target === 'sheet' || target === 'both') {
      const isDup = existingSheet.some(
        (r) =>
          r.date === ev.date &&
          r.time === ev.time &&
          r.task.toLowerCase() === title.toLowerCase()
      );
      if (!isDup) {
        const id = makeDocId('sics');
        const noteParts = [ev.location ? `@ ${ev.location}` : '', 'Imported from .ics'].filter(Boolean);
        const clean: DaySheetItem = {
          id,
          ownerId: uid,
          date: ev.date,
          time: ev.time,
          task: title,
          cat: isValidCat(ev.cat) ? ev.cat : 'work',
          prio: isValidPrio(ev.prio) ? ev.prio : 'normal',
          note: trimStr(noteParts.join(' · '), LIMITS.note),
          done: false,
        };
        const { id: _ignore, ...payload } = clean;
        ops.push({
          ref: doc(db, 'users', uid, 'daySheet', id),
          data: { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
        });
        addedSheet.push(clean);
      }
    }
  }

  try {
    const chunkSize = 350;
    for (let i = 0; i < ops.length; i += chunkSize) {
      const batch = writeBatch(db);
      ops.slice(i, i + chunkSize).forEach((op) => batch.set(op.ref, op.data));
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/schedule`);
  }

  return { addedSchedule, addedSheet };
}

export async function batchAddDaySheetItems(
  uid: string,
  items: Omit<DaySheetItem, 'id' | 'ownerId'>[]
): Promise<DaySheetItem[]> {
  const created: DaySheetItem[] = [];
  if (!items.length) return created;
  try {
    const batch = writeBatch(db);
    items.slice(0, 100).forEach((item) => {
      const id = makeDocId('sht');
      const clean: DaySheetItem = {
        id,
        ownerId: uid,
        date: isValidDateStr(item.date) ? item.date : todayStr(),
        time: isValidTimeStr(item.time) ? item.time : '09:00',
        task: trimStr(item.task, LIMITS.title) || 'Untitled Task',
        cat: isValidCat(item.cat) ? item.cat : 'work',
        prio: isValidPrio(item.prio) ? item.prio : 'normal',
        note: trimStr(item.note, LIMITS.note),
        done: Boolean(item.done),
      };
      const { id: _ignore, ...payload } = clean;
      batch.set(doc(db, 'users', uid, 'daySheet', id), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      created.push(clean);
    });
    await batch.commit();
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/daySheet`);
  }
}

// === TOMORROW TASKS ===
export async function addTomorrowTask(
  uid: string,
  task: Omit<TomorrowTask, 'id' | 'ownerId'>
): Promise<TomorrowTask> {
  const id = makeDocId('tmr');
  const path = `users/${uid}/tomorrowTasks/${id}`;
  const clean: TomorrowTask = {
    id,
    ownerId: uid,
    text: trimStr(task.text, LIMITS.taskText) || 'Untitled Task',
    cat: isValidCat(task.cat) ? task.cat : 'work',
    prio: isValidPrio(task.prio) ? task.prio : 'normal',
    done: Boolean(task.done),
  };
  const { id: _ignore, ...payload } = clean;
  try {
    await setDoc(doc(db, 'users', uid, 'tomorrowTasks', id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleTomorrowTask(uid: string, id: string, done: boolean): Promise<void> {
  const path = `users/${uid}/tomorrowTasks/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tomorrowTasks', id), {
      done,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTomorrowTask(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/tomorrowTasks/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'tomorrowTasks', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// === ROUTINE TEMPLATES ===
export async function replaceRoutines(
  uid: string,
  existingIds: string[],
  items: Omit<RoutineItem, 'id' | 'ownerId'>[]
): Promise<RoutineItem[]> {
  const path = `users/${uid}/routines`;
  const created: RoutineItem[] = [];
  try {
    const batch = writeBatch(db);
    existingIds.forEach((id) => batch.delete(doc(db, 'users', uid, 'routines', id)));
    items.slice(0, 30).forEach((item) => {
      const id = makeDocId('rtn');
      const clean: RoutineItem = {
        id,
        ownerId: uid,
        time: isValidTimeStr(item.time) ? item.time : '09:00',
        task: trimStr(item.task, LIMITS.title) || 'Routine task',
        cat: isValidCat(item.cat) ? item.cat : 'work',
        prio: isValidPrio(item.prio) ? item.prio : 'normal',
        note: trimStr(item.note, LIMITS.note),
      };
      const { id: _ignore, ...payload } = clean;
      batch.set(doc(db, 'users', uid, 'routines', id), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      created.push(clean);
    });
    await batch.commit();
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// === LOCAL PHOTO VAULT (Kept out of Firestore per 1MB / no-blob rule) ===
export function loadLocalPhotos(uid: string): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(`vickydaymark_photos_${uid}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (isValidDateStr(k) && Array.isArray(v)) {
        out[k] = v.filter(isSafeDataImage).slice(0, 12);
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function saveLocalPhotos(uid: string, map: Record<string, string[]>): boolean {
  try {
    localStorage.setItem(`vickydaymark_photos_${uid}`, JSON.stringify(map));
    return true;
  } catch {
    return false;
  }
}

// === LIVE .ICS SUBSCRIPTION FEEDS ===
export async function addIcsFeed(
  uid: string,
  feed: Omit<IcsFeed, 'id' | 'ownerId'>
): Promise<IcsFeed> {
  const id = makeDocId('feed');
  const path = `users/${uid}/icsFeeds/${id}`;
  const cleanUrl = feed.url.trim().replace(/^webcal:\/\//i, 'https://').slice(0, LIMITS.feedUrl);
  const clean: IcsFeed = {
    id,
    ownerId: uid,
    name: trimStr(feed.name, LIMITS.feedName) || 'Calendar Feed',
    url: cleanUrl,
    autoSync: Boolean(feed.autoSync),
    lastSynced: trimStr(feed.lastSynced, 40),
  };
  const { id: _ignore, ...payload } = clean;
  try {
    await setDoc(doc(db, 'users', uid, 'icsFeeds', id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateIcsFeedSync(uid: string, id: string, lastSynced: string): Promise<void> {
  const path = `users/${uid}/icsFeeds/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'icsFeeds', id), {
      lastSynced: trimStr(lastSynced, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteIcsFeed(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/icsFeeds/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'icsFeeds', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// === DELETE ALL USER DATA (PRIVACY & ACCOUNT CONTROL) ===
export async function deleteAllUserData(uid: string): Promise<void> {
  const subs = ['entries', 'schedule', 'daySheet', 'tomorrowTasks', 'routines', 'icsFeeds', 'settings'] as const;
  for (const sub of subs) {
    const path = `users/${uid}/${sub}`;
    try {
      const q = query(collection(db, 'users', uid, sub), where('ownerId', '==', uid), limit(500));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const chunkSize = 400;
        for (let i = 0; i < snap.docs.length; i += chunkSize) {
          const batch = writeBatch(db);
          snap.docs.slice(i, i + chunkSize).forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}
