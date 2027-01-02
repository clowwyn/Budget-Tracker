import { describe, expect, it } from 'vitest';
import {
  addReminder,
  addTransaction,
  addWallet,
  defaultSettings,
  deleteReminder,
  deleteTransaction,
  deleteWallet,
  emptyData,
  markReminderPaid,
  sampleData,
  snoozeReminder,
  updateWallet,
  wakeReminder,
} from './ledger';
import type { BudgetData, Wallet } from './types';

const NOW = new Date(2027, 0, 15, 10, 0, 0);

function makeWallet(overrides: Partial<Wallet> = {}): Wallet {
  return {
    id: 'w1',
    name: 'BDO Everyday',
    balance: 1000,
    type: 'bank',
    institution: 'BDO',
    color: '#FF6B9D',
    gradient: ['#FF6B9D', '#C44569'],
    lastFour: '4821',
    currency: 'PHP',
    ...overrides,
  };
}

function base(): BudgetData {
  return {
    ...emptyData({ ...defaultSettings(), userName: 'Alex' }),
    wallets: [
      makeWallet(),
      makeWallet({ id: 'w2', name: 'GCash Wallet', balance: 200, type: 'wallet', institution: 'GCash' }),
      makeWallet({ id: 'w3', name: 'Credit card', balance: 0, type: 'credit', institution: 'BPI' }),
    ],
  };
}

describe('wallets', () => {
  it('adds a wallet with validation and rounded balances', () => {
    const data = base();
    const empty = addWallet(data, {
      name: '  ',
      balance: 10,
      type: 'bank',
      color: '#FF6B9D',
      currency: 'PHP',
    });
    expect(empty.error).toBeTruthy();
    expect(empty.data).toBe(data);

    const result = addWallet(data, {
      name: '  Travel fund ',
      balance: 1234.567,
      type: 'bank',
      institution: 'Wise',
      color: '#A770EF',
      gradient: ['#A770EF', '#CF5BD3'],
      currency: 'USD',
      lastFour: '9014',
    });
    expect(result.error).toBeUndefined();
    expect(result.data.wallets[0]).toMatchObject({
      name: 'Travel fund',
      balance: 1234.57,
      type: 'bank',
      institution: 'Wise',
      currency: 'USD',
      lastFour: '9014',
      gradient: ['#A770EF', '#CF5BD3'],
    });
    expect(typeof result.data.wallets[0]!.id).toBe('string');
    expect(result.data.wallets[0]!.id.length).toBeGreaterThan(8);
    expect(result.data.wallets).toHaveLength(4);
  });

  it('generates a four digit lastFour when omitted', () => {
    const result = addWallet(base(), {
      name: 'Cash',
      balance: 50,
      type: 'cash',
      color: '#FFD700',
      currency: 'PHP',
    });
    expect(result.data.wallets[0]!.lastFour).toMatch(/^\d{4}$/);
  });

  it('updates a wallet, preserving id and previous last four', () => {
    const data = base();
    const result = updateWallet(data, 'w2', {
      name: 'GCash Main',
      balance: 350.5,
      type: 'wallet',
      institution: 'GCash',
      color: '#00D2FF',
      currency: 'PHP',
    });
    expect(result.error).toBeUndefined();
    const wallet = result.data.wallets.find((item) => item.id === 'w2')!;
    expect(wallet).toMatchObject({ name: 'GCash Main', balance: 350.5, lastFour: '4821' });
    expect(updateWallet(data, 'missing', {
      name: 'x',
      balance: 1,
      type: 'cash',
      color: '#fff',
      currency: 'PHP',
    }).error).toBeTruthy();
  });

  it('archives a wallet but keeps its transactions', () => {
    const data: BudgetData = {
      ...base(),
      transactions: [
        { id: 'tx10', amount: 50, type: 'expense', category: 'Dining', accountId: 'w1', merchant: 'Cafe', date: NOW.toISOString() },
      ],
    };
    const result = deleteWallet(data, 'w1');
    expect(result.data.wallets.map((wallet) => wallet.id)).toEqual(['w1', 'w2', 'w3']);
    expect(result.data.wallets.find((wallet) => wallet.id === 'w1')?.archived).toBe(true);
    expect(result.data.transactions).toHaveLength(1);
    expect(deleteWallet(data, 'missing').error).toBeTruthy();
  });
});

describe('transactions', () => {
  it('rejects invalid amounts, missing wallets and insufficient balances', () => {
    const data = base();
    expect(addTransaction(data, { type: 'expense', amount: 0, accountId: 'w1', category: 'Dining', merchant: 'x' }).error).toBeTruthy();
    expect(addTransaction(data, { type: 'expense', amount: 10, accountId: 'missing', category: 'Dining', merchant: 'x' }).error).toBeTruthy();
    const tooMuch = addTransaction(data, { type: 'expense', amount: 1500, accountId: 'w1', category: 'Dining', merchant: 'x' });
    expect(tooMuch.error).toMatch(/Insufficient balance/);
    expect(tooMuch.data).toBe(data);
  });

  it('blocks an expense above a non-credit balance', () => {
    const result = addTransaction(base(), {
      type: 'expense',
      amount: 250.5,
      accountId: 'w2',
      category: 'Dining',
      merchant: 'Jollibee',
    });
    expect(result.error).toMatch(/Insufficient balance in GCash Wallet/);
  });

  it('logs an expense within balance and deducts it', () => {
    const result = addTransaction(base(), {
      type: 'expense',
      amount: 250.5,
      accountId: 'w1',
      category: 'Dining',
      merchant: '  Jollibee  ',
      date: NOW.toISOString(),
    });
    expect(result.error).toBeUndefined();
    expect(result.data.wallets.find((wallet) => wallet.id === 'w1')!.balance).toBe(749.5);
    expect(result.data.transactions[0]).toMatchObject({
      type: 'expense',
      amount: 250.5,
      category: 'Dining',
      merchant: 'Jollibee',
      accountId: 'w1',
      date: NOW.toISOString(),
    });
  });

  it('adds income to the wallet', () => {
    const result = addTransaction(base(), {
      type: 'income',
      amount: 8500,
      accountId: 'w1',
      category: 'Salary',
      merchant: 'Payroll',
    });
    expect(result.data.wallets.find((wallet) => wallet.id === 'w1')!.balance).toBe(9500);
  });

  it('lets credit cards go below zero', () => {
    const result = addTransaction(base(), {
      type: 'expense',
      amount: 400,
      accountId: 'w3',
      category: 'Shopping',
      merchant: 'Mall',
    });
    expect(result.error).toBeUndefined();
    expect(result.data.wallets.find((wallet) => wallet.id === 'w3')!.balance).toBe(-400);
  });

  it('transfers between wallets and records the destination', () => {
    const result = addTransaction(base(), {
      type: 'transfer',
      amount: 300,
      accountId: 'w1',
      toAccountId: 'w2',
      category: 'Dining',
      merchant: '',
    });
    expect(result.error).toBeUndefined();
    expect(result.data.wallets.find((wallet) => wallet.id === 'w1')!.balance).toBe(700);
    expect(result.data.wallets.find((wallet) => wallet.id === 'w2')!.balance).toBe(500);
    expect(result.data.transactions[0]).toMatchObject({
      type: 'transfer',
      category: 'Transfer',
      toAccountId: 'w2',
      merchant: 'Transfer to GCash Wallet',
    });
  });

  it('validates transfer destinations', () => {
    const same = addTransaction(base(), {
      type: 'transfer',
      amount: 10,
      accountId: 'w1',
      toAccountId: 'w1',
      category: 'Transfer',
      merchant: '',
    });
    expect(same.error).toMatch(/two different wallets/);
    const missing = addTransaction(base(), {
      type: 'transfer',
      amount: 10,
      accountId: 'w1',
      toAccountId: 'missing',
      category: 'Transfer',
      merchant: '',
    });
    expect(missing.error).toBeTruthy();
  });

  it('reverses expense, income and both sides of a transfer on delete', () => {
    let data = base();
    data = addTransaction(data, { type: 'expense', amount: 100, accountId: 'w1', category: 'Dining', merchant: 'A' }).data;
    data = addTransaction(data, { type: 'income', amount: 500, accountId: 'w1', category: 'Salary', merchant: 'B' }).data;
    data = addTransaction(data, { type: 'transfer', amount: 300, accountId: 'w1', toAccountId: 'w2', category: 'Transfer', merchant: '' }).data;
    expect(data.wallets.find((wallet) => wallet.id === 'w1')!.balance).toBe(1100);
    expect(data.wallets.find((wallet) => wallet.id === 'w2')!.balance).toBe(500);

    const transfer = data.transactions.find((tx) => tx.type === 'transfer')!;
    const afterTransfer = deleteTransaction(data, transfer.id);
    expect(afterTransfer.error).toBeUndefined();
    expect(afterTransfer.data.wallets.find((wallet) => wallet.id === 'w1')!.balance).toBe(1400);
    expect(afterTransfer.data.wallets.find((wallet) => wallet.id === 'w2')!.balance).toBe(200);

    const expense = afterTransfer.data.transactions.find((tx) => tx.type === 'expense')!;
    const afterExpense = deleteTransaction(afterTransfer.data, expense.id);
    expect(afterExpense.data.wallets.find((wallet) => wallet.id === 'w1')!.balance).toBe(1500);

    const income = afterExpense.data.transactions.find((tx) => tx.type === 'income')!;
    const afterIncome = deleteTransaction(afterExpense.data, income.id);
    expect(afterIncome.data.wallets.find((wallet) => wallet.id === 'w1')!.balance).toBe(1000);
    expect(deleteTransaction(data, 'missing').error).toBeTruthy();
  });
});

describe('reminders', () => {
  const future = '2027-01-20';

  it('validates and adds a reminder', () => {
    const data = base();
    expect(addReminder(data, { name: '', amount: 10, dueDate: future, category: 'subscription', accountId: 'w1', autoRenew: false, icon: 'movie' }, NOW).error).toBeTruthy();
    expect(addReminder(data, { name: 'Netflix', amount: 0, dueDate: future, category: 'subscription', accountId: 'w1', autoRenew: false, icon: 'movie' }, NOW).error).toBeTruthy();
    expect(addReminder(data, { name: 'Netflix', amount: 10, dueDate: '2027-01-10', category: 'subscription', accountId: 'w1', autoRenew: false, icon: 'movie' }, NOW).error).toMatch(/today or a future date/);
    expect(addReminder(data, { name: 'Netflix', amount: 10, dueDate: future, category: 'subscription', accountId: 'missing', autoRenew: false, icon: 'movie' }, NOW).error).toBeTruthy();

    const ok = addReminder(data, { name: ' Netflix ', amount: 549.999, dueDate: future, category: 'subscription', accountId: 'w2', autoRenew: true, icon: 'movie' }, NOW);
    expect(ok.error).toBeUndefined();
    expect(ok.data.reminders[0]).toMatchObject({
      name: 'Netflix',
      amount: 550,
      dueDate: future,
      category: 'subscription',
      accountId: 'w2',
      autoRenew: true,
      isPaid: false,
      icon: 'movie',
    });
  });

  it('marks a reminder paid: deducts the wallet, logs a Bills expense and renews monthly', () => {
    let data = addReminder(base(), { name: 'Netflix', amount: 550, dueDate: '2027-01-31', category: 'subscription', accountId: 'w2', autoRenew: true, icon: 'movie' }, NOW).data;
    const result = markReminderPaid(data, data.reminders[0]!.id, NOW);
    expect(result.error).toBeUndefined();
    expect(result.data.wallets.find((wallet) => wallet.id === 'w2')!.balance).toBe(-350);
    expect(result.warning).toMatch(/GCash Wallet is now/);
    expect(result.data.transactions[0]).toMatchObject({ type: 'expense', amount: 550, category: 'Bills', merchant: 'Netflix', accountId: 'w2' });
    const paid = result.data.reminders.find((reminder) => reminder.isPaid)!;
    expect(paid.paidDate).toBe(NOW.toISOString());
    const renewed = result.data.reminders.find((reminder) => !reminder.isPaid)!;
    expect(renewed.dueDate).toBe('2027-02-28');
    expect(renewed.autoRenew).toBe(true);
    expect(result.message).toMatch(/Next one set for/);
  });

  it('advances an overdue auto-renew reminder into the future', () => {
    const data: BudgetData = {
      ...base(),
      reminders: [
        { id: 'r50', name: 'Rent', amount: 100, dueDate: '2026-11-10', category: 'rent', accountId: 'w1', autoRenew: true, isPaid: false, icon: 'home' },
      ],
    };
    const result = markReminderPaid(data, 'r50', NOW);
    const renewed = result.data.reminders.find((reminder) => !reminder.isPaid)!;
    expect(renewed.dueDate).toBe('2027-02-10');
  });

  it('does not renew one-off reminders, errors on double pay and handles missing wallets', () => {
    let data = addReminder(base(), { name: 'Water', amount: 80, dueDate: future, category: 'utility', accountId: 'w1', autoRenew: false, icon: 'water' }, NOW).data;
    const first = markReminderPaid(data, data.reminders[0]!.id, NOW);
    expect(first.warning).toBeUndefined();
    expect(first.data.reminders).toHaveLength(1);
    expect(first.data.reminders[0]!.isPaid).toBe(true);
    expect(markReminderPaid(first.data, first.data.reminders[0]!.id, NOW).error).toMatch(/already paid/);

    const orphan: BudgetData = {
      ...base(),
      reminders: [{ id: 'r51', name: 'Orphan', amount: 10, dueDate: future, category: 'other', accountId: 'missing', autoRenew: false, isPaid: false, icon: 'receipt' }],
    };
    const orphanResult = markReminderPaid(orphan, 'r51', NOW);
    expect(orphanResult.error).toBeUndefined();
    expect(orphanResult.data.reminders[0]!.isPaid).toBe(true);
    expect(orphanResult.data.transactions).toHaveLength(0);
  });

  it('snoozes, wakes and deletes reminders', () => {
    let data = addReminder(base(), { name: 'Spotify', amount: 185, dueDate: future, category: 'subscription', accountId: 'w1', autoRenew: true, icon: 'music' }, NOW).data;
    const id = data.reminders[0]!.id;
    const snoozed = snoozeReminder(data, id, 3, NOW);
    expect(snoozed.data.reminders[0]!.snoozedUntil).toBe('2027-01-18');
    const woken = wakeReminder(snoozed.data, id);
    expect(woken.data.reminders[0]!.snoozedUntil).toBeUndefined();
    const deleted = deleteReminder(woken.data, id);
    expect(deleted.data.reminders).toHaveLength(0);
    expect(deleteReminder(deleted.data, id).error).toBeTruthy();
  });
});

describe('sample data', () => {
  it('produces a coherent demo dataset relative to the given date', () => {
    const sample = sampleData(NOW);
    expect(sample.wallets).toHaveLength(4);
    expect(sample.wallets.some((wallet) => wallet.currency === 'USD')).toBe(true);
    expect(sample.transactions.length).toBeGreaterThan(10);
    expect(sample.transactions.some((tx) => tx.type === 'transfer' && tx.toAccountId)).toBe(true);
    expect(sample.reminders.some((reminder) => reminder.autoRenew)).toBe(true);
    expect(sample.reminders.some((reminder) => reminder.isPaid)).toBe(true);
    for (const reminder of sample.reminders) {
      expect(reminder.dueDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    const data: BudgetData = { ...emptyData(), ...sample };
    expect(addTransaction(data, { type: 'expense', amount: 10, accountId: 'wallet-gcash', category: 'Dining', merchant: 'Test' }).error).toBeUndefined();
  });
});
