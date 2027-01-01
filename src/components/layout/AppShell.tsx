import {
  ArrowLeftRight,
  Bell,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Download,
  LayoutDashboard,
  Lock,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  Smartphone,
  Sun,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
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
  icon: LucideIcon;
}

const NAV_SECTIONS: Array<{ label: string; items: NavItem[] }> = [
  {
    label: 'Workspace',
    items: [
      { route: 'dashboard', label: 'Overview', icon: LayoutDashboard },
      { route: 'wallets', label: 'Wallets', icon: Wallet },
      { route: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
      { route: 'reminders', label: 'Reminders', icon: Bell },
    ],
  },
  {
    label: 'Preferences',
    items: [{ route: 'settings', label: 'Settings', icon: Settings }],
  },
];

const NAV_ITEMS: NavItem[] = NAV_SECTIONS.flatMap((section) => section.items);

const PAGE_TITLES: Record<Route, string> = {
  dashboard: 'Overview',
  wallets: 'Wallets',
  transactions: 'Transactions',
  reminders: 'Reminders',
  settings: 'Settings',
};

const SIDEBAR_STORAGE_KEY = 'bloom-sidebar-collapsed';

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
        'grid size-9 flex-none place-items-center rounded-xl border border-border bg-card/70 text-muted-foreground transition-colors hover:border-input hover:bg-secondary hover:text-foreground [&_svg]:size-4',
        className,
      )}
    >
      {children}
    </button>
  );
}

/**
 * Workspace shell modelled on the FaceTrack dashboard layout: a collapsible
 * shadcn-style sidebar with an icon rail on desktop, a fixed bottom tab bar
 * on phones/tablets, a breadcrumb top bar with date / theme / profile menu,
 * and the page body.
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
  const name = settings.userName || 'Your profile';
  const title = PAGE_TITLES[route];

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed));
    } catch {
      // private mode / storage unavailable
    }
  }, [collapsed]);

  /* Close transient navigation whenever the page changes. */
  useEffect(() => {
    setProfileOpen(false);
  }, [route]);

  /* Profile menu: close on outside click or Escape. */
  useEffect(() => {
    if (!profileOpen) return;
    const onMouseDown = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [profileOpen]);

  /* Ctrl/Cmd + B toggles the desktop sidebar. */
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'b') return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      if (window.matchMedia('(max-width: 1023px)').matches) return;
      event.preventDefault();
      setCollapsed((value) => !value);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const badgeFor = (item: Route): { count: number; tone: 'default' | 'attention' } | null => {
    if (item === 'wallets' && wallets.length > 0) return { count: wallets.length, tone: 'default' };
    if (item === 'reminders' && attention > 0) return { count: attention, tone: 'attention' };
    return null;
  };

  const toggleTheme = () => setTheme(resolved === 'dark' ? 'light' : 'dark');
  const themeLabel = resolved === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const go = useCallback(
    (next: Route) => {
      setProfileOpen(false);
      onNavigate(next);
    },
    [onNavigate],
  );

  return (
    <div className="app-bg flex min-h-dvh">
      {/* Sidebar (desktop) -------------------------------------------------- */}
      <aside
        id="app-sidebar"
        aria-label="Workspace navigation"
        style={{ paddingTop: 'var(--safe-top)' }}
        className={cn(
          'sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border bg-sidebar text-sidebar-foreground',
          'transition-[width] duration-300 ease-out lg:flex',
          collapsed ? 'lg:w-[78px]' : 'lg:w-[264px]',
        )}
      >
        {/* Brand + collapse toggle */}
        <div
          className={cn(
            'relative flex h-14 shrink-0 items-center border-b border-border/70',
            collapsed ? 'lg:justify-center lg:px-0' : 'px-4',
          )}
        >
          <button
            type="button"
            onClick={() => go('dashboard')}
            className="flex min-w-0 items-center gap-2.5 rounded-lg text-left"
            aria-label="Bloom Budget — overview"
          >
            <img src={bloomMark} alt="" draggable={false} className="size-8 flex-none rounded-[10px]" />
            <span className={cn('min-w-0', collapsed && 'lg:hidden')}>
              <span className="block truncate text-[15px] font-semibold leading-none tracking-[-0.025em] text-foreground">
                Bloom
              </span>
              <span className="mt-1 block font-mono text-[9px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                Budget
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={`${collapsed ? 'Expand' : 'Collapse'} sidebar (Ctrl+B)`}
            className="absolute -right-[13px] top-[19px] z-10 hidden size-[26px] place-items-center rounded-full border border-border bg-card text-muted-foreground shadow-sm transition-colors hover:bg-secondary hover:text-foreground active:scale-95 lg:grid"
          >
            {collapsed ? (
              <PanelLeftOpen className="size-3.5" aria-hidden />
            ) : (
              <PanelLeftClose className="size-3.5" aria-hidden />
            )}
          </button>
        </div>

        {/* Navigation sections */}
        <nav className="flex flex-1 flex-col gap-4 overflow-y-auto px-2.5 py-4">
          {NAV_SECTIONS.map((section) => (
            <div key={section.label} className="flex flex-col gap-0.5">
              <p
                className={cn(
                  'mb-1 px-2.5 text-[10px] font-semibold uppercase leading-tight tracking-[0.1em] text-muted-foreground/80',
                  collapsed && 'lg:hidden',
                )}
              >
                {section.label}
              </p>
              {section.items.map((item) => {
                const active = item.route === route;
                const Icon = item.icon;
                const badge = badgeFor(item.route);
                return (
                  <button
                    key={item.route}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    title={collapsed ? item.label : undefined}
                    onClick={() => go(item.route)}
                    className={cn(
                      'relative flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium transition-colors',
                      collapsed && 'lg:justify-center lg:px-0',
                      active
                        ? 'bg-primary/12 font-semibold text-foreground'
                        : 'text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground',
                    )}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute -left-2.5 top-2 bottom-2 w-[3px] rounded-r-full bg-primary-ink"
                      />
                    )}
                    <Icon
                      className={cn(
                        'size-4 flex-none',
                        active ? 'text-primary-ink' : 'text-muted-foreground',
                      )}
                      aria-hidden
                    />
                    <span className={cn('flex-1 truncate text-left', collapsed && 'lg:hidden')}>
                      {item.label}
                    </span>
                    {badge && (
                      <span
                        className={cn(
                          'rounded-full px-1.5 py-0.5 font-mono text-[9.5px] font-medium leading-none tabular-nums',
                          badge.tone === 'attention'
                            ? 'bg-primary/18 text-primary-ink'
                            : 'bg-foreground/[0.06] text-muted-foreground',
                          collapsed && 'lg:hidden',
                        )}
                      >
                        {badge.count}
                      </span>
                    )}
                    {badge?.tone === 'attention' && collapsed && (
                      <span
                        aria-hidden="true"
                        className="absolute right-2 top-2 hidden size-1.5 rounded-full bg-primary-ink lg:block"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* User + storage state */}
        <div className="shrink-0 border-t border-border/70 p-3">
          <button
            type="button"
            onClick={() => go('settings')}
            title={collapsed ? name : undefined}
            className={cn(
              'flex w-full items-center gap-2.5 rounded-xl border border-border/70 bg-card/60 p-2 text-left transition-colors hover:bg-foreground/[0.04]',
              collapsed && 'lg:justify-center lg:border-transparent lg:bg-transparent lg:p-1.5',
            )}
          >
            <span className="grid size-8 flex-none place-items-center rounded-full bg-primary/15 text-[11px] font-semibold text-primary-ink">
              {initial}
            </span>
            <span className={cn('min-w-0 flex-1', collapsed && 'lg:hidden')}>
              <span className="block truncate text-xs font-semibold text-foreground">{name}</span>
              <span className="mt-0.5 flex items-center gap-1.5 truncate text-[10.5px] font-medium text-muted-foreground">
                <span className="size-1.5 flex-none rounded-full bg-success" aria-hidden="true" />
                Local-first · {storage ?? 'IndexedDB'}
              </span>
            </span>
            <ChevronRight
              className={cn('size-4 flex-none text-muted-foreground', collapsed && 'lg:hidden')}
              aria-hidden
            />
          </button>
        </div>
      </aside>

      {/* Main column --------------------------------------------------------- */}
      <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
        <header
          className="glass sticky top-0 z-40 border-b border-border/70"
          style={{ paddingTop: 'var(--safe-top)' }}
        >
          <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-xs">
              <span className="hidden font-medium text-muted-foreground sm:inline">Bloom</span>
              <ChevronRight
                className="hidden size-3.5 flex-none text-muted-foreground/70 sm:block"
                aria-hidden
              />
              <span className="truncate text-[13px] font-semibold leading-none tracking-[-0.01em] text-foreground">
                {title}
              </span>
            </nav>
          </div>

          <div className="flex flex-none items-center gap-1.5 sm:gap-2">
            <span className="mr-1 hidden items-center gap-1.5 text-xs font-medium text-muted-foreground xl:inline-flex">
              <CalendarDays className="size-3.5" aria-hidden />
              {todayLabel}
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
            <Button
              size="sm"
              className="h-9 px-3"
              onClick={() => onQuickAdd('transaction')}
              aria-label="New transaction"
              title="New transaction"
            >
              <Plus aria-hidden />
              <span className="hidden sm:inline">New</span>
            </Button>

            {/* Profile menu */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={profileOpen}
                aria-label="Open profile menu"
                onClick={() => setProfileOpen((open) => !open)}
                className={cn(
                  'flex items-center gap-2 rounded-full border border-border bg-card/70 p-1 transition-colors hover:bg-foreground/[0.04] sm:pr-2',
                  profileOpen && 'border-input bg-secondary',
                )}
              >
                <span className="grid size-8 flex-none place-items-center rounded-full bg-primary/15 text-[11px] font-semibold text-primary-ink">
                  {initial}
                </span>
                <span className="hidden min-w-0 flex-col items-start leading-tight md:flex">
                  <span className="max-w-[120px] truncate text-xs font-semibold text-foreground">
                    {name}
                  </span>
                  <span className="text-[10px] font-medium text-muted-foreground">Local-first</span>
                </span>
                <ChevronDown
                  className={cn(
                    'hidden size-3.5 flex-none text-muted-foreground transition-transform duration-200 sm:block',
                    profileOpen && 'rotate-180',
                  )}
                  aria-hidden
                />
              </button>

              {profileOpen && (
                <div
                  role="menu"
                  aria-label="Profile menu"
                  className="pop-surface absolute right-0 top-[calc(100%+8px)] z-50 w-[258px] rounded-2xl border border-border bg-popover p-1.5 text-popover-foreground"
                >
                  <div className="mb-1.5 flex items-center gap-2.5 border-b border-border/70 px-2 pb-2.5 pt-1.5">
                    <span className="grid size-9 flex-none place-items-center rounded-full bg-primary/15 text-xs font-semibold text-primary-ink">
                      {initial}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold leading-tight text-foreground">
                        {name}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                        {storage ?? 'IndexedDB'} · stored on this device
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => go('settings')}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-secondary-foreground transition-colors hover:bg-secondary hover:text-foreground"
                  >
                    <Settings className="size-4 text-muted-foreground" aria-hidden />
                    Settings & profile
                  </button>
                  {onOpenDownload && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileOpen(false);
                        onOpenDownload();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-secondary-foreground transition-colors hover:bg-secondary hover:text-foreground"
                    >
                      <Smartphone className="size-4 text-muted-foreground" aria-hidden />
                      Get the Android app
                    </button>
                  )}
                  {canLock && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileOpen(false);
                        onLock();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-secondary-foreground transition-colors hover:bg-secondary hover:text-foreground"
                    >
                      <Lock className="size-4 text-muted-foreground" aria-hidden />
                      Lock now
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1480px] flex-1 px-4 pb-[calc(92px+var(--safe-bottom))] pt-4 sm:px-6 lg:px-8 lg:pb-12 lg:pt-6">
          {children}
        </main>

        {/* Mobile bottom navigation ------------------------------------------ */}
        <nav
          aria-label="Primary navigation"
          style={{
            paddingBottom: 'var(--safe-bottom)',
            paddingLeft: 'var(--safe-left)',
            paddingRight: 'var(--safe-right)',
          }}
          className="fixed inset-x-0 bottom-0 z-50 border-t border-border/70 bg-background/85 backdrop-blur-xl lg:hidden"
        >
          <div className="mx-auto grid h-16 max-w-xl grid-cols-5 px-1">
            {NAV_ITEMS.map((item) => {
              const active = item.route === route;
              const Icon = item.icon;
              const badge = badgeFor(item.route);
              return (
                <button
                  key={item.route}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => go(item.route)}
                  className={cn(
                    'group relative flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl text-[9.5px] font-medium leading-none tracking-[-0.005em] transition-colors min-[360px]:text-[10px]',
                    active ? 'text-primary-ink' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <span
                    className={cn(
                      'relative grid h-7 w-11 place-items-center rounded-full transition-colors',
                      active ? 'bg-primary/15 text-primary-ink' : 'text-muted-foreground',
                    )}
                  >
                    <Icon className="size-[18px]" aria-hidden />
                    {badge?.tone === 'attention' && (
                      <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 font-mono text-[8.5px] font-semibold leading-none text-primary-foreground">
                        {badge.count}
                      </span>
                    )}
                  </span>
                  <span className="max-w-full truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
