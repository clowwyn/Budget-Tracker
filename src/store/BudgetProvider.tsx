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
import {
  applyImportedBackup,
  type ParsedBackup,
} from '@/domain/backup';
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
  sampleData,
  snoozeReminder as snoozeReminderLedger,
  updateSettings as updateSettingsLedger,
  updateWallet as updateWalletLedger,
  wakeReminder as wakeReminderLedger,
} from '@/domain/ledger';
import type {
  BudgetData,
  LedgerResult,
  Reminder,
  ReminderInput,
  Settings,
  Transaction,
  TransactionInput,
  Wallet,
  WalletInput,
} from '@/domain/types';
import { isValidPin, createPinRecord, verifyPin as verifyPinHash } from '@/lib/pin';
import {
  clearDocs,
  getStorageBackend,
  readDoc,
  writeDocs,
  type StorageBackend,
} from '@/storage/db';

export interface BudgetActions {
  setupProfile(patch: Partial<Settings>): void;
  updateSettings(patch: Partial<Settings>): void;
  setPin(pin: string): Promise<boolean>;
  clearPin(): void;
  verifyPin(pin: string): Promise<boolean>;
  addWallet(input: WalletInput): LedgerResult;
  updateWallet(id: number, input: WalletInput): LedgerResult;
  deleteWallet(id: number): LedgerResult;
  addTransaction(input: TransactionInput): LedgerResult;
  deleteTransaction(id: number): LedgerResult;
  addReminder(input: ReminderInput): LedgerResult;
  markReminderPaid(id: number): LedgerResult;
  snoozeReminder(id: number, days?: number): LedgerResult;
  wakeReminder(id: number): LedgerResult;
  deleteReminder(id: number): LedgerResult;
  importBackup(backup: ParsedBackup): void;
  loadSample(): void;
  resetAll(): Promise<void>;
}

export interface BudgetContextValue extends BudgetActions {
  ready: boolean;
  data: BudgetData;
  storage: StorageBackend | null;
}

const BudgetContext = createContext<BudgetContextValue | null>(null);

export function BudgetProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<BudgetData>(() => emptyData());
  const [ready, setReady] = useState(false);
  const [storage, setStorage] = useState<StorageBackend | null>(null);
  const dataRef = useRef(data);
  const hydratedRef = useRef(false);

  const commit = useCallback((next: BudgetData) => {
    dataRef.current = next;
    setData(next);
  }, []);

  const applyLedger = useCallback(
    (run: (current: BudgetData) => LedgerResult): LedgerResult => {
      const result = run(dataRef.current);
      if (!result.error) commit(result.data);
      return result;
    },
    [commit],
  );

  /* Load the four documents from IndexedDB (or the localStorage fallback). */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [wallets, transactions, reminders, storedSettings] = await Promise.all([
        readDoc<Wallet[]>('wallets', []),
        readDoc<Transaction[]>('transactions', []),
        readDoc<Reminder[]>('reminders', []),
        readDoc<Partial<Settings> | null>('settings', null),
      ]);
      const settings: Settings = {
        ...defaultSettings(),
        ...(storedSettings && typeof storedSettings === 'object' ? storedSettings : {}),
      };
      const loaded: BudgetData = {
        wallets: Array.isArray(wallets) ? wallets : [],
        transactions: Array.isArray(transactions) ? transactions : [],
        reminders: Array.isArray(reminders) ? reminders : [],
        settings,
      };
      const backend = await getStorageBackend();
      if (cancelled) return;
      dataRef.current = loaded;
      setData(loaded);
      setStorage(backend);
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  /* Persist every change after the initial hydration. */
  useEffect(() => {
    if (!ready) return;
    if (!hydratedRef.current) {
      hydratedRef.current = true;
      return;
    }
    void writeDocs({
      wallets: data.wallets,
      transactions: data.transactions,
      reminders: data.reminders,
      settings: data.settings,
    });
  }, [ready, data]);

  const setupProfile = useCallback(
    (patch: Partial<Settings>) => {
      commit(updateSettingsLedger(dataRef.current, { ...patch, onboarded: true }));
    },
    [commit],
  );

  const updateSettings = useCallback(
    (patch: Partial<Settings>) => {
      commit(updateSettingsLedger(dataRef.current, patch));
    },
    [commit],
  );

  const setPin = useCallback(
    async (pin: string): Promise<boolean> => {
      if (!isValidPin(pin)) return false;
      const record = await createPinRecord(pin);
      commit(updateSettingsLedger(dataRef.current, record));
      return true;
    },
    [commit],
  );

  const clearPin = useCallback(() => {
    commit(
      updateSettingsLedger(dataRef.current, { pinHash: undefined, pinSalt: undefined }),
    );
  }, [commit]);

  const verifyPin = useCallback(async (pin: string): Promise<boolean> => {
    const { pinHash, pinSalt } = dataRef.current.settings;
    if (!pinHash || !pinSalt) return true;
    return verifyPinHash(pin, { pinHash, pinSalt });
  }, []);

  const addWallet = useCallback(
    (input: WalletInput) => applyLedger((current) => addWalletLedger(current, input)),
    [applyLedger],
  );
  const updateWallet = useCallback(
    (id: number, input: WalletInput) =>
      applyLedger((current) => updateWalletLedger(current, id, input)),
    [applyLedger],
  );
  const deleteWallet = useCallback(
    (id: number) => applyLedger((current) => deleteWalletLedger(current, id)),
    [applyLedger],
  );
  const addTransaction = useCallback(
    (input: TransactionInput) => applyLedger((current) => addTransactionLedger(current, input)),
    [applyLedger],
  );
  const deleteTransaction = useCallback(
    (id: number) => applyLedger((current) => deleteTransactionLedger(current, id)),
    [applyLedger],
  );
  const addReminder = useCallback(
    (input: ReminderInput) => applyLedger((current) => addReminderLedger(current, input)),
    [applyLedger],
  );
  const markReminderPaid = useCallback(
    (id: number) => applyLedger((current) => markReminderPaidLedger(current, id)),
    [applyLedger],
  );
  const snoozeReminder = useCallback(
    (id: number, days = 3) => applyLedger((current) => snoozeReminderLedger(current, id, days)),
    [applyLedger],
  );
  const wakeReminder = useCallback(
    (id: number) => applyLedger((current) => wakeReminderLedger(current, id)),
    [applyLedger],
  );
  const deleteReminder = useCallback(
    (id: number) => applyLedger((current) => deleteReminderLedger(current, id)),
    [applyLedger],
  );

  const importBackup = useCallback(
    (backup: ParsedBackup) => {
      commit(applyImportedBackup(dataRef.current, backup));
    },
    [commit],
  );

  const loadSample = useCallback(() => {
    commit({ ...dataRef.current, ...sampleData() });
  }, [commit]);

  const resetAll = useCallback(async () => {
    await clearDocs();
    hydratedRef.current = true;
    commit(emptyData(defaultSettings()));
  }, [commit]);

  const value = useMemo<BudgetContextValue>(
    () => ({
      ready,
      data,
      storage,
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
      loadSample,
      resetAll,
    }),
    [
      ready,
      data,
      storage,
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
      loadSample,
    ],
  );

  return <BudgetContext.Provider value={value}>{children}</BudgetContext.Provider>;
}

export function useBudget(): BudgetContextValue {
  const context = useContext(BudgetContext);
  if (!context) throw new Error('useBudget must be used inside BudgetProvider');
  return context;
}
