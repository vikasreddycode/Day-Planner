import { useState } from 'react';
import { Check, Copy, Download, Share2 } from 'lucide-react';
import { JournalEntry, UserPreferences } from '../lib/types';
import { calcStreaks } from '../lib/analyst';
import { fmtDate, lastDays, money } from '../lib/dates';

interface WeeklyRecapCardProps {
  entries: JournalEntry[];
  prefs: UserPreferences;
  displayName: string;
}

export default function WeeklyRecapCard({ entries, prefs, displayName }: WeeklyRecapCardProps) {
  const [copied, setCopied] = useState(false);

  const days = lastDays(7);
  const weekEntries = days
    .map((d) => entries.find((e) => e.date === d))
    .filter((x): x is JournalEntry => Boolean(x));

  const avgScore = weekEntries.length
    ? (weekEntries.reduce((s, e) => s + e.rating, 0) / weekEntries.length).toFixed(1)
    : '—';
  const totalTasks = weekEntries.reduce((s, e) => s + e.tasks, 0);
  const totalPrimary = weekEntries.reduce((s, e) => s + e.jobHours, 0);
  const totalSecondary = weekEntries.reduce((s, e) => s + e.studyHours, 0);
  const totalSpend = weekEntries.reduce((s, e) => s + e.spending, 0);
  const { logStreak, winStreak } = calcStreaks(entries);

  const bestDay = [...weekEntries].sort((a, b) => b.rating - a.rating)[0];
  const highlight =
    bestDay?.positiveNotes ||
    bestDay?.learning ||
    (weekEntries.length ? `Best day: ${fmtDate(bestDay.date)} (${bestDay.rating}/10)` : 'Log entries to build your weekly recap.');

  const recapText = [
    `${prefs.workspaceName} — Weekly Recap (${fmtDate(days[0])} to ${fmtDate(days[6])})`,
    `• Logged days: ${weekEntries.length}/7 · Avg score: ${avgScore}/10`,
    `• Streaks: ${logStreak}d logged · ${winStreak}d winning`,
    `• Tasks completed: ${totalTasks}`,
    `• ${prefs.primaryLabel}: ${totalPrimary.toFixed(1)}h · ${prefs.secondaryLabel}: ${totalSecondary.toFixed(1)}h`,
    `• Total spend: ${money(totalSpend, prefs.currency)}`,
    `• Highlight: ${highlight}`,
  ].join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(recapText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownloadPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 680;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grad.addColorStop(0, '#0d0b21');
    grad.addColorStop(0.55, '#251e5e');
    grad.addColorStop(1, '#0e4f63');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    ctx.roundRect(42, 42, 996, 596, 32);
    ctx.stroke();

    ctx.fillStyle = '#c4ff6d';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('WEEKLY RECAP', 82, 108);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(prefs.workspaceName, 82, 162);

    ctx.fillStyle = '#cfd3f5';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(`${displayName} · ${fmtDate(days[0])} – ${fmtDate(days[6])}`, 82, 200);

    const stats = [
      { label: 'AVG SCORE', val: `${avgScore}/10`, color: '#c4ff6d' },
      { label: 'LOGGED', val: `${weekEntries.length}/7 days`, color: '#6ee2ff' },
      { label: 'TASKS DONE', val: `${totalTasks}`, color: '#ffd85c' },
      { label: 'LOG STREAK', val: `${logStreak}d`, color: '#ff7ed4' },
      { label: prefs.primaryLabel.toUpperCase(), val: `${totalPrimary.toFixed(1)}h`, color: '#6ee2ff' },
      { label: prefs.secondaryLabel.toUpperCase(), val: `${totalSecondary.toFixed(1)}h`, color: '#ba94ff' },
      { label: 'SPENDING', val: money(totalSpend, prefs.currency), color: '#ffb463' },
      { label: 'WIN STREAK', val: `${winStreak}d`, color: '#c4ff6d' },
    ];

    stats.forEach((st, i) => {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const x = 82 + col * 234;
      const y = 250 + row * 124;
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.roundRect(x, y, 214, 104, 18);
      ctx.fill();
      ctx.fillStyle = '#b9b6d8';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText(st.label.slice(0, 18), x + 18, y + 34);
      ctx.fillStyle = st.color;
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.fillText(st.val, x + 18, y + 76);
    });

    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.roundRect(82, 514, 916, 86, 18);
    ctx.fill();
    ctx.fillStyle = '#c4ff6d';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('WEEK HIGHLIGHT', 102, 544);
    ctx.fillStyle = '#f8f6ff';
    ctx.font = '21px system-ui, sans-serif';
    ctx.fillText(highlight.slice(0, 76), 102, 578);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `${prefs.workspaceName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-weekly-recap.png`;
    a.click();
  };

  return (
    <div className="hero-banner rounded-3xl p-5 shadow-lg">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="hero-kicker flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest">
            <Share2 className="h-3.5 w-3.5" />
            Shareable Weekly Recap
          </div>
          <h3 className="font-display mt-1 text-xl font-extrabold">
            {fmtDate(days[0])} – {fmtDate(days[6])}
          </h3>
          <p className="hero-sub mt-0.5 text-xs">
            Snapshot of your last 7 days — copy as text or download as a shareable PNG card.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-white/20"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#c4ff6d]" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy Text'}
          </button>
          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#c4ff6d] px-3.5 py-2 text-xs font-extrabold text-[#111526] transition hover:brightness-105"
          >
            <Download className="h-3.5 w-3.5" />
            Save PNG
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-2xl bg-white/10 p-3">
          <div className="hero-sub text-[10px] font-bold uppercase tracking-wider">Avg Score</div>
          <div className="font-mono-data hero-ink mt-1 text-xl font-extrabold">{avgScore}/10</div>
        </div>
        <div className="rounded-2xl bg-white/10 p-3">
          <div className="hero-sub text-[10px] font-bold uppercase tracking-wider">Tasks Done</div>
          <div className="font-mono-data hero-ink mt-1 text-xl font-extrabold">{totalTasks}</div>
        </div>
        <div className="rounded-2xl bg-white/10 p-3">
          <div className="hero-sub text-[10px] font-bold uppercase tracking-wider">
            {prefs.secondaryLabel}
          </div>
          <div className="font-mono-data hero-ink mt-1 text-xl font-extrabold">
            {totalSecondary.toFixed(1)}h
          </div>
        </div>
        <div className="rounded-2xl bg-white/10 p-3">
          <div className="hero-sub text-[10px] font-bold uppercase tracking-wider">Spending</div>
          <div className="font-mono-data hero-ink mt-1 text-xl font-extrabold">
            {money(totalSpend, prefs.currency)}
          </div>
        </div>
      </div>

      <div className="mt-3 rounded-2xl bg-black/20 px-3.5 py-2.5 text-xs text-white/90">
        <span className="hero-kicker mr-2 font-bold">Highlight:</span>
        {highlight}
      </div>
    </div>
  );
}
