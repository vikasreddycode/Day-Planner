import { useState } from 'react';
import { Download, Trash2, X } from 'lucide-react';
import { JournalEntry, UserPreferences } from '../lib/types';
import { fmtDate, money, todayStr } from '../lib/dates';

export function GalleryView({
  entries,
  photosMap,
  onAddPhotoClick,
}: {
  entries: JournalEntry[];
  photosMap: Record<string, string[]>;
  onAddPhotoClick: () => void;
}) {
  const [lightbox, setLightbox] = useState<{ date: string; src: string; meta: string } | null>(null);

  const items = Object.entries(photosMap)
    .flatMap(([date, srcs]) => {
      const entry = entries.find((e) => e.date === date);
      return srcs.map((src) => ({
        date,
        src,
        meta: entry
          ? `Rating ${entry.rating}/10 · ${entry.reflection || entry.learning || 'Saved in your journal.'}`
          : 'Saved privately on this device (IndexedDB).',
      }));
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="space-y-5 animate-page">
      <div className="hero-banner rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono-data text-[11px] hero-kicker tracking-wider">Memory lane</p>
          <h2 className="text-2xl font-bold hero-ink mt-1">Proof that you were here.</h2>
          <p className="text-sm hero-sub mt-1">
            Tap any photo to view it full-screen. Photos stay privately stored on this device via IndexedDB.
          </p>
        </div>
        <button
          type="button"
          onClick={onAddPhotoClick}
          className="bg-[#c4ff6d] text-[#111526] font-extrabold px-4 py-2.5 rounded-xl text-xs cursor-pointer whitespace-nowrap"
        >
          Add photos in Journal
        </button>
      </div>

      {!items.length ? (
        <div className="rounded-2xl border border-dashed border-[var(--line)] p-12 text-center text-sm text-[var(--muted)]">
          Your photo journal is waiting for its first memory.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {items.map((item, idx) => (
            <button
              key={`${item.date}-${idx}`}
              type="button"
              onClick={() => setLightbox(item)}
              className="aspect-square rounded-2xl overflow-hidden relative border border-[var(--line)] bg-[var(--input-bg)] group cursor-pointer"
            >
              <img
                src={item.src}
                alt={`Memory from ${fmtDate(item.date)}`}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/80 via-black/40 to-transparent text-left font-mono-data text-[10px] text-white">
                {fmtDate(item.date)}
              </div>
            </button>
          ))}
        </div>
      )}

      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <div
            className="surface-card rounded-3xl p-5 max-w-2xl w-full space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[var(--ink-strong)]">{fmtDate(lightbox.date)}</h3>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                className="btn-secondary w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
                aria-label="Close photo"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img src={lightbox.src} alt="Full memory" className="w-full max-h-[65vh] object-contain rounded-2xl bg-black/40" />
            <p className="text-xs text-[var(--muted)] leading-relaxed">{lightbox.meta}</p>
          </div>
        </div>
      )}
    </div>
  );
}

export function HistoryView({
  entries,
  prefs,
  onEdit,
  onDelete,
  onExportJson,
}: {
  entries: JournalEntry[];
  prefs: UserPreferences;
  onEdit: (date: string) => void;
  onDelete: (date: string) => Promise<void>;
  onExportJson: () => void;
}) {
  const [filter, setFilter] = useState<'all' | 'win' | 'loss'>('all');
  const [search, setSearch] = useState('');

  const q = search.trim().toLowerCase();
  const list = [...entries].reverse().filter((e) => {
    if (filter === 'win' && e.rating < 6) return false;
    if (filter === 'loss' && e.rating > 4) return false;
    if (
      q &&
      ![e.date, e.positiveNotes, e.negativeNotes, e.learning, e.mistakes, e.reflection, e.tomorrow]
        .join(' ')
        .toLowerCase()
        .includes(q)
    ) {
      return false;
    }
    return true;
  });

  const exportCsv = () => {
    const head = [
      'Date',
      'Rating',
      'PositiveCount',
      'NegativeCount',
      'Tasks',
      prefs.primaryLabel,
      prefs.secondaryLabel,
      'LearnedCount',
      `Spending_${prefs.currency}`,
      'Mistakes',
      'Learning',
      'TomorrowPriority',
    ];
    const csvEsc = (v: unknown) => {
      let s = String(v ?? '');
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
      return `"${s.replace(/"/g, '""')}"`;
    };
    const rows = entries.map((e) =>
      [e.date, e.rating, e.positiveCount, e.negativeCount, e.tasks, e.jobHours, e.studyHours, e.learnedCount, e.spending, e.mistakeCount, e.learning, e.tomorrow]
        .map(csvEsc)
        .join(',')
    );
    const slug = prefs.workspaceName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'daymark';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([[head.join(','), ...rows].join('\n')], { type: 'text/csv' }));
    a.download = `${slug}-${todayStr()}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <div className="surface-card rounded-3xl p-6 space-y-4 animate-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[var(--ink-strong)]">Daily history</h2>
          <p className="text-xs text-[var(--muted)]">Search, filter, edit, or export your logs</p>
        </div>
        <div className="surface-sub inline-flex p-1 rounded-xl gap-0.5">
          {(['all', 'win', 'loss'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer transition whitespace-nowrap ${
                filter === f ? 'bg-[var(--panel-2)] text-[var(--lime)]' : 'text-[var(--muted)] hover:text-[var(--ink-strong)]'
              }`}
            >
              {f === 'all' ? 'All' : f === 'win' ? 'Wins (6+)' : 'Tough (1–4)'}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2.5">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search notes, learnings, mistakes, priority..."
          className="vdm-input flex-1 min-w-[200px] rounded-xl px-3.5 py-2 text-xs"
        />
        <button
          type="button"
          onClick={exportCsv}
          className="btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" /> Export CSV
        </button>
        <button
          type="button"
          onClick={onExportJson}
          className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" /> Backup JSON
        </button>
      </div>

      {!list.length ? (
        <div className="rounded-2xl border border-dashed border-[var(--line)] p-10 text-center text-sm text-[var(--muted)]">
          No matching entries found.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[var(--line)]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[var(--surface-sub)] text-[var(--muted)] font-mono-data text-[10px] border-b border-[var(--line)]">
                <th className="py-3 px-3">Date</th>
                <th className="py-3 px-3">Rating</th>
                <th className="py-3 px-3">Tasks</th>
                <th className="py-3 px-3">{prefs.primaryLabel}</th>
                <th className="py-3 px-3">{prefs.secondaryLabel}</th>
                <th className="py-3 px-3">Spent</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.map((e) => (
                <tr key={e.date} className="border-b border-[var(--line)]/50 hover:bg-[var(--panel-2)]/40">
                  <td className="py-3 px-3 font-medium text-[var(--ink-strong)] whitespace-nowrap">{fmtDate(e.date)}</td>
                  <td
                    className={`py-3 px-3 font-mono-data font-semibold ${
                      e.rating >= 6 ? 'text-[var(--lime)]' : e.rating <= 4 ? 'text-[var(--red)]' : 'text-[var(--blue)]'
                    }`}
                  >
                    {e.rating}/10
                  </td>
                  <td className="py-3 px-3 font-mono-data">{e.tasks}</td>
                  <td className="py-3 px-3 font-mono-data">{e.jobHours}h</td>
                  <td className="py-3 px-3 font-mono-data">{e.studyHours}h</td>
                  <td className="py-3 px-3 font-mono-data">{money(e.spending, prefs.currency)}</td>
                  <td className="py-3 px-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onEdit(e.date)}
                        className="btn-secondary px-2.5 py-1 rounded-lg cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDelete(e.date)}
                        className="p-1.5 rounded-lg text-[var(--red)] hover:bg-[var(--red)]/15 cursor-pointer"
                        aria-label={`Delete ${e.date}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
