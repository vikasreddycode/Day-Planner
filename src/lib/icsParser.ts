import { Category, LIMITS, Priority, trimStr } from './types';
import { toLocalDateStr, toLocalTimeStr } from './dates';

export interface ParsedIcsEvent {
  tempId: string;
  uid: string;
  title: string;
  date: string;
  time: string;
  endTime: string;
  isAllDay: boolean;
  location: string;
  description: string;
  cat: Category;
  prio: Priority;
  isRecurringInstance: boolean;
}

const DAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const;

function unfoldIcsLines(raw: string): string[] {
  const normalized = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rawLines = normalized.split('\n');
  const lines: string[] = [];
  for (const line of rawLines) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && lines.length > 0) {
      lines[lines.length - 1] += line.slice(1);
    } else if (line.trim().length > 0) {
      lines.push(line);
    }
  }
  return lines;
}

function unescapeIcsText(value: string): string {
  return value
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim();
}

function parseIcsDateValue(
  value: string,
  params: string
): { date: Date; isAllDay: boolean } | null {
  const v = value.trim();
  const isDateOnly =
    /VALUE=DATE(?![A-Z-])/i.test(params) || /^\d{8}$/.test(v);

  if (isDateOnly) {
    const m = v.match(/^(\d{4})(\d{2})(\d{2})$/);
    if (!m) return null;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 9, 0, 0, 0);
    return { date: d, isAllDay: true };
  }

  const m = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/i);
  if (!m) return null;

  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  const hour = Number(m[4]);
  const minute = Number(m[5]);
  const second = Number(m[6] || 0);
  const isUtc = Boolean(m[7]);

  if (isUtc) {
    return {
      date: new Date(Date.UTC(year, month, day, hour, minute, second)),
      isAllDay: false,
    };
  }

  // Respect TZID if it can be resolved accurately with Intl.DateTimeFormat
  const tzMatch = params.match(/TZID=([^;:]+)/i);
  if (tzMatch) {
    const tz = tzMatch[1].replace(/^"|"$/g, '').trim();
    try {
      const approxUtc = new Date(Date.UTC(year, month, day, hour, minute, second));
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        hour12: false,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }).formatToParts(approxUtc);
      const get = (type: string) => Number(parts.find((p) => p.type === type)?.value || 0);
      const tzAsUtc = Date.UTC(
        get('year'),
        get('month') - 1,
        get('day'),
        get('hour') === 24 ? 0 : get('hour'),
        get('minute'),
        get('second')
      );
      const offsetMs = tzAsUtc - approxUtc.getTime();
      return {
        date: new Date(approxUtc.getTime() - offsetMs),
        isAllDay: false,
      };
    } catch {
      // Fallback to local wall-clock time if TZID is a Windows alias or unknown
    }
  }

  return {
    date: new Date(year, month, day, hour, minute, second),
    isAllDay: false,
  };
}

function guessCategory(title: string, desc: string, categories: string): Category {
  const hay = `${title} ${desc} ${categories}`.toLowerCase();
  if (/\b(gym|workout|run|jog|yoga|walk|doctor|dentist|health|med|sleep|swim|cricket|football|fitness|exercise|therapy)\b/.test(hay)) {
    return 'health';
  }
  if (/\b(study|lecture|class|course|exam|quiz|assignment|dsa|leetcode|read|tutorial|research|lab|college|university|revision|prep|practice|homework|bootcamp|workshop)\b/.test(hay)) {
    return 'study';
  }
  if (/\b(dinner|lunch|breakfast|birthday|party|family|friend|movie|trip|travel|flight|shopping|errand|coffee|personal|call mom|call dad|appointment|haircut|grocery)\b/.test(hay)) {
    return 'personal';
  }
  return 'work';
}

function guessPriority(title: string, desc: string, icsPriority: string): Priority {
  const p = Number(icsPriority);
  if (Number.isFinite(p) && p >= 1 && p <= 4) return 'high';
  const hay = `${title} ${desc}`.toLowerCase();
  if (/\b(urgent|important|deadline|exam|interview|review|demo|launch|presentation|final|critical|client|standup|1:1|submission|due)\b/.test(hay)) {
    return 'high';
  }
  return 'normal';
}

interface RawEvent {
  uid: string;
  summary: string;
  dtStartRaw: string;
  dtStartParams: string;
  dtEndRaw: string;
  dtEndParams: string;
  location: string;
  description: string;
  categories: string;
  priority: string;
  rrule: string;
  exdates: Set<string>;
}

function expandRRule(
  baseStart: Date,
  durationMs: number,
  isAllDay: boolean,
  rruleStr: string,
  exdates: Set<string>,
  windowStart: Date,
  windowEnd: Date
): { start: Date; end: Date }[] {
  const map: Record<string, string> = {};
  rruleStr.split(';').forEach((part) => {
    const [k, v] = part.split('=');
    if (k && v) map[k.toUpperCase()] = v.toUpperCase();
  });

  const freq = map['FREQ'];
  const interval = Math.max(1, Math.min(365, Number(map['INTERVAL']) || 1));
  const count = map['COUNT'] ? Math.max(1, Math.min(300, Number(map['COUNT']))) : 300;
  let until: Date | null = null;
  if (map['UNTIL']) {
    const parsedUntil = parseIcsDateValue(map['UNTIL'], '');
    if (parsedUntil) until = parsedUntil.date;
  }
  const byDayList = map['BYDAY']
    ? map['BYDAY'].split(',').map((s) => s.replace(/[^A-Z]/g, '').slice(-2)).filter(Boolean)
    : [];

  const results: { start: Date; end: Date }[] = [];
  let produced = 0;

  if (freq === 'DAILY') {
    const cursor = new Date(baseStart);
    let safety = 0;
    while (safety++ < 500 && produced < count) {
      if (until && cursor > until) break;
      if (cursor > windowEnd) break;
      const ds = toLocalDateStr(cursor);
      if (!exdates.has(ds) && cursor >= windowStart) {
        results.push({ start: new Date(cursor), end: new Date(cursor.getTime() + durationMs) });
      }
      produced++;
      cursor.setDate(cursor.getDate() + interval);
    }
    return results;
  }

  if (freq === 'WEEKLY') {
    const allowedDays = byDayList.length
      ? new Set(byDayList.map((code) => DAY_CODES.indexOf(code as typeof DAY_CODES[number])).filter((i) => i >= 0))
      : new Set([baseStart.getDay()]);

    const cursor = new Date(baseStart);
    // Start of week (Sunday) of baseStart
    cursor.setDate(cursor.getDate() - cursor.getDay());
    let safety = 0;
    while (safety++ < 200 && produced < count) {
      for (let d = 0; d < 7; d++) {
        const occ = new Date(cursor);
        occ.setDate(cursor.getDate() + d);
        occ.setHours(baseStart.getHours(), baseStart.getMinutes(), baseStart.getSeconds(), 0);
        if (occ < baseStart) continue;
        if (until && occ > until) return results;
        if (occ > windowEnd) return results;
        if (!allowedDays.has(occ.getDay())) continue;
        const ds = toLocalDateStr(occ);
        if (!exdates.has(ds) && occ >= windowStart) {
          results.push({ start: occ, end: new Date(occ.getTime() + durationMs) });
        }
        produced++;
        if (produced >= count) return results;
      }
      cursor.setDate(cursor.getDate() + 7 * interval);
    }
    return results;
  }

  if (freq === 'MONTHLY') {
    const cursor = new Date(baseStart);
    let safety = 0;
    while (safety++ < 120 && produced < count) {
      if (until && cursor > until) break;
      if (cursor > windowEnd) break;
      const ds = toLocalDateStr(cursor);
      if (!exdates.has(ds) && cursor >= windowStart) {
        results.push({ start: new Date(cursor), end: new Date(cursor.getTime() + durationMs) });
      }
      produced++;
      cursor.setMonth(cursor.getMonth() + interval);
    }
    return results;
  }

  // Fallback: just base event if it falls inside window
  if (isAllDay || baseStart >= windowStart) {
    results.push({ start: baseStart, end: new Date(baseStart.getTime() + durationMs) });
  }
  return results;
}

export function parseIcsContent(rawText: string, centerDateStr?: string): ParsedIcsEvent[] {
  if (!rawText || !rawText.includes('VEVENT')) {
    return [];
  }

  const lines = unfoldIcsLines(rawText);
  const rawEvents: RawEvent[] = [];
  let current: RawEvent | null = null;
  let inAlarm = false;

  for (const line of lines) {
    const upper = line.toUpperCase();
    if (upper === 'BEGIN:VEVENT') {
      current = {
        uid: '',
        summary: '',
        dtStartRaw: '',
        dtStartParams: '',
        dtEndRaw: '',
        dtEndParams: '',
        location: '',
        description: '',
        categories: '',
        priority: '',
        rrule: '',
        exdates: new Set(),
      };
      inAlarm = false;
      continue;
    }
    if (upper === 'END:VEVENT') {
      if (current && current.dtStartRaw) rawEvents.push(current);
      current = null;
      inAlarm = false;
      continue;
    }
    if (!current) continue;
    if (upper === 'BEGIN:VALARM') {
      inAlarm = true;
      continue;
    }
    if (upper === 'END:VALARM') {
      inAlarm = false;
      continue;
    }
    if (inAlarm) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const keyPart = line.slice(0, colonIdx);
    const value = line.slice(colonIdx + 1);
    const semiIdx = keyPart.indexOf(';');
    const key = (semiIdx === -1 ? keyPart : keyPart.slice(0, semiIdx)).toUpperCase();
    const params = semiIdx === -1 ? '' : keyPart.slice(semiIdx + 1);

    switch (key) {
      case 'UID':
        current.uid = value.trim();
        break;
      case 'SUMMARY':
        current.summary = unescapeIcsText(value);
        break;
      case 'DTSTART':
        current.dtStartRaw = value.trim();
        current.dtStartParams = params;
        break;
      case 'DTEND':
        current.dtEndRaw = value.trim();
        current.dtEndParams = params;
        break;
      case 'LOCATION':
        current.location = unescapeIcsText(value);
        break;
      case 'DESCRIPTION':
        current.description = unescapeIcsText(value);
        break;
      case 'CATEGORIES':
        current.categories = unescapeIcsText(value);
        break;
      case 'PRIORITY':
        current.priority = value.trim();
        break;
      case 'RRULE':
        current.rrule = value.trim();
        break;
      case 'EXDATE': {
        value.split(',').forEach((part) => {
          const parsed = parseIcsDateValue(part.trim(), params);
          if (parsed) current?.exdates.add(toLocalDateStr(parsed.date));
        });
        break;
      }
      default:
        break;
    }
  }

  // Expansion window for recurring events: 30 days before to 60 days after centerDate (or today)
  const center = centerDateStr ? new Date(`${centerDateStr}T12:00:00`) : new Date();
  const windowStart = new Date(center);
  windowStart.setDate(windowStart.getDate() - 30);
  windowStart.setHours(0, 0, 0, 0);
  const windowEnd = new Date(center);
  windowEnd.setDate(windowEnd.getDate() + 60);
  windowEnd.setHours(23, 59, 59, 999);

  const parsed: ParsedIcsEvent[] = [];

  for (const ev of rawEvents) {
    const startParsed = parseIcsDateValue(ev.dtStartRaw, ev.dtStartParams);
    if (!startParsed) continue;

    const endParsed = ev.dtEndRaw ? parseIcsDateValue(ev.dtEndRaw, ev.dtEndParams) : null;
    const durationMs =
      endParsed && endParsed.date > startParsed.date
        ? endParsed.date.getTime() - startParsed.date.getTime()
        : startParsed.isAllDay
          ? 24 * 60 * 60 * 1000
          : 60 * 60 * 1000;

    const title = trimStr(ev.summary || 'Untitled Calendar Event', LIMITS.title);
    const location = trimStr(ev.location, LIMITS.location);
    const description = trimStr(ev.description, LIMITS.description);
    const cat = guessCategory(title, `${description} ${location}`, ev.categories);
    const prio = guessPriority(title, description, ev.priority);
    const uid = trimStr(ev.uid, LIMITS.icsUid);

    if (ev.rrule) {
      const instances = expandRRule(
        startParsed.date,
        durationMs,
        startParsed.isAllDay,
        ev.rrule,
        ev.exdates,
        windowStart,
        windowEnd
      );
      instances.forEach((inst, idx) => {
        const ds = toLocalDateStr(inst.start);
        const startTime = startParsed.isAllDay ? '09:00' : toLocalTimeStr(inst.start);
        const endTime = startParsed.isAllDay ? '' : toLocalTimeStr(inst.end);
        parsed.push({
          tempId: `${uid || title}_${ds}_${startTime}_${idx}`,
          uid,
          title,
          date: ds,
          time: startTime,
          endTime: endTime === startTime ? '' : endTime,
          isAllDay: startParsed.isAllDay,
          location,
          description,
          cat,
          prio,
          isRecurringInstance: true,
        });
      });
    } else {
      const ds = toLocalDateStr(startParsed.date);
      const startTime = startParsed.isAllDay ? '09:00' : toLocalTimeStr(startParsed.date);
      const endDate = new Date(startParsed.date.getTime() + durationMs);
      const endTime = startParsed.isAllDay ? '' : toLocalTimeStr(endDate);
      parsed.push({
        tempId: `${uid || title}_${ds}_${startTime}`,
        uid,
        title,
        date: ds,
        time: startTime,
        endTime: endTime === startTime ? '' : endTime,
        isAllDay: startParsed.isAllDay,
        location,
        description,
        cat,
        prio,
        isRecurringInstance: false,
      });
    }
  }

  return parsed.sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`));
}

export function generateSampleIcsForDate(dateStr: string): string {
  const compact = dateStr.replace(/-/g, '');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//VickyDaymarkSystem//Schedule Export//EN',
    'BEGIN:VEVENT',
    `UID:demo-standup-${compact}@vickydaymark`,
    `DTSTART:${compact}T093000`,
    `DTEND:${compact}T100000`,
    'SUMMARY:Daily Team Standup',
    'LOCATION:Google Meet',
    'DESCRIPTION:Sync blockers and top goals for the day',
    'END:VEVENT',
    'BEGIN:VEVENT',
    `UID:demo-deepwork-${compact}@vickydaymark`,
    `DTSTART:${compact}T103000`,
    `DTEND:${compact}T123000`,
    'SUMMARY:Deep Work: Core Project Milestone',
    'DESCRIPTION:Important focus block — notifications off',
    'PRIORITY:2',
    'END:VEVENT',
    'BEGIN:VEVENT',
    `UID:demo-study-${compact}@vickydaymark`,
    `DTSTART:${compact}T183000`,
    `DTEND:${compact}T193000`,
    'SUMMARY:DSA & System Design Study',
    'LOCATION:Desk',
    'DESCRIPTION:Practice 2 problems and review notes',
    'END:VEVENT',
    'BEGIN:VEVENT',
    `UID:demo-gym-${compact}@vickydaymark`,
    `DTSTART:${compact}T200000`,
    `DTEND:${compact}T210000`,
    'SUMMARY:Evening Gym Workout',
    'LOCATION:Fitness Studio',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function exportScheduleToIcs(
  events: { date: string; time: string; endTime?: string; title: string; location?: string; description?: string; icsUid?: string }[],
  calendarName = 'VickyDaymarkSystem'
): string {
  const escIcs = (s: string) =>
    s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//VickyDaymarkSystem//${calendarName}//EN`,
    `X-WR-CALNAME:${calendarName}`,
  ];
  events.forEach((ev, i) => {
    const compactDate = ev.date.replace(/-/g, '');
    const startClock = ev.time.replace(':', '') + '00';
    let endClock = '';
    if (ev.endTime && /^\d{2}:\d{2}$/.test(ev.endTime)) {
      endClock = ev.endTime.replace(':', '') + '00';
    } else {
      const [h, m] = ev.time.split(':').map(Number);
      const nextH = (h + 1) % 24;
      endClock = `${String(nextH).padStart(2, '0')}${String(m).padStart(2, '0')}00`;
    }
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${ev.icsUid || `vdm-${compactDate}-${i}@vickydaymark`}`);
    lines.push(`DTSTART:${compactDate}T${startClock}`);
    lines.push(`DTEND:${compactDate}T${endClock}`);
    lines.push(`SUMMARY:${escIcs(ev.title)}`);
    if (ev.location) lines.push(`LOCATION:${escIcs(ev.location)}`);
    if (ev.description) lines.push(`DESCRIPTION:${escIcs(ev.description)}`);
    lines.push('END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
