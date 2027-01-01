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
import bdoCardArt from '@/assets/cards/bdo-card.webp';
import bpiCardArt from '@/assets/cards/bpi-card.webp';
import gcashCardArt from '@/assets/cards/gcash-card.webp';
import mayaCardArt from '@/assets/cards/maya-card.webp';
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

/**
 * Gradient presets from the mobile app, retuned for the web cards: deeper,
 * lower-chroma tones so white card text stays calm and nothing glows neon in
 * either theme (dusty rose, burgundy, plum, teal, slate, bronze…).
 */
export const WALLET_GRADIENTS: WalletGradient[] = [
  { name: 'Dusty Rose', colors: ['#8F485D', '#5E2A3D'] },
  { name: 'Burgundy', colors: ['#7A2E42', '#3D1622'] },
  { name: 'Plum', colors: ['#5C3A68', '#2E2038'] },
  { name: 'Deep Wine', colors: ['#6B3345', '#2C1626'] },
  { name: 'Midnight Navy', colors: ['#2F3D59', '#171F30'] },
  { name: 'Slate', colors: ['#3C4654', '#1E242D'] },
  { name: 'Deep Teal', colors: ['#24505A', '#122A33'] },
  { name: 'Forest', colors: ['#2F4A3C', '#16261E'] },
  { name: 'Antique Bronze', colors: ['#7A5A32', '#3D2B16'] },
  { name: 'Espresso', colors: ['#5A4033', '#2A1D17'] },
  { name: 'Steel Blue', colors: ['#3F4D6B', '#232B3D'] },
  { name: 'Mauve', colors: ['#6A4A56', '#35242C'] },
];

export const DEFAULT_WALLET_GRADIENT = WALLET_GRADIENTS[0]!;
export const DEFAULT_WALLET_COLOR = DEFAULT_WALLET_GRADIENT.colors[0]!;

/**
 * Provider-branded card art (transparent PNG masters live in releases/cards).
 * Each provider changes only its brand colour and wordmark; the glass
 * material, proportions and lighting are identical across the set. The live
 * wallet name, balance and last four are overlaid by <WalletCard />.
 */
const PROVIDER_CARD_ART: Record<string, string> = {
  gcash: gcashCardArt,
  maya: mayaCardArt,
  bdo: bdoCardArt,
  bpi: bpiCardArt,
};

export function walletCardArt(institution?: string): string | undefined {
  if (!institution) return undefined;
  return PROVIDER_CARD_ART[institution.trim().toLowerCase()];
}

export function walletGradient(wallet: Pick<Wallet, 'gradient' | 'color'>): string[] {
  if (wallet.gradient && wallet.gradient.length > 0) return wallet.gradient;
  return [wallet.color || DEFAULT_WALLET_COLOR, wallet.color || DEFAULT_WALLET_GRADIENT.colors[1]!];
}

export function gradientToCss(colors: string[]): string {
  const stops = colors.length > 0 ? colors : DEFAULT_WALLET_GRADIENT.colors;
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
