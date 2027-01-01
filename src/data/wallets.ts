import {
  Building2,
  Car,
  Clapperboard,
  Cloud,
  CreditCard,
  Droplets,
  Dumbbell,
  Gamepad2,
  HandCoins,
  HeartPulse,
  Home,
  Music,
  ReceiptText,
  Smartphone,
  Tv,
  Wifi,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { Wallet, WalletType } from '@/domain/types';

export const INSTITUTIONS = [
  'BDO',
  'BPI',
  'Metrobank',
  'UnionBank',
  'GCash',
  'Maya',
  'PayPal',
  'Wise',
  'Cash',
  'Other',
] as const;

export const WALLET_TYPES: Array<{ value: WalletType; label: string; hint?: string }> = [
  { value: 'bank', label: 'Checking', hint: 'Bank account' },
  { value: 'debit', label: 'Debit card', hint: 'Linked to a bank' },
  { value: 'credit', label: 'Credit card', hint: 'Can carry a balance' },
  { value: 'wallet', label: 'Digital wallet', hint: 'E-wallet' },
  { value: 'cash', label: 'Cash', hint: 'Physical cash' },
];

export const WALLET_TYPE_LABEL: Record<WalletType, string> = {
  bank: 'Checking',
  debit: 'Debit',
  credit: 'Credit',
  wallet: 'E-wallet',
  cash: 'Cash',
};

export function walletTypeIcon(type: WalletType): LucideIcon {
  switch (type) {
    case 'bank':
      return Building2;
    case 'debit':
    case 'credit':
      return CreditCard;
    case 'wallet':
      return Smartphone;
    case 'cash':
      return HandCoins;
    default:
      return CreditCard;
  }
}

export const REMINDER_ICONS: Record<string, LucideIcon> = {
  movie: Clapperboard,
  wifi: Wifi,
  phone: Smartphone,
  home: Home,
  bolt: Zap,
  water: Droplets,
  dumbbell: Dumbbell,
  music: Music,
  cloud: Cloud,
  receipt: ReceiptText,
  heart: HeartPulse,
  tv: Tv,
  gamepad: Gamepad2,
  car: Car,
};

export function reminderIcon(key: string): LucideIcon {
  return REMINDER_ICONS[key] ?? ReceiptText;
}

export interface WalletGradient {
  name: string;
  colors: string[];
}

/** Gradient presets from the mobile app (used by the wallet card picker). */
export const WALLET_GRADIENTS: WalletGradient[] = [
  { name: 'Rose Bloom', colors: ['#FF6B9D', '#C44569'] },
  { name: 'Sunset Pink', colors: ['#FF8C94', '#FF4E6A'] },
  { name: 'Purple Dream', colors: ['#A770EF', '#CF5BD3', '#FDB99B'] },
  { name: 'Orange Burst', colors: ['#FF8C42', '#FF6F00'] },
  { name: 'Deep Wine', colors: ['#C94B4B', '#4B134F'] },
  { name: 'Midnight Blue', colors: ['#2C3E50', '#000000'] },
  { name: 'Ocean Teal', colors: ['#00D2FF', '#3A7BD5'] },
  { name: 'Royal Purple', colors: ['#7F00FF', '#E100FF'] },
  { name: 'Emerald Green', colors: ['#56AB2F', '#A8E063'] },
  { name: 'Gold Luxury', colors: ['#FFD700', '#FFA500'] },
  { name: 'Cherry Blossom', colors: ['#FFB3D9', '#FF69B4'] },
  { name: 'Arctic Blue', colors: ['#667EEA', '#764BA2'] },
];

export function walletGradient(wallet: Pick<Wallet, 'gradient' | 'color'>): string[] {
  if (wallet.gradient && wallet.gradient.length > 0) return wallet.gradient;
  return [wallet.color || '#FF6B9D', wallet.color || '#C44569'];
}

export function gradientToCss(colors: string[]): string {
  const stops = colors.length > 0 ? colors : ['#FF6B9D', '#C44569'];
  return `linear-gradient(135deg, ${stops.join(', ')})`;
}

/** Convert the noisier real-world institution names from old backups. */
export function normalizeInstitution(value: string | undefined): string {
  if (!value) return 'Other';
  const known = INSTITUTIONS.find((item) => item.toLowerCase() === value.toLowerCase());
  if (known) return known;
  if (value.toLowerCase() === 'paymaya') return 'Maya';
  if (value.toLowerCase() === 'cash') return 'Cash';
  if (value.toLowerCase() === 'gcash') return 'GCash';
  return value;
}
