import { describe, expect, it } from 'vitest';
import {
  attentionCount,
  cashflowSeries,
  categoryBreakdown,
  currencyTotals,
  filterReminders,
  monthTotals,
  percentChange,
  previousMonth,
  remindersForMonth,
  remindersSummary,
  shiftMonth,
  sortedReminders,
  totalBalance,
  upcomingReminders,
} from './selectors';
import type { Reminder, Transaction, Wallet } from './types';

const NOW = new Date(2027, 0, 15, 10, 0, 0);
const iso = (year: number, month: number, day: number) => new Date(year, month, day, 12, 0, 0).toISOString();

const wallets: Wallet[] = [
  { id: 'w1', name: 'BDO', balance: 1000.1, type: 'bank', color: '#fff', currency: 'PHP' },
  { id: 'w2', name: 'GCash', balance: 250.25, type: 'wallet', color: '#fff', currency: 'PHP' },
  { id: 'w3', name: 'Wise', balance: 100, type: 'bank', color: '#fff', currency: 'USD' },
];

const transactions: Transaction[] = [
  { id: 'tx1', amount: 5000, type: 'income', category: 'Salary', accountId: 'w1', merchant: 'Payroll', date: iso(2027, 0, 2) },
  { id: 'tx2', amount: 1200, type: 'expense', category: 'Groceries', accountId: 'w1', merchant: 'Landers', date: iso(2027, 0, 3) },
  { id: 'tx3', amount: 300, type: 'expense', category: 'Dining', accountId: 'w2', merchant: 'Cafe', date: iso(2027, 0, 5) },
  { id: 'tx4', amount: 200, type: 'expense', category: 'Dining', accountId: 'w2', merchant: 'Bistro', date: iso(2027, 0, 6) },
  { id: 'tx5', amount: 1000, type: 'transfer', category: 'Transfer', accountId: 'w1', toAccountId: 'w2', merchant: 'Move', date: iso(2027, 0, 8) },
  { id: 'tx6', amount: 4000, type: 'income', category: 'Salary', accountId: 'w1', merchant: 'Payroll', date: iso(2026, 11, 2) },
  { id: 'tx7', amount: 1500, type: 'expense', category: 'Bills', accountId: 'w1', merchant: 'Rent', date: iso(2026, 11, 5) },
];

const reminders: Reminder[] = [
  { id: 'r1', name: 'Spotify', amount: 185, dueDate: '2027-01-15', category: 'subscription', accountId: 'w2', autoRenew: true, isPaid: false, icon: 'music' },
  { id: 'r2', name: 'Rent', amount: 12000, dueDate: '2027-01-18', category: 'rent', accountId: 'w1', autoRenew: true, isPaid: false, icon: 'home' },
  { id: 'r3', name: 'Meralco', amount: 2150, dueDate: '2027-01-20', category: 'utility', accountId: 'w1', autoRenew: false, isPaid: false, icon: 'bolt' },
  { id: 'r4', name: 'Netflix', amount: 549, dueDate: '2027-01-10', category: 'subscription', accountId: 'w2', autoRenew: true, isPaid: true, paidDate: iso(2027, 0, 10), icon: 'movie' },
  { id: 'r5', name: 'Gym', amount: 1500, dueDate: '2027-01-19', category: 'lifestyle', accountId: 'w1', autoRenew: false, isPaid: false, icon: 'dumbbell', snoozedUntil: '2027-01-17' },
  { id: 'r6', name: 'Old bill', amount: 100, dueDate: '2027-01-12', category: 'other', accountId: 'w1', autoRenew: false, isPaid: false, icon: 'receipt' },
];

describe('balances and totals', () => {
  it('totals wallets and groups them by currency', () => {
    expect(totalBalance(wallets)).toBe(1350.35);
    expect(currencyTotals(wallets)).toEqual([
      { currency: 'PHP', total: 1250.35, wallets: 2 },
      { currency: 'USD', total: 100, wallets: 1 },
    ]);
  });

  it('computes monthly income/expenses excluding transfers', () => {
    expect(monthTotals(transactions, 2027, 0)).toEqual({
      income: 5000,
      expenses: 1700,
      net: 3300,
      count: 5,
      incomeCount: 1,
      expenseCount: 3,
    });
    expect(monthTotals(transactions, 2026, 11)).toMatchObject({ income: 4000, expenses: 1500, net: 2500, count: 2 });
  });

  it('handles percent changes and month math across years', () => {
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(50, 100)).toBe(-50);
    expect(percentChange(100, 0)).toBeNull();
    expect(previousMonth(2027, 0)).toEqual({ year: 2026, month: 11 });
    expect(shiftMonth(2027, 0, -1)).toEqual({ year: 2026, month: 11 });
    expect(shiftMonth(2026, 11, 2)).toEqual({ year: 2027, month: 1 });
  });
});

describe('breakdowns and series', () => {
  it('groups expenses by category sorted by amount', () => {
    const slices = categoryBreakdown(transactions, 2027, 0);
    expect(slices.map((slice) => slice.category)).toEqual(['Groceries', 'Dining']);
    expect(slices[0]).toMatchObject({ category: 'Groceries', amount: 1200, count: 1 });
    expect(slices[1]).toMatchObject({ category: 'Dining', amount: 500, count: 2 });
    expect(slices[1]!.pct).toBeCloseTo((500 / 1700) * 100, 5);
  });

  it('returns a six month cash flow series ending at the selected month', () => {
    const series = cashflowSeries(transactions, 2027, 0, 6);
    expect(series).toHaveLength(6);
    expect(series.map((point) => point.month)).toEqual([7, 8, 9, 10, 11, 0]);
    expect(series[4]).toMatchObject({ year: 2026, month: 11, income: 4000, expenses: 1500, net: 2500 });
    expect(series[5]).toMatchObject({ year: 2027, month: 0, income: 5000, expenses: 1700, net: 3300 });
  });
});

describe('reminders', () => {
  it('lists upcoming unpaid active reminders within a window, overdue first', () => {
    const upcoming = upcomingReminders(reminders, NOW, 7);
    expect(upcoming.map((entry) => entry.reminder.name)).toEqual(['Old bill', 'Spotify', 'Rent', 'Meralco']);
    expect(upcoming[0]!.daysLeft).toBe(-3);
    expect(upcoming[1]!.daysLeft).toBe(0);
  });

  it('counts bills needing attention (within 3 days or overdue, not snoozed/paid)', () => {
    expect(attentionCount(reminders, NOW)).toBe(3);
  });

  it('filters reminders by category and upcoming', () => {
    expect(filterReminders(reminders, 'subscription', NOW).map((item) => item.name)).toEqual(['Spotify', 'Netflix']);
    expect(filterReminders(reminders, 'upcoming', NOW).map((item) => item.name)).toEqual([
      'Spotify',
      'Rent',
      'Meralco',
      'Old bill',
    ]);
    expect(filterReminders(reminders, 'all', NOW)).toHaveLength(6);
  });

  it('summarises a month and orders reminders by urgency', () => {
    expect(remindersForMonth(reminders, 2027, 0)).toHaveLength(6);
    expect(remindersSummary(reminders, 2027, 0)).toEqual({
      total: 16484,
      paid: 549,
      upcoming: 15935,
      count: 6,
      paidCount: 1,
      upcomingCount: 5,
    });
    const sorted = sortedReminders(reminders, NOW);
    expect(sorted[sorted.length - 1]!.isPaid).toBe(true);
    expect(sorted[0]!.name).toBe('Old bill');
    expect(sorted[1]!.name).toBe('Spotify');
    expect(sorted[2]!.name).toBe('Rent');
    expect(sorted[3]!.name).toBe('Meralco');
    expect(sorted[4]!.name).toBe('Gym');
  });
});
