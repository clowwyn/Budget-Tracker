import {
  ArrowLeftRight,
  Bell,
  ChevronRight,
  Download,
  LayoutDashboard,
  Lock,
  Moon,
  Plus,
  Settings,
  ShieldCheck,
  Sun,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import bloomMark from '@/assets/bloom-mark.png';
import { Button } from '@/components/ui/button';
import { attentionCount } from '@/domain/selectors';
import { cn } from '@/lib/utils';
import { useBudget } from '@/store/BudgetProvider';
import { useTheme } from '@/theme/ThemeProvider';

export type Route = 'dashboard' | 'wallets' | 'transactions' | 'reminders' | 'settings';
export type QuickAction = 'transaction' | 'wallet' | 'reminder';

interface NavItem {
  route: Route;
  label: string;
  short: string;
  icon: LucideIcon;
}

const NAV_ITEMS: NavItem[] = [
  { route: 'dashboard', label: 'Overview', short: 'Overview', icon: LayoutDashboard },
  { route: 'wallets', label: 'Wallets', short: 'Wallets', icon: Wallet },
  { route: 'transactions', label: 'Transactions', short: 'Activity', icon: ArrowLeftRight },
  { route: 'reminders', label: 'Reminders', short: 'Bills', icon: Bell },
  { route: 'settings', label: 'Settings', short: 'Settings', icon: Settings },
];

const PAGE_TITLES: Record<Route, string> = {
  dashboard: 'Overview',
  wallets: 'Wallets',
  transactions: 'Transactions',
  reminders: 'Reminders',
  settings: 'Settings',
};

interface AppShellProps {
  route: Route;
  onNavigate: (route: Route) => void;
  onQuickAdd: (action: QuickAction) => void;
  onLock: () => void;
  canLock: boolean;
  onOpenDownload?: () => void;
  children: ReactNode;
}

function IconButton({
  label,
  onClick,
  children,
  className,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        'grid size-8 flex-none place-items-center rounded-full border border-border bg-card/60 text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground [&_svg]:size-4',
        className,
      )}
    >
      {children}
    </button>
  );
}

/**
 * Responsive dashboard shell: a shadcn-style sidebar on desktop, a compact
 * top bar and bottom tab bar on phones. Matches the layout language of the
 * neutral dark dashboard reference while keeping Bloom's pink-violet identity.
 */
export function AppShell({
  route,
  onNavigate,
  onQuickAdd,
  onLock,
  canLock,
  onOpenDownload,
  children,
}: AppShellProps) {
  const { data, storage } = useBudget();
  const { resolved, setTheme } = useTheme();
  const { wallets, reminders, settings } = data;
  const attention = attentionCount(reminders, new Date());
  const initial = (settings.userName.trim()[0] ?? 'B').toUpperCase();
  const title = PAGE_TITLES[route];

  const badgeFor = (item: Route): { count: number; tone: 'default' | 'attention' } | null => {
    if (item === 'wallets' && wallets.length > 0) return { count: wallets.length, tone: 'default' };
    if (item === 'reminders' && attention > 0) return { count: attention, tone: 'attention' };
    return null;
  };

  const toggleTheme = () => setTheme(resolved === 'dark' ? 'light' : 'dark');
  const themeLabel = resolved === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';

  return (
    <div className="app-bg min-h-dvh lg:grid lg:grid-cols-[256px_minmax(0,1fr)]">
      {/* Desktop sidebar --------------------------------------------------- */}
      <aside className="sticky top-0 hidden h-dvh w-[256px] flex-col border-r border-border/80 bg-sidebar lg:flex">
        <div className="flex items-center gap-2.5 px-5 pb-4 pt-5">
          <img
            src={bloomMark}
            alt=""
            draggable={false}
            className="size-9 flex-none rounded-xl shadow-[0_10px_22px_-12px_var(--primary)]"
          />
          <div>
            <p className="text-[15px] font-semibold leading-none tracking-[-0.025em] text-sidebar-foreground">
              Bloom
            </p>
            <p className="mt-1 font-mono text-[9px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
              Budget
            </p>
          </div>
        </div>

        <div className="px-4">
          <Button className="w-full justify-start" onClick={() => onQuickAdd('transaction')}>
            <Plus aria-hidden />
            New transaction
          </Button>
        </div>

        <nav aria-label="Primary" className="mt-5 flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 pb-4">
          <p className="px-2 pb-1.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.16em] text-muted-foreground/80">
            Workspace
          </p>
          {NAV_ITEMS.map((item) => {
            const active = item.route === route;
            const Icon = item.icon;
            const badge = badgeFor(item.route);
            return (
              <button
                key={item.route}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onNavigate(item.route)}
                className={cn(
                  'flex h-10 items-center gap-2.5 rounded-xl px-2.5 text-[13px] font-medium transition-colors',
                  active
                    ? 'bg-primary/12 text-foreground ring-1 ring-inset ring-primary/25'
                    : 'text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground',
                )}
              >
                <Icon
                  className={cn('size-[18px] flex-none', active ? 'text-primary' : 'text-muted-foreground')}
                  aria-hidden
                />
                <span className="flex-1 text-left">{item.label}</span>
                {badge && (
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.5 font-mono text-[9.5px] font-medium leading-none tabular-nums',
                      badge.tone === 'attention'
                        ? 'bg-primary/20 text-primary'
                        : 'bg-foreground/[0.06] text-muted-foreground',
                    )}
                  >
                    {badge.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto flex flex-col gap-2.5 px-4 pb-4">
          <div className="rounded-2xl border border-border bg-card/60 p-3">
            <div className="flex items-center gap-2">
              <span className="grid size-7 flex-none place-items-center rounded-lg border border-success/25 bg-success/12 text-success-ink">
                <ShieldCheck className="size-3.5" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-[12px] font-medium leading-tight text-foreground">Local-first</p>
                <p className="mt-0.5 truncate text-[10.5px] leading-tight text-muted-foreground">
                  Stored on this device
                </p>
              </div>
            </div>
            <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
              {storage ?? 'IndexedDB'} · offline ready
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="flex items-center gap-2.5 rounded-2xl border border-border bg-card/60 p-2.5 text-left transition-colors hover:bg-foreground/[0.04]"
          >
            <span className="brand-gradient grid size-9 flex-none place-items-center rounded-full text-xs font-semibold text-white">
              {initial}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-medium text-foreground">
                {settings.userName || 'Your profile'}
              </span>
              <span className="block text-[10.5px] text-muted-foreground">Profile & settings</span>
            </span>
            <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
          </button>
        </div>
      </aside>

      {/* Main column --------------------------------------------------------- */}
      <div className="flex min-h-dvh min-w-0 flex-col">
        {/* Mobile top bar */}
        <header className="glass sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border/70 px-4 pb-2.5 pt-[calc(10px+env(safe-area-inset-top))] lg:hidden">
          <div className="flex min-w-0 items-center gap-2">
            <img src={bloomMark} alt="" draggable={false} className="size-8 flex-none rounded-[10px]" />
            <span className="text-[15px] font-semibold tracking-[-0.025em] text-foreground">Bloom</span>
            <span className="ml-0.5 truncate font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              {title}
            </span>
          </div>
          <div className="flex flex-none items-center gap-1.5">
            {onOpenDownload && (
              <IconButton label="Get the Android app" onClick={onOpenDownload}>
                <Download aria-hidden />
              </IconButton>
            )}
            <IconButton label={themeLabel} onClick={toggleTheme}>
              {resolved === 'dark' ? <Sun aria-hidden /> : <Moon aria-hidden />}
            </IconButton>
            {canLock && (
              <IconButton label="Lock now" onClick={onLock}>
                <Lock aria-hidden />
              </IconButton>
            )}
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              aria-label="Profile and settings"
              className="brand-gradient grid size-8 flex-none place-items-center rounded-full text-[11px] font-semibold text-white"
            >
              {initial}
            </button>
          </div>
        </header>

        {/* Desktop top bar */}
        <header className="glass sticky top-0 z-30 hidden h-14 items-center justify-between gap-4 border-b border-border/70 px-6 lg:flex xl:px-8">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span>Bloom</span>
            <ChevronRight className="size-3.5" aria-hidden />
            <span className="font-medium text-foreground">{title}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="mr-1 hidden items-center gap-1.5 rounded-full border border-border bg-card/60 px-2.5 py-1 font-mono text-[9.5px] font-medium uppercase tracking-[0.1em] text-muted-foreground xl:inline-flex">
              <ShieldCheck className="size-3 text-success-ink" aria-hidden />
              Stored on this device
            </span>
            {onOpenDownload && (
              <IconButton label="Get the Android app" onClick={onOpenDownload}>
                <Download aria-hidden />
              </IconButton>
            )}
            <IconButton label={themeLabel} onClick={toggleTheme}>
              {resolved === 'dark' ? <Sun aria-hidden /> : <Moon aria-hidden />}
            </IconButton>
            {canLock && (
              <IconButton label="Lock now" onClick={onLock}>
                <Lock aria-hidden />
              </IconButton>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1480px] flex-1 px-4 pb-28 pt-4 sm:px-6 lg:px-8 lg:pb-12 lg:pt-6">
          {children}
        </main>
      </div>

      {/* Mobile bottom nav ---------------------------------------------------- */}
      <nav
        aria-label="Primary"
        className="glass fixed inset-x-0 bottom-0 z-40 border-t border-border/70 px-2 pb-[calc(6px+env(safe-area-inset-bottom))] pt-1.5 lg:hidden"
      >
        <div className="mx-auto grid max-w-[540px] grid-cols-5">
          {NAV_ITEMS.map((item) => {
            const active = item.route === route;
            const Icon = item.icon;
            const badge = badgeFor(item.route);
            return (
              <button
                key={item.route}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onNavigate(item.route)}
                className="relative flex flex-col items-center gap-0.5 rounded-2xl px-1 py-1 text-[10px] font-medium"
              >
                <span
                  className={cn(
                    'relative grid h-7 min-w-10 place-items-center rounded-full px-2 transition-colors',
                    active ? 'bg-primary/15 text-primary' : 'text-muted-foreground',
                  )}
                >
                  <Icon className="size-[18px]" aria-hidden />
                  {badge?.tone === 'attention' && (
                    <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 font-mono text-[8.5px] font-semibold leading-none text-primary-foreground">
                      {badge.count}
                    </span>
                  )}
                </span>
                <span className={active ? 'text-foreground' : 'text-muted-foreground'}>{item.short}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
