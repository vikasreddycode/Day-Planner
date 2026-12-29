import { JournalEntry, UserPreferences } from '../lib/types';
import { fmtDate, lastDays, money } from '../lib/dates';
import { RatingTrendSvg } from './OverviewView';
import WeeklyRecapCard from './WeeklyRecapCard';

const sum = (arr: JournalEntry[], k: keyof JournalEntry) =>
  arr.reduce((acc, x) => acc + (Number(x[k]) || 0), 0);

export function InsightsView({
  entries,
  prefs,
  displayName,
}: {
  entries: JournalEntry[];
  prefs: UserPreferences;
  displayName: string;
}) {
  const days = lastDays(7);
  const w = days
    .map((d) => entries.find((e) => e.date === d))
    .filter((e): e is JournalEntry => Boolean(e));

  const tasks = sum(w, 'tasks');
  const study = sum(w, 'studyHours');
  const job = sum(w, 'jobHours');
  const spend = sum(w, 'spending');
  const mist = sum(w, 'mistakeCount');
  const pos = sum(w, 'positiveCount');
  const neg = sum(w, 'negativeCount');
  const avg = w.length ? w.reduce((a, e) => a + e.rating, 0) / w.length : 0;

  const signals: string[] = [];
  if (w.length >= 3) {
    signals.push(`${study}h of ${prefs.secondaryLabel.toLowerCase()} logged over the last 7 days.`);
    if (prefs.weeklyStudyGoal > 0) {
      const pct = Math.round((study / prefs.weeklyStudyGoal) * 100);
      signals.push(`You hit ${pct}% of your ${prefs.weeklyStudyGoal}h weekly ${prefs.secondaryLabel.toLowerCase()} target.`);
    }
    if (job > 0 && study / job > 0.25) {
      signals.push(`Your ${prefs.secondaryLabel.toLowerCase()} equaled ${Math.round((study / job) * 100)}% of your ${prefs.primaryLabel.toLowerCase()}.`);
    }
    if (pos || neg) {
      signals.push(`${pos} positive actions vs ${neg} negative actions recorded.`);
    }
    if (mist > 0) {
      signals.push(`${mist} mistake(s) recorded — review triggers below.`);
    }
    if (spend > 0) {
      signals.push(`${money(spend, prefs.currency)} spent over the last 7 days.`);
    }
    if (tasks > 0) {
      signals.push(`${tasks} tasks completed this week.`);
    }
  }

  const mistakes = [...entries]
    .reverse()
    .filter((e) => e.mistakes || e.mistakeCount > 0)
    .slice(0, 8);

  return (
    <div className="space-y-5 animate-page">
      <WeeklyRecapCard entries={entries} prefs={prefs} displayName={displayName} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Tasks · 7 days', value: String(tasks), foot: 'Across daily logs' },
          { label: `${prefs.secondaryLabel} · 7 days`, value: `${study}h`, foot: `Target: ${prefs.weeklyStudyGoal}h` },
          { label: 'Average day rating', value: w.length ? `${avg.toFixed(1)}/10` : '—', foot: 'Reflection score' },
          { label: 'Spending · 7 days', value: money(spend, prefs.currency), foot: 'Recorded expenses' },
        ].map((k) => (
          <div key={k.label} className="surface-card rounded-2xl p-5">
            <p className="text-xs text-[var(--muted)]">{k.label}</p>
            <p className="font-display font-mono-data text-3xl font-extrabold text-[var(--ink-strong)] my-2">{k.value}</p>
            <p className="text-[11px] text-[var(--lime)]">{k.foot}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_0.75fr] gap-4">
        <div className="surface-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-bold text-[var(--ink-strong)]">Daily performance · last 7 days</h3>
            <span className="text-xs text-[var(--muted)]">Rating · 1–10</span>
          </div>
          <div className="h-44">
            <RatingTrendSvg entries={entries} />
          </div>
        </div>

        <div className="surface-card rounded-2xl p-5 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[var(--ink-strong)]">Time allocation · 7 days</h3>
            <span className="text-xs text-[var(--muted)]">Hours</span>
          </div>
          {[
            { label: prefs.primaryLabel, val: job, grad: 'from-[var(--blue)] to-[var(--purple)]' },
            { label: prefs.secondaryLabel, val: study, grad: 'from-[var(--lime)] to-[var(--blue)]' },
          ].map((b) => {
            const pct = Math.min(100, (b.val / Math.max(1, job + study)) * 100);
            return (
              <div key={b.label} className="space-y-2">
                <div className="flex justify-between text-xs font-mono-data">
                  <span className="text-[var(--ink-strong)]">{b.label}</span>
                  <span className="text-[var(--muted)]">{b.val}h</span>
                </div>
                <div className="h-2.5 rounded-full bg-[var(--panel-2)] overflow-hidden">
                  <div className={`h-full rounded-full bg-gradient-to-r ${b.grad}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="surface-card rounded-2xl p-5 space-y-3">
        <h3 className="text-base font-bold text-[var(--ink-strong)]">Performance signals</h3>
        {!signals.length ? (
          <div className="rounded-xl border border-dashed border-[var(--line)] p-6 text-center text-xs text-[var(--muted)]">
            Log at least 3 days in the past week to reveal patterns.
          </div>
        ) : (
          <div className="space-y-2">
            {signals.map((s) => (
              <div
                key={s}
                className="surface-sub rounded-xl px-4 py-3 text-sm text-[var(--ink-strong)]"
              >
                {s}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="surface-card rounded-2xl p-5 space-y-3">
        <h3 className="text-base font-bold text-[var(--ink-strong)]">Mistakes &amp; lessons</h3>
        {!mistakes.length ? (
          <div className="rounded-xl border border-dashed border-[var(--line)] p-6 text-center text-xs text-[var(--muted)]">
            No mistakes logged yet.
          </div>
        ) : (
          <div className="space-y-2.5">
            {mistakes.map((e) => (
              <div key={e.date} className="surface-sub rounded-xl p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs font-mono-data">
                  <strong className="text-[var(--ink-strong)]">{fmtDate(e.date)}</strong>
                  <span className="text-[var(--red)]">{e.mistakeCount} recorded</span>
                </div>
                <p className="text-sm text-[var(--ink)] leading-relaxed">
                  {e.mistakes || 'Count recorded without written note.'}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
