/**
 * Popular world currencies supported by Bloom.
 *
 * The list covers the major reserve / FX currencies, large-population payment
 * currencies and common remittance currencies. Each entry carries the exact
 * minor-unit precision so formatting and amount inputs behave per currency.
 */

export interface CurrencyMeta {
  code: string;
  name: string;
  symbol: string;
  locale: string;
  decimals: number;
  region: CurrencyRegion;
}

export type CurrencyRegion =
  | 'Major'
  | 'Asia-Pacific'
  | 'Middle East'
  | 'Europe'
  | 'Americas'
  | 'Africa';

export const CURRENCY_REGIONS: CurrencyRegion[] = [
  'Major',
  'Asia-Pacific',
  'Middle East',
  'Europe',
  'Americas',
  'Africa',
];

export const CURRENCY_REGION_LABELS: Record<CurrencyRegion, string> = {
  Major: 'Major currencies',
  'Asia-Pacific': 'Asia-Pacific',
  'Middle East': 'Middle East',
  Europe: 'Europe',
  Americas: 'Americas',
  Africa: 'Africa',
};

export const CURRENCIES = [
  // Majors / reserve / most-traded
  { code: 'USD', name: 'US Dollar', symbol: '$', locale: 'en-US', decimals: 2, region: 'Major' },
  { code: 'EUR', name: 'Euro', symbol: '€', locale: 'en-IE', decimals: 2, region: 'Major' },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥', locale: 'ja-JP', decimals: 0, region: 'Major' },
  { code: 'GBP', name: 'British Pound', symbol: '£', locale: 'en-GB', decimals: 2, region: 'Major' },
  { code: 'CNY', name: 'Chinese Yuan', symbol: 'CN¥', locale: 'zh-CN', decimals: 2, region: 'Major' },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF ', locale: 'de-CH', decimals: 2, region: 'Major' },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', locale: 'en-CA', decimals: 2, region: 'Major' },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', locale: 'en-AU', decimals: 2, region: 'Major' },
  { code: 'NZD', name: 'New Zealand Dollar', symbol: 'NZ$', locale: 'en-NZ', decimals: 2, region: 'Major' },
  { code: 'HKD', name: 'Hong Kong Dollar', symbol: 'HK$', locale: 'en-HK', decimals: 2, region: 'Major' },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$', locale: 'en-SG', decimals: 2, region: 'Major' },
  { code: 'KRW', name: 'South Korean Won', symbol: '₩', locale: 'ko-KR', decimals: 0, region: 'Major' },

  // Asia-Pacific
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', locale: 'en-IN', decimals: 2, region: 'Asia-Pacific' },
  { code: 'IDR', name: 'Indonesian Rupiah', symbol: 'Rp', locale: 'id-ID', decimals: 2, region: 'Asia-Pacific' },
  { code: 'PHP', name: 'Philippine Peso', symbol: '₱', locale: 'en-PH', decimals: 2, region: 'Asia-Pacific' },
  { code: 'THB', name: 'Thai Baht', symbol: '฿', locale: 'th-TH', decimals: 2, region: 'Asia-Pacific' },
  { code: 'MYR', name: 'Malaysian Ringgit', symbol: 'RM ', locale: 'ms-MY', decimals: 2, region: 'Asia-Pacific' },
  { code: 'VND', name: 'Vietnamese Dong', symbol: '₫', locale: 'vi-VN', decimals: 0, region: 'Asia-Pacific' },
  { code: 'TWD', name: 'New Taiwan Dollar', symbol: 'NT$', locale: 'zh-TW', decimals: 2, region: 'Asia-Pacific' },
  { code: 'PKR', name: 'Pakistani Rupee', symbol: '₨', locale: 'en-PK', decimals: 2, region: 'Asia-Pacific' },
  { code: 'BDT', name: 'Bangladeshi Taka', symbol: '৳', locale: 'bn-BD', decimals: 2, region: 'Asia-Pacific' },
  { code: 'LKR', name: 'Sri Lankan Rupee', symbol: 'Rs ', locale: 'si-LK', decimals: 2, region: 'Asia-Pacific' },

  // Middle East
  { code: 'AED', name: 'UAE Dirham', symbol: 'AED ', locale: 'en-AE', decimals: 2, region: 'Middle East' },
  { code: 'SAR', name: 'Saudi Riyal', symbol: 'SAR ', locale: 'en-SA', decimals: 2, region: 'Middle East' },
  { code: 'QAR', name: 'Qatari Riyal', symbol: 'QAR ', locale: 'en-QA', decimals: 2, region: 'Middle East' },
  { code: 'KWD', name: 'Kuwaiti Dinar', symbol: 'KD ', locale: 'en-KW', decimals: 3, region: 'Middle East' },
  { code: 'BHD', name: 'Bahraini Dinar', symbol: 'BD ', locale: 'en-BH', decimals: 3, region: 'Middle East' },
  { code: 'ILS', name: 'Israeli New Shekel', symbol: '₪', locale: 'he-IL', decimals: 2, region: 'Middle East' },
  { code: 'TRY', name: 'Turkish Lira', symbol: '₺', locale: 'tr-TR', decimals: 2, region: 'Middle East' },

  // Europe (non-euro)
  { code: 'SEK', name: 'Swedish Krona', symbol: 'kr ', locale: 'sv-SE', decimals: 2, region: 'Europe' },
  { code: 'NOK', name: 'Norwegian Krone', symbol: 'kr ', locale: 'nb-NO', decimals: 2, region: 'Europe' },
  { code: 'DKK', name: 'Danish Krone', symbol: 'kr ', locale: 'da-DK', decimals: 2, region: 'Europe' },
  { code: 'PLN', name: 'Polish Zloty', symbol: 'zł ', locale: 'pl-PL', decimals: 2, region: 'Europe' },
  { code: 'CZK', name: 'Czech Koruna', symbol: 'Kč ', locale: 'cs-CZ', decimals: 2, region: 'Europe' },
  { code: 'HUF', name: 'Hungarian Forint', symbol: 'Ft ', locale: 'hu-HU', decimals: 2, region: 'Europe' },
  { code: 'RON', name: 'Romanian Leu', symbol: 'lei ', locale: 'ro-RO', decimals: 2, region: 'Europe' },

  // Americas
  { code: 'MXN', name: 'Mexican Peso', symbol: 'MX$', locale: 'es-MX', decimals: 2, region: 'Americas' },
  { code: 'BRL', name: 'Brazilian Real', symbol: 'R$', locale: 'pt-BR', decimals: 2, region: 'Americas' },
  { code: 'ARS', name: 'Argentine Peso', symbol: 'AR$', locale: 'es-AR', decimals: 2, region: 'Americas' },
  { code: 'CLP', name: 'Chilean Peso', symbol: 'CLP ', locale: 'es-CL', decimals: 0, region: 'Americas' },
  { code: 'COP', name: 'Colombian Peso', symbol: 'COL$', locale: 'es-CO', decimals: 2, region: 'Americas' },
  { code: 'PEN', name: 'Peruvian Sol', symbol: 'S/ ', locale: 'es-PE', decimals: 2, region: 'Americas' },

  // Africa
  { code: 'ZAR', name: 'South African Rand', symbol: 'R', locale: 'en-ZA', decimals: 2, region: 'Africa' },
  { code: 'NGN', name: 'Nigerian Naira', symbol: '₦', locale: 'en-NG', decimals: 2, region: 'Africa' },
  { code: 'EGP', name: 'Egyptian Pound', symbol: 'E£', locale: 'en-EG', decimals: 2, region: 'Africa' },
  { code: 'KES', name: 'Kenyan Shilling', symbol: 'KSh ', locale: 'en-KE', decimals: 2, region: 'Africa' },
  { code: 'MAD', name: 'Moroccan Dirham', symbol: 'DH ', locale: 'fr-MA', decimals: 2, region: 'Africa' },
] as const satisfies readonly CurrencyMeta[];

export type CurrencyCode = (typeof CURRENCIES)[number]['code'];

export const SUPPORTED_CURRENCIES: CurrencyCode[] = CURRENCIES.map(
  (currency) => currency.code,
);

export const CURRENCY_META = Object.fromEntries(
  CURRENCIES.map((currency) => [currency.code, currency]),
) as Record<CurrencyCode, CurrencyMeta>;

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && value in CURRENCY_META;
}

export function currencyMeta(code?: string): CurrencyMeta {
  if (code && isCurrencyCode(code)) return CURRENCY_META[code];
  return CURRENCY_META.PHP;
}

export function currencyDecimals(code?: string): number {
  return currencyMeta(code).decimals;
}

export function currencySymbol(code?: string): string {
  return currencyMeta(code).symbol;
}

/** Case-insensitive search over code, name and region. */
export function searchCurrencies(query: string): CurrencyMeta[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [...CURRENCIES];
  return CURRENCIES.filter((currency) =>
    [currency.code, currency.name, currency.region, currency.symbol]
      .join(' ')
      .toLowerCase()
      .includes(needle),
  );
}
