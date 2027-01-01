import type { CurrencyCode } from '@/lib/format';

export type { CurrencyCode };

export type WalletType = 'bank' | 'wallet' | 'cash' | 'credit' | 'debit';

export interface Wallet {
  id: number;
  name: string;
  balance: number;
  type: WalletType;
  institution?: string;
  color: string;
  gradient?: string[];
  lastFour?: string;
  currency?: CurrencyCode;
  createdAt?: string;
}

export type TransactionType = 'expense' | 'income' | 'transfer';

export interface Transaction {
  id: number;
  amount: number;
  type: TransactionType;
  category: string;
  accountId: number;
  /** Destination wallet for transfers (added on the web so deletion reverses both sides). */
  toAccountId?: number;
  merchant: string;
  /** ISO timestamp. */
  date: string;
}

export type ReminderCategory = 'subscription' | 'utility' | 'rent' | 'lifestyle' | 'other';

export interface Reminder {
  id: number;
  name: string;
  amount: number;
  /** Local date key `YYYY-MM-DD`. */
  dueDate: string;
  category: ReminderCategory;
  accountId: number;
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
  accountId: number;
  toAccountId?: number | null;
  category: string;
  merchant: string;
  date?: string;
}

export interface ReminderInput {
  name: string;
  amount: number;
  dueDate: string;
  category: ReminderCategory;
  accountId: number;
  autoRenew: boolean;
  icon: string;
}
