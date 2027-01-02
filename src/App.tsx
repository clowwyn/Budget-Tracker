import { Capacitor } from '@capacitor/core';
import { MotionConfig } from 'motion/react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import bloomMark from '@/assets/bloom-mark.png';
import { AuthProvider, useAuth } from '@/auth/AuthProvider';
import { AuthScreen } from '@/auth/AuthScreen';
import { AppShell, type QuickAction, type Route } from '@/components/layout/AppShell';
import { BootSplash } from '@/components/layout/BootSplash';
import { DownloadSheet } from '@/components/layout/DownloadSheet';
import { LockScreen } from '@/components/layout/LockScreen';
import { SetupFlow } from '@/components/layout/SetupFlow';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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

function RedirectNotice({ message }: { message: string }) {
  return (
    <div className="app-bg flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <img
        src={bloomMark}
        alt=""
        draggable={false}
        className="size-20 rounded-[24px] shadow-[0_24px_50px_-24px_rgb(0_0_0/0.6)]"
      />
      <div>
        <p className="text-[16px] font-semibold tracking-[-0.02em] text-foreground">{message}</p>
        <p className="mt-1 text-xs text-muted-foreground">Opening Bloom…</p>
      </div>
      <span className="mt-1 block h-[3px] w-24 overflow-hidden rounded-full bg-foreground/10">
        <span className="block h-full w-1/2 animate-pulse rounded-full bg-primary" />
      </span>
    </div>
  );
}

function CloudErrorScreen({
  message,
  onRetry,
  onSignOut,
}: {
  message: string;
  onRetry: () => void;
  onSignOut: () => void;
}) {
  return (
    <div className="app-bg flex min-h-dvh items-center justify-center px-5 py-8">
      <Card className="w-full max-w-[420px] items-center gap-4 p-6 text-center">
        <img src={bloomMark} alt="" draggable={false} className="size-14 rounded-2xl" />
        <div>
          <h1 className="text-[19px] font-semibold tracking-[-0.02em] text-foreground">
            Could not load your data
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{message}</p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:flex-row">
          <Button className="w-full sm:flex-1" onClick={onRetry}>
            Try again
          </Button>
          <Button variant="secondary" className="w-full sm:flex-1" onClick={onSignOut}>
            Sign out
          </Button>
        </div>
      </Card>
    </div>
  );
}

function AppGate() {
  const {
    status: authStatus,
    session,
    welcomeNotice,
    clearWelcomeNotice,
    signOut,
  } = useAuth();
  const { ready, data, error: cloudError, reload } = useBudget();
  const { setTheme } = useTheme();

  const [entry, setEntry] = useState<EntryState>('loading');
  const [route, setRoute] = useState<Route>('dashboard');
  const [quickAdd, setQuickAdd] = useState<'transaction' | 'wallet' | 'reminder' | null>(null);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const lastActiveRef = useRef(Date.now());
  const entryForRef = useRef<string | null>(null);
  const userId = session?.user?.id ?? null;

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
    if (authStatus !== 'ready') return;
    scrollToTop();
    const frame = window.requestAnimationFrame(scrollToTop);
    return () => window.cancelAnimationFrame(frame);
  }, [authStatus, route, entry, scrollToTop]);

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

  /* Show the "Email confirmed / Signed in" notice briefly, then redirect into the app. */
  useEffect(() => {
    if (authStatus !== 'ready') return;
    if (!session) {
      if (welcomeNotice) clearWelcomeNotice();
      return;
    }
    if (!welcomeNotice) return;
    const timer = window.setTimeout(clearWelcomeNotice, 1400);
    return () => window.clearTimeout(timer);
  }, [authStatus, clearWelcomeNotice, session, welcomeNotice]);

  /* Decide setup / locked / unlocked once cloud data for this user is ready. */
  useEffect(() => {
    if (!userId || !ready) return;
    if (!data.settings.onboarded) {
      entryForRef.current = null;
      setEntry('setup');
      return;
    }
    const pinKey = `${userId}:${Boolean(data.settings.pinHash)}`;
    if (entryForRef.current === pinKey) return;
    entryForRef.current = pinKey;
    if (!data.settings.pinHash) {
      writeSessionUnlocked(true);
      setEntry('unlocked');
      return;
    }
    if (canResumeUnlocked()) {
      const now = Date.now();
      writeLastActive(now);
      lastActiveRef.current = now;
      setEntry('unlocked');
    } else {
      writeSessionUnlocked(false);
      setEntry('locked');
    }
  }, [data.settings.onboarded, data.settings.pinHash, ready, userId]);

  useEffect(() => {
    if (!session) {
      entryForRef.current = null;
      setEntry('loading');
      writeSessionUnlocked(false);
    }
  }, [session]);

  /* Restore the saved appearance preference from Supabase settings. */
  useEffect(() => {
    if (!ready || !session) return;
    setTheme(data.settings.theme);
  }, [data.settings.theme, ready, session, setTheme]);

  /* Inactivity auto-lock while unlocked and a PIN is set. */
  useEffect(() => {
    if (!session || entry !== 'unlocked' || !data.settings.pinHash) return;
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
  }, [data.settings.pinHash, entry, lock, session]);

  /* Bill notifications while the app is unlocked (at most once a day each). */
  useEffect(() => {
    if (!session || entry !== 'unlocked' || !data.settings.notificationsEnabled) return;
    notifyDueReminders(data.reminders, data.wallets, { enabled: true });
  }, [data.reminders, data.settings.notificationsEnabled, data.wallets, entry, session]);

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

  const canDownload = !Capacitor.isNativePlatform();
  const openDownload = canDownload ? () => setDownloadOpen(true) : undefined;

  if (welcomeNotice && session) {
    return <RedirectNotice message={welcomeNotice} />;
  }

  if (authStatus === 'loading') return <BootSplash />;

  if (!session) {
    return (
      <>
        <AuthScreen onOpenDownload={openDownload} />
        <DownloadSheet open={downloadOpen} onClose={() => setDownloadOpen(false)} />
      </>
    );
  }

  if (cloudError && !ready) {
    return (
      <CloudErrorScreen
        message={cloudError}
        onRetry={() => void reload().catch(() => undefined)}
        onSignOut={() => void signOut()}
      />
    );
  }

  if (!ready || entry === 'loading') return <BootSplash />;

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
          <AuthProvider>
            <BudgetProvider>
              <AppGate />
            </BudgetProvider>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
