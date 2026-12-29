import { ShieldCheck, X } from 'lucide-react';

interface PrivacyModalProps {
  open: boolean;
  onClose: () => void;
}

export default function PrivacyModal({ open, onClose }: PrivacyModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="surface-card flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[var(--lime)]" />
            <h2 className="font-display text-base font-extrabold text-[var(--ink-strong)]">
              Privacy Policy &amp; Terms
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary rounded-xl p-1.5"
            aria-label="Close privacy modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs leading-relaxed text-[var(--muted)]">
          <section>
            <h3 className="mb-1 text-sm font-bold text-[var(--ink-strong)]">Your Data Belongs to You</h3>
            <p>
              Daymark stores your journal entries, schedules, day sheets, routines, saved calendar
              feed URLs, and workspace preferences in your private account space using Google Cloud
              Firestore. Security rules restrict reads and writes strictly to your signed-in account.
            </p>
          </section>
          <section>
            <h3 className="mb-1 text-sm font-bold text-[var(--ink-strong)]">Local Device Storage</h3>
            <p>
              Progress photos in the Gallery are stored only inside your browser&apos;s IndexedDB on
              this device—never uploaded to our database. Offline journal drafts are also kept
              locally in your browser until you save them online.
            </p>
          </section>
          <section>
            <h3 className="mb-1 text-sm font-bold text-[var(--ink-strong)]">Calendar Feed Sync</h3>
            <p>
              When you sync a live <code>.ics</code> or <code>webcal://</code> URL, the app&apos;s
              proxy fetches only that public HTTPS calendar file to bypass browser CORS limits. No
              calendar contents are logged or shared with third parties.
            </p>
          </section>
          <section>
            <h3 className="mb-1 text-sm font-bold text-[var(--ink-strong)]">Export &amp; Erasure</h3>
            <p>
              You can export a full JSON backup or permanently delete all cloud and local data at
              any time from <strong>Settings → Data &amp; Privacy</strong>.
            </p>
          </section>
          <section>
            <h3 className="mb-1 text-sm font-bold text-[var(--ink-strong)]">Terms of Use</h3>
            <p>
              This tool is provided for personal productivity and journaling. No advertising or
              behavioral tracking is included. Please keep periodic backups of important records.
            </p>
          </section>
        </div>

        <div className="border-t border-[var(--line)] px-5 py-3 text-right">
          <button type="button" onClick={onClose} className="btn-primary rounded-xl px-5 py-2 text-xs">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
