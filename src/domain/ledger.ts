import {
  DEFAULT_WALLET_COLOR,
  DEFAULT_WALLET_GRADIENT,
} from '@/data/wallets';
import {
  addDays,
  addMonthsToDateKey,
  daysUntil,
  formatDateLong,
  isValidDateKey,
  toDateKey,
  todayKey,
} from '@/lib/date';
import {
  currencyDecimals,
  formatMoney,
  roundMoney,
  SUPPORTED_CURRENCIES,
} from '@/lib/format';
import type {
  BudgetData,
  LedgerResult,
  Reminder,
  ReminderCategory,
  ReminderInput,
  Settings,
  Transaction,
  TransactionInput,
  TransactionType,
  Wallet,
  WalletInput,
  WalletType,
} from './types';

const WALLET_TYPES: WalletType[] = ['bank', 'wallet', 'cash', 'credit', 'debit'];
const TRANSACTION_TYPES: TransactionType[] = ['expense', 'income', 'transfer'];
const REMINDER_CATEGORIES: ReminderCategory[] = [
  'subscription',
  'utility',
  'rent',
  'lifestyle',
  'other',
];

export function defaultSettings(): Settings {
  return {
    userName: '',
    theme: 'system',
    primaryCurrency: 'PHP',
    notificationsEnabled: false,
    onboarded: false,
    createdAt: new Date().toISOString(),
  };
}

export function emptyData(settings: Settings = defaultSettings()): BudgetData {
  return { wallets: [], transactions: [], reminders: [], settings };
}

/** Generate a UUID for a new ledger row (matches Supabase uuid primary keys). */
export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    const value = char === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

function nextId(_data?: Partial<BudgetData>): string {
  return newId();
}

function randomLastFour(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

/* -------------------------------------------------------------------------- */
/* Settings                                                                   */
/* -------------------------------------------------------------------------- */

export function updateSettings(data: BudgetData, patch: Partial<Settings>): BudgetData {
  return { ...data, settings: { ...data.settings, ...patch } };
}

/* -------------------------------------------------------------------------- */
/* Wallets                                                                    */
/* -------------------------------------------------------------------------- */

function validateWalletInput(input: WalletInput): string | null {
  if (!input.name || !input.name.trim()) return 'Give this wallet a name.';
  if (!Number.isFinite(input.balance)) return 'Enter a valid balance.';
  if (!WALLET_TYPES.includes(input.type)) return 'Choose a wallet type.';
  if (!SUPPORTED_CURRENCIES.includes(input.currency)) return 'Choose a supported currency.';
  return null;
}

function buildWalletFields(input: WalletInput, fallbackLastFour?: string): Omit<Wallet, 'id'> {
  const colors =
    input.gradient && input.gradient.length > 0
      ? input.gradient
      : [
          input.color || DEFAULT_WALLET_COLOR,
          input.color || DEFAULT_WALLET_GRADIENT.colors[1]!,
        ];
  const lastFour = /^\d{4}$/.test(input.lastFour ?? '')
    ? (input.lastFour as string)
    : /^\d{4}$/.test(fallbackLastFour ?? '')
      ? (fallbackLastFour as string)
      : randomLastFour();
  return {
    name: input.name.trim(),
    balance: roundMoney(input.balance, currencyDecimals(input.currency)),
    type: input.type,
    institution: input.institution?.trim() || undefined,
    color: colors[0] ?? input.color ?? DEFAULT_WALLET_COLOR,
    gradient: colors,
    lastFour,
    currency: input.currency,
  };
}

export function addWallet(data: BudgetData, input: WalletInput): LedgerResult {
  const error = validateWalletInput(input);
  if (error) return { data, error };
  const wallet: Wallet = {
    id: nextId(data),
    ...buildWalletFields(input),
    createdAt: new Date().toISOString(),
  };
  return {
    data: { ...data, wallets: [wallet, ...data.wallets] },
    message: `${wallet.name} added.`,
  };
}

export function updateWallet(data: BudgetData, id: string, input: WalletInput): LedgerResult {
  const existing = data.wallets.find((wallet) => wallet.id === id);
  if (!existing) return { data, error: 'That wallet no longer exists.' };
  const error = validateWalletInput(input);
  if (error) return { data, error };
  const updated: Wallet = {
    id,
    ...buildWalletFields(input, existing.lastFour),
    createdAt: existing.createdAt,
  };
  return {
    data: {
      ...data,
      wallets: data.wallets.map((wallet) => (wallet.id === id ? updated : wallet)),
    },
    message: `${updated.name} updated.`,
  };
}

export function deleteWallet(data: BudgetData, id: string): LedgerResult {
  const existing = data.wallets.find((wallet) => wallet.id === id);
  if (!existing) return { data, error: 'That wallet no longer exists.' };
  return {
    data: {
      ...data,
      wallets: data.wallets.map((wallet) =>
        wallet.id === id ? { ...wallet, archived: true } : wallet,
      ),
    },
    message: `${existing.name} archived. Its transactions are kept.`,
  };
}

/* -------------------------------------------------------------------------- */
/* Transactions                                                               */
/* -------------------------------------------------------------------------- */

function applyBalanceDelta(wallets: Wallet[], accountId: string, delta: number): Wallet[] {
  return wallets.map((wallet) =>
    wallet.id === accountId
      ? {
          ...wallet,
          balance: roundMoney(
            wallet.balance + delta,
            currencyDecimals(wallet.currency),
          ),
        }
      : wallet,
  );
}

export function addTransaction(data: BudgetData, input: TransactionInput): LedgerResult {
  if (!TRANSACTION_TYPES.includes(input.type)) return { data, error: 'Choose a transaction type.' };
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    return { data, error: 'Enter an amount greater than zero.' };
  }
  const source = data.wallets.find((wallet) => wallet.id === input.accountId);
  if (!source) return { data, error: 'Choose a wallet first.' };
  const amount = roundMoney(input.amount, currencyDecimals(source.currency));
  if (!(amount > 0)) return { data, error: 'Enter an amount greater than zero.' };

  let destination: Wallet | undefined;
  if (input.type === 'transfer') {
    if (input.toAccountId == null) return { data, error: 'Choose the wallet to transfer to.' };
    if (input.toAccountId === source.id) {
      return { data, error: 'Pick two different wallets for a transfer.' };
    }
    destination = data.wallets.find((wallet) => wallet.id === input.toAccountId);
    if (!destination) return { data, error: 'The destination wallet no longer exists.' };
  }

  // Spending can overdraw a credit card (that is how credit works) — debit,
  // cash, e-wallets and bank accounts must have the funds available.
  if (input.type !== 'income' && source.type !== 'credit' && amount > source.balance + 0.0001) {
    return {
      data,
      error: `Insufficient balance in ${source.name}: ${formatMoney(source.balance, source.currency)} available.`,
    };
  }

  const now = new Date();
  let date = now.toISOString();
  if (input.date) {
    const parsed = new Date(input.date);
    if (!Number.isNaN(parsed.getTime())) date = parsed.toISOString();
  }

  const category =
    input.type === 'transfer'
      ? 'Transfer'
      : input.category?.trim() || (input.type === 'income' ? 'Salary' : 'Other');
  const merchant =
    input.merchant?.trim() ||
    (input.type === 'transfer'
      ? `Transfer to ${destination?.name ?? 'wallet'}`
      : input.type === 'income'
        ? 'Income'
        : 'Expense');

  const transaction: Transaction = {
    id: nextId(data),
    amount,
    type: input.type,
    category,
    accountId: source.id,
    ...(input.type === 'transfer' && destination ? { toAccountId: destination.id } : {}),
    merchant,
    date,
  };

  let wallets: Wallet[];
  if (input.type === 'income') {
    wallets = applyBalanceDelta(data.wallets, source.id, amount);
  } else if (input.type === 'expense') {
    wallets = applyBalanceDelta(data.wallets, source.id, -amount);
  } else {
    wallets = applyBalanceDelta(data.wallets, source.id, -amount);
    wallets = applyBalanceDelta(wallets, destination!.id, amount);
  }

  return {
    data: {
      ...data,
      wallets,
      transactions: [transaction, ...data.transactions],
    },
    message: `${input.type === 'income' ? 'Income' : input.type === 'expense' ? 'Expense' : 'Transfer'} recorded.`,
  };
}

export function deleteTransaction(data: BudgetData, id: string): LedgerResult {
  const transaction = data.transactions.find((item) => item.id === id);
  if (!transaction) return { data, error: 'That transaction no longer exists.' };

  let wallets = data.wallets;
  if (transaction.type === 'income') {
    wallets = applyBalanceDelta(wallets, transaction.accountId, -transaction.amount);
  } else if (transaction.type === 'expense') {
    wallets = applyBalanceDelta(wallets, transaction.accountId, transaction.amount);
  } else {
    wallets = applyBalanceDelta(wallets, transaction.accountId, transaction.amount);
    if (transaction.toAccountId != null) {
      wallets = applyBalanceDelta(wallets, transaction.toAccountId, -transaction.amount);
    }
  }

  return {
    data: {
      ...data,
      wallets,
      transactions: data.transactions.filter((item) => item.id !== id),
    },
    message: 'Transaction deleted and balances reversed.',
  };
}

/* -------------------------------------------------------------------------- */
/* Reminders                                                                  */
/* -------------------------------------------------------------------------- */

function validateReminderInput(input: ReminderInput, now: Date): string | null {
  if (!input.name || !input.name.trim()) return 'Give this bill a name.';
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    return 'Enter an amount greater than zero.';
  }
  if (!isValidDateKey(input.dueDate)) return 'Choose a valid due date.';
  if (daysUntil(input.dueDate, now) < 0) return 'Choose today or a future date.';
  if (!REMINDER_CATEGORIES.includes(input.category)) return 'Choose a reminder category.';
  return null;
}

export function addReminder(
  data: BudgetData,
  input: ReminderInput,
  now: Date = new Date(),
): LedgerResult {
  const error = validateReminderInput(input, now);
  if (error) return { data, error };
  if (!data.wallets.some((wallet) => wallet.id === input.accountId)) {
    return { data, error: 'Choose the wallet this bill is paid from.' };
  }
  const linkedWallet = data.wallets.find((wallet) => wallet.id === input.accountId);
  const reminder: Reminder = {
    id: nextId(data),
    name: input.name.trim(),
    amount: roundMoney(input.amount, currencyDecimals(linkedWallet?.currency)),
    dueDate: input.dueDate,
    category: input.category,
    accountId: input.accountId,
    autoRenew: Boolean(input.autoRenew),
    isPaid: false,
    icon: input.icon || 'receipt',
  };
  return {
    data: { ...data, reminders: [reminder, ...data.reminders] },
    message: `${reminder.name} reminder added.`,
  };
}

export function deleteReminder(data: BudgetData, id: string): LedgerResult {
  const existing = data.reminders.find((reminder) => reminder.id === id);
  if (!existing) return { data, error: 'That reminder no longer exists.' };
  return {
    data: { ...data, reminders: data.reminders.filter((reminder) => reminder.id !== id) },
    message: `${existing.name} reminder removed.`,
  };
}

export function snoozeReminder(
  data: BudgetData,
  id: string,
  days = 3,
  now: Date = new Date(),
): LedgerResult {
  const reminder = data.reminders.find((item) => item.id === id);
  if (!reminder) return { data, error: 'That reminder no longer exists.' };
  if (reminder.isPaid) return { data, error: 'This bill is already paid.' };
  const snoozedUntil = toDateKey(addDays(now, days));
  return {
    data: {
      ...data,
      reminders: data.reminders.map((item) =>
        item.id === id ? { ...item, snoozedUntil } : item,
      ),
    },
    message: `Snoozed until ${formatDateLong(snoozedUntil)}.`,
  };
}

export function wakeReminder(data: BudgetData, id: string): LedgerResult {
  const reminder = data.reminders.find((item) => item.id === id);
  if (!reminder) return { data, error: 'That reminder no longer exists.' };
  return {
    data: {
      ...data,
      reminders: data.reminders.map((item) =>
        item.id === id ? { ...item, snoozedUntil: undefined } : item,
      ),
    },
    message: `${reminder.name} is active again.`,
  };
}

/** Next monthly occurrence of a day-of-month on or after today. */
function nextMonthlyDue(dayOfMonth: number, now: Date): string {
  const clampDay = (year: number, month: number) => {
    const lastDay = new Date(year, month + 1, 0).getDate();
    return Math.min(dayOfMonth, lastDay);
  };
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const thisMonth = new Date(now.getFullYear(), now.getMonth(), clampDay(now.getFullYear(), now.getMonth()));
  const target =
    thisMonth.getTime() >= today.getTime()
      ? thisMonth
      : new Date(now.getFullYear(), now.getMonth() + 1, clampDay(now.getFullYear(), now.getMonth() + 1));
  return toDateKey(target);
}

export function markReminderPaid(
  data: BudgetData,
  id: string,
  now: Date = new Date(),
): LedgerResult {
  const reminder = data.reminders.find((item) => item.id === id);
  if (!reminder) return { data, error: 'That reminder no longer exists.' };
  if (reminder.isPaid) return { data, error: 'This bill is already paid.' };

  const baseId = nextId(data);
  const renewedId = nextId(data);
  const paidOn = now.toISOString();
  const linked = data.wallets.find((wallet) => wallet.id === reminder.accountId);
  let wallets = data.wallets;
  let transactions = data.transactions;
  let warning: string | undefined;
  let message: string;

  if (linked) {
    const newBalance = roundMoney(linked.balance - reminder.amount);
    wallets = applyBalanceDelta(wallets, linked.id, -reminder.amount);
    const expense: Transaction = {
      id: baseId,
      amount: reminder.amount,
      type: 'expense',
      category: 'Bills',
      accountId: linked.id,
      merchant: reminder.name,
      date: paidOn,
    };
    transactions = [expense, ...transactions];
    message = `${formatMoney(reminder.amount, linked.currency)} paid from ${linked.name}.`;
    if (newBalance < 0) {
      warning = `${linked.name} is now ${formatMoney(newBalance, linked.currency)} — move money in to cover it.`;
    }
  } else {
    message = `${reminder.name} marked paid (linked wallet no longer exists).`;
  }

  const paidReminder: Reminder = {
    ...reminder,
    isPaid: true,
    paidDate: paidOn,
    snoozedUntil: undefined,
  };
  let reminders = data.reminders.map((item) => (item.id === id ? paidReminder : item));

  if (reminder.autoRenew) {
    let nextDue = addMonthsToDateKey(reminder.dueDate, 1);
    let guard = 0;
    while (daysUntil(nextDue, now) < 0 && guard < 24) {
      nextDue = addMonthsToDateKey(nextDue, 1);
      guard += 1;
    }
    const renewed: Reminder = {
      ...reminder,
      id: renewedId,
      dueDate: nextDue,
      isPaid: false,
      paidDate: undefined,
      snoozedUntil: undefined,
    };
    reminders = [renewed, ...reminders];
    message += ` Next one set for ${formatDateLong(nextDue)}.`;
  }

  return {
    data: { ...data, wallets, transactions, reminders },
    message,
    warning,
  };
}

/* -------------------------------------------------------------------------- */
/* Sample data                                                                */
/* -------------------------------------------------------------------------- */

function monthDate(now: Date, monthOffset: number, day: number, hour = 12): Date {
  const year = now.getFullYear();
  const month = now.getMonth() + monthOffset;
  const lastDay = new Date(year, month + 1, 0).getDate();
  let safeDay = Math.min(Math.max(day, 1), lastDay);
  if (monthOffset === 0) safeDay = Math.min(safeDay, now.getDate());
  return new Date(year, month, safeDay, hour, 20, 0, 0);
}

/** A friendly demo dataset dated relative to `now`, for the sample loader. */
export function sampleData(now: Date = new Date()): Pick<BudgetData, 'wallets' | 'transactions' | 'reminders'> {
  const created = now.toISOString();
  const wallets: Wallet[] = [
    {
      id: 'wallet-bdo',
      name: 'BDO Everyday',
      balance: 42850.5,
      type: 'bank',
      institution: 'BDO',
      color: '#8F485D',
      gradient: ['#8F485D', '#5E2A3D'],
      lastFour: '4821',
      currency: 'PHP',
      createdAt: created,
    },
    {
      id: 'wallet-gcash',
      name: 'GCash Wallet',
      balance: 6240,
      type: 'wallet',
      institution: 'GCash',
      color: '#24505A',
      gradient: ['#24505A', '#122A33'],
      lastFour: '8842',
      currency: 'PHP',
      createdAt: created,
    },
    {
      id: 'wallet-wise',
      name: 'USD Travel Fund',
      balance: 1250,
      type: 'bank',
      institution: 'Wise',
      color: '#5C3A68',
      gradient: ['#5C3A68', '#2E2038'],
      lastFour: '9014',
      currency: 'USD',
      createdAt: created,
    },
    {
      id: 'wallet-cash',
      name: 'Cash on Hand',
      balance: 3800,
      type: 'cash',
      institution: 'Cash',
      color: '#7A5A32',
      gradient: ['#7A5A32', '#3D2B16'],
      currency: 'PHP',
      createdAt: created,
    },
  ];

  const thisMonth = (day: number, hour = 12) => monthDate(now, 0, day, hour).toISOString();
  const lastMonth = (day: number, hour = 12) => monthDate(now, -1, day, hour).toISOString();

  const transactions: Transaction[] = [
    {
      id: 'tx-2001',
      amount: 34000,
      type: 'income',
      category: 'Salary',
      accountId: 'wallet-bdo',
      merchant: 'Monthly salary · Acme Corp',
      date: thisMonth(1, 9),
    },
    {
      id: 'tx-2002',
      amount: 8500,
      type: 'income',
      category: 'Freelance',
      accountId: 'wallet-gcash',
      merchant: 'Design retainer',
      date: thisMonth(8, 15),
    },
    {
      id: 'tx-2003',
      amount: 3240.5,
      type: 'expense',
      category: 'Groceries',
      accountId: 'wallet-bdo',
      merchant: 'Landers weekly run',
      date: thisMonth(2, 17),
    },
    {
      id: 'tx-2004',
      amount: 1480,
      type: 'expense',
      category: 'Dining',
      accountId: 'wallet-gcash',
      merchant: "L'Avenue Bistro",
      date: thisMonth(now.getDate(), 13),
    },
    {
      id: 'tx-2005',
      amount: 420,
      type: 'expense',
      category: 'Transport',
      accountId: 'wallet-gcash',
      merchant: 'Grab rides',
      date: thisMonth(now.getDate(), 8),
    },
    {
      id: 'tx-2006',
      amount: 2899,
      type: 'expense',
      category: 'Shopping',
      accountId: 'wallet-bdo',
      merchant: 'Uniqlo',
      date: thisMonth(3, 18),
    },
    {
      id: 'tx-2007',
      amount: 2150,
      type: 'expense',
      category: 'Bills',
      accountId: 'wallet-bdo',
      merchant: 'Meralco electricity',
      date: thisMonth(4, 10),
    },
    {
      id: 'tx-2008',
      amount: 650,
      type: 'expense',
      category: 'Health',
      accountId: 'wallet-cash',
      merchant: 'Mercury Drug',
      date: thisMonth(5, 11),
    },
    {
      id: 'tx-2009',
      amount: 540,
      type: 'expense',
      category: 'Fun',
      accountId: 'wallet-cash',
      merchant: 'Cinema tickets',
      date: thisMonth(6, 19),
    },
    {
      id: 'tx-2010',
      amount: 2000,
      type: 'transfer',
      category: 'Transfer',
      accountId: 'wallet-bdo',
      toAccountId: 'wallet-gcash',
      merchant: 'Transfer to GCash Wallet',
      date: thisMonth(7, 12),
    },
    {
      id: 'tx-2011',
      amount: 34000,
      type: 'income',
      category: 'Salary',
      accountId: 'wallet-bdo',
      merchant: 'Monthly salary · Acme Corp',
      date: lastMonth(1, 9),
    },
    {
      id: 'tx-2012',
      amount: 12000,
      type: 'expense',
      category: 'Bills',
      accountId: 'wallet-bdo',
      merchant: 'Apartment rent',
      date: lastMonth(2, 9),
    },
    {
      id: 'tx-2013',
      amount: 5600,
      type: 'expense',
      category: 'Groceries',
      accountId: 'wallet-bdo',
      merchant: 'Robinsons groceries',
      date: lastMonth(6, 16),
    },
    {
      id: 'tx-2014',
      amount: 2300,
      type: 'expense',
      category: 'Dining',
      accountId: 'wallet-gcash',
      merchant: 'Weekend dinners',
      date: lastMonth(10, 20),
    },
    {
      id: 'tx-2015',
      amount: 3900,
      type: 'expense',
      category: 'Bills',
      accountId: 'wallet-bdo',
      merchant: 'Utilities & internet',
      date: lastMonth(12, 11),
    },
    {
      id: 'tx-2016',
      amount: 800,
      type: 'expense',
      category: 'Transport',
      accountId: 'wallet-gcash',
      merchant: 'Commute top-ups',
      date: lastMonth(14, 8),
    },
  ];

  const inDays = (days: number): string => toDateKey(addDays(now, days));
  const reminders: Reminder[] = [
    {
      id: 'rem-3001',
      name: 'Apartment rent',
      amount: 12000,
      dueDate: nextMonthlyDue(15, now),
      category: 'rent',
      accountId: 'wallet-bdo',
      autoRenew: true,
      isPaid: false,
      icon: 'home',
    },
    {
      id: 'rem-3002',
      name: 'Netflix Premium',
      amount: 549,
      dueDate: nextMonthlyDue(14, now),
      category: 'subscription',
      accountId: 'wallet-gcash',
      autoRenew: true,
      isPaid: false,
      icon: 'movie',
    },
    {
      id: 'rem-3003',
      name: 'Meralco Electricity',
      amount: 2150,
      dueDate: inDays(2),
      category: 'utility',
      accountId: 'wallet-bdo',
      autoRenew: false,
      isPaid: false,
      icon: 'bolt',
    },
    {
      id: 'rem-3004',
      name: 'Globe Fiber',
      amount: 1699,
      dueDate: inDays(5),
      category: 'utility',
      accountId: 'wallet-gcash',
      autoRenew: true,
      isPaid: false,
      icon: 'wifi',
    },
    {
      id: 'rem-3005',
      name: 'Spotify Duo',
      amount: 185,
      dueDate: todayKey(now),
      category: 'subscription',
      accountId: 'wallet-gcash',
      autoRenew: true,
      isPaid: false,
      icon: 'music',
    },
    {
      id: 'rem-3006',
      name: 'Fitness gym',
      amount: 1500,
      dueDate: inDays(9),
      category: 'lifestyle',
      accountId: 'wallet-bdo',
      autoRenew: false,
      isPaid: false,
      icon: 'dumbbell',
    },
    {
      id: 'rem-3007',
      name: 'Water bill',
      amount: 480,
      dueDate: inDays(-3),
      category: 'utility',
      accountId: 'wallet-bdo',
      autoRenew: false,
      isPaid: true,
      paidDate: addDays(now, -3).toISOString(),
      icon: 'water',
    },
  ];

  return { wallets, transactions, reminders };
}
