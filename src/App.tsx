import { Capacitor } from '@capacitor/core';
import { MotionConfig } from 'motion/react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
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
import {
  AUTO_LOCK_MS,
  canResumeUnlocked,
  writeLastActive,
  writeSessionUnlocked,
} from '@/lib/session';
import { BudgetProvider, useBudget } from '@/store/BudgetProvider';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

type EntryState = 'loading' | 'setup' | 'locked' | 'unlocked';

const ACTIVITY_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const;

function AppGate() {
  const { ready, data } = useBudget();
  const { setTheme } = useTheme();

  const [entry, setEntry] = useState<EntryState>('loading');
  const [route, setRoute] = useState<Route>('dashboard');
  const [quickAdd, setQuickAdd] = useState<'transaction' | 'wallet' | 'reminder' | null>(null);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const initialised = useRef(false);
  const themeSynced = useRef(false);
  const lastActiveRef = useRef(Date.now());

  /** Reset window scroll immediately (before paint) when the active screen changes. */
  const scrollToTop = useCallback(() => {
    const root = document.documentElement;
    const previous = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    window.scrollTo(0, 0);
    root.scrollTop = 0;
    document.body.scrollTop = 0;
    root.style.scrollBehavior = previous;
  }, []);

  useLayoutEffect(() => {
    if (entry === 'loading') return;
    scrollToTop();
    const frame = window.requestAnimationFrame(scrollToTop);
    return () => window.cancelAnimationFrame(frame);
  }, [entry, route, scrollToTop]);

  const lock = useCallback(() => {
    writeSessionUnlocked(false);
    setEntry('locked');
  }, []);

  const unlock = useCallback(() => {
    writeSessionUnlocked(true);
    const now = Date.now();
    writeLastActive(now);
    lastActiveRef.current = now;
    setEntry('unlocked');
  }, []);

  /* Decide the first screen once the local documents have loaded. A reload in
     the same tab resumes unlocked; a new tab/session or an idle gap asks for
     the PIN again. */
  useEffect(() => {
    if (!ready || initialised.current) return;
    initialised.current = true;
    const settings = data.settings;
    if (!settings.onboarded) {
      setEntry('setup');
    } else if (!settings.pinHash) {
      setEntry('unlocked');
    } else if (canResumeUnlocked()) {
      const now = Date.now();
      writeLastActive(now);
      lastActiveRef.current = now;
      setEntry('unlocked');
    } else {
      writeSessionUnlocked(false);
      setEntry('locked');
    }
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
    if (!data.settings.onboarded) {
      writeSessionUnlocked(false);
      if (entry !== 'setup' && entry !== 'loading') setEntry('setup');
    }
  }, [ready, data.settings.onboarded, entry]);

  /* Inactivity auto-lock: any pointer/key/wheel/touch/scroll activity resets
     the timer; after five idle minutes (or returning to a tab that has been
     idle longer than that) the PIN screen takes over again. */
  useEffect(() => {
    if (entry !== 'unlocked' || !data.settings.pinHash) return;
    let lastWrite = 0;
    const markActive = () => {
      const now = Date.now();
      lastActiveRef.current = now;
      if (now - lastWrite > 1500) {
        lastWrite = now;
        writeLastActive(now);
      }
    };
    markActive();
    writeLastActive(lastActiveRef.current);

    const checkIdle = () => {
      if (Date.now() - lastActiveRef.current >= AUTO_LOCK_MS) lock();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        if (Date.now() - lastActiveRef.current >= AUTO_LOCK_MS) lock();
        else markActive();
      } else {
        writeLastActive(lastActiveRef.current);
      }
    };

    for (const eventName of ACTIVITY_EVENTS) {
      window.addEventListener(eventName, markActive, { passive: true });
    }
    window.addEventListener('scroll', markActive, { passive: true });
    const timer = window.setInterval(checkIdle, 15_000);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      for (const eventName of ACTIVITY_EVENTS) {
        window.removeEventListener(eventName, markActive);
      }
      window.removeEventListener('scroll', markActive);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      writeLastActive(lastActiveRef.current);
    };
  }, [entry, data.settings.pinHash, lock]);

  /* Local bill notifications while the app is unlocked (at most once a day each). */
  useEffect(() => {
    if (entry !== 'unlocked' || !data.settings.notificationsEnabled) return;
    notifyDueReminders(data.reminders, data.wallets, { enabled: true });
  }, [entry, data.reminders, data.wallets, data.settings.notificationsEnabled]);

  const clearQuickAdd = useCallback(() => setQuickAdd(null), []);

  const navigate = useCallback(
    (next: Route) => {
      setRoute(next);
      scrollToTop();
    },
    [scrollToTop],
  );

  const handleQuickAdd = useCallback(
    (action: QuickAction) => {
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
      scrollToTop();
    },
    [scrollToTop],
  );

  if (!ready || entry === 'loading') return <BootSplash />;

  const canDownload = !Capacitor.isNativePlatform();
  const openDownload = canDownload ? () => setDownloadOpen(true) : undefined;

  if (entry === 'setup') {
    return (
      <>
        <SetupFlow
          onOpenDownload={openDownload}
          onComplete={() => {
            setRoute('dashboard');
            unlock();
          }}
        />
        <DownloadSheet open={downloadOpen} onClose={() => setDownloadOpen(false)} />
      </>
    );
  }

  if (entry === 'locked') {
    return <LockScreen onUnlocked={unlock} />;
  }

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
