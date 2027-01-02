import { supabase } from '@/lib/supabase';
import { isCurrencyCode, type CurrencyCode } from '@/lib/format';
import type {
  Reminder,
  ReminderCategory,
  ReminderInput,
  Settings,
  ThemePreference,
  Transaction,
  TransactionInput,
  TransactionType,
  Wallet,
  WalletType,
} from '@/domain/types';

export interface WalletRow {
  id: string;
  user_id: string;
  name: string;
  balance: number | string;
  type: WalletType;
  institution: string | null;
  color: string;
  gradient: string[] | null;
  last_four: string | null;
  currency: string;
  balance_source: string;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
}

export interface TransactionRow {
  id: string;
  user_id: string;
  wallet_id: string;
  to_wallet_id: string | null;
  type: TransactionType;
  amount: number | string;
  category: string;
  merchant: string;
  occurred_at: string;
  affects_balance: boolean;
  source: string;
  external_transaction_id: string | null;
  created_at: string;
}

export interface ReminderRow {
  id: string;
  user_id: string;
  name: string;
  amount: number | string;
  due_date: string;
  category: ReminderCategory;
  account_id: string | null;
  auto_renew: boolean;
  is_paid: boolean;
  paid_date: string | null;
  icon: string;
  snoozed_until: string | null;
  created_at: string;
}

interface ProfileRow {
  id: string;
  display_name: string;
  created_at: string;
}

interface SettingsRow {
  user_id: string;
  theme: ThemePreference;
  primary_currency: string;
  notifications_enabled: boolean;
  onboarded: boolean;
  timezone: string;
  created_at: string;
}

function toNumber(value: number | string | null | undefined): number {
  const parsed = typeof value === 'number' ? value : Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function cleanError(error: unknown, fallback: string): Error {
  if (error instanceof Error) return error;
  if (typeof error === 'object' && error && 'message' in error) {
    const message = String((error as { message?: unknown }).message ?? '');
    if (message) return new Error(message);
  }
  return new Error(fallback);
}

export function mapWalletRow(row: WalletRow): Wallet {
  return {
    id: row.id,
    name: row.name,
    balance: toNumber(row.balance),
    type: row.type,
    institution: row.institution ?? undefined,
    color: row.color,
    gradient: row.gradient && row.gradient.length > 0 ? row.gradient : undefined,
    lastFour: row.last_four ?? undefined,
    currency: isCurrencyCode(row.currency) ? row.currency : 'PHP',
    createdAt: row.created_at,
    ...(row.archived_at ? { archived: true } : {}),
  };
}

export function mapTransactionRow(row: TransactionRow): Transaction {
  return {
    id: row.id,
    amount: toNumber(row.amount),
    type: row.type,
    category: row.category,
    accountId: row.wallet_id,
    ...(row.to_wallet_id ? { toAccountId: row.to_wallet_id } : {}),
    merchant: row.merchant,
    date: row.occurred_at,
  };
}

export function mapReminderRow(row: ReminderRow): Reminder {
  return {
    id: row.id,
    name: row.name,
    amount: toNumber(row.amount),
    dueDate: row.due_date,
    category: row.category,
    accountId: row.account_id ?? '',
    autoRenew: row.auto_renew,
    isPaid: row.is_paid,
    ...(row.paid_date ? { paidDate: row.paid_date } : {}),
    icon: row.icon,
    ...(row.snoozed_until ? { snoozedUntil: row.snoozed_until } : {}),
  };
}

export async function fetchCloudData(userId: string): Promise<{
  profileName: string;
  createdAt: string;
  settings: Omit<Settings, 'pinHash' | 'pinSalt'>;
  wallets: Wallet[];
  transactions: Transaction[];
  reminders: Reminder[];
}> {
  const [profileRes, settingsRes, walletsRes, transactionsRes, remindersRes] =
    await Promise.all([
      supabase
        .from('profiles')
        .select('id, display_name, created_at')
        .eq('id', userId)
        .maybeSingle(),
      supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle(),
      supabase
        .from('wallets')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: true }),
      supabase
        .from('transactions')
        .select('*')
        .eq('user_id', userId)
        .order('occurred_at', { ascending: false }),
      supabase
        .from('reminders')
        .select('*')
        .eq('user_id', userId)
        .order('due_date', { ascending: true }),
    ]);

  for (const result of [profileRes, settingsRes, walletsRes, transactionsRes, remindersRes]) {
    if (result.error) throw cleanError(result.error, 'Could not load your cloud data.');
  }

  const profile = profileRes.data as ProfileRow | null;
  const row = settingsRes.data as SettingsRow | null;
  const walletRows = (walletsRes.data ?? []) as WalletRow[];
  const transactionRows = (transactionsRes.data ?? []) as TransactionRow[];
  const reminderRows = (remindersRes.data ?? []) as ReminderRow[];

  const theme: ThemePreference =
    row?.theme === 'light' || row?.theme === 'dark' || row?.theme === 'system'
      ? row.theme
      : 'system';
  const currency: CurrencyCode = isCurrencyCode(row?.primary_currency)
    ? row.primary_currency
    : 'PHP';

  return {
    profileName: profile?.display_name ?? '',
    createdAt: profile?.created_at ?? row?.created_at ?? new Date().toISOString(),
    settings: {
      userName: profile?.display_name ?? '',
      theme,
      primaryCurrency: currency,
      notificationsEnabled: row?.notifications_enabled ?? false,
      onboarded: row?.onboarded ?? false,
      createdAt: profile?.created_at ?? row?.created_at ?? new Date().toISOString(),
    },
    wallets: walletRows.map(mapWalletRow),
    transactions: transactionRows.map(mapTransactionRow),
    reminders: reminderRows.map(mapReminderRow),
  };
}

export async function updateProfileName(userId: string, displayName: string): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ display_name: displayName })
    .eq('id', userId);
  if (error) throw cleanError(error, 'Could not update profile.');
}

export interface CloudSettingsPatch {
  theme?: ThemePreference;
  primaryCurrency?: CurrencyCode;
  notificationsEnabled?: boolean;
  onboarded?: boolean;
}

export async function updateCloudSettings(
  userId: string,
  patch: CloudSettingsPatch,
): Promise<void> {
  const row: Record<string, unknown> = {};
  if (patch.theme !== undefined) row.theme = patch.theme;
  if (patch.primaryCurrency !== undefined) row.primary_currency = patch.primaryCurrency;
  if (patch.notificationsEnabled !== undefined) {
    row.notifications_enabled = patch.notificationsEnabled;
  }
  if (patch.onboarded !== undefined) row.onboarded = patch.onboarded;
  if (Object.keys(row).length === 0) return;
  const { error } = await supabase
    .from('user_settings')
    .update(row)
    .eq('user_id', userId);
  if (error) throw cleanError(error, 'Could not save settings.');
}

function walletRowPayload(wallet: Wallet) {
  return {
    name: wallet.name.trim(),
    balance: wallet.balance,
    type: wallet.type,
    institution: wallet.institution ?? null,
    color: wallet.color,
    gradient: wallet.gradient && wallet.gradient.length > 0 ? wallet.gradient : [wallet.color],
    last_four: /^\d{4}$/.test(wallet.lastFour ?? '') ? wallet.lastFour : null,
    currency: (wallet.currency ?? 'PHP') as CurrencyCode,
  };
}

export async function insertCloudWallet(userId: string, wallet: Wallet): Promise<void> {
  const { error } = await supabase.from('wallets').insert({
    id: wallet.id,
    user_id: userId,
    ...walletRowPayload(wallet),
    ...(wallet.archived ? { archived_at: new Date().toISOString() } : {}),
  });
  if (error) throw cleanError(error, 'Could not add wallet.');
}

export async function updateCloudWallet(wallet: Wallet): Promise<void> {
  const { error } = await supabase
    .from('wallets')
    .update(walletRowPayload(wallet))
    .eq('id', wallet.id);
  if (error) throw cleanError(error, 'Could not update wallet.');
}

export async function archiveCloudWallet(walletId: string): Promise<void> {
  const { error } = await supabase
    .from('wallets')
    .update({ archived_at: new Date().toISOString() })
    .eq('id', walletId);
  if (error) throw cleanError(error, 'Could not archive wallet.');
}

export async function insertCloudTransaction(
  userId: string,
  input: TransactionInput,
  tx: Transaction,
  options: { affectsBalance?: boolean; source?: 'manual' | 'import' } = {},
): Promise<void> {
  const { error } = await supabase.from('transactions').insert({
    id: tx.id,
    user_id: userId,
    wallet_id: input.accountId,
    to_wallet_id: input.type === 'transfer' ? (input.toAccountId ?? null) : null,
    type: input.type,
    amount: tx.amount,
    category: tx.category,
    merchant: tx.merchant,
    occurred_at: tx.date,
    affects_balance: options.affectsBalance ?? true,
    source: options.source ?? 'manual',
  });
  if (error) throw cleanError(error, 'Could not save transaction.');
}

export async function deleteCloudTransaction(transactionId: string): Promise<void> {
  const { error } = await supabase.from('transactions').delete().eq('id', transactionId);
  if (error) throw cleanError(error, 'Could not delete transaction.');
}

export async function insertCloudReminder(
  userId: string,
  input: ReminderInput,
  reminder: Reminder,
): Promise<void> {
  const { error } = await supabase.from('reminders').insert({
    id: reminder.id,
    user_id: userId,
    name: reminder.name,
    amount: reminder.amount,
    due_date: reminder.dueDate,
    category: reminder.category,
    account_id: input.accountId || null,
    auto_renew: reminder.autoRenew,
    is_paid: false,
    icon: reminder.icon || 'receipt',
  });
  if (error) throw cleanError(error, 'Could not add reminder.');
}

export async function deleteCloudReminder(reminderId: string): Promise<void> {
  const { error } = await supabase.from('reminders').delete().eq('id', reminderId);
  if (error) throw cleanError(error, 'Could not delete reminder.');
}

export async function snoozeCloudReminder(
  reminderId: string,
  snoozedUntil: string,
): Promise<void> {
  const { error } = await supabase
    .from('reminders')
    .update({ snoozed_until: snoozedUntil })
    .eq('id', reminderId);
  if (error) throw cleanError(error, 'Could not snooze reminder.');
}

export async function wakeCloudReminder(reminderId: string): Promise<void> {
  const { error } = await supabase
    .from('reminders')
    .update({ snoozed_until: null })
    .eq('id', reminderId);
  if (error) throw cleanError(error, 'Could not wake reminder.');
}

export interface MarkPaidResult {
  reminder_id: string;
  transaction_id: string | null;
  renewed_id: string | null;
  next_due: string | null;
}

export async function markCloudReminderPaid(reminderId: string): Promise<MarkPaidResult> {
  const { data, error } = await supabase.rpc('mark_reminder_paid', {
    p_reminder_id: reminderId,
  });
  if (error) throw cleanError(error, 'Could not mark reminder as paid.');
  return data as MarkPaidResult;
}

export async function clearCloudLedger(userId: string): Promise<void> {
  const reminders = await supabase.from('reminders').delete().eq('user_id', userId);
  if (reminders.error) throw cleanError(reminders.error, 'Could not clear reminders.');
  const transactions = await supabase.from('transactions').delete().eq('user_id', userId);
  if (transactions.error) throw cleanError(transactions.error, 'Could not clear transactions.');
  const wallets = await supabase.from('wallets').delete().eq('user_id', userId);
  if (wallets.error) throw cleanError(wallets.error, 'Could not clear wallets.');
}

export async function insertImportedReminder(
  userId: string,
  reminder: Reminder,
): Promise<void> {
  const { error } = await supabase.from('reminders').insert({
    id: reminder.id,
    user_id: userId,
    name: reminder.name,
    amount: reminder.amount,
    due_date: reminder.dueDate,
    category: reminder.category,
    account_id: reminder.accountId || null,
    auto_renew: reminder.autoRenew,
    is_paid: reminder.isPaid,
    paid_date: reminder.isPaid ? (reminder.paidDate?.slice(0, 10) ?? null) : null,
    icon: reminder.icon || 'receipt',
    snoozed_until: reminder.snoozedUntil ?? null,
  });
  if (error) throw cleanError(error, 'Could not import reminders.');
}

