export type ThemeMode = '' | 'cyber' | 'sunset' | 'light';
export type Category = 'work' | 'study' | 'health' | 'personal';
export type Priority = 'high' | 'normal';
export type ScheduleSource = 'manual' | 'ics';
export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | 'JPY' | 'SGD';
export type TimeFormat = '12h' | '24h';
export type WeekStart = 'sun' | 'mon';
export type FontScale = 'normal' | 'comfortable' | 'large';
export type RolePreset = 'professional' | 'student' | 'freelancer' | 'fitness' | 'creator';

export type NavPage =
  | 'dashboard'
  | 'journal'
  | 'calendar'
  | 'sheet'
  | 'tomorrow'
  | 'analyst'
  | 'insights'
  | 'gallery'
  | 'history';

export interface TaskItem {
  text: string;
  done: boolean;
}

export interface CatLabels {
  work: string;
  study: string;
  health: string;
  personal: string;
}

export interface UserProfile {
  ownerId: string;
  displayName: string;
  email: string;
  theme: ThemeMode;
  tomorrowPriority: string;
}

export interface UserPreferences {
  ownerId: string;
  workspaceName: string;
  currency: CurrencyCode;
  timeFormat: TimeFormat;
  weekStart: WeekStart;
  fontScale: FontScale;
  primaryLabel: string;
  secondaryLabel: string;
  catLabels: CatLabels;
  dailyTaskGoal: number;
  dailyFocusGoal: number;
  weeklyStudyGoal: number;
  reminderTime: string;
  rolePreset: RolePreset;
  onboarded: boolean;
}

export interface IcsFeed {
  id: string;
  ownerId: string;
  name: string;
  url: string;
  autoSync: boolean;
  lastSynced: string;
}

export interface JournalEntry {
  ownerId: string;
  date: string;
  positiveCount: number;
  negativeCount: number;
  positiveNotes: string;
  negativeNotes: string;
  rating: number;
  tasks: number;
  jobHours: number;
  studyHours: number;
  learnedCount: number;
  spending: number;
  mistakeCount: number;
  taskItems: TaskItem[];
  learning: string;
  mistakes: string;
  reflection: string;
  tomorrow: string;
}

export interface ScheduleItem {
  id: string;
  ownerId: string;
  date: string;
  time: string;
  endTime: string;
  title: string;
  location: string;
  description: string;
  cat: Category;
  prio: Priority;
  source: ScheduleSource;
  icsUid: string;
  done: boolean;
}

export interface DaySheetItem {
  id: string;
  ownerId: string;
  date: string;
  time: string;
  task: string;
  cat: Category;
  prio: Priority;
  note: string;
  done: boolean;
}

export interface TomorrowTask {
  id: string;
  ownerId: string;
  text: string;
  cat: Category;
  prio: Priority;
  done: boolean;
}

export interface RoutineItem {
  id: string;
  ownerId: string;
  time: string;
  task: string;
  cat: Category;
  prio: Priority;
  note: string;
}

export const CURRENCIES: { code: CurrencyCode; symbol: string; label: string }[] = [
  { code: 'INR', symbol: '₹', label: 'INR (₹)' },
  { code: 'USD', symbol: '$', label: 'USD ($)' },
  { code: 'EUR', symbol: '€', label: 'EUR (€)' },
  { code: 'GBP', symbol: '£', label: 'GBP (£)' },
  { code: 'CAD', symbol: 'CA$', label: 'CAD (CA$)' },
  { code: 'AUD', symbol: 'A$', label: 'AUD (A$)' },
  { code: 'JPY', symbol: '¥', label: 'JPY (¥)' },
  { code: 'SGD', symbol: 'S$', label: 'SGD (S$)' },
];

export const LIMITS = {
  id: 128,
  displayName: 100,
  email: 160,
  workspaceName: 60,
  tomorrowPriority: 300,
  title: 200,
  taskText: 220,
  location: 200,
  description: 1000,
  note: 220,
  longText: 4000,
  icsUid: 200,
  labelLen: 32,
  catLabelLen: 24,
  feedName: 80,
  feedUrl: 2000,
  maxTaskItems: 80,
} as const;

export const ROLE_PRESETS: Record<
  RolePreset,
  {
    name: string;
    description: string;
    primaryLabel: string;
    secondaryLabel: string;
    catLabels: CatLabels;
    dailyTaskGoal: number;
    dailyFocusGoal: number;
    weeklyStudyGoal: number;
    routine: Omit<RoutineItem, 'id' | 'ownerId'>[];
  }
> = {
  professional: {
    name: 'Professional',
    description: 'Deep work, meetings, upskilling & daily review',
    primaryLabel: 'Job hours',
    secondaryLabel: 'Study hours',
    catLabels: { work: 'Work', study: 'Study', health: 'Health', personal: 'Personal' },
    dailyTaskGoal: 5,
    dailyFocusGoal: 8,
    weeklyStudyGoal: 8,
    routine: [
      { time: '07:30', task: 'Morning reset & hydrate', cat: 'health', prio: 'normal', note: 'No phone first 20 mins' },
      { time: '09:30', task: 'Deep Work Block #1 (Top Priority)', cat: 'work', prio: 'high', note: '90 min distraction-free' },
      { time: '19:00', task: 'Focused Study / Skill Upgrade', cat: 'study', prio: 'high', note: 'Outside regular job' },
      { time: '21:30', task: 'Close Day & Plan Tomorrow', cat: 'personal', prio: 'normal', note: 'Log honest rating' },
    ],
  },
  student: {
    name: 'Student',
    description: 'Classes, exam prep, revision & campus balance',
    primaryLabel: 'Class hours',
    secondaryLabel: 'Self-study',
    catLabels: { work: 'Classes', study: 'Revision', health: 'Fitness', personal: 'Campus' },
    dailyTaskGoal: 4,
    dailyFocusGoal: 5,
    weeklyStudyGoal: 18,
    routine: [
      { time: '08:00', task: 'Review today’s lecture notes', cat: 'study', prio: 'high', note: '15 min preview' },
      { time: '10:00', task: 'Core lectures / lab block', cat: 'work', prio: 'high', note: 'Active note-taking' },
      { time: '16:30', task: 'Practice problems & revision', cat: 'study', prio: 'high', note: 'Pomodoro 50/10' },
      { time: '19:00', task: 'Exercise or evening walk', cat: 'health', prio: 'normal', note: 'Recharge mind' },
    ],
  },
  freelancer: {
    name: 'Freelancer',
    description: 'Client delivery, business growth & finance clarity',
    primaryLabel: 'Client hours',
    secondaryLabel: 'Growth hours',
    catLabels: { work: 'Clients', study: 'Learning', health: 'Wellness', personal: 'Admin' },
    dailyTaskGoal: 4,
    dailyFocusGoal: 6,
    weeklyStudyGoal: 6,
    routine: [
      { time: '08:30', task: 'Inbox triage & priority lock', cat: 'personal', prio: 'normal', note: 'Max 20 mins' },
      { time: '09:00', task: 'Client delivery deep block', cat: 'work', prio: 'high', note: 'Billable milestone work' },
      { time: '14:00', task: 'Portfolio / outreach / skill building', cat: 'study', prio: 'high', note: 'Pipeline health' },
      { time: '17:30', task: 'Log hours, expenses & wrap up', cat: 'personal', prio: 'normal', note: 'Track invoices' },
    ],
  },
  fitness: {
    name: 'Fitness & Life',
    description: 'Training, recovery, habits & personal goals',
    primaryLabel: 'Active hours',
    secondaryLabel: 'Recovery & mind',
    catLabels: { work: 'Focus', study: 'Mindset', health: 'Training', personal: 'Life' },
    dailyTaskGoal: 5,
    dailyFocusGoal: 2,
    weeklyStudyGoal: 5,
    routine: [
      { time: '06:30', task: 'Hydrate & morning mobility', cat: 'health', prio: 'normal', note: '15 min stretch' },
      { time: '07:00', task: 'Primary training session', cat: 'health', prio: 'high', note: 'Log sets & energy' },
      { time: '13:00', task: 'High-protein meal & walk', cat: 'health', prio: 'normal', note: 'Midday reset' },
      { time: '21:00', task: 'Reading & sleep prep', cat: 'study', prio: 'normal', note: 'Screens off by 10 PM' },
    ],
  },
  creator: {
    name: 'Creator',
    description: 'Production sprints, research, audience & balance',
    primaryLabel: 'Create hours',
    secondaryLabel: 'Research hours',
    catLabels: { work: 'Create', study: 'Research', health: 'Energy', personal: 'Publish' },
    dailyTaskGoal: 4,
    dailyFocusGoal: 5,
    weeklyStudyGoal: 8,
    routine: [
      { time: '09:00', task: 'Script / design / build sprint', cat: 'work', prio: 'high', note: 'Zero distractions' },
      { time: '13:30', task: 'Research & idea capture', cat: 'study', prio: 'normal', note: 'Save 3 strong ideas' },
      { time: '16:00', task: 'Edit, publish & community reply', cat: 'personal', prio: 'high', note: 'Ship daily progress' },
      { time: '19:00', task: 'Disconnect & recharge walk', cat: 'health', prio: 'normal', note: 'Protect creative energy' },
    ],
  },
};

export const DEFAULT_ROUTINE = ROLE_PRESETS.professional.routine;

export function createDefaultPrefs(ownerId: string, preset: RolePreset = 'professional'): UserPreferences {
  const p = ROLE_PRESETS[preset];
  return {
    ownerId,
    workspaceName: 'Daymark',
    currency: 'INR',
    timeFormat: '12h',
    weekStart: 'sun',
    fontScale: 'normal',
    primaryLabel: p.primaryLabel,
    secondaryLabel: p.secondaryLabel,
    catLabels: { ...p.catLabels },
    dailyTaskGoal: p.dailyTaskGoal,
    dailyFocusGoal: p.dailyFocusGoal,
    weeklyStudyGoal: p.weeklyStudyGoal,
    reminderTime: '',
    rolePreset: preset,
    onboarded: false,
  };
}

export function calcRating(pos: number, neg: number): number {
  return Math.max(1, Math.min(10, 5 + (Number(pos) || 0) - (Number(neg) || 0)));
}

export function clampNum(v: unknown, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

export function trimStr(v: unknown, max: number): string {
  return String(v ?? '').trim().slice(0, max);
}

export function makeDocId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 9);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, LIMITS.id);
}

export function isValidCat(c: unknown): c is Category {
  return c === 'work' || c === 'study' || c === 'health' || c === 'personal';
}

export function isValidPrio(p: unknown): p is Priority {
  return p === 'high' || p === 'normal';
}

export function isValidTheme(t: unknown): t is ThemeMode {
  return t === '' || t === 'cyber' || t === 'sunset' || t === 'light';
}

export function isValidCurrency(c: unknown): c is CurrencyCode {
  return ['INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY', 'SGD'].includes(String(c));
}

export function isValidRolePreset(r: unknown): r is RolePreset {
  return ['professional', 'student', 'freelancer', 'fitness', 'creator'].includes(String(r));
}

export function isSafeDataImage(u: unknown): boolean {
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(String(u ?? ''));
}
