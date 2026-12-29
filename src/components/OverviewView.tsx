import { useState } from 'react';
import { CalendarPlus, ArrowRight, FileUp } from 'lucide-react';
import { Mascot, MascotMood } from './Mascot';
import { JournalEntry, NavPage, ScheduleItem, UserPreferences } from '../lib/types';
import { fmtDate, fmtShortDay, lastDays, money, todayStr, yesterdayStr } from '../lib/dates';
import { calcStreaks } from '../lib/analyst';

interface Props {
  entries: JournalEntry[];
  schedule: ScheduleItem[];
  photoCountThisWeek: number;
  prefs: UserPreferences;
  onNavigate: (page: NavPage) => void;
  onEditOrLogDate: (date: string) => void;
  onOpenIcsImport: (date: string) => void;
}

const sum = (arr: JournalEntry[], k: keyof JournalEntry) =>
  arr.reduce((acc, item) => acc + (Number(item[k]) || 0), 0);

export function RatingTrendSvg({ entries }: { entries: JournalEntry[] }) {
  const ds = lastDays(7);
  const vals = ds.map((d) => {
    const e = entries.find((x) => x.date === d);
    return e ? e.rating : null;
  });
  const W = 640, H = 175, L = 28, R = 14, T = 16, B = 28;
  const iW = W - L - R, iH = H - T - B;
  const y = (v: number) => T + ((10 - v) / 9) * iH;
  const x = (i: number) => L + (i * iW) / 6;
  const pts = vals
    .map((v, i) => (v === null ? null : `${x(i)},${y(v)}`))
    .filter((p): p is string => Boolean(p))
    .join(' ');
  const gradId = 'ratingGradVdm';

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-full overflow-visible">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--pink)" />
          <stop offset="50%" stopColor="var(--blue)" />
          <stop offset="100%" stopColor="var(--lime)" />
        </linearGradient>
      </defs>
      {[1, 3, 5, 7, 10].map((v) => (
        <g key={v}>
          <line x1={L} y1={y(v)} x2={W - R} y2={y(v)} stroke="var(--line)" strokeDasharray="3 5" />
          <text x="4" y={y(v) + 3} fill="var(--muted)" fontSize="9" fontFamily="DM Mono, monospace">
            {v}
          </text>
        </g>
      ))}
      {vals.filter((v) => v !== null).length > 1 && (
        <polyline
          points={pts}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {vals.map((v, i) =>
        v === null ? null : (
          <g key={ds[i]}>
            <circle
              cx={x(i)}
              cy={y(v)}
              r="5.5"
              fill={v >= 8 ? 'var(--lime)' : v <= 4 ? 'var(--red)' : 'var(--blue)'}
              stroke="var(--panel)"
              strokeWidth="2"
            />
            <text
              x={x(i)}
              y={y(v) - 10}
              fill="var(--ink-strong)"
              fontSize="10"
              textAnchor="middle"
              fontFamily="DM Mono, monospace"
            >
              {v}
            </text>
          </g>
        )
      )}
      {ds.map((d, i) => (
        <text
          key={d}
          x={x(i)}
          y={H - 7}
          fill="var(--muted)"
          fontSize="9"
          textAnchor="middle"
          fontFamily="DM Mono, monospace"
        >
          {fmtShortDay(d)}
        </text>
      ))}
    </svg>
  );
}

export function OverviewView({
  entries,
  schedule,
  photoCountThisWeek,
  prefs,
  onNavigate,
  onEditOrLogDate,
  onOpenIcsImport,
}: Props) {
  const [vMode, setVMode] = useState<'auto' | 'win' | 'critic'>('auto');
  const days = lastDays(7);
  const weekEntries = days
    .map((d) => entries.find((e) => e.date === d))
    .filter((e): e is JournalEntry => Boolean(e));

  const tasks = sum(weekEntries, 'tasks');
  const study = sum(weekEntries, 'studyHours');
  const job = sum(weekEntries, 'jobHours');
  const learn = sum(weekEntries, 'learnedCount');
  const spend = sum(weekEntries, 'spending');
  const mistakes = sum(weekEntries, 'mistakeCount');

  const yDate = yesterdayStr();
  const tDate = todayStr();
  const yEntry = entries.find((e) => e.date === yDate);
  const tEntry = entries.find((e) => e.date === tDate);
  const todayScheduleCount = schedule.filter((s) => s.date === tDate && !s.done).length;
  const { logStreak, winStreak } = calcStreaks(entries);

  let state: 'live' | 'win' | 'critic' = 'live';
  let r = 5, pos = 0, neg = 0, yTasks = 0, yStudy = 0, yMist = 0;

  if (vMode === 'win') {
    state = 'win'; r = 9; pos = 5; neg = 0; yTasks = 6; yStudy = 2.5; yMist = 0;
  } else if (vMode === 'critic') {
    state = 'critic'; r = 2; pos = 0; neg = 4; yTasks = 1; yStudy = 0; yMist = 3;
  } else if (yEntry) {
    r = yEntry.rating; pos = yEntry.positiveCount; neg = yEntry.negativeCount;
    yTasks = yEntry.tasks; yStudy = yEntry.studyHours; yMist = yEntry.mistakeCount;
    state = r <= 4 || neg > pos ? 'critic' : 'win';
  } else if (tEntry) {
    r = tEntry.rating; pos = tEntry.positiveCount; neg = tEntry.negativeCount;
    yTasks = tEntry.tasks; yStudy = tEntry.studyHours; yMist = tEntry.mistakeCount;
  }

  const heroClass =
    state === 'win'
      ? 'bg-gradient-to-br from-[#115e4b] via-[#1d3d78] to-[#4c1f7a] border-[#74f7b7]/70'
      : state === 'critic'
        ? 'bg-gradient-to-br from-[#631838] via-[#4e1f5e] to-[#221c4a] border-[#ff7aa8]/70'
        : 'bg-gradient-to-br from-[#382375] via-[#18487a] to-[#12636b] border-[#6ee2ff]/70';

  const heroMood: MascotMood =
    state === 'win' ? 'victory' : state === 'critic' ? 'critic' : 'steady';

  const maxTasks = Math.max(
    1,
    ...days.map((d) => entries.find((x) => x.date === d)?.tasks || 0)
  );
  const avgRating = weekEntries.length
    ? weekEntries.reduce((acc, e) => acc + e.rating, 0) / weekEntries.length
    : 0;
  const score = weekEntries.length ? Math.round(avgRating * 10) : 0;

  const perfMood: MascotMood = !weekEntries.length
    ? 'steady'
    : score < 45
      ? 'tired'
      : score < 75
        ? 'study'
        : 'victory';

  const recent = [...entries].reverse().slice(0, 3);

  const taskPct = Math.min(100, Math.round(((tEntry?.tasks || 0) / Math.max(1, prefs.dailyTaskGoal)) * 100));
  const focusPct = prefs.dailyFocusGoal > 0 ? Math.min(100, Math.round(((tEntry?.jobHours || 0) / prefs.dailyFocusGoal) * 100)) : 0;
  const weeklyStudyPct = prefs.weeklyStudyGoal > 0 ? Math.min(100, Math.round((study / prefs.weeklyStudyGoal) * 100)) : 0;

  return (
    <div className="space-y-5 animate-page">
      {/* Yesterday's Focus Strip */}
      {yEntry?.tomorrow && (
        <div className="surface-sub flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3.5 border-[var(--blue)]/50">
          <div className="text-sm">
            <span className="font-mono-data text-[11px] font-semibold text-[var(--lime)] mr-2.5">
              Today&apos;s #1 priority
            </span>
            <span className="text-[var(--ink-strong)] font-medium">{yEntry.tomorrow}</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('sheet')}
            className="btn-primary px-3.5 py-1.5 rounded-xl text-xs whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5"
          >
            Open Day Sheet <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Verdict Hero (always dark jewel gradient with crisp white text) */}
      <div className={`hero-banner rounded-3xl p-6 border ${heroClass} grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-6 items-center`}>
        <div className="h-44 lg:h-full rounded-2xl bg-[#0e0c24]/60 border border-white/20 flex flex-col items-center justify-center p-4">
          <Mascot mood={heroMood} className="w-28 h-28" />
          <span className="font-mono-data text-[11px] text-white/90 mt-1">
            {state === 'win'
              ? 'Victory momentum'
              : state === 'critic'
                ? 'Reset & bounce back'
                : 'Live scoreboard'}
          </span>
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono-data text-xs text-white/90">
              {state === 'win'
                ? `Yesterday (${fmtDate(yDate)}) · Win`
                : state === 'critic'
                  ? `Yesterday (${fmtDate(yDate)}) · Tough Day`
                  : tEntry
                    ? `Live Today · Score ${r}/10`
                    : `Live Scoreboard · ${fmtDate(tDate)}`}
            </span>
            <div className="inline-flex bg-[#0f0e27]/80 p-1 rounded-xl border border-white/15 gap-0.5">
              {(['auto', 'win', 'critic'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setVMode(m)}
                  className={`px-3 py-1 rounded-lg text-[11px] font-mono-data cursor-pointer transition whitespace-nowrap ${
                    vMode === m ? 'bg-[#c4ff6d] text-[#111526] font-semibold' : 'text-[#c7c4e8] hover:text-white'
                  }`}
                >
                  {m === 'auto' ? 'Live' : m === 'win' ? 'Win' : 'Loss'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-2xl lg:text-[28px] font-bold hero-ink leading-tight [text-wrap:balance]">
              {state === 'win'
                ? r >= 8
                  ? 'Strong champion day — keep that momentum going.'
                  : 'Solid win yesterday. Build on it today.'
                : state === 'critic'
                  ? 'Yesterday was rough. Own it and win today.'
                  : tEntry
                    ? 'Today is underway. Keep stacking honest wins.'
                    : 'Ready to make today count? Start your log or import your schedule.'}
            </h2>
            <p className="text-sm hero-sub mt-2 leading-relaxed">
              {state === 'win'
                ? vMode === 'win' && !yEntry
                  ? 'Preview: Days rated 6+ celebrate your streak and momentum.'
                  : `Closed ${fmtDate(yDate)} at ${r}/10 with ${pos} positive wins and ${yTasks} tasks completed.`
                : state === 'critic'
                  ? vMode === 'critic' && !yEntry
                    ? 'Preview: Low days surface clearly so you spot patterns and reset fast.'
                    : `Rated ${r}/10 (${neg} setbacks vs ${pos} wins, ${yMist} mistakes). Focus on one clean fix today.`
                  : tEntry
                    ? `Current score ${r}/10 with ${yTasks} tasks, ${yStudy}h ${prefs.secondaryLabel.toLowerCase()}, and ${todayScheduleCount} open schedule items.`
                    : `Log ${fmtDate(yDate)} or import today's calendar from an .ics file or live URL.`}
            </p>
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono-data text-white/90">
            <span>Rating {r}/10</span>
            <span aria-hidden="true">·</span>
            <span>+{pos} wins</span>
            <span aria-hidden="true">·</span>
            <span>{winStreak}d win streak</span>
            <span aria-hidden="true">·</span>
            <span>{logStreak}d log streak</span>
            <span aria-hidden="true">·</span>
            <span>{todayScheduleCount} open today</span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('journal')}
              className={`${state === 'critic' ? 'btn-warn' : 'bg-[#c4ff6d] text-[#111526] font-extrabold'} px-4 py-2.5 rounded-xl text-xs cursor-pointer whitespace-nowrap`}
            >
              {tEntry ? 'Update today' : 'Log today'}
            </button>
            <button
              type="button"
              onClick={() => onEditOrLogDate(yDate)}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-white/15 border border-white/30 text-white hover:bg-white/25 cursor-pointer whitespace-nowrap"
            >
              {yEntry ? 'Edit yesterday' : 'Log yesterday'}
            </button>
            <button
              type="button"
              onClick={() => onOpenIcsImport(tDate)}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-black/25 border border-[#6ee2ff]/60 text-[#6ee2ff] hover:border-[#6ee2ff] cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileUp className="w-3.5 h-3.5" />
              Import .ics
            </button>
          </div>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Tasks completed · week', value: String(tasks), foot: `Daily goal: ${prefs.dailyTaskGoal}`, accent: 'var(--lime)' },
          { label: `${prefs.secondaryLabel} · week`, value: `${study}h`, foot: `Weekly target: ${prefs.weeklyStudyGoal}h`, accent: 'var(--purple)' },
          { label: `${prefs.primaryLabel} · week`, value: `${job}h`, foot: `Daily target: ${prefs.dailyFocusGoal}h`, accent: 'var(--blue)' },
          { label: 'New learnings · week', value: String(learn), foot: 'Curiosity compounds', accent: 'var(--pink)' },
        ].map((k) => (
          <div key={k.label} className="surface-card rounded-2xl p-5 border-t-2" style={{ borderTopColor: k.accent }}>
            <p className="text-xs text-[var(--muted)] font-medium">{k.label}</p>
            <p className="font-display font-mono-data text-3xl font-extrabold text-[var(--ink-strong)] my-2">{k.value}</p>
            <p className="text-[11px] font-semibold" style={{ color: k.accent }}>{k.foot}</p>
          </div>
        ))}
      </div>

      {/* Target Progress Strip */}
      <div className="surface-card rounded-2xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            label: `Today's tasks`,
            meta: `${tEntry?.tasks || 0} / ${prefs.dailyTaskGoal}`,
            pct: taskPct,
            grad: 'from-[var(--lime)] to-[var(--blue)]',
          },
          {
            label: `Today's ${prefs.primaryLabel.toLowerCase()}`,
            meta: `${tEntry?.jobHours || 0}h / ${prefs.dailyFocusGoal}h`,
            pct: focusPct,
            grad: 'from-[var(--blue)] to-[var(--purple)]',
          },
          {
            label: `Weekly ${prefs.secondaryLabel.toLowerCase()}`,
            meta: `${study}h / ${prefs.weeklyStudyGoal}h`,
            pct: weeklyStudyPct,
            grad: 'from-[var(--pink)] to-[var(--purple)]',
          },
        ].map((g) => (
          <div key={g.label} className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--ink-strong)]">{g.label}</span>
              <span className="font-mono-data text-[var(--muted)]">{g.meta}</span>
            </div>
            <div className="h-2.5 rounded-full bg-[var(--panel-2)] overflow-hidden">
              <div className={`h-full rounded-full bg-gradient-to-r ${g.grad} transition-all duration-300`} style={{ width: `${g.pct}%` }} />
            </div>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_0.75fr] gap-4">
        <div className="surface-card rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-base font-bold text-[var(--ink-strong)]">Weekly activity</h3>
            <span className="text-xs text-[var(--muted)]">Tasks · last 7 days</span>
          </div>
          <div className="h-40 flex items-end gap-3 pt-4">
            {days.map((d, idx) => {
              const v = entries.find((x) => x.date === d)?.tasks || 0;
              const pct = Math.max(4, Math.round((v / maxTasks) * 100));
              const isToday = d === tDate;
              return (
                <div key={d} className="flex-1 flex flex-col items-center justify-end h-full gap-1.5">
                  <span className="font-mono-data text-[10px] text-[var(--ink-strong)] h-3.5">{v || ''}</span>
                  <div
                    style={{ height: `${pct}%` }}
                    className={`w-full max-w-[30px] rounded-t-lg rounded-b-sm transition-all ${
                      isToday
                        ? 'bg-gradient-to-b from-[var(--lime)] to-[var(--blue)]'
                        : idx % 2 === 1
                          ? 'bg-gradient-to-b from-[var(--pink)] to-[var(--purple)]'
                          : 'bg-gradient-to-b from-[var(--blue)] to-[var(--purple)]'
                    }`}
                  />
                  <span className="font-mono-data text-[10px] text-[var(--muted)]">{fmtShortDay(d)}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="surface-card rounded-2xl p-5 flex flex-col items-center justify-between text-center">
          <div className="w-full flex items-center justify-between mb-2">
            <h3 className="text-base font-bold text-[var(--ink-strong)]">Weekly score</h3>
            <span className="text-xs text-[var(--muted)]">Consistency</span>
          </div>
          <div
            className="w-28 h-28 rounded-full grid place-items-center relative my-1"
            style={{ background: `conic-gradient(var(--lime) ${score * 3.6}deg, var(--panel-2) 0deg)` }}
          >
            <div className="absolute inset-2.5 rounded-full bg-[var(--panel)] flex flex-col items-center justify-center">
              <strong className="font-display font-mono-data text-2xl font-extrabold text-[var(--ink-strong)]">{score}</strong>
              <span className="font-mono-data text-[9px] text-[var(--muted)]">OF 100</span>
            </div>
          </div>
          <div className="surface-sub w-full flex items-center gap-3 rounded-xl p-2.5 mt-2 text-left">
            <Mascot mood={perfMood} className="w-11 h-11 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[var(--lime)]">
                {!weekEntries.length ? 'Ready to start' : score < 45 ? 'Recharge & reset' : score < 75 ? 'Steady rhythm' : 'Strong week'}
              </p>
              <p className="text-[11px] text-[var(--muted)] truncate">
                {weekEntries.length ? `${weekEntries.length} logged day(s) this week` : 'Log your days to build momentum'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Rating Trend */}
      <div className="surface-card rounded-2xl p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-base font-bold text-[var(--ink-strong)]">Daily rating trend</h3>
          <span className="text-xs text-[var(--muted)]">Positive vs negative actions · 1–10</span>
        </div>
        <div className="h-44">
          <RatingTrendSvg entries={entries} />
        </div>
      </div>

      {/* Quick Glance */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="surface-card rounded-2xl p-4 flex items-center gap-3.5">
          <Mascot mood="critic" className="w-12 h-12 shrink-0" />
          <div>
            <p className="font-display font-mono-data text-xl font-bold text-[var(--ink-strong)]">{mistakes}</p>
            <p className="text-xs text-[var(--muted)]">Mistakes recorded this week</p>
          </div>
        </div>
        <div className="surface-card rounded-2xl p-4 flex items-center gap-3.5">
          <Mascot mood="money" className="w-12 h-12 shrink-0" />
          <div>
            <p className="font-display font-mono-data text-xl font-bold text-[var(--ink-strong)]">{money(spend, prefs.currency)}</p>
            <p className="text-xs text-[var(--muted)]">Money spent this week</p>
          </div>
        </div>
        <div className="surface-card rounded-2xl p-4 flex items-center gap-3.5">
          <Mascot mood="victory" className="w-12 h-12 shrink-0" />
          <div>
            <p className="font-display font-mono-data text-xl font-bold text-[var(--ink-strong)]">{photoCountThisWeek}</p>
            <p className="text-xs text-[var(--muted)]">Moments captured this week</p>
          </div>
        </div>
      </div>

      {/* Recent Journal Entries */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-[var(--ink-strong)]">Recent journal entries</h3>
          <button
            type="button"
            onClick={() => onNavigate('calendar')}
            className="text-xs text-[var(--blue)] hover:underline cursor-pointer inline-flex items-center gap-1"
          >
            <CalendarPlus className="w-3.5 h-3.5" /> Open Calendar
          </button>
        </div>
        {!recent.length ? (
          <div className="surface-sub rounded-2xl border-dashed p-8 text-center text-sm text-[var(--muted)]">
            Your story starts with today&apos;s entry. Add your first daily log in the Journal tab.
          </div>
        ) : (
          <div className="space-y-2.5">
            {recent.map((e) => (
              <div
                key={e.date}
                className="surface-card rounded-2xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <strong className="text-[var(--ink-strong)]">{fmtDate(e.date)}</strong>
                  <span className="text-[var(--muted)] font-mono-data text-xs">
                    {e.rating}/10 · {e.tasks} tasks · {e.studyHours}h {prefs.secondaryLabel.toLowerCase()} · {money(e.spending, prefs.currency)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onEditOrLogDate(e.date)}
                  className="text-xs font-semibold text-[var(--blue)] hover:underline cursor-pointer"
                >
                  Edit
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
