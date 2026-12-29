import { useState } from 'react';
import { Download, Share, PlusSquare, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled || (!isInstallable && !isIOS)) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'btn-secondary flex w-full items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-[11px]'
            : 'btn-secondary inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs'
        }
        title="Install Daymark as an app"
      >
        <Download className="h-3.5 w-3.5 text-[var(--blue)]" />
        Install App
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="surface-card relative w-full max-w-sm rounded-3xl p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="absolute right-4 top-4 rounded-lg p-1 text-[var(--muted)] hover:text-[var(--ink-strong)]"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
            <h3 className="font-display text-lg font-extrabold text-[var(--ink-strong)]">
              Install on iPhone or iPad
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
              Add Daymark to your Home Screen for quick full-screen access and offline journaling.
            </p>
            <ol className="mt-4 space-y-3 text-xs text-[var(--ink)]">
              <li className="surface-sub flex items-center gap-3 rounded-xl p-3">
                <Share className="h-4 w-4 shrink-0 text-[var(--blue)]" />
                <span>Tap the <strong>Share</strong> button in Safari&apos;s toolbar.</span>
              </li>
              <li className="surface-sub flex items-center gap-3 rounded-xl p-3">
                <PlusSquare className="h-4 w-4 shrink-0 text-[var(--lime)]" />
                <span>Scroll down and select <strong>Add to Home Screen</strong>.</span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="btn-primary mt-5 w-full rounded-xl py-2.5 text-xs"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-1/2 z-[65] flex -translate-x-1/2 items-center gap-2 rounded-full border border-amber-400/50 bg-[#2a1d08] px-4 py-2 text-xs font-semibold text-amber-200 shadow-xl"
    >
      <WifiOff className="h-3.5 w-3.5" />
      <span>Offline mode — journal drafts are saved locally on this device</span>
    </div>
  );
}
