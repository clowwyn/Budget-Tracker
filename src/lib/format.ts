export type CurrencyCode = 'PHP' | 'USD' | 'JPY';

export const CURRENCY_META: Record<
  CurrencyCode,
  { symbol: string; name: string; locale: string; decimals: number }
> = {
  PHP: { symbol: '₱', name: 'Philippine Peso', locale: 'en-PH', decimals: 2 },
  USD: { symbol: '$', name: 'US Dollar', locale: 'en-US', decimals: 2 },
  JPY: { symbol: '¥', name: 'Japanese Yen', locale: 'ja-JP', decimals: 2 },
};

export const SUPPORTED_CURRENCIES: CurrencyCode[] = ['PHP', 'USD', 'JPY'];

export function currencySymbol(currency?: string): string {
  if (currency === 'USD') return '$';
  if (currency === 'JPY') return '¥';
  return '₱';
}

/** Round to the nearest cent (avoids binary floating point drift). */
export function roundMoney(amount: number): number {
  const rounded = Math.round((amount + Number.EPSILON) * 100) / 100;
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
  const decimals = options.decimals ?? 2;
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
 * Live-format a money input as the user types: thousands separators, at most
 * two decimals, optional leading minus (for a credit balance).
 */
export function formatAmountInput(raw: string, allowNegative = false): string {
  let text = raw.replace(/,/g, '');
  const negative = allowNegative && text.trimStart().startsWith('-');
  text = text.replace(/[^\d.]/g, '');
  const firstDot = text.indexOf('.');
  if (firstDot >= 0) {
    const whole = text.slice(0, firstDot);
    const fraction = text.slice(firstDot + 1).replace(/\./g, '').slice(0, 2);
    text = `${whole}.${fraction}`;
  }
  const [wholeRaw, fraction] = text.split('.');
  let whole = (wholeRaw ?? '').replace(/^0+(?=\d)/, '');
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
