import { describe, expect, it } from 'vitest';
import {
  BACKUP_APP,
  applyImportedBackup,
  backupFilename,
  createBackup,
  parseBackup,
  serializeBackup,
} from './backup';
import { defaultSettings, emptyData, sampleData } from './ledger';
import type { BudgetData } from './types';

function sampleBudget(): BudgetData {
  return {
    ...emptyData({ ...defaultSettings(), userName: 'Alex Rivera', primaryCurrency: 'PHP', onboarded: true }),
    ...sampleData(new Date(2027, 0, 15, 10, 0, 0)),
    settings: {
      ...defaultSettings(),
      userName: 'Alex Rivera',
      onboarded: true,
      pinHash: 'secret-hash',
      pinSalt: 'secret-salt',
      theme: 'dark',
      notificationsEnabled: true,
    },
  };
}

describe('backup export', () => {
  it('creates a portable backup without PIN secrets', () => {
    const data = sampleBudget();
    const backup = createBackup(data, new Date(2027, 0, 15));
    expect(backup.app).toBe(BACKUP_APP);
    expect(backup.kind).toBe('bloom-backup');
    expect(backup.data.wallets).toHaveLength(4);
    expect(backup.data.settings.userName).toBe('Alex Rivera');
    expect(JSON.stringify(backup)).not.toContain('secret-hash');
    expect(JSON.stringify(backup)).not.toContain('pinHash');
    expect(backupFilename(new Date(2027, 0, 15))).toBe('bloom-budget-backup-2027-01-15.json');
  });

  it('round-trips through serialize + parse', () => {
    const data = sampleBudget();
    const parsed = parseBackup(serializeBackup(data, new Date(2027, 0, 15)));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup.source).toBe('bloom');
    expect(parsed.backup.wallets).toHaveLength(data.wallets.length);
    expect(parsed.backup.transactions).toHaveLength(data.transactions.length);
    expect(parsed.backup.reminders).toHaveLength(data.reminders.length);
    expect(parsed.backup.settings).toMatchObject({
      userName: 'Alex Rivera',
      primaryCurrency: 'PHP',
      theme: 'dark',
      notificationsEnabled: true,
    });
  });
});

describe('import compatibility', () => {
  it('reads a mobile AsyncStorage dump (JSON-string values and accounts key)', () => {
    const dump = {
      '@bloom_user_name': 'Mobile Mia',
      '@bloom_pin': '9999',
      '@bloom_budget_onboarding_complete': 'true',
      primaryCurrency: 'USD',
      '@bloom_budget_accounts': JSON.stringify([
        { id: 1, name: 'BPI Savings', balance: '15000.5', type: 'bank', institution: 'BPI', color: '#FF6B9D', lastFour: '1234', currency: 'PHP' },
        { id: 2, name: 'PayMaya', balance: 300, type: 'wallet', institution: 'PayMaya', color: '#00D2FF', currency: 'PHP' },
      ]),
      '@bloom_budget_transactions': [
        { id: 10, amount: 500, type: 'income', category: 'Salary', accountId: 1, merchant: 'Gift', date: '2027-01-01T00:00:00.000Z' },
        { id: 11, amount: 120, type: 'expense', category: 'Dining', accountId: 2, merchant: 'Cafe', date: '2027-01-02T00:00:00.000Z' },
        { id: 12, amount: 50, type: 'expense', category: 'Dining', accountId: 1, merchant: 'Bad', date: 'not-a-date' },
      ],
      '@bloom_budget_reminders': JSON.stringify([
        { id: 20, name: 'Spotify', amount: 185, dueDate: '2027-01-10', category: 'subscription', accountId: 1, autoRenew: true, isPaid: false, icon: 'music' },
        { id: 21, name: 'Broken', amount: 10, dueDate: 'nope', category: 'other', accountId: 1, autoRenew: false, isPaid: false, icon: 'receipt' },
      ]),
    };
    const result = parseBackup(dump);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.backup.source).toBe('mobile');
    expect(result.backup.wallets).toHaveLength(2);
    expect(result.backup.wallets[0]).toMatchObject({ name: 'BPI Savings', balance: 15000.5, currency: 'PHP', lastFour: '1234' });
    expect(result.backup.wallets[1]).toMatchObject({ name: 'PayMaya', institution: 'PayMaya' });
    expect(result.backup.transactions).toHaveLength(3);
    expect(Number.isNaN(new Date(result.backup.transactions[2]!.date).getTime())).toBe(false);
    expect(result.backup.reminders).toHaveLength(1);
    expect(result.backup.settings).toMatchObject({ userName: 'Mobile Mia', primaryCurrency: 'USD' });
    expect(JSON.stringify(result.backup)).not.toContain('9999');
  });

  it('accepts plain wallet/transaction/reminder objects and duplicate ids', () => {
    const result = parseBackup({
      accounts: [
        { id: 5, name: 'A', balance: 10, type: 'cash', color: '#fff' },
        { id: 5, name: 'B', balance: 20, type: 'bank', color: '#fff' },
      ],
      transactions: [{ id: 1, amount: 10, type: 'expense', accountId: 5, merchant: 'X', date: '2027-01-02T00:00:00Z' }],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.backup.wallets.map((wallet) => wallet.id)[0]).toBe('5');
    expect(result.backup.wallets[1]!.id).not.toBe('5');
    expect(typeof result.backup.wallets[1]!.id).toBe('string');
    expect(result.backup.wallets[0]!.currency).toBe('PHP');
    expect(result.backup.reminders).toHaveLength(0);
  });

  it('rejects invalid files with friendly errors', () => {
    expect(parseBackup('not json')).toEqual({ ok: false, error: 'That file is not valid JSON.' });
    expect(parseBackup({ hello: 'world' }).ok).toBe(false);
    expect(parseBackup({ wallets: [{}] }).ok).toBe(false);
    expect(parseBackup('[]').ok).toBe(false);
    expect(parseBackup({ app: 'something-else', data: {} }).ok).toBe(false);
  });

  it('applies an imported backup while keeping local security and theme', () => {
    const current = sampleBudget();
    const parsed = parseBackup({
      app: 'bloom-budget',
      version: 1,
      data: {
        wallets: [{ id: 1, name: 'Imported wallet', balance: 99, type: 'bank', color: '#fff', currency: 'PHP' }],
        transactions: [],
        reminders: [],
        settings: { userName: 'Imported Name', primaryCurrency: 'USD', theme: 'light', notificationsEnabled: false },
      },
    });
    if (!parsed.ok) throw new Error('expected backup to parse');
    const next = applyImportedBackup(current, parsed.backup);
    expect(next.wallets).toHaveLength(1);
    expect(next.transactions).toHaveLength(0);
    expect(next.settings.userName).toBe('Imported Name');
    expect(next.settings.primaryCurrency).toBe('USD');
    expect(next.settings.pinHash).toBe('secret-hash');
    expect(next.settings.pinSalt).toBe('secret-salt');
    expect(next.settings.theme).toBe('dark');
    expect(next.settings.notificationsEnabled).toBe(true);
    expect(next.settings.onboarded).toBe(true);
  });
});
