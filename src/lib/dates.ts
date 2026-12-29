import { CURRENCIES, CurrencyCode, TimeFormat } from './types';

export function localDateOffset(offset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const todayStr = (): string => localDateOffset(0);
export const yesterdayStr = (): string => localDateOffset(-1);
export const tomorrowStr = (): string => localDateOffset(1);

export function isValidDateStr(s: unknown): s is string {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(s ?? ''));
}

export function isValidTimeStr(t: unknown): t is string {
  return /^\d{2}:\d{2}$/.test(String(t ?? ''));
}

export function toLocalDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function toLocalTimeStr(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function fmtDate(s: string): string {
  if (!isValidDateStr(s)) return '—';
  return new Date(`${s}T12:00:00`).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function fmtShortDay(s: string): string {
  if (!isValidDateStr(s)) return '';
  return new Date(`${s}T12:00:00`).toLocaleDateString(undefined, {
    weekday: 'short',
  });
}

export function fmtTime12(t: string): string {
  if (!isValidTimeStr(t)) return t || '—';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}

export function fmtTime(t: string, format: TimeFormat = '12h'): string {
  if (!isValidTimeStr(t)) return t || '—';
  return format === '24h' ? t : fmtTime12(t);
}

export function lastDays(n = 7): string[] {
  const arr: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    arr.push(localDateOffset(-i));
  }
  return arr;
}

export function currencySymbol(code: CurrencyCode = 'INR'): string {
  return CURRENCIES.find((c) => c.code === code)?.symbol ?? '₹';
}

export function money(n: number, code: CurrencyCode = 'INR'): string {
  const locale = code === 'INR' ? 'en-IN' : 'en-US';
  return `${currencySymbol(code)}${Number(n || 0).toLocaleString(locale, {
    maximumFractionDigits: code === 'JPY' ? 0 : 0,
  })}`;
}
