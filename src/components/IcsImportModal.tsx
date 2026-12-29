import React, { useMemo, useRef, useState } from 'react';
import {
  CalendarPlus,
  Check,
  FileUp,
  Globe,
  MapPin,
  RefreshCw,
  Repeat,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  generateSampleIcsForDate,
  parseIcsContent,
  ParsedIcsEvent,
} from '../lib/icsParser';
import { fmtDate, fmtTime, localDateOffset, todayStr, tomorrowStr } from '../lib/dates';
import {
  Category,
  DaySheetItem,
  IcsFeed,
  Priority,
  ScheduleItem,
  UserPreferences,
} from '../lib/types';

type RangeScope = 'selected' | 'today' | 'tomorrow' | 'week' | 'all';
type ImportTarget = 'both' | 'calendar' | 'sheet';

interface Props {
  open: boolean;
  defaultDate: string;
  defaultTarget?: ImportTarget;
  existingSchedule: ScheduleItem[];
  existingSheet: DaySheetItem[];
  prefs: UserPreferences;
  icsFeeds: IcsFeed[];
  onClose: () => void;
  onImport: (events: ParsedIcsEvent[], target: ImportTarget) => Promise<void>;
  onSaveFeed: (name: string, url: string, autoSync: boolean) => Promise<void>;
  onSyncFeed: (feed: IcsFeed) => Promise<void>;
  onDeleteFeed: (id: string) => Promise<void>;
  isDemo: boolean;
}

export function IcsImportModal({
  open,
  defaultDate,
  defaultTarget = 'both',
  existingSchedule,
  existingSheet,
  prefs,
  icsFeeds,
  onClose,
  onImport,
  onSaveFeed,
  onSyncFeed,
  onDeleteFeed,
  isDemo,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [inputMode, setInputMode] = useState<'file' | 'url' | 'paste'>('file');
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState('');
  const [feedUrl, setFeedUrl] = useState('');
  const [feedName, setFeedName] = useState('');
  const [saveAsFeed, setSaveAsFeed] = useState(true);
  const [autoSync, setAutoSync] = useState(true);
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [syncingFeedId, setSyncingFeedId] = useState('');

  const [dragging, setDragging] = useState(false);
  const [parsed, setParsed] = useState<ParsedIcsEvent[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [scope, setScope] = useState<RangeScope>('selected');
  const [target, setTarget] = useState<ImportTarget>(defaultTarget);
  const [parseError, setParseError] = useState('');
  const [importing, setImporting] = useState(false);

  const duplicateKeys = useMemo(() => {
    const keys = new Set<string>();
    existingSchedule.forEach((s) => keys.add(`${s.date}|${s.time}|${s.title.toLowerCase()}`));
    existingSheet.forEach((r) => keys.add(`${r.date}|${r.time}|${r.task.toLowerCase()}`));
    return keys;
  }, [existingSchedule, existingSheet]);

  const loadIcsText = (text: string, label: string) => {
    setParseError('');
    setRawText(text);
    setFileName(label);
    const events = parseIcsContent(text, defaultDate);
    if (!events.length) {
      setParsed([]);
      setSelectedIds(new Set());
      setParseError('No VEVENT calendar entries were found. Make sure this is a valid .ics feed or file.');
      return;
    }
    setParsed(events);

    const hasSelected = events.some((e) => e.date === defaultDate);
    const hasToday = events.some((e) => e.date === todayStr());
    const nextScope: RangeScope = hasSelected ? 'selected' : hasToday ? 'today' : 'all';
    setScope(nextScope);

    const initialSelected = new Set<string>();
    events.forEach((e) => {
      const key = `${e.date}|${e.time}|${e.title.toLowerCase()}`;
      if (!duplicateKeys.has(key)) initialSelected.add(e.tempId);
    });
    setSelectedIds(initialSelected);
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || !files.length) return;
    const chunks: string[] = [];
    const names: string[] = [];
    for (const f of Array.from(files)) {
      if (f.size > 5 * 1024 * 1024) {
        setParseError(`File "${f.name}" is larger than 5 MB.`);
        continue;
      }
      chunks.push(await f.text());
      names.push(f.name);
    }
    if (chunks.length) {
      loadIcsText(chunks.join('\n'), names.join(', '));
    }
  };

  const handleFetchUrl = async () => {
    const cleanUrl = feedUrl.trim();
    if (!cleanUrl) return;
    setParseError('');
    setFetchingUrl(true);
    try {
      const resp = await fetch('/api/fetch-ics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: cleanUrl }),
      });
      const data = (await resp.json()) as { ics?: string; error?: string };
      if (!resp.ok || !data.ics) {
        setParseError(data.error || 'Could not fetch this calendar URL.');
        return;
      }
      loadIcsText(data.ics, feedName.trim() || 'Live .ics URL');
    } catch {
      setParseError('Network error while fetching the calendar feed. Check the URL and try again.');
    } finally {
      setFetchingUrl(false);
    }
  };

  const visibleEvents = useMemo(() => {
    const tStr = todayStr();
    const tmStr = tomorrowStr();
    const weekEnd = localDateOffset(7);
    return parsed.filter((ev) => {
      if (scope === 'selected') return ev.date === defaultDate;
      if (scope === 'today') return ev.date === tStr;
      if (scope === 'tomorrow') return ev.date === tmStr;
      if (scope === 'week') return ev.date >= tStr && ev.date <= weekEnd;
      return true;
    });
  }, [parsed, scope, defaultDate]);

  const checkedVisibleEvents = useMemo(
    () => visibleEvents.filter((e) => selectedIds.has(e.tempId)),
    [visibleEvents, selectedIds]
  );

  const toggleEvent = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllVisible = () => {
    const allChecked = visibleEvents.length > 0 && visibleEvents.every((e) => selectedIds.has(e.tempId));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      visibleEvents.forEach((e) => {
        if (allChecked) next.delete(e.tempId);
        else next.add(e.tempId);
      });
      return next;
    });
  };

  const updateEventMeta = (id: string, patch: { cat?: Category; prio?: Priority }) => {
    setParsed((prev) => prev.map((e) => (e.tempId === id ? { ...e, ...patch } : e)));
  };

  const handleConfirmImport = async () => {
    if (!checkedVisibleEvents.length) return;
    setImporting(true);
    try {
      await onImport(checkedVisibleEvents, target);
      if (inputMode === 'url' && saveAsFeed && feedUrl.trim() && !isDemo) {
        const alreadySaved = icsFeeds.some(
          (f) => f.url.toLowerCase() === feedUrl.trim().replace(/^webcal:\/\//i, 'https://').toLowerCase()
        );
        if (!alreadySaved) {
          await onSaveFeed(feedName.trim() || 'Live Calendar Feed', feedUrl.trim(), autoSync);
        }
      }
      setParsed([]);
      setRawText('');
      setFileName('');
      setSelectedIds(new Set());
      onClose();
    } finally {
      setImporting(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Import .ics schedule"
    >
      <div className="surface-card rounded-3xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-[var(--line)]">
          <div>
            <p className="font-mono-data text-[11px] text-[var(--lime)] tracking-wider">
              ICS Schedule Import &amp; Live Feeds
            </p>
            <h2 className="text-xl font-bold text-[var(--ink-strong)] mt-0.5">
              Import your day from a file or live URL
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {/* Input mode tabs + quick sample */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="surface-sub inline-flex p-1 rounded-xl gap-1">
              <button
                type="button"
                onClick={() => setInputMode('file')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                  inputMode === 'file' ? 'bg-[var(--panel-2)] text-[var(--lime)]' : 'text-[var(--muted)] hover:text-[var(--ink-strong)]'
                }`}
              >
                Upload .ics file
              </button>
              <button
                type="button"
                onClick={() => setInputMode('url')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                  inputMode === 'url' ? 'bg-[var(--panel-2)] text-[var(--lime)]' : 'text-[var(--muted)] hover:text-[var(--ink-strong)]'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                Live URL
              </button>
              <button
                type="button"
                onClick={() => setInputMode('paste')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                  inputMode === 'paste' ? 'bg-[var(--panel-2)] text-[var(--lime)]' : 'text-[var(--muted)] hover:text-[var(--ink-strong)]'
                }`}
              >
                Paste .ics text
              </button>
            </div>
            <button
              type="button"
              onClick={() => loadIcsText(generateSampleIcsForDate(defaultDate), `sample-${defaultDate}.ics`)}
              className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs text-[var(--blue)] cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Try sample ({fmtDate(defaultDate)})
            </button>
          </div>

          {inputMode === 'file' && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                void handleFiles(e.dataTransfer.files);
              }}
              onClick={() => fileRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition ${
                dragging
                  ? 'border-[var(--lime)] bg-[var(--lime)]/10'
                  : 'border-[var(--line)] bg-[var(--input-bg)] hover:border-[var(--blue)]'
              }`}
            >
              <input
                ref={fileRef}
                type="file"
                accept=".ics,text/calendar"
                multiple
                className="hidden"
                onChange={(e) => {
                  void handleFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              <Upload className="w-8 h-8 text-[var(--blue)] mx-auto mb-3" />
              <p className="text-sm font-semibold text-[var(--ink-strong)]">
                {fileName ? `Loaded: ${fileName}` : 'Drop .ics file(s) here or click to browse'}
              </p>
              <p className="text-xs text-[var(--muted)] mt-1">
                Works with Google Calendar, Apple Calendar, Outlook, and university timetables (recurring events supported).
              </p>
            </div>
          )}

          {inputMode === 'url' && (
            <div className="space-y-4">
              <div className="surface-sub rounded-2xl p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_2fr] gap-2.5">
                  <input
                    value={feedName}
                    onChange={(e) => setFeedName(e.target.value)}
                    placeholder="Feed name (e.g. Work Calendar)"
                    className="vdm-input rounded-xl px-3 py-2 text-xs"
                  />
                  <input
                    value={feedUrl}
                    onChange={(e) => setFeedUrl(e.target.value)}
                    placeholder="https://... or webcal://... secret .ics address"
                    className="vdm-input rounded-xl px-3 py-2 text-xs font-mono-data"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--muted)]">
                    {!isDemo && (
                      <>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={saveAsFeed}
                            onChange={(e) => setSaveAsFeed(e.target.checked)}
                            className="accent-[var(--lime)]"
                          />
                          Save as live subscription
                        </label>
                        {saveAsFeed && (
                          <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={autoSync}
                              onChange={(e) => setAutoSync(e.target.checked)}
                              className="accent-[var(--blue)]"
                            />
                            Auto-sync on open
                          </label>
                        )}
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={!feedUrl.trim() || fetchingUrl}
                    onClick={() => void handleFetchUrl()}
                    className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${fetchingUrl ? 'animate-spin' : ''}`} />
                    {fetchingUrl ? 'Fetching...' : 'Fetch & preview'}
                  </button>
                </div>
                <p className="text-[11px] text-[var(--muted)]">
                  Paste your read-only secret iCal/ICS URL from Google Calendar, Outlook, or Apple iCloud.
                </p>
              </div>

              {icsFeeds.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                    Saved Live Subscriptions ({icsFeeds.length})
                  </div>
                  {icsFeeds.map((feed) => (
                    <div
                      key={feed.id}
                      className="surface-sub rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-[var(--ink-strong)] truncate">
                          {feed.name}
                          {feed.autoSync && (
                            <span className="ml-2 text-[10px] font-mono-data text-[var(--lime)]">
                              auto-sync
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] font-mono-data text-[var(--muted)] truncate">
                          {feed.lastSynced ? `Last synced: ${feed.lastSynced}` : 'Not synced yet'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={syncingFeedId === feed.id}
                          onClick={async () => {
                            setSyncingFeedId(feed.id);
                            try {
                              await onSyncFeed(feed);
                            } finally {
                              setSyncingFeedId('');
                            }
                          }}
                          className="btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] cursor-pointer"
                        >
                          <RefreshCw className={`w-3 h-3 ${syncingFeedId === feed.id ? 'animate-spin' : ''}`} />
                          Sync
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteFeed(feed.id)}
                          className="p-1.5 rounded-lg text-[var(--red)] hover:bg-[var(--red)]/15 cursor-pointer"
                          aria-label={`Remove ${feed.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {inputMode === 'paste' && (
            <div className="space-y-2.5">
              <textarea
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={'BEGIN:VCALENDAR\nBEGIN:VEVENT\nDTSTART:20261229T093000\nDTEND:20261229T103000\nSUMMARY:Morning Standup\nEND:VEVENT\nEND:VCALENDAR'}
                className="vdm-input w-full rounded-xl p-3 font-mono-data text-xs h-36 resize-y"
              />
              <button
                type="button"
                onClick={() => loadIcsText(rawText, 'Pasted .ics text')}
                className="btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs cursor-pointer"
              >
                <FileUp className="w-4 h-4" />
                Parse schedule
              </button>
            </div>
          )}

          {parseError && (
            <div className="rounded-xl px-4 py-3 text-xs bg-rose-500/15 border border-rose-500/40 text-rose-400">
              {parseError}
            </div>
          )}

          {/* Filter & Target Controls */}
          {parsed.length > 0 && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--line)]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-[var(--muted)] mr-1">Filter:</span>
                  {(
                    [
                      ['selected', fmtDate(defaultDate)],
                      ['today', 'Today'],
                      ['tomorrow', 'Tomorrow'],
                      ['week', 'Next 7 days'],
                      ['all', `All (${parsed.length})`],
                    ] as [RangeScope, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setScope(val)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer whitespace-nowrap transition ${
                        scope === val
                          ? 'bg-[var(--panel-2)] border-[var(--lime)] text-[var(--lime)]'
                          : 'border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink-strong)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-[var(--muted)]">Add to:</span>
                  <select
                    value={target}
                    onChange={(e) => setTarget(e.target.value as ImportTarget)}
                    className="vdm-input rounded-lg px-2.5 py-1.5 text-xs"
                  >
                    <option value="both">Calendar &amp; Day Sheet</option>
                    <option value="calendar">Calendar only</option>
                    <option value="sheet">Day Sheet only</option>
                  </select>
                </div>
              </div>

              {/* Parsed Preview Table */}
              <div className="overflow-x-auto border border-[var(--line)] rounded-2xl bg-[var(--input-bg)]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--line)] text-[var(--muted)] font-mono-data text-[11px]">
                      <th className="py-2.5 px-3 w-10">
                        <input
                          type="checkbox"
                          checked={
                            visibleEvents.length > 0 &&
                            visibleEvents.every((e) => selectedIds.has(e.tempId))
                          }
                          onChange={toggleAllVisible}
                          className="accent-[var(--lime)] w-4 h-4 cursor-pointer"
                          aria-label="Select all visible events"
                        />
                      </th>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Time</th>
                      <th className="py-2.5 px-3">Event</th>
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3">Priority</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleEvents.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-[var(--muted)]">
                          No events found for this date filter. Switch to <strong>Next 7 days</strong> or <strong>All</strong> above.
                        </td>
                      </tr>
                    ) : (
                      visibleEvents.slice(0, 120).map((ev) => {
                        const isDup = duplicateKeys.has(
                          `${ev.date}|${ev.time}|${ev.title.toLowerCase()}`
                        );
                        const checked = selectedIds.has(ev.tempId);
                        return (
                          <tr
                            key={ev.tempId}
                            className={`border-b border-[var(--line)]/50 hover:bg-[var(--panel-2)]/50 ${
                              isDup ? 'opacity-65' : ''
                            }`}
                          >
                            <td className="py-2.5 px-3">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleEvent(ev.tempId)}
                                className="accent-[var(--lime)] w-4 h-4 cursor-pointer"
                              />
                            </td>
                            <td className="py-2.5 px-3 font-mono-data whitespace-nowrap text-[var(--muted)]">
                              {ev.date}
                            </td>
                            <td className="py-2.5 px-3 font-mono-data whitespace-nowrap text-[var(--blue)]">
                              {ev.isAllDay
                                ? 'All day'
                                : `${fmtTime(ev.time, prefs.timeFormat)}${ev.endTime ? ` – ${fmtTime(ev.endTime, prefs.timeFormat)}` : ''}`}
                            </td>
                            <td className="py-2.5 px-3 min-w-[200px]">
                              <div className="font-semibold text-[var(--ink-strong)] flex items-center gap-1.5 flex-wrap">
                                <span>{ev.title}</span>
                                {ev.isRecurringInstance && (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] font-mono-data text-[var(--purple)]">
                                    <Repeat className="w-3 h-3" /> repeat
                                  </span>
                                )}
                                {isDup && (
                                  <span className="text-[10px] font-mono-data text-[var(--orange)]">
                                    · already added
                                  </span>
                                )}
                              </div>
                              {ev.location && (
                                <div className="text-[11px] text-[var(--muted)] flex items-center gap-1 mt-0.5">
                                  <MapPin className="w-3 h-3 shrink-0" />
                                  <span className="truncate max-w-[280px]">{ev.location}</span>
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3">
                              <select
                                value={ev.cat}
                                onChange={(e) =>
                                  updateEventMeta(ev.tempId, { cat: e.target.value as Category })
                                }
                                className="vdm-input rounded-lg px-2 py-1 text-[11px]"
                              >
                                <option value="work">{prefs.catLabels.work}</option>
                                <option value="study">{prefs.catLabels.study}</option>
                                <option value="health">{prefs.catLabels.health}</option>
                                <option value="personal">{prefs.catLabels.personal}</option>
                              </select>
                            </td>
                            <td className="py-2.5 px-3">
                              <select
                                value={ev.prio}
                                onChange={(e) =>
                                  updateEventMeta(ev.tempId, { prio: e.target.value as Priority })
                                }
                                className="vdm-input rounded-lg px-2 py-1 text-[11px]"
                              >
                                <option value="high">High</option>
                                <option value="normal">Normal</option>
                              </select>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
                {visibleEvents.length > 120 && (
                  <p className="text-center text-[11px] text-[var(--muted)] py-2">
                    Showing first 120 of {visibleEvents.length} events. Narrow your date filter for more control.
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-[var(--line)] bg-[var(--surface-sub)]">
          <p className="text-xs text-[var(--muted)] font-mono-data">
            {checkedVisibleEvents.length} event(s) selected for import
          </p>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary px-4 py-2 rounded-xl text-xs cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!checkedVisibleEvents.length || importing}
              onClick={() => void handleConfirmImport()}
              className="btn-primary inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {importing ? (
                <span>Saving...</span>
              ) : (
                <>
                  <CalendarPlus className="w-4 h-4" />
                  <span>
                    Import {checkedVisibleEvents.length > 0 ? checkedVisibleEvents.length : ''} to{' '}
                    {target === 'both' ? 'Calendar & Sheet' : target === 'calendar' ? 'Calendar' : 'Day Sheet'}
                  </span>
                  <Check className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
