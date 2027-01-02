import { currencyDecimals, currencySymbol } from '@/lib/currency';

export type { CurrencyCode } from '@/lib/currency';
export {
  CURRENCIES,
  CURRENCY_META,
  CURRENCY_REGIONS,
  CURRENCY_REGION_LABELS,
  SUPPORTED_CURRENCIES,
  currencyDecimals,
  currencyMeta,
  currencySymbol,
  isCurrencyCode,
  searchCurrencies,
  type CurrencyMeta,
  type CurrencyRegion,
} from '@/lib/currency';

/** Round to the currency's minor unit (default cents), avoiding float drift. */
export function roundMoney(amount: number, decimals = 2): number {
  const factor = 10 ** decimals;
  const rounded = Math.round((amount + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function formatNumber(amount: number, decimals = 2): string {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export interface FormatMoneyOptions {
  /** Prefix positive values with a plus sign. */
  showPlus?: boolean;
  decimals?: number;
}

export function formatMoney(
  amount: number,
  currency: string = 'PHP',
  options: FormatMoneyOptions = {},
): string {
  const decimals = options.decimals ?? currencyDecimals(currency);
  const value = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(value);
  const body = `${currencySymbol(currency)}${formatNumber(abs, decimals)}`;
  if (value < 0) return `-${body}`;
  if (options.showPlus && value > 0) return `+${body}`;
  return body;
}

/** Parse a user-typed amount ("1,234.50") into a number, or NaN if invalid. */
export function parseAmount(input: string): number {
  const cleaned = input.replace(/,/g, '').trim();
  if (cleaned === '' || !/^-?(\d+\.?\d*|\.\d+)$/.test(cleaned)) return Number.NaN;
  return Number.parseFloat(cleaned);
}

/**
 * Live-format a money input as the user types: thousands separators, up to the
 * currency's minor-unit precision, optional leading minus (for credit balance).
 */
export function formatAmountInput(
  raw: string,
  allowNegative = false,
  decimals = 2,
): string {
  let text = raw.replace(/,/g, '');
  const negative = allowNegative && text.trimStart().startsWith('-');
  text = text.replace(/[^\d.]/g, '');
  const maxDecimals = Math.max(0, decimals);
  let wholeRaw = text;
  let fraction: string | undefined;
  if (maxDecimals > 0) {
    const firstDot = text.indexOf('.');
    if (firstDot >= 0) {
      wholeRaw = text.slice(0, firstDot);
      fraction = text.slice(firstDot + 1).replace(/\./g, '').slice(0, maxDecimals);
    }
  } else {
    wholeRaw = text.replace(/\./g, '');
  }
  let whole = wholeRaw.replace(/^0+(?=\d)/, '');
  if (whole === '' && fraction === undefined) return '';
  if (whole === '') whole = '0';
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const body = fraction !== undefined ? `${grouped}.${fraction}` : grouped;
  return negative ? `-${body}` : body;
}

export function formatPercent(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return '0%';
  return `${value > 0 ? '+' : ''}${value.toFixed(decimals)}%`;
}

