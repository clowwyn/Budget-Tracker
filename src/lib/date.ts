export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const pad2 = (value: number): string => String(value).padStart(2, '0');

/** Local date key `YYYY-MM-DD`. */
export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function todayKey(now: Date = new Date()): string {
  return toDateKey(now);
}

/** Parse a local date key (`YYYY-MM-DD`) at local midnight. */
export function parseDateKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  if (!year || !month || !day) return new Date(Number.NaN);
  return new Date(year, month - 1, day);
}

export function isValidDateKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const date = parseDateKey(key);
  return !Number.isNaN(date.getTime()) && toDateKey(date) === key;
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

/** Add months to a `YYYY-MM-DD` key, clamping to the last valid day. */
export function addMonthsToDateKey(dateKey: string, months: number): string {
  const base = parseDateKey(dateKey);
  if (Number.isNaN(base.getTime())) return dateKey;
  const targetMonthIndex = base.getMonth() + months;
  const targetYear = base.getFullYear() + Math.floor(targetMonthIndex / 12);
  const targetMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDay = new Date(targetYear, targetMonth + 1, 0).getDate();
  const day = Math.min(base.getDate(), lastDay);
  return `${targetYear}-${pad2(targetMonth + 1)}-${pad2(day)}`;
}

/** Whole days from today's local midnight until a date key (negative = past). */
export function daysUntil(dateKey: string, from: Date = new Date()): number {
  const target = parseDateKey(dateKey);
  const base = startOfDay(from);
  return Math.round((target.getTime() - base.getTime()) / 86_400_000);
}

/** Parse either a date key or an ISO timestamp into a local Date. */
export function toDate(value: string | Date): Date {
  if (value instanceof Date) return value;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return parseDateKey(value);
  return new Date(value);
}

export function formatMonthYear(year: number, month: number): string {
  return `${MONTH_NAMES[((month % 12) + 12) % 12]} ${year}`;
}

export function formatMonthShort(year: number, month: number): string {
  return `${MONTH_NAMES[((month % 12) + 12) % 12].slice(0, 3)} ${String(year).slice(2)}`;
}

export function formatDateShort(value: string | Date): string {
  const date = toDate(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatDateLong(value: string | Date): string {
  const date = toDate(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDateTime(iso: string | Date): string {
  const date = toDate(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const day = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${day} · ${time}`;
}

/** "Today" / "Yesterday" / "Mar 14" for transaction lists. */
export function relativeDay(value: string | Date, now: Date = new Date()): string {
  const date = toDate(value);
  if (Number.isNaN(date.getTime())) return '—';
  const diff = Math.round(
    (startOfDay(date).getTime() - startOfDay(now).getTime()) / 86_400_000,
  );
  if (diff === 0) return 'Today';
  if (diff === -1) return 'Yesterday';
  if (diff === -2) return '2 days ago';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function timeOfDay(value: string | Date): string {
  const date = toDate(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

export type DueTone = 'paid' | 'overdue' | 'today' | 'soon' | 'upcoming' | 'snoozed';

export interface DueStatus {
  label: string;
  tone: DueTone;
  days: number;
}

/** Human status for a reminder due date. */
export function dueStatus(
  dueDate: string,
  options: { isPaid?: boolean; snoozedUntil?: string; now?: Date } = {},
): DueStatus {
  const now = options.now ?? new Date();
  const days = daysUntil(dueDate, now);
  const today = todayKey(now);
  if (options.isPaid) return { label: 'Paid', tone: 'paid', days };
  if (options.snoozedUntil && options.snoozedUntil > today) {
    return { label: `Snoozed until ${formatDateShort(options.snoozedUntil)}`, tone: 'snoozed', days };
  }
  if (days < 0) return { label: `Overdue by ${Math.abs(days)}d`, tone: 'overdue', days };
  if (days === 0) return { label: 'Due today', tone: 'today', days };
  if (days === 1) return { label: 'Due tomorrow', tone: 'soon', days };
  if (days <= 3) return { label: `Due in ${days} days`, tone: 'soon', days };
  return { label: `Due in ${days} days`, tone: 'upcoming', days };
}

/** Weeks (Sunday-first) for a month calendar. Each cell is a day number or null. */
export function getMonthMatrix(year: number, month: number): Array<Array<number | null>> {
  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startWeekday = first.getDay();
  const cells: Array<number | null> = [];
  for (let i = 0; i < startWeekday; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: Array<Array<number | null>> = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export function monthKey(year: number, month: number): string {
  return `${year}-${pad2(month + 1)}`;
}
