import { Keyboard, X } from 'lucide-react';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const ITEMS = [
  { key: '1', desc: 'Overview dashboard' },
  { key: '2', desc: 'Journal check-in' },
  { key: '3', desc: 'Calendar & .ics schedule' },
  { key: '4', desc: 'Day Sheet planner' },
  { key: '5', desc: 'Tomorrow queue' },
  { key: '6', desc: 'Performance Analyst' },
  { key: '7', desc: 'Insights & Weekly Recap' },
  { key: '8', desc: 'Photo Gallery' },
  { key: '9', desc: 'History & export' },
  { key: 'I', desc: 'Open .ics Import modal' },
  { key: 'S', desc: 'Open Workspace Settings' },
  { key: '?', desc: 'Toggle this shortcuts list' },
  { key: 'Esc', desc: 'Close any open modal' },
];

export default function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="surface-card w-full max-w-md rounded-3xl p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Keyboard className="h-5 w-5 text-[var(--blue)]" />
            <h2 className="font-display text-base font-extrabold text-[var(--ink-strong)]">
              Keyboard Shortcuts
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary rounded-xl p-1.5"
            aria-label="Close shortcuts"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-1.5">
          {ITEMS.map((item) => (
            <div
              key={item.key}
              className="surface-sub flex items-center justify-between rounded-xl px-3 py-2 text-xs"
            >
              <span className="text-[var(--ink)]">{item.desc}</span>
              <kbd className="font-mono-data rounded-md border border-[var(--line)] bg-[var(--panel)] px-2 py-0.5 text-[11px] font-bold text-[var(--ink-strong)]">
                {item.key}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
