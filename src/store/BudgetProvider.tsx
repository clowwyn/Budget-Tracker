import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from '@/auth/AuthProvider';
import {
  archiveCloudWallet,
  clearCloudLedger,
  deleteCloudReminder,
  deleteCloudTransaction,
  fetchCloudData,
  insertCloudReminder,
  insertCloudTransaction,
  insertCloudWallet,
  insertImportedReminder,
  markCloudReminderPaid,
  snoozeCloudReminder,
  updateCloudSettings,
  updateCloudWallet,
  updateProfileName,
  wakeCloudReminder,
} from '@/data/cloud';
import type { ParsedBackup } from '@/domain/backup';
import {
  addReminder as addReminderLedger,
  addTransaction as addTransactionLedger,
  addWallet as addWalletLedger,
  defaultSettings,
  deleteReminder as deleteReminderLedger,
  deleteTransaction as deleteTransactionLedger,
  deleteWallet as deleteWalletLedger,
  emptyData,
  markReminderPaid as markReminderPaidLedger,
  newId,
  snoozeReminder as snoozeReminderLedger,
  updateWallet as updateWalletLedger,
  wakeReminder as wakeReminderLedger,
} from '@/domain/ledger';
import type {
  BudgetData,
  LedgerResult,
  Reminder,
  ReminderInput,
  Settings,
  TransactionInput,
  Wallet,
  WalletInput,
} from '@/domain/types';
import { createPinRecord, isValidPin, verifyPin as verifyPinHash } from '@/lib/pin';

export interface BudgetActions {
  setupProfile(patch: Partial<Settings>): Promise<void>;
  updateSettings(patch: Partial<Settings>): Promise<void>;
  setPin(pin: string): Promise<boolean>;
  clearPin(): void;
  verifyPin(pin: string): Promise<boolean>;
  addWallet(input: WalletInput): Promise<LedgerResult>;
  updateWallet(id: string, input: WalletInput): Promise<LedgerResult>;
  deleteWallet(id: string): Promise<LedgerResult>;
  addTransaction(input: TransactionInput): Promise<LedgerResult>;
  deleteTransaction(id: string): Promise<LedgerResult>;
  addReminder(input: ReminderInput): Promise<LedgerResult>;
  markReminderPaid(id: string): Promise<LedgerResult>;
  snoozeReminder(id: string, days?: number): Promise<LedgerResult>;
  wakeReminder(id: string): Promise<LedgerResult>;
  deleteReminder(id: string): Promise<LedgerResult>;
  importBackup(backup: ParsedBackup): Promise<LedgerResult>;
  resetAll(): Promise<void>;
}

export interface BudgetContextValue extends BudgetActions {
  ready: boolean;
  data: BudgetData;
  error: string | null;
  reload: () => Promise<void>;
}

const BudgetContext = createContext<BudgetContextValue | null>(null);

const PIN_KEY_PREFIX = 'bloom-device-pin:';

function readLocalPin(userId: string): { pinHash?: string; pinSalt?: string } {
  try {
    const raw = window.localStorage.getItem(PIN_KEY_PREFIX + userId);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as { pinHash?: unknown; pinSalt?: unknown };
    return {
      ...(typeof parsed.pinHash === 'string' ? { pinHash: parsed.pinHash } : {}),
      ...(typeof parsed.pinSalt === 'string' ? { pinSalt: parsed.pinSalt } : {}),
    };
  } catch {
    return {};
  }
}

function writeLocalPin(userId: string, record: { pinHash?: string; pinSalt?: string }) {
  try {
    if (!record.pinHash || !record.pinSalt) {
      window.localStorage.removeItem(PIN_KEY_PREFIX + userId);
      return;
    }
    window.localStorage.setItem(PIN_KEY_PREFIX + userId, JSON.stringify(record));
  } catch {
    // ignore storage restrictions
  }
}

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'object' && error && 'message' in error) {
    const message = String((error as { message?: unknown }).message ?? '');
    if (message) return message;
  }
  return fallback;
}

function mergeSettings(
  cloud: Omit<Settings, 'pinHash' | 'pinSalt'>,
  pin: { pinHash?: string; pinSalt?: string },
): Settings {
  return { ...defaultSettings(), ...cloud, ...pin };
}

export function BudgetProvider({ children }: { children: ReactNode }) {
  const { status: authStatus, user } = useAuth();
  const userId = user?.id ?? null;
  const [data, setData] = useState<BudgetData>(() => emptyData());
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dataRef = useRef(data);

  const commit = useCallback((next: BudgetData) => {
    dataRef.current = next;
    setData(next);
  }, []);

  const reload = useCallback(async () => {
    if (!userId) return;
    const loaded = await fetchCloudData(userId);
    const settings = mergeSettings(loaded.settings, readLocalPin(userId));
    commit({
      wallets: loaded.wallets,
      transactions: loaded.transactions,
      reminders: loaded.reminders,
      settings,
    });
    setReady(true);
    setError(null);
  }, [commit, userId]);

  /* Load cloud data whenever the signed-in user changes. */
  useEffect(() => {
    if (authStatus !== 'ready') return;
    if (!userId) {
      commit(emptyData(defaultSettings()));
      setReady(false);
      setError(null);
      return;
    }
    let active = true;
    setReady(false);
    setError(null);
    commit(emptyData(defaultSettings()));
    void (async () => {
      try {
        const loaded = await fetchCloudData(userId);
        if (!active) return;
        const settings = mergeSettings(loaded.settings, readLocalPin(userId));
        commit({
          wallets: loaded.wallets,
          transactions: loaded.transactions,
          reminders: loaded.reminders,
          settings,
        });
        setReady(true);
      } catch (loadError) {
        if (!active) return;
        setError(errorMessage(loadError, 'Could not load your cloud data.'));
      }
    })();
    return () => {
      active = false;
    };
  }, [authStatus, commit, userId]);

  const requireUser = useCallback((): string | null => userId, [userId]);

  const setupProfile = useCallback(
    async (patch: Partial<Settings>) => {
      if (!userId) return;
      const name = patch.userName?.trim() || dataRef.current.settings.userName.trim() || 'Friend';
      await updateProfileName(userId, name.slice(0, 40));
      await updateCloudSettings(userId, {
        theme: patch.theme ?? dataRef.current.settings.theme,
        primaryCurrency: patch.primaryCurrency ?? dataRef.current.settings.primaryCurrency,
        notificationsEnabled:
          patch.notificationsEnabled ?? dataRef.current.settings.notificationsEnabled,
        onboarded: patch.onboarded ?? true,
      });
      await reload();
    },
    [reload, userId],
  );

  const updateSettings = useCallback(
    async (patch: Partial<Settings>) => {
      if (!userId) return;
      const { userName, ...rest } = patch;
      if (userName !== undefined) {
        await updateProfileName(userId, userName.trim().slice(0, 40) || 'Friend');
      }
      const cloudPatch: Parameters<typeof updateCloudSettings>[1] = {};
      if (rest.theme !== undefined) cloudPatch.theme = rest.theme;
      if (rest.primaryCurrency !== undefined) cloudPatch.primaryCurrency = rest.primaryCurrency;
      if (rest.notificationsEnabled !== undefined) {
        cloudPatch.notificationsEnabled = rest.notificationsEnabled;
      }
      if (rest.onboarded !== undefined) cloudPatch.onboarded = rest.onboarded;
      if (Object.keys(cloudPatch).length > 0) {
        await updateCloudSettings(userId, cloudPatch);
      }
      await reload();
    },
    [reload, userId],
  );

  const setPin = useCallback(
    async (pin: string): Promise<boolean> => {
      if (!userId || !isValidPin(pin)) return false;
      const record = await createPinRecord(pin);
      writeLocalPin(userId, record);
      commit({
        ...dataRef.current,
        settings: { ...dataRef.current.settings, ...record },
      });
      return true;
    },
    [commit, userId],
  );

  const clearPin = useCallback(() => {
    if (userId) writeLocalPin(userId, {});
    commit({
      ...dataRef.current,
      settings: {
        ...dataRef.current.settings,
        pinHash: undefined,
        pinSalt: undefined,
      },
    });
  }, [commit, userId]);

  const verifyPin = useCallback(async (pin: string): Promise<boolean> => {
    const { pinHash, pinSalt } = dataRef.current.settings;
    if (!pinHash || !pinSalt) return true;
    return verifyPinHash(pin, { pinHash, pinSalt });
  }, []);

  const addWallet = useCallback(
    async (input: WalletInput): Promise<LedgerResult> => {
      const uid = requireUser();
      if (!uid) return { data: dataRef.current, error: 'Sign in first.' };
      const result = addWalletLedger(dataRef.current, input);
      if (result.error) return result;
      const wallet = result.data.wallets.find(
        (item) => !dataRef.current.wallets.some((existing) => existing.id === item.id),
      );
      if (!wallet) return { data: dataRef.current, error: 'Could not create wallet.' };
      try {
        await insertCloudWallet(uid, wallet);
        await reload();
        return { data: dataRef.current, message: result.message };
      } catch (saveError) {
        return { data: dataRef.current, error: errorMessage(saveError, 'Could not add wallet.') };
      }
    },
    [reload, requireUser],
  );

  const updateWallet = useCallback(
    async (id: string, input: WalletInput): Promise<LedgerResult> => {
      const uid = requireUser();
      if (!uid) return { data: dataRef.current, error: 'Sign in first.' };
      const result = updateWalletLedger(dataRef.current, id, input);
      if (result.error) return result;
      const wallet = result.data.wallets.find((item) => item.id === id);
      if (!wallet) return { data: dataRef.current, error: 'That wallet no longer exists.' };
      try {
        await updateCloudWallet(wallet);
        await reload();
        return { data: dataRef.current, message: result.message };
      } catch (saveError) {
        return { data: dataRef.current, error: errorMessage(saveError, 'Could not update wallet.') };
      }
    },
    [reload, requireUser],
  );

  const deleteWallet = useCallback(
    async (id: string): Promise<LedgerResult> => {
      const uid = requireUser();
      if (!uid) return { data: dataRef.current, error: 'Sign in first.' };
      const result = deleteWalletLedger(dataRef.current, id);
      if (result.error) return result;
      try {
        await archiveCloudWallet(id);
        await reload();
        return { data: dataRef.current, message: result.message };
      } catch (saveError) {
        return { data: dataRef.current, error: errorMessage(saveError, 'Could not archive wallet.') };
      }
    },
    [reload, requireUser],
  );

  const addTransaction = useCallback(
    async (input: TransactionInput): Promise<LedgerResult> => {
      const uid = requireUser();
      if (!uid) return { data: dataRef.current, error: 'Sign in first.' };
      const result = addTransactionLedger(dataRef.current, input);
      if (result.error) return result;
      const tx = result.data.transactions.find(
        (item) => !dataRef.current.transactions.some((existing) => existing.id === item.id),
      );
      if (!tx) return { data: dataRef.current, error: 'Could not save transaction.' };
      try {
        await insertCloudTransaction(uid, input, tx);
        await reload();
        return { data: dataRef.current, message: result.message };
      } catch (saveError) {
        return { data: dataRef.current, error: errorMessage(saveError, 'Could not save transaction.') };
      }
    },
    [reload, requireUser],
  );

  const deleteTransaction = useCallback(
    async (id: string): Promise<LedgerResult> => {
      const uid = requireUser();
      if (!uid) return { data: dataRef.current, error: 'Sign in first.' };
      const result = deleteTransactionLedger(dataRef.current, id);
      if (result.error) return result;
      try {
        await deleteCloudTransaction(id);
        await reload();
        return { data: dataRef.current, message: result.message };
      } catch (saveError) {
        return { data: dataRef.current, error: errorMessage(saveError, 'Could not delete transaction.') };
      }
    },
    [reload, requireUser],
  );

  const addReminder = useCallback(
    async (input: ReminderInput): Promise<LedgerResult> => {
      const uid = requireUser();
      if (!uid) return { data: dataRef.current, error: 'Sign in first.' };
      const result = addReminderLedger(dataRef.current, input);
      if (result.error) return result;
      const reminder = result.data.reminders.find(
        (item) => !dataRef.current.reminders.some((existing) => existing.id === item.id),
      );
      if (!reminder) return { data: dataRef.current, error: 'Could not add reminder.' };
      try {
        await insertCloudReminder(uid, input, reminder);
        await reload();
        return { data: dataRef.current, message: result.message };
      } catch (saveError) {
        return { data: dataRef.current, error: errorMessage(saveError, 'Could not add reminder.') };
      }
    },
    [reload, requireUser],
  );

  const deleteReminder = useCallback(
    async (id: string): Promise<LedgerResult> => {
      const uid = requireUser();
      if (!uid) return { data: dataRef.current, error: 'Sign in first.' };
      const result = deleteReminderLedger(dataRef.current, id);
      if (result.error) return result;
      try {
        await deleteCloudReminder(id);
        await reload();
        return { data: dataRef.current, message: result.message };
      } catch (saveError) {
        return { data: dataRef.current, error: errorMessage(saveError, 'Could not delete reminder.') };
      }
    },
    [reload, requireUser],
  );

  const snoozeReminder = useCallback(
    async (id: string, days = 3): Promise<LedgerResult> => {
      const uid = requireUser();
      if (!uid) return { data: dataRef.current, error: 'Sign in first.' };
      const result = snoozeReminderLedger(dataRef.current, id, days);
      if (result.error) return result;
      const reminder = result.data.reminders.find((item) => item.id === id);
      if (!reminder?.snoozedUntil) {
        return { data: dataRef.current, error: 'Could not snooze reminder.' };
      }
      try {
        await snoozeCloudReminder(id, reminder.snoozedUntil);
        await reload();
        return { data: dataRef.current, message: result.message };
      } catch (saveError) {
        return { data: dataRef.current, error: errorMessage(saveError, 'Could not snooze reminder.') };
      }
    },
    [reload, requireUser],
  );

  const wakeReminder = useCallback(
    async (id: string): Promise<LedgerResult> => {
      const uid = requireUser();
      if (!uid) return { data: dataRef.current, error: 'Sign in first.' };
      const result = wakeReminderLedger(dataRef.current, id);
      if (result.error) return result;
      try {
        await wakeCloudReminder(id);
        await reload();
        return { data: dataRef.current, message: result.message };
      } catch (saveError) {
        return { data: dataRef.current, error: errorMessage(saveError, 'Could not wake reminder.') };
      }
    },
    [reload, requireUser],
  );

  const markReminderPaid = useCallback(
    async (id: string): Promise<LedgerResult> => {
      const uid = requireUser();
      if (!uid) return { data: dataRef.current, error: 'Sign in first.' };
      const result = markReminderPaidLedger(dataRef.current, id);
      if (result.error) return result;
      try {
        await markCloudReminderPaid(id);
        await reload();
        return { data: dataRef.current, message: result.message, warning: result.warning };
      } catch (saveError) {
        return { data: dataRef.current, error: errorMessage(saveError, 'Could not mark as paid.') };
      }
    },
    [reload, requireUser],
  );

  const importBackup = useCallback(
    async (backup: ParsedBackup): Promise<LedgerResult> => {
      const uid = requireUser();
      if (!uid) return { data: dataRef.current, error: 'Sign in first.' };
      try {
        const walletIdMap = new Map<string, string>();
        const wallets: Wallet[] = backup.wallets.map((wallet) => {
          const id = newId();
          walletIdMap.set(wallet.id, id);
          return { ...wallet, id, archived: false };
        });
        const transactions = backup.transactions
          .map((tx) => {
            const accountId = walletIdMap.get(tx.accountId);
            if (!accountId) return null;
            const toAccountId = tx.toAccountId ? walletIdMap.get(tx.toAccountId) : undefined;
            return {
              ...tx,
              id: newId(),
              accountId,
              ...(tx.type === 'transfer' && toAccountId ? { toAccountId } : {}),
            };
          })
          .filter((tx): tx is NonNullable<typeof tx> => tx !== null);
        const reminders: Reminder[] = backup.reminders.map((reminder) => ({
          ...reminder,
          id: newId(),
          accountId: walletIdMap.get(reminder.accountId) ?? '',
        }));

        await clearCloudLedger(uid);
        for (const wallet of wallets) await insertCloudWallet(uid, wallet);
        for (const tx of transactions) {
          const input: TransactionInput = {
            type: tx.type,
            amount: tx.amount,
            accountId: tx.accountId,
            toAccountId: tx.toAccountId ?? null,
            category: tx.category,
            merchant: tx.merchant,
            date: tx.date,
          };
          await insertCloudTransaction(uid, input, tx, {
            affectsBalance: false,
            source: 'import',
          });
        }
        for (const reminder of reminders) await insertImportedReminder(uid, reminder);

        if (backup.settings.userName) {
          await updateProfileName(uid, backup.settings.userName.trim().slice(0, 40));
        }
        await updateCloudSettings(uid, {
          ...(backup.settings.primaryCurrency
            ? { primaryCurrency: backup.settings.primaryCurrency }
            : {}),
          ...(backup.settings.theme ? { theme: backup.settings.theme } : {}),
          ...(backup.settings.notificationsEnabled !== undefined
            ? { notificationsEnabled: backup.settings.notificationsEnabled }
            : {}),
          onboarded: true,
        });
        await reload();
        return { data: dataRef.current };
      } catch (importError) {
        return { data: dataRef.current, error: errorMessage(importError, 'Could not import backup.') };
      }
    },
    [reload, requireUser],
  );

  const resetAll = useCallback(async () => {
    if (!userId) return;
    await clearCloudLedger(userId);
    await updateCloudSettings(userId, { onboarded: false });
    clearPin();
    await reload();
  }, [clearPin, reload, userId]);

  const value = useMemo<BudgetContextValue>(
    () => ({
      ready,
      data,
      error,
      reload,
      setupProfile,
      updateSettings,
      setPin,
      clearPin,
      verifyPin,
      addWallet,
      updateWallet,
      deleteWallet,
      addTransaction,
      deleteTransaction,
      addReminder,
      markReminderPaid,
      snoozeReminder,
      wakeReminder,
      deleteReminder,
      importBackup,
      resetAll,
    }),
    [
      ready,
      data,
      error,
      reload,
      setupProfile,
      updateSettings,
      setPin,
      clearPin,
      verifyPin,
      addWallet,
      updateWallet,
      deleteWallet,
      addTransaction,
      deleteTransaction,
      addReminder,
      markReminderPaid,
      snoozeReminder,
      wakeReminder,
      deleteReminder,
      importBackup,
      resetAll,
    ],
  );

  return <BudgetContext.Provider value={value}>{children}</BudgetContext.Provider>;
}

export function useBudget(): BudgetContextValue {
  const context = useContext(BudgetContext);
  if (!context) throw new Error('useBudget must be used inside BudgetProvider');
  return context;
}
