import { daysUntil, formatMonthShort, todayKey } from '@/lib/date';
import {
  currencyDecimals,
  roundMoney,
  SUPPORTED_CURRENCIES,
  type CurrencyCode,
} from '@/lib/format';
import type { Reminder, Transaction, Wallet } from './types';

export function walletCurrency(wallet?: Pick<Wallet, 'currency'>): CurrencyCode {
  return wallet?.currency ?? 'PHP';
}

export function activeWallets(wallets: Wallet[]): Wallet[] {
  return wallets.filter((wallet) => !wallet.archived);
}

export function totalBalance(wallets: Wallet[]): number {
  return roundMoney(
    activeWallets(wallets).reduce((sum, wallet) => sum + wallet.balance, 0),
  );
}

export interface CurrencyTotal {
  currency: string;
  total: number;
  wallets: number;
}

/** Totals per currency (PHP, USD, JPY first, then supported order). */
export function currencyTotals(wallets: Wallet[]): CurrencyTotal[] {
  const map = new Map<string, { total: number; wallets: number }>();
  for (const wallet of activeWallets(wallets)) {
    const currency = walletCurrency(wallet);
    const entry = map.get(currency) ?? { total: 0, wallets: 0 };
    entry.total += wallet.balance;
    entry.wallets += 1;
    map.set(currency, entry);
  }
  const order = Array.from(new Set(['PHP', 'USD', 'JPY', ...SUPPORTED_CURRENCIES]));
  return Array.from(map.entries())
    .map(([currency, value]) => ({
      currency,
      total: roundMoney(value.total, currencyDecimals(currency)),
      wallets: value.wallets,
    }))
    .sort((a, b) => order.indexOf(a.currency) - order.indexOf(b.currency));
}

export function currentMonth(now: Date = new Date()): { year: number; month: number } {
  return { year: now.getFullYear(), month: now.getMonth() };
}

export function previousMonth(year: number, month: number): { year: number; month: number } {
  return month === 0 ? { year: year - 1, month: 11 } : { year, month: month - 1 };
}

export function nextMonth(year: number, month: number): { year: number; month: number } {
  return month === 11 ? { year: year + 1, month: 0 } : { year, month: month + 1 };
}

export function shiftMonth(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } {
  const total = year * 12 + month + delta;
  return { year: Math.floor(total / 12), month: ((total % 12) + 12) % 12 };
}

export function transactionInMonth(tx: Transaction, year: number, month: number): boolean {
  const date = new Date(tx.date);
  return !Number.isNaN(date.getTime()) && date.getFullYear() === year && date.getMonth() === month;
}

export interface MonthTotals {
  income: number;
  expenses: number;
  net: number;
  count: number;
  incomeCount: number;
  expenseCount: number;
}

/** Income & expense totals for a calendar month (transfers are not income or spending). */
export function monthTotals(transactions: Transaction[], year: number, month: number): MonthTotals {
  let income = 0;
  let expenses = 0;
  let incomeCount = 0;
  let expenseCount = 0;
  let count = 0;
  for (const tx of transactions) {
    if (!transactionInMonth(tx, year, month)) continue;
    count += 1;
    if (tx.type === 'income') {
      income += tx.amount;
      incomeCount += 1;
    } else if (tx.type === 'expense') {
      expenses += tx.amount;
      expenseCount += 1;
    }
  }
  return {
    income: roundMoney(income),
    expenses: roundMoney(expenses),
    net: roundMoney(income - expenses),
    count,
    incomeCount,
    expenseCount,
  };
}

/** Percentage change vs the previous value; null when there is no base. */
export function percentChange(current: number, previous: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || Math.abs(previous) < 0.005) {
    return null;
  }
  return ((current - previous) / Math.abs(previous)) * 100;
}

export interface CategorySlice {
  category: string;
  amount: number;
  pct: number;
  count: number;
}

export function categoryBreakdown(
  transactions: Transaction[],
  year: number,
  month: number,
): CategorySlice[] {
  const map = new Map<string, { amount: number; count: number }>();
  let total = 0;
  for (const tx of transactions) {
    if (tx.type !== 'expense' || !transactionInMonth(tx, year, month)) continue;
    const entry = map.get(tx.category) ?? { amount: 0, count: 0 };
    entry.amount += tx.amount;
    entry.count += 1;
    map.set(tx.category, entry);
    total += tx.amount;
  }
  return Array.from(map.entries())
    .map(([category, value]) => ({
      category,
      amount: roundMoney(value.amount),
      pct: total > 0 ? (value.amount / total) * 100 : 0,
      count: value.count,
    }))
    .sort((a, b) => b.amount - a.amount);
}

export interface CashflowPoint {
  year: number;
  month: number;
  label: string;
  income: number;
  expenses: number;
  net: number;
}

/** Last `count` months ending at the selected month (oldest first). */
export function cashflowSeries(
  transactions: Transaction[],
  endYear: number,
  endMonth: number,
  count = 6,
): CashflowPoint[] {
  const series: CashflowPoint[] = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const { year, month } = shiftMonth(endYear, endMonth, -offset);
    const totals = monthTotals(transactions, year, month);
    series.push({
      year,
      month,
      label: formatMonthShort(year, month),
      income: totals.income,
      expenses: totals.expenses,
      net: totals.net,
    });
  }
  return series;
}

export function sortedTransactions(transactions: Transaction[]): Transaction[] {
  return [...transactions].sort((a, b) => {
    const diff = new Date(b.date).getTime() - new Date(a.date).getTime();
    return diff !== 0 ? diff : b.id.localeCompare(a.id);
  });
}

export function walletName(wallets: Wallet[], id?: string): string {
  if (id == null) return 'Wallet';
  return wallets.find((wallet) => wallet.id === id)?.name ?? 'Deleted wallet';
}

export function walletById(wallets: Wallet[], id?: string): Wallet | undefined {
  if (id == null) return undefined;
  return wallets.find((wallet) => wallet.id === id);
}

/* -------------------------------------------------------------------------- */
/* Reminders                                                                  */
/* -------------------------------------------------------------------------- */

export function isSnoozed(reminder: Reminder, now: Date = new Date()): boolean {
  return Boolean(reminder.snoozedUntil && reminder.snoozedUntil > todayKey(now));
}

/** Unpaid, active (not snoozed) reminders due within `days` (overdue included). */
export function upcomingReminders(
  reminders: Reminder[],
  now: Date = new Date(),
  days = 7,
): Array<{ reminder: Reminder; daysLeft: number }> {
  return reminders
    .filter((reminder) => !reminder.isPaid && !isSnoozed(reminder, now))
    .map((reminder) => ({ reminder, daysLeft: daysUntil(reminder.dueDate, now) }))
    .filter((entry) => entry.daysLeft <= days)
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

/** Unpaid reminders that need attention soon (within 3 days or overdue). */
export function attentionCount(reminders: Reminder[], now: Date = new Date()): number {
  return reminders.filter((reminder) => {
    if (reminder.isPaid || isSnoozed(reminder, now)) return false;
    return daysUntil(reminder.dueDate, now) <= 3;
  }).length;
}

export type ReminderFilter =
  | 'all'
  | 'upcoming'
  | 'subscription'
  | 'utility'
  | 'rent'
  | 'lifestyle'
  | 'other';

/** Display order: active unpaid by due date, snoozed next, paid last. */
export function sortedReminders(reminders: Reminder[], now: Date = new Date()): Reminder[] {
  const rank = (reminder: Reminder): number => {
    if (reminder.isPaid) return 2;
    if (isSnoozed(reminder, now)) return 1;
    return 0;
  };
  return [...reminders].sort((a, b) => {
    const rankDiff = rank(a) - rank(b);
    if (rankDiff !== 0) return rankDiff;
    if (rank(a) === 2) {
      return new Date(b.paidDate ?? 0).getTime() - new Date(a.paidDate ?? 0).getTime();
    }
    return a.dueDate.localeCompare(b.dueDate);
  });
}

export function filterReminders(
  reminders: Reminder[],
  filter: ReminderFilter,
  now: Date = new Date(),
): Reminder[] {
  switch (filter) {
    case 'upcoming':
      return reminders.filter(
        (reminder) =>
          !reminder.isPaid && !isSnoozed(reminder, now) && daysUntil(reminder.dueDate, now) <= 7,
      );
    case 'all':
      return reminders;
    default:
      return reminders.filter((reminder) => reminder.category === filter);
  }
}

export function remindersForMonth(reminders: Reminder[], year: number, month: number): Reminder[] {
  const prefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  return reminders.filter((reminder) => reminder.dueDate.startsWith(prefix));
}

export interface ReminderSummary {
  total: number;
  paid: number;
  upcoming: number;
  count: number;
  paidCount: number;
  upcomingCount: number;
}

export function remindersSummary(
  reminders: Reminder[],
  year: number,
  month: number,
): ReminderSummary {
  const inMonth = remindersForMonth(reminders, year, month);
  let paid = 0;
  let upcoming = 0;
  let paidCount = 0;
  let upcomingCount = 0;
  for (const reminder of inMonth) {
    if (reminder.isPaid) {
      paid += reminder.amount;
      paidCount += 1;
    } else {
      upcoming += reminder.amount;
      upcomingCount += 1;
    }
  }
  return {
    total: roundMoney(paid + upcoming),
    paid: roundMoney(paid),
    upcoming: roundMoney(upcoming),
    count: inMonth.length,
    paidCount,
    upcomingCount,
  };
}
