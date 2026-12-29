import {
  createDefaultPrefs,
  DaySheetItem,
  DEFAULT_ROUTINE,
  JournalEntry,
  RoutineItem,
  ScheduleItem,
  TomorrowTask,
  UserPreferences,
  UserProfile,
} from './types';
import { localDateOffset, todayStr, tomorrowStr } from './dates';

export interface DemoDataset {
  profile: UserProfile;
  prefs: UserPreferences;
  entries: JournalEntry[];
  schedule: ScheduleItem[];
  daySheet: DaySheetItem[];
  tomorrowTasks: TomorrowTask[];
  routines: RoutineItem[];
}

export function buildDemoDataset(): DemoDataset {
  const uid = 'demo-user';
  const prefs: UserPreferences = {
    ...createDefaultPrefs(uid, 'professional'),
    workspaceName: 'Daymark Demo',
    currency: 'USD',
    onboarded: true,
  };
  const profile: UserProfile = {
    ownerId: uid,
    displayName: 'Guest Explorer',
    email: 'demo@daymark.local',
    theme: '',
    tomorrowPriority: 'Finish Q1 roadmap presentation & take a 30-min walk',
  };

  const ratings = [
    { off: -6, pos: 3, neg: 1, tasks: 4, job: 7.5, study: 1, learn: 1, spend: 18, mist: 1, note: 'Steady kickoff to the week', ref: 'Solid focus in the morning.', lrn: 'Keyboard macros for faster editing' },
    { off: -5, pos: 4, neg: 0, tasks: 5, job: 8, study: 1.5, learn: 2, spend: 12, mist: 0, note: 'Zero distractions during deep work', ref: 'Blocking Slack helped hugely.', lrn: 'RFC 5545 recurrence rules' },
    { off: -4, pos: 1, neg: 3, tasks: 2, job: 6, study: 0, learn: 0, spend: 45, mist: 2, note: 'Got pulled into unplanned calls', ref: 'Need better calendar buffers.', lrn: 'Say no to vague meeting invites' },
    { off: -3, pos: 4, neg: 1, tasks: 6, job: 8, study: 2, learn: 2, spend: 14, mist: 0, note: 'Strong recovery after tough day', ref: 'Evening workout restored energy.', lrn: 'IndexedDB offline caching basics' },
    { off: -2, pos: 5, neg: 0, tasks: 6, job: 7, study: 2, learn: 3, spend: 22, mist: 0, note: 'Shipped major milestone early', ref: 'Planning the night before works.', lrn: 'Readable CSS variable themes' },
    { off: -1, pos: 4, neg: 0, tasks: 5, job: 7.5, study: 1.5, learn: 2, spend: 16, mist: 0, note: 'Consistent momentum & great sleep', ref: 'High energy throughout the day.', lrn: 'Weekly review rituals' },
  ];

  const entries: JournalEntry[] = ratings.map((r) => {
    const date = localDateOffset(r.off);
    return {
      ownerId: uid,
      date,
      positiveCount: r.pos,
      negativeCount: r.neg,
      positiveNotes: r.note,
      negativeNotes: r.neg > 1 ? 'Reactive schedule in the afternoon' : '',
      rating: Math.max(1, Math.min(10, 5 + r.pos - r.neg)),
      tasks: r.tasks,
      jobHours: r.job,
      studyHours: r.study,
      learnedCount: r.learn,
      spending: r.spend,
      mistakeCount: r.mist,
      taskItems: [
        { text: 'Morning priority block', done: true },
        { text: 'Evening reading (30 min)', done: r.study > 0 },
        ...(r.off === -1 ? [{ text: 'Review quarterly budget sheet', done: false }] : []),
      ],
      learning: r.lrn,
      mistakes: r.mist > 0 ? 'Skipped midday break and lost sharpness.' : '',
      reflection: r.ref,
      tomorrow: r.off === -1 ? profile.tomorrowPriority : '',
    };
  });

  const t = todayStr();
  const tm = tomorrowStr();
  const schedule: ScheduleItem[] = [
    { id: 'd1', ownerId: uid, date: t, time: '09:00', endTime: '09:30', title: 'Morning Standup', location: 'Video Call', description: 'Share daily goals and blockers', cat: 'work', prio: 'high', source: 'ics', icsUid: 'demo-1', done: true },
    { id: 'd2', ownerId: uid, date: t, time: '10:00', endTime: '12:00', title: 'Deep Work: Priority Milestone', location: 'Quiet Desk', description: 'Notifications silenced', cat: 'work', prio: 'high', source: 'manual', icsUid: '', done: false },
    { id: 'd3', ownerId: uid, date: t, time: '17:30', endTime: '18:30', title: 'Skill Study Session', location: 'Home Office', description: 'Structured learning block', cat: 'study', prio: 'high', source: 'manual', icsUid: '', done: false },
    { id: 'd4', ownerId: uid, date: t, time: '19:30', endTime: '20:30', title: 'Evening Run & Mobility', location: 'City Park', description: '5K easy pace', cat: 'health', prio: 'normal', source: 'ics', icsUid: 'demo-4', done: false },
    { id: 'd5', ownerId: uid, date: tm, time: '09:30', endTime: '10:30', title: 'Roadmap Presentation Dry Run', location: 'Room B', description: 'Tighten key slides', cat: 'work', prio: 'high', source: 'ics', icsUid: 'demo-5', done: false },
  ];

  const daySheet: DaySheetItem[] = [
    { id: 'ds1', ownerId: uid, date: t, time: '07:30', task: 'Hydrate & morning reset', cat: 'health', prio: 'normal', note: 'No phone first 20 min', done: true },
    { id: 'ds2', ownerId: uid, date: t, time: '09:00', task: 'Morning Standup', cat: 'work', prio: 'high', note: 'From Calendar', done: true },
    { id: 'ds3', ownerId: uid, date: t, time: '10:00', task: 'Deep Work: Priority Milestone', cat: 'work', prio: 'high', note: '2-hour focus sprint', done: false },
    { id: 'ds4', ownerId: uid, date: t, time: '17:30', task: 'Skill Study Session', cat: 'study', prio: 'high', note: 'Log key takeaway', done: false },
    { id: 'ds5', ownerId: uid, date: t, time: '21:15', task: 'Complete nightly journal check-in', cat: 'personal', prio: 'normal', note: 'Rate day honestly', done: false },
  ];

  const tomorrowTasks: TomorrowTask[] = [
    { id: 'tt1', ownerId: uid, text: 'Finish Q1 roadmap presentation', cat: 'work', prio: 'high', done: false },
    { id: 'tt2', ownerId: uid, text: '30-minute evening walk', cat: 'health', prio: 'normal', done: false },
  ];

  const routines: RoutineItem[] = DEFAULT_ROUTINE.map((r, idx) => ({
    ...r,
    id: `rt_${idx}`,
    ownerId: uid,
  }));

  return { profile, prefs, entries, schedule, daySheet, tomorrowTasks, routines };
}
