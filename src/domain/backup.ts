import { isValidDateKey, todayKey } from '@/lib/date';
import { isCurrencyCode, roundMoney, SUPPORTED_CURRENCIES } from '@/lib/format';
import { newId } from './ledger';
import type {
  BudgetData,
  CurrencyCode,
  Reminder,
  ReminderCategory,
  Settings,
  ThemePreference,
  Transaction,
  TransactionType,
  Wallet,
  WalletType,
} from './types';

export const BACKUP_APP = 'bloom-budget';
export const BACKUP_VERSION = 1;

export interface BackupSettings {
  userName?: string;
  primaryCurrency?: CurrencyCode;
  theme?: ThemePreference;
  notificationsEnabled?: boolean;
}

export interface BloomBackup {
  app: typeof BACKUP_APP;
  kind: 'bloom-backup';
  version: number;
  exportedAt: string;
  data: {
    wallets: Wallet[];
    transactions: Transaction[];
    reminders: Reminder[];
    settings: BackupSettings;
  };
}

const WALLET_TYPES: WalletType[] = ['bank', 'wallet', 'cash', 'credit', 'debit'];
const TRANSACTION_TYPES: TransactionType[] = ['expense', 'income', 'transfer'];
const REMINDER_CATEGORIES: ReminderCategory[] = [
  'subscription',
  'utility',
  'rent',
  'lifestyle',
  'other',
];
const THEMES: ThemePreference[] = ['light', 'dark', 'system'];

/** Build the portable JSON backup (never includes the PIN hash or device secrets). */
export function createBackup(data: BudgetData, now: Date = new Date()): BloomBackup {
  return {
    app: BACKUP_APP,
    kind: 'bloom-backup',
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    data: {
      wallets: data.wallets.map((wallet) => ({ ...wallet })),
      transactions: data.transactions.map((tx) => ({ ...tx })),
      reminders: data.reminders.map((reminder) => ({ ...reminder })),
      settings: {
        userName: data.settings.userName,
        primaryCurrency: data.settings.primaryCurrency,
        theme: data.settings.theme,
        notificationsEnabled: data.settings.notificationsEnabled,
      },
    },
  };
}

export function serializeBackup(data: BudgetData, now: Date = new Date()): string {
  return JSON.stringify(createBackup(data, now), null, 2);
}

export function backupFilename(now: Date = new Date()): string {
  return `bloom-budget-backup-${todayKey(now)}.json`;
}

export interface ParsedBackup {
  wallets: Wallet[];
  transactions: Transaction[];
  reminders: Reminder[];
  settings: BackupSettings;
  source: 'bloom' | 'mobile' | 'generic';
}

export type ParseBackupResult =
  | { ok: true; backup: ParsedBackup }
  | { ok: false; error: string };

/* -------------------------------------------------------------------------- */
/* Normalisation helpers                                                      */
/* -------------------------------------------------------------------------- */

type Rec = Record<string, unknown>;

function isRecord(value: unknown): value is Rec {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value.replace(/,/g, ''));
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function asBoolean(value: unknown): boolean | undefined {
  if (typeof value === 'boolean') return value;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return undefined;
}

function parseMaybeJson(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (!trimmed || (trimmed[0] !== '{' && trimmed[0] !== '[')) return value;
  try {
    return JSON.parse(trimmed);
  } catch {
    return value;
  }
}

function asId(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return undefined;
}

function uniqueIds<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.map((item) => {
    let id = item.id && item.id.trim() ? item.id : newId();
    if (seen.has(id)) id = newId();
    seen.add(id);
    return id === item.id ? item : { ...item, id };
  });
}

function normalizeWallet(raw: unknown, _index: number): Wallet | null {
  if (!isRecord(raw)) return null;
  const name = (asString(raw.name) ?? asString(raw.title) ?? '').trim();
  if (!name) return null;
  const balance = asNumber(raw.balance) ?? 0;
  const typeRaw = asString(raw.type) as WalletType | undefined;
  const type = typeRaw && WALLET_TYPES.includes(typeRaw) ? typeRaw : 'bank';
  const currencyRaw = asString(raw.currency) as CurrencyCode | undefined;
  const currency = currencyRaw && isCurrencyCode(currencyRaw) ? currencyRaw : 'PHP';
  const color = asString(raw.color) ?? '#8F485D';
  const gradient = Array.isArray(raw.gradient)
    ? raw.gradient.filter((stop): stop is string => typeof stop === 'string')
    : undefined;
  const id = asId(raw.id) ?? newId();
  return {
    id,
    name,
    balance: roundMoney(balance, 3),
    type,
    institution: asString(raw.institution),
    color,
    gradient: gradient && gradient.length > 0 ? gradient : undefined,
    lastFour: asString(raw.lastFour),
    currency,
    createdAt: asString(raw.createdAt),
    ...(asBoolean(raw.archived) ? { archived: true } : {}),
  };
}

function normalizeTransaction(raw: unknown, _index: number): Transaction | null {
  if (!isRecord(raw)) return null;
  const typeRaw = asString(raw.type) as TransactionType | undefined;
  if (!typeRaw || !TRANSACTION_TYPES.includes(typeRaw)) return null;
  const amount = asNumber(raw.amount);
  const accountId = asId(raw.accountId);
  if (amount == null || amount <= 0 || accountId == null) return null;
  const category =
    asString(raw.category) ?? (typeRaw === 'transfer' ? 'Transfer' : typeRaw === 'income' ? 'Salary' : 'Other');
  const merchant =
    asString(raw.merchant) ?? (typeRaw === 'transfer' ? 'Transfer' : typeRaw === 'income' ? 'Income' : 'Expense');
  let date = asString(raw.date) ?? new Date().toISOString();
  if (Number.isNaN(new Date(date).getTime())) date = new Date().toISOString();
  const toAccountRaw = asId(raw.toAccountId);
  return {
    id: asId(raw.id) ?? newId(),
    amount: roundMoney(amount, 3),
    type: typeRaw,
    category,
    accountId,
    ...(typeRaw === 'transfer' && toAccountRaw != null ? { toAccountId: toAccountRaw } : {}),
    merchant,
    date,
  };
}

function normalizeReminder(raw: unknown, _index: number): Reminder | null {
  if (!isRecord(raw)) return null;
  const name = (asString(raw.name) ?? '').trim();
  if (!name) return null;
  const amount = asNumber(raw.amount);
  if (amount == null || amount <= 0) return null;
  const dueDate = asString(raw.dueDate) ?? '';
  if (!isValidDateKey(dueDate)) return null;
  const categoryRaw = asString(raw.category) as ReminderCategory | undefined;
  const category =
    categoryRaw && REMINDER_CATEGORIES.includes(categoryRaw) ? categoryRaw : 'other';
  const accountId = asId(raw.accountId) ?? '';
  const snoozedUntil = asString(raw.snoozedUntil);
  const isPaid = asBoolean(raw.isPaid) ?? false;
  return {
    id: asId(raw.id) ?? newId(),
    name,
    amount: roundMoney(amount, 3),
    dueDate,
    category,
    accountId,
    autoRenew: asBoolean(raw.autoRenew) ?? false,
    isPaid,
    ...(asString(raw.paidDate) ? { paidDate: asString(raw.paidDate) } : {}),
    icon: asString(raw.icon) ?? 'receipt',
    ...(snoozedUntil && isValidDateKey(snoozedUntil) ? { snoozedUntil } : {}),
  };
}

function normalizeSettings(raw: unknown, mobile: Rec): BackupSettings {
  const source = isRecord(raw) ? raw : {};
  const out: BackupSettings = {};
  const userName =
    asString(source.userName) ??
    asString(mobile['@bloom_user_name']) ??
    asString(mobile.userName);
  if (userName && userName.trim()) out.userName = userName.trim();
  const currencyRaw =
    asString(source.primaryCurrency) ?? asString(mobile.primaryCurrency) ?? asString(mobile['primaryCurrency']);
  if (currencyRaw && SUPPORTED_CURRENCIES.includes(currencyRaw as CurrencyCode)) {
    out.primaryCurrency = currencyRaw as CurrencyCode;
  }
  const themeRaw = asString(source.theme) as ThemePreference | undefined;
  if (themeRaw && THEMES.includes(themeRaw)) out.theme = themeRaw;
  const notifications = asBoolean(source.notificationsEnabled);
  if (notifications != null) out.notificationsEnabled = notifications;
  return out;
}

/* -------------------------------------------------------------------------- */
/* Parse                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * Parse a Bloom backup file. Accepts:
 *  - the Bloom web backup (`{ app: 'bloom-budget', data: {...} }`),
 *  - a plain object with `wallets`/`accounts`, `transactions`, `reminders`,
 *  - a mobile AsyncStorage dump with `@bloom_budget_accounts`,
 *    `@bloom_budget_transactions`, `@bloom_budget_reminders` keys whose values
 *    may be JSON strings or arrays.
 */
export function parseBackup(input: unknown): ParseBackupResult {
  let root = input;
  if (typeof input === 'string') {
    try {
      root = JSON.parse(input);
    } catch {
      return { ok: false, error: 'That file is not valid JSON.' };
    }
  }
  if (!isRecord(root)) {
    return { ok: false, error: 'That file does not look like a Bloom Budget backup.' };
  }

  let source: ParsedBackup['source'] = 'generic';
  let payload: Rec = root;
  if (root.app === BACKUP_APP && isRecord(root.data)) {
    payload = root.data;
    source = 'bloom';
  }

  const mobileDump: Rec = isRecord(payload) ? payload : {};
  const rawWallets = parseMaybeJson(
    payload.wallets ?? payload.accounts ?? mobileDump['@bloom_budget_accounts'],
  );
  const rawTransactions = parseMaybeJson(
    payload.transactions ?? mobileDump['@bloom_budget_transactions'],
  );
  const rawReminders = parseMaybeJson(payload.reminders ?? mobileDump['@bloom_budget_reminders']);

  const hasMobileKeys =
    '@bloom_budget_accounts' in mobileDump ||
    '@bloom_budget_transactions' in mobileDump ||
    '@bloom_budget_reminders' in mobileDump;
  if (hasMobileKeys && source === 'generic') source = 'mobile';

  const walletList = Array.isArray(rawWallets) ? rawWallets : [];
  const transactionList = Array.isArray(rawTransactions) ? rawTransactions : [];
  const reminderList = Array.isArray(rawReminders) ? rawReminders : [];

  if (
    rawWallets === undefined &&
    rawTransactions === undefined &&
    rawReminders === undefined &&
    walletList.length === 0 &&
    transactionList.length === 0 &&
    reminderList.length === 0
  ) {
    return { ok: false, error: 'That file does not look like a Bloom Budget backup.' };
  }

  const wallets = uniqueIds(
    walletList
      .map(normalizeWallet)
      .filter((item): item is Wallet => item !== null),
  );
  const transactions = uniqueIds(
    transactionList
      .map(normalizeTransaction)
      .filter((item): item is Transaction => item !== null),
  );
  const reminders = uniqueIds(
    reminderList
      .map(normalizeReminder)
      .filter((item): item is Reminder => item !== null),
  );

  if (wallets.length === 0 && transactions.length === 0 && reminders.length === 0) {
    return { ok: false, error: 'The backup did not contain any usable wallets, transactions or reminders.' };
  }

  return {
    ok: true,
    backup: {
      wallets,
      transactions,
      reminders,
      settings: normalizeSettings(payload.settings, mobileDump),
      source,
    },
  };
}

/**
 * Apply an imported backup to the current data. Replaces records; keeps the
 * current security settings (PIN) and appearance preference so an import from
 * another device never weakens the lock on this one.
 */
export function applyImportedBackup(current: BudgetData, backup: ParsedBackup): BudgetData {
  const settings: Settings = {
    ...current.settings,
    userName: backup.settings.userName?.trim() || current.settings.userName,
    primaryCurrency: backup.settings.primaryCurrency ?? current.settings.primaryCurrency,
    onboarded: true,
  };
  return {
    wallets: backup.wallets,
    transactions: backup.transactions,
    reminders: backup.reminders,
    settings,
  };
}
