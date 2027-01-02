import { describe, expect, it } from 'vitest';
import {
  addMonthsToDateKey,
  daysUntil,
  dueStatus,
  formatDateShort,
  getMonthMatrix,
  isValidDateKey,
  relativeDay,
  toDateKey,
} from './date';
import {
  formatAmountInput,
  formatMoney,
  formatPercent,
  parseAmount,
  roundMoney,
  SUPPORTED_CURRENCIES,
  searchCurrencies,
} from './format';
import { createPinRecord, hashPin, isValidPin, verifyPin } from './pin';
import { AUTO_LOCK_MS, isSessionFresh } from './session';
import {
  INSTITUTION_CHOICES,
  institutionParentOf,
  normalizeInstitution,
  searchInstitutions,
} from '@/data/wallets';

describe('money formatting', () => {
  it('rounds to cents and formats per currency', () => {
    expect(roundMoney(10.005)).toBe(10.01);
    expect(roundMoney(-0)).toBe(0);
    expect(formatMoney(52890.5, 'PHP')).toBe('₱52,890.50');
    expect(formatMoney(1250, 'USD')).toBe('$1,250.00');
    expect(formatMoney(-1150, 'JPY')).toBe('-¥1,150');
    expect(formatMoney(12.345, 'KWD')).toBe('KD 12.345');
    expect(formatMoney(1234.5, 'PHP', { showPlus: true })).toBe('+₱1,234.50');
    expect(formatPercent(12.345)).toBe('+12.3%');
    expect(formatPercent(-5)).toBe('-5.0%');
  });

  it('live-formats amount inputs', () => {
    expect(formatAmountInput('1234')).toBe('1,234');
    expect(formatAmountInput('1234567.8')).toBe('1,234,567.8');
    expect(formatAmountInput('12.3456')).toBe('12.34');
    expect(formatAmountInput('abc')).toBe('');
    expect(formatAmountInput('.5')).toBe('0.5');
    expect(formatAmountInput('00012')).toBe('12');
    expect(formatAmountInput('-1234.5', true)).toBe('-1,234.5');
    expect(formatAmountInput('-1234.5')).toBe('1,234.5');
    expect(formatAmountInput('12.3456', false, 3)).toBe('12.345');
    expect(formatAmountInput('12.34', false, 0)).toBe('1,234');
  });

  it('supports the 47 popular currencies with region search', () => {
    expect(SUPPORTED_CURRENCIES).toHaveLength(47);
    expect(SUPPORTED_CURRENCIES).toContain('PHP');
    expect(SUPPORTED_CURRENCIES).toContain('KWD');
    expect(SUPPORTED_CURRENCIES).toContain('NGN');
    expect(searchCurrencies('dinar').map((item) => item.code)).toEqual(['KWD', 'BHD']);
    expect(searchCurrencies('philippine')[0]?.code).toBe('PHP');
    expect(searchCurrencies('africa').map((item) => item.code)).toContain('ZAR');
  });

  it('parses user amounts and rejects junk', () => {
    expect(parseAmount('1,234.50')).toBe(1234.5);
    expect(parseAmount('  ')).toBeNaN();
    expect(parseAmount('12abc')).toBeNaN();
    expect(parseAmount('1.2.3')).toBeNaN();
    expect(parseAmount('-5')).toBe(-5);
  });
});

describe('dates', () => {
  it('formats local date keys and validates them', () => {
    const date = new Date(2027, 0, 2, 14, 30);
    expect(toDateKey(date)).toBe('2027-01-02');
    expect(isValidDateKey('2027-01-02')).toBe(true);
    expect(isValidDateKey('2027-02-30')).toBe(false);
    expect(isValidDateKey('2027-1-2')).toBe(false);
    expect(formatDateShort('2027-01-02')).toBe('Jan 2');
    expect(relativeDay('2027-01-02T09:00:00', date)).toBe('Today');
    expect(relativeDay('2027-01-01T09:00:00', date)).toBe('Yesterday');
  });

  it('clamps month arithmetic and computes day differences', () => {
    expect(addMonthsToDateKey('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonthsToDateKey('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonthsToDateKey('2027-12-15', 1)).toBe('2028-01-15');
    expect(addMonthsToDateKey('2027-01-15', -1)).toBe('2026-12-15');
    const now = new Date(2027, 0, 15, 22, 0);
    expect(daysUntil('2027-01-15', now)).toBe(0);
    expect(daysUntil('2027-01-18', now)).toBe(3);
    expect(daysUntil('2027-01-12', now)).toBe(-3);
  });

  it('describes reminder due statuses', () => {
    const now = new Date(2027, 0, 15, 10, 0);
    expect(dueStatus('2027-01-15', { now })).toMatchObject({ label: 'Due today', tone: 'today' });
    expect(dueStatus('2027-01-16', { now })).toMatchObject({ label: 'Due tomorrow', tone: 'soon' });
    expect(dueStatus('2027-01-18', { now })).toMatchObject({ tone: 'soon' });
    expect(dueStatus('2027-01-25', { now })).toMatchObject({ tone: 'upcoming' });
    expect(dueStatus('2027-01-10', { now })).toMatchObject({ tone: 'overdue' });
    expect(dueStatus('2027-01-10', { now, isPaid: true })).toMatchObject({ tone: 'paid' });
    expect(dueStatus('2027-01-16', { now, snoozedUntil: '2027-01-18' })).toMatchObject({ tone: 'snoozed' });
  });

  it('builds a Sunday-first month matrix', () => {
    const jan = getMonthMatrix(2027, 0);
    expect(jan[0]).toEqual([null, null, null, null, null, 1, 2]);
    expect(jan.flat().filter((day) => day !== null)).toHaveLength(31);
    expect(jan.every((week) => week.length === 7)).toBe(true);
  });
});

describe('auto-lock session freshness', () => {
  it('resumes only an unlocked session that has been active within the timeout', () => {
    const now = 1_000_000_000;
    expect(isSessionFresh(true, now - 60_000, now)).toBe(true);
    expect(isSessionFresh(true, now - (AUTO_LOCK_MS - 1), now)).toBe(true);
    expect(isSessionFresh(true, now - AUTO_LOCK_MS, now)).toBe(false);
    expect(isSessionFresh(true, now - AUTO_LOCK_MS - 1, now)).toBe(false);
    expect(isSessionFresh(false, now - 1_000, now)).toBe(false);
    expect(isSessionFresh(true, 0, now)).toBe(false);
    expect(isSessionFresh(true, Number.NaN, now)).toBe(false);
    expect(AUTO_LOCK_MS).toBe(5 * 60 * 1000);
  });
});

describe('institution picker data', () => {
  it('groups the requested institutions under e-wallets and banks', () => {
    expect(INSTITUTION_CHOICES).toHaveLength(25);
    expect(institutionParentOf('GCash')).toBe('ewallet');
    expect(institutionParentOf('PalawanPay')).toBe('ewallet');
    expect(institutionParentOf('BDO')).toBe('bank');
    expect(institutionParentOf('MariBank')).toBe('bank');
    expect(institutionParentOf('PayPal')).toBe('other');
    expect(institutionParentOf('Cash')).toBe('other');
  });

  it('searches by name, alias and group label', () => {
    expect(searchInstitutions('seabank').map((item) => item.name)).toEqual(['MariBank']);
    expect(searchInstitutions('paymaya').map((item) => item.name)).toEqual(['Maya']);
    expect(searchInstitutions('digital').length).toBeGreaterThanOrEqual(6);
    expect(searchInstitutions('gcash')[0]?.name).toBe('GCash');
    expect(searchInstitutions('zzzz')).toEqual([]);
  });

  it('normalises old institution names from backups', () => {
    expect(normalizeInstitution('PayMaya')).toBe('Maya');
    expect(normalizeInstitution('SeaBank')).toBe('MariBank');
    expect(normalizeInstitution('gotyme bank')).toBe('GoTyme');
    expect(normalizeInstitution('UnionBank')).toBe('UnionBank');
    expect(normalizeInstitution('Cash')).toBe('Cash');
    expect(normalizeInstitution(undefined)).toBe('Other');
  });
});

describe('PIN hashing', () => {
  it('stores only a salted hash and verifies it', async () => {
    expect(isValidPin('1234')).toBe(true);
    expect(isValidPin('123')).toBe(false);
    expect(isValidPin('12a4')).toBe(false);
    const record = await createPinRecord('1234');
    expect(record.pinHash).toHaveLength(64);
    expect(record.pinHash).not.toContain('1234');
    expect(await verifyPin('1234', record)).toBe(true);
    expect(await verifyPin('4321', record)).toBe(false);
    expect(await verifyPin('1234', {})).toBe(false);
    const other = await createPinRecord('1234');
    expect(other.pinHash).not.toBe(record.pinHash);
    expect(await hashPin('1234', other.pinSalt)).toBe(other.pinHash);
  });
});
