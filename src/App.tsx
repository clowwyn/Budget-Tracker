import { Capacitor } from '@capacitor/core';
import { MotionConfig } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppShell, type QuickAction, type Route } from '@/components/layout/AppShell';
import { BootSplash } from '@/components/layout/BootSplash';
import { DownloadSheet } from '@/components/layout/DownloadSheet';
import { LockScreen } from '@/components/layout/LockScreen';
import { SetupFlow } from '@/components/layout/SetupFlow';
import { ToastProvider } from '@/components/ui/toast';
import { Dashboard } from '@/features/dashboard/Dashboard';
import { RemindersPage } from '@/features/reminders/RemindersPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { TransactionsPage } from '@/features/transactions/TransactionsPage';
import { WalletsPage } from '@/features/wallets/WalletsPage';
import { notifyDueReminders } from '@/lib/notifications';
import { BudgetProvider, useBudget } from '@/store/BudgetProvider';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

type EntryState = 'loading' | 'setup' | 'locked' | 'unlocked';

function AppGate() {
  const { ready, data } = useBudget();
  const { setTheme } = useTheme();

  const [entry, setEntry] = useState<EntryState>('loading');
  const [route, setRoute] = useState<Route>('dashboard');
  const [quickAdd, setQuickAdd] = useState<'transaction' | 'wallet' | 'reminder' | null>(null);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const initialised = useRef(false);
  const themeSynced = useRef(false);

  /* Decide the first screen once the local documents have loaded. */
  useEffect(() => {
    if (!ready || initialised.current) return;
    initialised.current = true;
    const settings = data.settings;
    setEntry(!settings.onboarded ? 'setup' : settings.pinHash ? 'locked' : 'unlocked');
  }, [ready, data.settings]);

  /* Restore the saved appearance preference once. */
  useEffect(() => {
    if (!ready || themeSynced.current) return;
    themeSynced.current = true;
    setTheme(data.settings.theme);
  }, [ready, data.settings.theme, setTheme]);

  /* After a reset, data is wiped and onboarding starts over. */
  useEffect(() => {
    if (!ready) return;
    if (!data.settings.onboarded && entry !== 'setup' && entry !== 'loading') {
      setEntry('setup');
    }
  }, [ready, data.settings.onboarded, entry]);

  /* Local bill notifications while the app is unlocked (at most once a day each). */
  useEffect(() => {
    if (entry !== 'unlocked' || !data.settings.notificationsEnabled) return;
    notifyDueReminders(data.reminders, data.wallets, { enabled: true });
  }, [entry, data.reminders, data.wallets, data.settings.notificationsEnabled]);

  const clearQuickAdd = useCallback(() => setQuickAdd(null), []);

  const navigate = useCallback((next: Route) => {
    setRoute(next);
    try {
      window.scrollTo({ top: 0 });
    } catch {
      // ignore
    }
  }, []);

  const handleQuickAdd = useCallback((action: QuickAction) => {
    if (action === 'transaction') {
      setRoute('transactions');
      setQuickAdd('transaction');
    } else if (action === 'wallet') {
      setRoute('wallets');
      setQuickAdd('wallet');
    } else {
      setRoute('reminders');
      setQuickAdd('reminder');
    }
    try {
      window.scrollTo({ top: 0 });
    } catch {
      // ignore
    }
  }, []);

  if (!ready || entry === 'loading') return <BootSplash />;

  if (entry === 'setup') {
    return (
      <SetupFlow
        onComplete={() => {
          setRoute('dashboard');
          setEntry('unlocked');
        }}
      />
    );
  }

  if (entry === 'locked') {
    return <LockScreen onUnlocked={() => setEntry('unlocked')} />;
  }

  const canDownload = !Capacitor.isNativePlatform();
  const openDownload = canDownload ? () => setDownloadOpen(true) : undefined;
  const lock = () => setEntry('locked');
  const canLock = Boolean(data.settings.pinHash);

  return (
    <>
      <AppShell
        route={route}
        onNavigate={navigate}
        onQuickAdd={handleQuickAdd}
        onLock={lock}
        canLock={canLock}
        onOpenDownload={openDownload}
      >
        {route === 'dashboard' && <Dashboard onNavigate={navigate} />}
        {route === 'wallets' && (
          <WalletsPage
            autoOpenAdd={quickAdd === 'wallet'}
            onAutoOpenHandled={clearQuickAdd}
          />
        )}
        {route === 'transactions' && (
          <TransactionsPage
            autoOpenAdd={quickAdd === 'transaction'}
            onAutoOpenHandled={clearQuickAdd}
          />
        )}
        {route === 'reminders' && (
          <RemindersPage
            autoOpenAdd={quickAdd === 'reminder'}
            onAutoOpenHandled={clearQuickAdd}
          />
        )}
        {route === 'settings' && <SettingsPage onLock={lock} onOpenDownload={openDownload} />}
      </AppShell>

      <DownloadSheet open={downloadOpen} onClose={() => setDownloadOpen(false)} />
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <ToastProvider>
          <BudgetProvider>
            <AppGate />
          </BudgetProvider>
        </ToastProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
