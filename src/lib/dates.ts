import type { Timestamp } from 'firebase/firestore';
import { DAY_KEYS, type CurrencyCode, type DayKey } from '../types';

export const DAY_SHORT_LABELS: Record<DayKey, string> = {
  mon: 'Mon',
  tue: 'Tue',
  wed: 'Wed',
  thu: 'Thu',
  fri: 'Fri',
  sat: 'Sat',
};

export const DAY_INITIAL_LABELS: Record<DayKey, string> = {
  mon: 'M',
  tue: 'T',
  wed: 'W',
  thu: 'T',
  fri: 'F',
  sat: 'S',
};

export const DAY_FULL_LABELS: Record<DayKey, string> = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
};

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

/**
 * Returns the Monday YYYY-MM-DD key for the week containing `date`.
 * Sunday is mapped back to the current Mon–Sat work week.
 */
export function getWeekKey(date: Date = new Date()): string {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0, 0);
  const jsDay = copy.getDay(); // 0=Sun, 1=Mon ... 6=Sat
  const offset = jsDay === 0 ? -6 : 1 - jsDay;
  copy.setDate(copy.getDate() + offset);
  return toIsoDate(copy);
}

export function shiftWeekKey(weekKey: string, deltaWeeks: number): string {
  const monday = parseIsoDate(weekKey);
  monday.setDate(monday.getDate() + deltaWeeks * 7);
  return toIsoDate(monday);
}

export function getWeekDates(weekKey: string): Record<DayKey, Date> {
  const monday = parseIsoDate(weekKey);
  const result = {} as Record<DayKey, Date>;
  DAY_KEYS.forEach((dayKey, index) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + index);
    result[dayKey] = d;
  });
  return result;
}

export function getTodayDayKey(date: Date = new Date()): DayKey {
  const jsDay = date.getDay();
  if (jsDay === 0) return 'sat'; // Default to Saturday when viewed on Sunday
  return DAY_KEYS[jsDay - 1] || 'mon';
}

export function formatDayNumber(date: Date): string {
  return String(date.getDate());
}

export function formatShortDate(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatWeekRange(weekKey: string): string {
  const dates = getWeekDates(weekKey);
  const start = dates.mon;
  const end = dates.sat;
  const sameMonth = start.getMonth() === end.getMonth();
  const sameYear = start.getFullYear() === end.getFullYear();

  if (sameMonth && sameYear) {
    const month = start.toLocaleDateString('en-US', { month: 'short' });
    return `${month} ${start.getDate()}–${end.getDate()}, ${end.getFullYear()}`;
  }
  if (sameYear) {
    return `${formatShortDate(start)} – ${formatShortDate(end)}, ${end.getFullYear()}`;
  }
  return `${formatShortDate(start)}, ${start.getFullYear()} – ${formatShortDate(end)}, ${end.getFullYear()}`;
}

export function formatTime(ts?: Timestamp | null): string {
  if (!ts || typeof ts.toDate !== 'function') return '';
  return ts.toDate().toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatMoney(amount: number, currency: CurrencyCode): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (currency.length > 1) {
    return `${currency} ${formatted}`;
  }
  return `${currency}${formatted}`;
}
