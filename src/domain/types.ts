import type { CurrencyCode } from '@/lib/format';

export type { CurrencyCode };

export type WalletType = 'bank' | 'wallet' | 'cash' | 'credit' | 'debit';

export interface Wallet {
  id: string;
  name: string;
  balance: number;
  type: WalletType;
  institution?: string;
  color: string;
  gradient?: string[];
  lastFour?: string;
  currency?: CurrencyCode;
  createdAt?: string;
  /** Archived wallets stay in history for transaction names, but are hidden from totals. */
  archived?: boolean;
}

export type TransactionType = 'expense' | 'income' | 'transfer';

export interface Transaction {
  id: string;
  amount: number;
  type: TransactionType;
  category: string;
  accountId: string;
  /** Destination wallet for transfers (added on the web so deletion reverses both sides). */
  toAccountId?: string;
  merchant: string;
  /** ISO timestamp. */
  date: string;
}

export type ReminderCategory = 'subscription' | 'utility' | 'rent' | 'lifestyle' | 'other';

export interface Reminder {
  id: string;
  name: string;
  amount: number;
  /** Local date key `YYYY-MM-DD`. */
  dueDate: string;
  category: ReminderCategory;
  accountId: string;
  autoRenew: boolean;
  isPaid: boolean;
  paidDate?: string;
  icon: string;
  snoozedUntil?: string;
}

export type ThemePreference = 'light' | 'dark' | 'system';

export interface Settings {
  userName: string;
  theme: ThemePreference;
  primaryCurrency: CurrencyCode;
  notificationsEnabled: boolean;
  pinHash?: string;
  pinSalt?: string;
  onboarded: boolean;
  createdAt: string;
}

export interface BudgetData {
  wallets: Wallet[];
  transactions: Transaction[];
  reminders: Reminder[];
  settings: Settings;
}

export interface LedgerResult {
  data: BudgetData;
  error?: string;
  /** Short success note from the ledger (e.g. "next due ..."). */
  message?: string;
  /** Non-fatal caution (e.g. the wallet went negative after paying a bill). */
  warning?: string;
}

export interface WalletInput {
  name: string;
  balance: number;
  type: WalletType;
  institution?: string;
  color: string;
  gradient?: string[];
  currency: CurrencyCode;
  lastFour?: string;
}

export interface TransactionInput {
  type: TransactionType;
  amount: number;
  accountId: string;
  toAccountId?: string | null;
  category: string;
  merchant: string;
  date?: string;
}

export interface ReminderInput {
  name: string;
  amount: number;
  dueDate: string;
  category: ReminderCategory;
  accountId: string;
  autoRenew: boolean;
  icon: string;
}
