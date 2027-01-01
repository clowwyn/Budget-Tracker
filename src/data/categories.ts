import {
  ArrowLeftRight,
  Briefcase,
  Car,
  Coins,
  GraduationCap,
  Gift,
  HeartPulse,
  Laptop,
  MoreHorizontal,
  PartyPopper,
  Plane,
  ReceiptText,
  RotateCcw,
  ShoppingBag,
  ShoppingCart,
  Store,
  TrendingUp,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';
import type { ReminderCategory, TransactionType } from '@/domain/types';

export interface CategoryDef {
  name: string;
  icon: LucideIcon;
  color: string;
}

/** Expense categories — names match the mobile app for import compatibility. */
export const EXPENSE_CATEGORIES: CategoryDef[] = [
  { name: 'Dining', icon: UtensilsCrossed, color: '#f97316' },
  { name: 'Groceries', icon: ShoppingCart, color: '#22c55e' },
  { name: 'Shopping', icon: ShoppingBag, color: '#ec4899' },
  { name: 'Transport', icon: Car, color: '#3b82f6' },
  { name: 'Bills', icon: ReceiptText, color: '#a855f7' },
  { name: 'Fun', icon: PartyPopper, color: '#eab308' },
  { name: 'Health', icon: HeartPulse, color: '#ef4444' },
  { name: 'Education', icon: GraduationCap, color: '#14b8a6' },
  { name: 'Travel', icon: Plane, color: '#06b6d4' },
  { name: 'Other', icon: MoreHorizontal, color: '#8b8b93' },
];

export const INCOME_CATEGORIES: CategoryDef[] = [
  { name: 'Salary', icon: Briefcase, color: '#22c55e' },
  { name: 'Freelance', icon: Laptop, color: '#3b82f6' },
  { name: 'Business', icon: Store, color: '#a855f7' },
  { name: 'Investments', icon: TrendingUp, color: '#14b8a6' },
  { name: 'Gift', icon: Gift, color: '#ec4899' },
  { name: 'Refund', icon: RotateCcw, color: '#f59e0b' },
  { name: 'Other', icon: Coins, color: '#8b8b93' },
];

export const TRANSFER_CATEGORY = 'Transfer';

const TRANSFER_META: CategoryDef = {
  name: TRANSFER_CATEGORY,
  icon: ArrowLeftRight,
  color: '#8b8b93',
};

const FALLBACK: CategoryDef = { name: 'Other', icon: MoreHorizontal, color: '#8b8b93' };

export function categoriesForType(type: TransactionType): CategoryDef[] {
  if (type === 'income') return INCOME_CATEGORIES;
  if (type === 'transfer') return [TRANSFER_META];
  return EXPENSE_CATEGORIES;
}

export function defaultCategoryForType(type: TransactionType): string {
  if (type === 'income') return 'Salary';
  if (type === 'transfer') return TRANSFER_CATEGORY;
  return 'Dining';
}

/** Resolve an expense, income or transfer category (imports may carry any name). */
export function categoryMeta(name: string): CategoryDef {
  if (name === TRANSFER_CATEGORY) return TRANSFER_META;
  return (
    EXPENSE_CATEGORIES.find((category) => category.name === name) ??
    INCOME_CATEGORIES.find((category) => category.name === name) ??
    FALLBACK
  );
}

export const REMINDER_CATEGORIES: Array<{
  value: ReminderCategory;
  label: string;
  color: string;
}> = [
  { value: 'subscription', label: 'Subscription', color: '#ec4899' },
  { value: 'utility', label: 'Utility', color: '#3b82f6' },
  { value: 'rent', label: 'Rent', color: '#a855f7' },
  { value: 'lifestyle', label: 'Lifestyle', color: '#f59e0b' },
  { value: 'other', label: 'Other', color: '#8b8b93' },
];

export function reminderCategoryMeta(value: ReminderCategory) {
  return REMINDER_CATEGORIES.find((category) => category.value === value) ?? REMINDER_CATEGORIES[4]!;
}

export const REMINDER_ICON_KEYS = [
  'movie',
  'wifi',
  'phone',
  'home',
  'bolt',
  'water',
  'dumbbell',
  'music',
  'cloud',
  'receipt',
  'heart',
  'tv',
  'gamepad',
  'car',
] as const;
