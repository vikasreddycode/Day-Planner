import {
  CurrencyCode,
  DaySheetItem,
  JournalEntry,
  ScheduleItem,
  TimeFormat,
  TomorrowTask,
} from './types';
import { fmtDate, fmtTime, lastDays, money, todayStr, tomorrowStr, yesterdayStr } from './dates';

export interface AnalystContext {
  displayName: string;
  workspaceName: string;
  currency: CurrencyCode;
  timeFormat: TimeFormat;
  primaryLabel: string;
  secondaryLabel: string;
  entries: JournalEntry[];
  schedule: ScheduleItem[];
  daySheet: DaySheetItem[];
  tomorrowTasks: TomorrowTask[];
  tomorrowPriority: string;
}

const sum = <T,>(arr: T[], fn: (x: T) => number): number =>
  arr.reduce((acc, item) => acc + (Number(fn(item)) || 0), 0);

export function calcStreaks(entries: JournalEntry[]): { logStreak: number; winStreak: number } {
  const byDate = new Map(entries.map((e) => [e.date, e]));
  const offsetStr = (offset: number) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  let logStreak = 0;
  let d = byDate.has(todayStr()) ? 0 : -1;
  while (byDate.has(offsetStr(d))) {
    logStreak++;
    d--;
  }
  let winStreak = 0;
  let wd = byDate.has(todayStr()) ? 0 : -1;
  while (true) {
    const e = byDate.get(offsetStr(wd));
    if (!e || e.rating < 6) break;
    winStreak++;
    wd--;
  }
  return { logStreak, winStreak };
}

export function getPendingJournalTasks(entries: JournalEntry[]) {
  const pending: { date: string; idx: number; text: string }[] = [];
  [...entries].reverse().forEach((e) => {
    e.taskItems.forEach((t, idx) => {
      if (!t.done) pending.push({ date: e.date, idx, text: t.text });
    });
  });
  return pending;
}

function describeSchedule(ctx: AnalystContext, ds: string, label: string): string {
  const sch = ctx.schedule.filter((s) => s.date === ds).sort((a, b) => a.time.localeCompare(b.time));
  const sht = ctx.daySheet.filter((r) => r.date === ds).sort((a, b) => a.time.localeCompare(b.time));
  const lines: string[] = [];
  if (sch.length) {
    lines.push(`${label} Calendar Schedule (${sch.length}):`);
    sch.forEach((s) => {
      const range = s.endTime
        ? `${fmtTime(s.time, ctx.timeFormat)}–${fmtTime(s.endTime, ctx.timeFormat)}`
        : fmtTime(s.time, ctx.timeFormat);
      const src = s.source === 'ics' ? ' [.ics]' : '';
      lines.push(`  • ${range} — ${s.done ? '[Done]' : '[Open]'} ${s.title}${src}`);
    });
  }
  if (sht.length) {
    const done = sht.filter((r) => r.done).length;
    lines.push(`${label} Day Sheet (${done}/${sht.length} checked):`);
    sht.forEach((r) => {
      lines.push(`  • ${fmtTime(r.time, ctx.timeFormat)} — ${r.done ? '[Done]' : '[Todo]'} ${r.task}`);
    });
  }
  return lines.join('\n');
}

function describeDay(ctx: AnalystContext, e: JournalEntry | undefined, label: string, ds: string): string {
  const schedTxt = describeSchedule(ctx, ds, label);
  if (!e && !schedTxt) return `No entry or schedule logged for ${label} (${fmtDate(ds)}) yet.`;
  if (!e) return `No journal entry yet for ${label} (${fmtDate(ds)}), here is your schedule:\n\n${schedTxt}`;

  const doneList = e.taskItems.filter((t) => t.done).map((t) => t.text);
  const openList = e.taskItems.filter((t) => !t.done).map((t) => t.text);
  const lines: string[] = [
    `${label} (${fmtDate(e.date)})`,
    `• Score: ${e.rating}/10 (+${e.positiveCount} wins / −${e.negativeCount} setbacks)`,
    `• Output: ${e.tasks} tasks · ${e.jobHours}h ${ctx.primaryLabel.toLowerCase()} · ${e.studyHours}h ${ctx.secondaryLabel.toLowerCase()} · ${e.learnedCount} new learnings`,
    `• Spending: ${money(e.spending, ctx.currency)} · Mistakes: ${e.mistakeCount}`,
  ];
  if (e.positiveNotes) lines.push(`• Wins done: ${e.positiveNotes}`);
  if (doneList.length) lines.push(`• Checked off: ${doneList.join(', ')}`);
  if (openList.length) lines.push(`• Unfinished: ${openList.join(', ')}`);
  if (e.learning) lines.push(`• Learned: ${e.learning}`);
  if (e.mistakes || e.negativeNotes) {
    lines.push(`• Setbacks/Lessons: ${[e.negativeNotes, e.mistakes].filter(Boolean).join(' — ')}`);
  }
  if (e.tomorrow) lines.push(`• Priority set for next day: ${e.tomorrow}`);
  return schedTxt ? `${lines.join('\n')}\n\n${schedTxt}` : lines.join('\n');
}

export function buildBriefing(ctx: AnalystContext): string {
  const tStr = todayStr();
  const yStr = yesterdayStr();
  const tSch = ctx.schedule.filter((s) => s.date === tStr);
  const tSht = ctx.daySheet.filter((r) => r.date === tStr);

  if (!ctx.entries.length && !tSch.length && !tSht.length) {
    const openT = ctx.tomorrowTasks.filter((t) => !t.done).length;
    return `Hi ${ctx.displayName}! ${ctx.workspaceName} currently has 0 daily journal entries${openT ? ` and ${openT} task(s) queued for tomorrow` : ''}.\n\nLog today in Journal, import an .ics calendar in Calendar, or tick off rows in Day Sheet to unlock live insights.`;
  }

  const d7 = lastDays(7);
  const w = d7.map((d) => ctx.entries.find((x) => x.date === d)).filter((x): x is JournalEntry => Boolean(x));
  const { logStreak, winStreak } = calcStreaks(ctx.entries);
  const avg7 = w.length ? (sum(w, (x) => x.rating) / w.length).toFixed(1) : '—';
  const tEntry = ctx.entries.find((e) => e.date === tStr);
  const yEntry = ctx.entries.find((e) => e.date === yStr);
  const pending = getPendingJournalTasks(ctx.entries);

  const lines: string[] = [
    `Performance Briefing — ${ctx.workspaceName}`,
    `• Total logged days: ${ctx.entries.length} · Streaks: ${logStreak}d logged, ${winStreak}d winning`,
  ];
  if (w.length) {
    lines.push(
      `• Last 7 days (${w.length} logged): Avg ${avg7}/10 · ${sum(w, (x) => x.tasks)} tasks · ${sum(w, (x) => x.studyHours)}h ${ctx.secondaryLabel.toLowerCase()} · ${sum(w, (x) => x.jobHours)}h ${ctx.primaryLabel.toLowerCase()} · ${money(sum(w, (x) => x.spending), ctx.currency)} spent`
    );
  }
  lines.push('');
  lines.push(
    tEntry || tSch.length || tSht.length
      ? describeDay(ctx, tEntry, 'Today', tStr)
      : describeDay(ctx, yEntry, 'Yesterday', yStr)
  );
  if (pending.length || ctx.tomorrowPriority || ctx.tomorrowTasks.length) {
    lines.push('');
    lines.push(
      `Upcoming & pending: ${ctx.tomorrowTasks.filter((t) => !t.done).length} queued for tomorrow, ${pending.length} unfinished prior checklist task(s).`
    );
    if (ctx.tomorrowPriority) {
      lines.push(`Tomorrow's #1 focus: ${ctx.tomorrowPriority}`);
    }
  }
  return lines.join('\n');
}

export function answerAnalystQuery(ctx: AnalystContext, rawQ: string): string {
  const q = rawQ.toLowerCase().trim();
  const explicitDate = q.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0];
  if (explicitDate) {
    return describeDay(ctx, ctx.entries.find((e) => e.date === explicitDate), explicitDate, explicitDate);
  }

  if (q.includes('schedule') || q.includes('calendar') || q.includes('sheet') || q.includes('ics') || q.includes('time')) {
    const ds = q.includes('tomorrow') ? tomorrowStr() : q.includes('yesterday') ? yesterdayStr() : todayStr();
    const label = q.includes('tomorrow') ? 'Tomorrow' : q.includes('yesterday') ? 'Yesterday' : 'Today';
    return describeSchedule(ctx, ds, label) || `No Calendar schedule or Day Sheet items found for ${label} (${fmtDate(ds)}).`;
  }

  if (q.includes('tomorrow') || q.includes('prior') || q.includes('need to do') || q.includes('next')) {
    const pending = getPendingJournalTasks(ctx.entries);
    const openT = ctx.tomorrowTasks.filter((t) => !t.done);
    const tEntry = ctx.entries.find((e) => e.date === todayStr());
    const prio = ctx.tomorrowPriority || tEntry?.tomorrow || '';
    const lines = [
      `Plan for Tomorrow (${fmtDate(tomorrowStr())})`,
      `• #1 Priority: ${prio || 'Not set yet'}`,
      openT.length
        ? `• Tomorrow Queue (${openT.length}):\n${openT.map((t) => `  – [${t.prio.toUpperCase()}] ${t.text}`).join('\n')}`
        : '• Tomorrow Queue: Empty.',
    ];
    if (pending.length) {
      lines.push(
        `• Unfinished Prior Tasks (${pending.length}):\n${pending.slice(0, 8).map((p) => `  – ${p.text} (${fmtDate(p.date)})`).join('\n')}`
      );
    }
    const sch = describeSchedule(ctx, tomorrowStr(), 'Tomorrow');
    if (sch) lines.push('\n' + sch);
    return lines.join('\n');
  }

  if (!ctx.entries.length) {
    return 'Your journal has 0 entries right now. Log at least one day in the Journal tab and ask me again.';
  }
  if (q.includes('today')) {
    return describeDay(ctx, ctx.entries.find((e) => e.date === todayStr()), 'Today', todayStr());
  }
  if (q.includes('yesterday')) {
    return describeDay(ctx, ctx.entries.find((e) => e.date === yesterdayStr()), 'Yesterday', yesterdayStr());
  }
  if (q.includes('spend') || q.includes('money') || q.includes('cost') || q.includes('expense') || q.includes('budget')) {
    const d7 = lastDays(7).map((d) => ctx.entries.find((x) => x.date === d)).filter((x): x is JournalEntry => Boolean(x));
    const totAll = sum(ctx.entries, (e) => e.spending);
    const tot7 = sum(d7, (e) => e.spending);
    const maxDay = [...ctx.entries].sort((a, b) => b.spending - a.spending)[0];
    return `Spending Analysis (${ctx.currency})\n• Last 7 days: ${money(tot7, ctx.currency)} (avg ${money(d7.length ? tot7 / d7.length : 0, ctx.currency)}/day)\n• All-time (${ctx.entries.length} days): ${money(totAll, ctx.currency)}\n• Highest spend day: ${fmtDate(maxDay.date)} (${money(maxDay.spending, ctx.currency)})`;
  }
  if (q.includes('study') || q.includes('learn') || q.includes('read')) {
    const d7 = lastDays(7).map((d) => ctx.entries.find((x) => x.date === d)).filter((x): x is JournalEntry => Boolean(x));
    const notes = [...ctx.entries].reverse().filter((e) => e.learning).slice(0, 5).map((e) => `• ${fmtDate(e.date)}: ${e.learning}`);
    return `${ctx.secondaryLabel} & Learning\n• Last 7 days: ${sum(d7, (e) => e.studyHours)}h · ${sum(d7, (e) => e.learnedCount)} new learnings\n• All-time total: ${sum(ctx.entries, (e) => e.studyHours)}h · ${sum(ctx.entries, (e) => e.learnedCount)} learnings\n${notes.length ? `\nRecent learnings:\n${notes.join('\n')}` : '\nNo written learning notes logged yet.'}`;
  }
  if (q.includes('mistake') || q.includes('bad') || q.includes('loss') || q.includes('setback') || q.includes('negative') || q.includes('wrong')) {
    const bad = [...ctx.entries].reverse().filter((e) => e.mistakes || e.negativeNotes || e.mistakeCount > 0 || e.negativeCount > 0).slice(0, 6);
    return `Mistakes & Setbacks Review\n• All-time logged: ${sum(ctx.entries, (e) => e.mistakeCount)} mistakes · ${sum(ctx.entries, (e) => e.negativeCount)} negative actions\n${bad.length ? bad.map((e) => `• ${fmtDate(e.date)} (${e.rating}/10): ${[e.negativeNotes, e.mistakes].filter(Boolean).join(' | ') || `${e.mistakeCount} mistakes`}`).join('\n') : 'No setbacks or mistakes logged yet!'}`;
  }
  if (q.includes('best') || q.includes('worst') || q.includes('compare') || q.includes('highest') || q.includes('lowest')) {
    const sorted = [...ctx.entries].sort((a, b) => b.rating - a.rating);
    const best = sorted[0];
    const worst = sorted[sorted.length - 1];
    return `Best vs Worst Days\n• Best Day: ${fmtDate(best.date)} — ${best.rating}/10 (${best.tasks} tasks, ${best.studyHours}h ${ctx.secondaryLabel.toLowerCase()})${best.positiveNotes ? ` · Wins: ${best.positiveNotes}` : ''}\n• Toughest Day: ${fmtDate(worst.date)} — ${worst.rating}/10 (${worst.mistakeCount} mistakes)${worst.mistakes ? ` · Lesson: ${worst.mistakes}` : ''}`;
  }
  if (q.includes('task') || q.includes('work') || q.includes('job') || q.includes('done') || q.includes('pending')) {
    const pending = getPendingJournalTasks(ctx.entries);
    const d7 = lastDays(7).map((d) => ctx.entries.find((x) => x.date === d)).filter((x): x is JournalEntry => Boolean(x));
    const recentWins = [...ctx.entries].reverse().filter((e) => e.positiveNotes || e.taskItems.some((t) => t.done)).slice(0, 5);
    return `Tasks & ${ctx.primaryLabel} Summary\n• Last 7 days: ${sum(d7, (e) => e.tasks)} tasks completed · ${sum(d7, (e) => e.jobHours)}h\n• All-time: ${sum(ctx.entries, (e) => e.tasks)} tasks · ${sum(ctx.entries, (e) => e.jobHours)}h\n• Pending checklist tasks: ${pending.length}${recentWins.length ? '\n\nRecent wins:\n' + recentWins.map((e) => `• ${fmtDate(e.date)}: ${e.positiveNotes || e.taskItems.filter((t) => t.done).map((t) => t.text).join(', ')}`).join('\n') : ''}`;
  }
  if (q.includes('summary') || q.includes('week') || q.includes('7') || q.includes('report') || q.includes('all') || q.includes('analy')) {
    return buildBriefing(ctx);
  }
  return `${buildBriefing(ctx)}\n\nTip: Ask about today, schedule, day sheet, yesterday, spending, study, mistakes, best vs worst day, or tomorrow.`;
}
