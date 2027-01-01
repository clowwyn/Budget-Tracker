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
import cashCardArt from '@/assets/cards/cash-card.webp';
import chinabankCardArt from '@/assets/cards/chinabank-card.webp';
import cimbCardArt from '@/assets/cards/cimb-card.webp';
import coinsphCardArt from '@/assets/cards/coinsph-card.webp';
import eastwestCardArt from '@/assets/cards/eastwest-card.webp';
import gcashCardArt from '@/assets/cards/gcash-card.webp';
import gotymeCardArt from '@/assets/cards/gotyme-card.webp';
import grabpayCardArt from '@/assets/cards/grabpay-card.webp';
import landbankCardArt from '@/assets/cards/landbank-card.webp';
import maribankCardArt from '@/assets/cards/maribank-card.webp';
import mayaCardArt from '@/assets/cards/maya-card.webp';
import metrobankCardArt from '@/assets/cards/metrobank-card.webp';
import palawanpayCardArt from '@/assets/cards/palawanpay-card.webp';
import paypalCardArt from '@/assets/cards/paypal-card.webp';
import pnbCardArt from '@/assets/cards/pnb-card.webp';
import rcbcCardArt from '@/assets/cards/rcbc-card.webp';
import securitybankCardArt from '@/assets/cards/securitybank-card.webp';
import shopeepayCardArt from '@/assets/cards/shopeepay-card.webp';
import tonikCardArt from '@/assets/cards/tonik-card.webp';
import unionbankCardArt from '@/assets/cards/unionbank-card.webp';
import uniondigitalCardArt from '@/assets/cards/uniondigital-card.webp';
import unodigitalCardArt from '@/assets/cards/unodigital-card.webp';
import wiseCardArt from '@/assets/cards/wise-card.webp';
import type { Wallet, WalletType } from '@/domain/types';

export type InstitutionParent = 'ewallet' | 'bank' | 'other';

export interface InstitutionOption {
  name: string;
  /** Brand colour swatch shown next to the option. */
  color: string;
  /** Extra search terms (aliases, old names, keywords). */
  keywords?: string;
  note?: string;
}

export interface InstitutionSection {
  parent: InstitutionParent;
  label: string;
  hint?: string;
  items: InstitutionOption[];
}

export const INSTITUTION_PARENTS: Array<{
  id: InstitutionParent;
  label: string;
  description: string;
}> = [
  { id: 'ewallet', label: 'E-Wallets', description: 'Popular e-wallets' },
  { id: 'bank', label: 'Banks', description: 'Traditional and digital banks' },
  { id: 'other', label: 'Other', description: 'International wallets and more' },
];

export const INSTITUTION_SECTIONS: InstitutionSection[] = [
  {
    parent: 'ewallet',
    label: 'Popular e-wallets',
    hint: 'Start here',
    items: [
      { name: 'GCash', color: '#1972F9', keywords: 'g cash mobile wallet' },
      { name: 'Maya', color: '#75EEA5', keywords: 'paymaya pay maya' },
      { name: 'GrabPay', color: '#00B14F', keywords: 'grab pay' },
      { name: 'ShopeePay', color: '#EE4D2D', keywords: 'shopee pay' },
      { name: 'Coins.ph', color: '#181820', keywords: 'coins ph crypto wallet' },
      { name: 'PalawanPay', color: '#007038', keywords: 'palawan pay' },
    ],
  },
  {
    parent: 'bank',
    label: 'Traditional banks',
    items: [
      { name: 'BDO', color: '#0B2972', keywords: 'banco de oro unibank' },
      { name: 'BPI', color: '#B11116', keywords: 'bank of the philippine islands' },
      { name: 'Metrobank', color: '#001A88', keywords: 'metropolitan bank' },
      { name: 'UnionBank', color: '#FEA30B', keywords: 'union bank' },
      { name: 'Security Bank', color: '#0068B0', keywords: 'security' },
      { name: 'LandBank', color: '#78C048', keywords: 'land bank' },
      { name: 'PNB', color: '#103880', keywords: 'philippine national bank' },
      { name: 'RCBC', color: '#3783D9', keywords: 'rizal commercial banking' },
      { name: 'China Bank', color: '#EE292B', keywords: 'chinabank' },
      { name: 'EastWest', color: '#B00070', keywords: 'east west bank' },
    ],
  },
  {
    parent: 'bank',
    label: 'Digital banks',
    items: [
      { name: 'GoTyme', color: '#00F5FA', keywords: 'go tyme gotyme bank' },
      { name: 'CIMB', color: '#EC1C24', keywords: 'cimb bank' },
      { name: 'MariBank', color: '#E86000', keywords: 'seabank sea bank formerly', note: 'formerly SeaBank' },
      { name: 'UNO Digital Bank', color: '#8806CE', keywords: 'uno bank' },
      { name: 'Tonik', color: '#785AFF', keywords: 'tonik bank' },
      { name: 'UnionDigital', color: '#52279E', keywords: 'union digital bank' },
    ],
  },
  {
    parent: 'other',
    label: 'Other',
    hint: 'Not listed above',
    items: [
      { name: 'PayPal', color: '#003087', keywords: 'pay pal' },
      { name: 'Wise', color: '#9FE870', keywords: 'transferwise' },
      { name: 'Other', color: '#6B7280', keywords: 'custom cash' },
    ],
  },
];

export interface InstitutionChoice extends InstitutionOption {
  parent: InstitutionParent;
  section: string;
}

export const INSTITUTION_CHOICES: InstitutionChoice[] = INSTITUTION_SECTIONS.flatMap((section) =>
  section.items.map((item) => ({
    ...item,
    parent: section.parent,
    section: section.label,
  })),
);

/** Flat list used for validation and backup normalisation. */
export const INSTITUTIONS: string[] = [...INSTITUTION_CHOICES.map((item) => item.name), 'Cash'];

export function institutionChoice(name: string | undefined): InstitutionChoice | undefined {
  if (!name) return undefined;
  const needle = name.trim().toLowerCase();
  return INSTITUTION_CHOICES.find((item) => item.name.toLowerCase() === needle);
}

export function institutionParentOf(name: string | undefined): InstitutionParent {
  const choice = institutionChoice(name);
  if (choice) return choice.parent;
  if (name?.trim().toLowerCase() === 'cash') return 'other';
  return 'other';
}

export function searchInstitutions(query: string): InstitutionChoice[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  return INSTITUTION_CHOICES.filter((item) => {
    const haystack = [
      item.name,
      item.note ?? '',
      item.keywords ?? '',
      item.section,
      INSTITUTION_PARENTS.find((parent) => parent.id === item.parent)?.label ?? '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(needle);
  });
}

const INSTITUTION_ALIASES: Record<string, string> = {
  paymaya: 'Maya',
  seabank: 'MariBank',
  'go tyme': 'GoTyme',
  'gotyme bank': 'GoTyme',
  'land bank': 'LandBank',
  chinabank: 'China Bank',
  'union digital': 'UnionDigital',
};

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
 * either theme (dusty rose, burgundy, plum, teal, slate, bronzeâ€¦).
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
  grabpay: grabpayCardArt,
  shopeepay: shopeepayCardArt,
  coinsph: coinsphCardArt,
  palawanpay: palawanpayCardArt,
  bdo: bdoCardArt,
  bpi: bpiCardArt,
  metrobank: metrobankCardArt,
  unionbank: unionbankCardArt,
  securitybank: securitybankCardArt,
  landbank: landbankCardArt,
  pnb: pnbCardArt,
  rcbc: rcbcCardArt,
  chinabank: chinabankCardArt,
  eastwest: eastwestCardArt,
  gotyme: gotymeCardArt,
  cimb: cimbCardArt,
  maribank: maribankCardArt,
  unodigitalbank: unodigitalCardArt,
  tonik: tonikCardArt,
  uniondigital: uniondigitalCardArt,
  paypal: paypalCardArt,
  wise: wiseCardArt,
  cash: cashCardArt,
  /* Legacy aliases from older backups. */
  paymaya: mayaCardArt,
  seabank: maribankCardArt,
};

function cardArtKey(institution: string): string {
  return institution.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function walletCardArt(institution?: string): string | undefined {
  if (!institution) return undefined;
  return PROVIDER_CARD_ART[cardArtKey(institution)];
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
  const trimmed = value.trim();
  const known = INSTITUTIONS.find((item) => item.toLowerCase() === trimmed.toLowerCase());
  if (known) return known;
  const alias = INSTITUTION_ALIASES[trimmed.toLowerCase()];
  if (alias) return alias;
  return trimmed;
}
