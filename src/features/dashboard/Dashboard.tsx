import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Bell,
  ChartNoAxesColumn,
  ChevronRight,
  Eye,
  EyeOff,
  Plus,
  Receipt,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet as WalletIcon,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CashflowBars } from '@/components/ui/charts';
import { EmptyState } from '@/components/ui/progress';
import { useToast } from '@/components/ui/toast';
import { categoryMeta } from '@/data/categories';
import { reminderCategoryMeta } from '@/data/categories';
import { reminderIcon } from '@/data/wallets';
import {
  attentionCount,
  cashflowSeries,
  categoryBreakdown,
  currencyTotals,
  monthTotals,
  percentChange,
  previousMonth,
  sortedTransactions,
  totalBalance,
  upcomingReminders,
} from '@/domain/selectors';
import type { Transaction, TransactionType, Wallet } from '@/domain/types';
import {
  CategoryTile,
  MonthNav,
  PageHeader,
  SectionHeading,
} from '@/features/shared/parts';
import { TransactionDialog } from '@/features/transactions/TransactionDialog';
import { WalletCard } from '@/features/wallets/WalletCard';
import { WalletDialog } from '@/features/wallets/WalletDialog';
import { formatMonthShort, formatMonthYear, relativeDay } from '@/lib/date';
import {
  CURRENCY_META,
  currencySymbol,
  formatMoney,
  formatNumber,
  formatPercent,
} from '@/lib/format';
import { cn } from '@/lib/utils';
import { useBudget } from '@/store/BudgetProvider';

interface DashboardProps {
  onNavigate: (route: 'transactions' | 'wallets' | 'reminders' | 'settings') => void;
}

export function Dashboard({ onNavigate }: DashboardProps) {
  const { data, loadSample } = useBudget();
  const { toast } = useToast();
  const { wallets, transactions, reminders, settings } = data;
  const now = new Date();

  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [hideBalances, setHideBalances] = useState<boolean>(() => {
    try {
      return localStorage.getItem('bloom-hide-balances') === '1';
    } catch {
      return false;
    }
  });
  const [txOpen, setTxOpen] = useState(false);
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [walletOpen, setWalletOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<Wallet | null>(null);

  const currency = settings.primaryCurrency;
  const currencyInfo = CURRENCY_META[currency];
  const monthShort = formatMonthShort(year, month);

  const totals = useMemo(() => currencyTotals(wallets), [wallets]);
  const singleCurrency = totals.length <= 1;
  const primaryEntry = totals.find((entry) => entry.currency === currency) ?? totals[0];
  const headlineCurrency = singleCurrency
    ? (totals[0]?.currency ?? currency)
    : (primaryEntry?.currency ?? currency);
  const headlineAmount = singleCurrency ? totalBalance(wallets) : (primaryEntry?.total ?? 0);
  const headlineCurrencyInfo = CURRENCY_META[headlineCurrency as typeof currency] ?? currencyInfo;

  const monthStats = useMemo(() => monthTotals(transactions, year, month), [transactions, year, month]);
  const prev = previousMonth(year, month);
  const prevStats = useMemo(
    () => monthTotals(transactions, prev.year, prev.month),
    [transactions, prev.year, prev.month],
  );
  const incomeDelta = percentChange(monthStats.income, prevStats.income);
  const expenseDelta = percentChange(monthStats.expenses, prevStats.expenses);
  const series = useMemo(
    () => cashflowSeries(transactions, year, month, 6),
    [transactions, year, month],
  );
  const sixMonthNet = series.reduce((sum, point) => sum + point.net, 0);
  const breakdown = useMemo(
    () => categoryBreakdown(transactions, year, month),
    [transactions, year, month],
  );
  const recent = useMemo(
    () => sortedTransactions(transactions).slice(0, 5),
    [transactions],
  );
  const dueSoon = useMemo(() => upcomingReminders(reminders, now, 7), [reminders]);
  const dueSoonTotal = dueSoon.reduce((sum, entry) => sum + entry.reminder.amount, 0);
  const attention = attentionCount(reminders, now);
  const unpaidCount = reminders.filter((reminder) => !reminder.isPaid).length;

  const firstName = settings.userName.trim().split(/\s+/)[0] || 'there';
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const eyebrow = now.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const toggleHide = () => {
    setHideBalances((current) => {
      const next = !current;
      try {
        localStorage.setItem('bloom-hide-balances', next ? '1' : '0');
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
  };

  const openTransaction = (type: TransactionType) => {
    setTxType(type);
    setTxOpen(true);
  };
  const openAddWallet = () => {
    setEditingWallet(null);
    setWalletOpen(true);
  };
  const openEditWallet = (wallet: Wallet) => {
    setEditingWallet(wallet);
    setWalletOpen(true);
  };

  return (
    <motion.div
      key="dashboard"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 34 }}
      className="flex flex-col gap-5 lg:gap-6"
    >
      <PageHeader
        eyebrow={eyebrow}
        title={`${greeting}, ${firstName}`}
        description="Here is how your money is moving this month."
        actions={
          <>
            <MonthNav year={year} month={month} onChange={(y, m) => { setYear(y); setMonth(m); }} />
            <Button
              className="h-9 px-3 text-xs sm:h-10 sm:px-4 sm:text-[13.5px]"
              onClick={() => openTransaction('expense')}
            >
              <Plus aria-hidden />
              Add transaction
            </Button>
          </>
        }
      />

      {wallets.length === 0 && (
        <Card className="relative overflow-hidden border-primary/25 p-5 sm:p-6">
          <div className="balance-glint pointer-events-none absolute inset-0" aria-hidden="true" />
          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid size-10 flex-none place-items-center rounded-2xl border border-primary/25 bg-primary/12 text-primary-ink">
                <Sparkles className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-foreground">
                  Start your Bloom ledger
                </h2>
                <p className="mt-1 max-w-[520px] text-xs leading-[1.55] text-muted-foreground">
                  Add your first wallet to see balances, spending and bill reminders come alive.
                  New here? Load a sample month to explore every screen, then reset whenever you like.
                </p>
              </div>
            </div>
            <div className="flex flex-none flex-wrap gap-2">
              <Button onClick={openAddWallet}>
                <Plus aria-hidden />
                Add wallet
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  loadSample();
                  toast({
                    title: 'Sample data loaded',
                    description: 'Four wallets, a month of transactions and a handful of bills are ready to explore.',
                    tone: 'success',
                  });
                }}
              >
                Load sample data
              </Button>
            </div>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Balance hero ---------------------------------------------------- */}
        <Card className="relative overflow-hidden p-5 sm:p-6 xl:col-span-6">
          <div className="balance-glint pointer-events-none absolute inset-0" aria-hidden="true" />
          <div className="relative flex flex-col gap-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                  Total balance
                </p>
                <p className="mt-2 font-mono text-[34px] font-semibold leading-none tracking-[-0.04em] tabular-nums text-foreground sm:text-[42px]">
                  {hideBalances
                    ? '••••••'
                    : `${currencySymbol(headlineCurrency)}${formatNumber(headlineAmount)}`}
                </p>
                {singleCurrency ? (
                  <p className="mt-2.5 text-[11.5px] text-muted-foreground">
                    Across {wallets.length} wallet{wallets.length === 1 ? '' : 's'} ·{' '}
                    {headlineCurrencyInfo.name}
                  </p>
                ) : (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {totals.map((entry) => (
                      <span
                        key={entry.currency}
                        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/50 px-2.5 py-1 font-mono text-[10.5px] tabular-nums text-muted-foreground"
                      >
                        {entry.currency}
                        <span className="text-foreground">
                          {hideBalances ? '••••' : formatMoney(entry.total, entry.currency)}
                        </span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex flex-none flex-col items-end gap-2">
                <button
                  type="button"
                  onClick={toggleHide}
                  aria-label={hideBalances ? 'Show balances' : 'Hide balances'}
                  title={hideBalances ? 'Show balances' : 'Hide balances'}
                  className="grid size-9 place-items-center rounded-full border border-border bg-background/50 text-muted-foreground transition-colors hover:text-foreground"
                >
                  {hideBalances ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                </button>
                <Badge variant={monthStats.net >= 0 ? 'success' : 'destructive'}>
                  {monthStats.net >= 0 ? (
                    <TrendingUp className="size-3" aria-hidden />
                  ) : (
                    <TrendingDown className="size-3" aria-hidden />
                  )}
                  {hideBalances
                    ? 'Net hidden'
                    : `Net ${formatMoney(monthStats.net, currency, { showPlus: true })}`}
                </Badge>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="min-w-0 rounded-2xl border border-border bg-background/45 p-3 sm:p-3.5 dark:bg-black/15">
                <div className="flex items-center gap-2">
                  <span className="grid size-7 flex-none place-items-center rounded-lg border border-success/25 bg-success/12 text-success-ink">
                    <ArrowDownLeft className="size-3.5" aria-hidden />
                  </span>
                  <p className="truncate text-[11px] text-muted-foreground">Income · {monthShort}</p>
                </div>
                <p className="mt-2 truncate font-mono text-[15px] font-semibold tabular-nums leading-none text-success-ink sm:text-[18px]">
                  {hideBalances ? '••••' : formatMoney(monthStats.income, currency, { showPlus: true })}
                </p>
                <p className="mt-1.5 truncate text-[10.5px] text-muted-foreground">
                  {incomeDelta != null
                    ? `${formatPercent(incomeDelta)} vs last month`
                    : `${monthStats.incomeCount} entr${monthStats.incomeCount === 1 ? 'y' : 'ies'}`}
                </p>
              </div>
              <div className="min-w-0 rounded-2xl border border-border bg-background/45 p-3 sm:p-3.5 dark:bg-black/15">
                <div className="flex items-center gap-2">
                  <span className="grid size-7 flex-none place-items-center rounded-lg border border-primary/25 bg-primary/12 text-primary-ink">
                    <ArrowUpRight className="size-3.5" aria-hidden />
                  </span>
                  <p className="truncate text-[11px] text-muted-foreground">Expenses · {monthShort}</p>
                </div>
                <p className="mt-2 truncate font-mono text-[15px] font-semibold tabular-nums leading-none text-foreground sm:text-[18px]">
                  {hideBalances ? '••••' : `-${formatMoney(monthStats.expenses, currency)}`}
                </p>
                <p className="mt-1.5 truncate text-[10.5px] text-muted-foreground">
                  {expenseDelta != null
                    ? `${formatPercent(expenseDelta)} vs last month`
                    : `${monthStats.expenseCount} entr${monthStats.expenseCount === 1 ? 'y' : 'ies'}`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => openTransaction('expense')}>
                <ArrowUpRight aria-hidden />
                Log expense
              </Button>
              <Button variant="secondary" size="sm" onClick={() => openTransaction('income')}>
                <ArrowDownLeft aria-hidden />
                Log income
              </Button>
              <Button variant="secondary" size="sm" onClick={() => openTransaction('transfer')}>
                <ArrowLeftRight aria-hidden />
                Transfer
              </Button>
              <Button variant="outline" size="sm" onClick={openAddWallet}>
                <Plus aria-hidden />
                Add wallet
              </Button>
            </div>
          </div>
        </Card>

        {/* Cash flow ------------------------------------------------------- */}
        <Card className="flex flex-col gap-4 p-5 xl:col-span-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[14px] font-semibold tracking-[-0.015em] text-foreground">
                Cash flow
              </p>
              <p className="mt-0.5 text-[11.5px] text-muted-foreground">Last 6 months</p>
            </div>
            <div className="flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <span className="size-1.5 rounded-full bg-success" aria-hidden />
                In
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-1.5 rounded-full bg-primary" aria-hidden />
                Out
              </span>
            </div>
          </div>
          <CashflowBars data={series} />
          <div className="mt-auto flex items-center justify-between border-t border-border/70 pt-3 text-[11.5px] text-muted-foreground">
            <span>6-month net</span>
            <span
              className={cn(
                'font-mono font-medium tabular-nums',
                sixMonthNet >= 0 ? 'text-success-ink' : 'text-destructive-ink',
              )}
            >
              {hideBalances ? '••••' : formatMoney(sixMonthNet, currency, { showPlus: true })}
            </span>
          </div>
        </Card>

        {/* Bills due ------------------------------------------------------- */}
        <Card className="flex flex-col gap-3.5 p-5 xl:col-span-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[14px] font-semibold tracking-[-0.015em] text-foreground">
                Bills due soon
              </p>
              <p className="mt-0.5 text-[11.5px] text-muted-foreground">Next 7 days</p>
            </div>
            {dueSoon.length > 0 ? (
              <Badge variant="warning">{dueSoon.length} due</Badge>
            ) : attention > 0 ? (
              <Badge variant="warning">{attention} soon</Badge>
            ) : null}
          </div>

          {dueSoon.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border px-4 py-6 text-center">
              <span className="grid size-9 place-items-center rounded-xl border border-border bg-secondary text-success-ink">
                <Bell className="size-4" aria-hidden />
              </span>
              <p className="text-xs font-medium text-foreground">
                {unpaidCount === 0 ? 'No bills tracked yet' : 'Nothing due in the next 7 days'}
              </p>
              <p className="text-[11px] leading-snug text-muted-foreground">
                {unpaidCount === 0
                  ? 'Add a bill reminder and it will appear here before it is due.'
                  : 'You are all caught up for the week.'}
              </p>
            </div>
          ) : (
            <div className="flex flex-1 flex-col gap-1">
              {dueSoon.slice(0, 4).map(({ reminder, daysLeft }) => {
                const category = reminderCategoryMeta(reminder.category);
                const Icon = reminderIcon(reminder.icon);
                const wallet = wallets.find((item) => item.id === reminder.accountId);
                return (
                  <button
                    key={reminder.id}
                    type="button"
                    onClick={() => onNavigate('reminders')}
                    className="-mx-2 flex items-center gap-2.5 rounded-xl px-2 py-2 text-left transition-colors hover:bg-foreground/[0.04]"
                  >
                    <span
                      className="grid size-9 flex-none place-items-center rounded-xl border border-black/[0.04] dark:border-white/[0.06]"
                      style={{
                        backgroundColor: `color-mix(in oklab, ${category.color} 16%, transparent)`,
                        color: category.color,
                      }}
                    >
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-medium text-foreground">
                        {reminder.name}
                      </span>
                      <span className="mt-0.5 block truncate text-[10.5px] text-muted-foreground">
                        {daysLeft < 0
                          ? `Overdue by ${Math.abs(daysLeft)}d`
                          : daysLeft === 0
                            ? 'Due today'
                            : daysLeft === 1
                              ? 'Due tomorrow'
                              : `In ${daysLeft} days`}
                        {wallet ? ` · ${wallet.name}` : ''}
                      </span>
                    </span>
                    <span className="flex-none font-mono text-[11.5px] font-medium tabular-nums text-foreground">
                      {hideBalances ? '••••' : formatMoney(reminder.amount, wallet?.currency)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-auto flex items-center justify-between gap-2 border-t border-border/70 pt-3">
            <span className="text-[11.5px] text-muted-foreground">
              {dueSoon.length > 0 ? (
                <>
                  Total{' '}
                  <span className="font-mono font-medium tabular-nums text-foreground">
                    {hideBalances ? '••••' : formatMoney(dueSoonTotal, currency)}
                  </span>
                </>
              ) : (
                'All clear for now'
              )}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('reminders')}
              className="inline-flex items-center gap-0.5 text-xs font-medium text-primary-ink hover:underline"
            >
              Reminders
              <ChevronRight className="size-3.5" aria-hidden />
            </button>
          </div>
        </Card>
      </div>

      {/* Wallets ------------------------------------------------------------ */}
      <section className="flex flex-col gap-3">
        <SectionHeading
          title="My wallets & cards"
          count={`${wallets.length} active`}
          action={
            <Button variant="secondary" size="sm" onClick={openAddWallet}>
              <Plus aria-hidden />
              Add wallet
            </Button>
          }
        />
        {wallets.length === 0 ? (
          <EmptyState
            icon={<WalletIcon aria-hidden />}
            title="No wallets yet"
            description="Add a bank account, e-wallet, credit card or cash stash to start tracking your balance."
            action={
              <Button onClick={openAddWallet}>
                <Plus aria-hidden />
                Add your first wallet
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {wallets.map((wallet) => (
              <WalletCard
                key={wallet.id}
                wallet={wallet}
                onEdit={() => openEditWallet(wallet)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Recent + breakdown -------------------------------------------------- */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Card className="overflow-hidden xl:col-span-8">
          <div className="flex items-center justify-between gap-3 px-5 py-4">
            <div>
              <p className="text-[15px] font-semibold tracking-[-0.02em] text-foreground">
                Recent transactions
              </p>
              <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                {transactions.length} logged · newest first
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('transactions')}>
              View all
              <ArrowRight aria-hidden />
            </Button>
          </div>
          {recent.length === 0 ? (
            <div className="px-5 pb-5">
              <EmptyState
                icon={<Receipt aria-hidden />}
                title="No transactions yet"
                description="Log your first expense or income and it will show up here."
                action={
                  <Button size="sm" onClick={() => openTransaction('expense')}>
                    <Plus aria-hidden />
                    Log a transaction
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="divide-y divide-border/70 border-t border-border/70">
              {recent.map((transaction) => (
                <RecentRow
                  key={transaction.id}
                  transaction={transaction}
                  wallets={wallets}
                  hideBalances={hideBalances}
                  fallbackCurrency={currency}
                />
              ))}
            </div>
          )}
        </Card>

        <Card className="flex flex-col gap-4 p-5 xl:col-span-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[15px] font-semibold tracking-[-0.02em] text-foreground">
                Spending by category
              </p>
              <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                {formatMonthYear(year, month)}
              </p>
            </div>
            {breakdown.length > 0 && <Badge>{breakdown.length} categories</Badge>}
          </div>

          {breakdown.length === 0 ? (
            <EmptyState
              className="border-0 px-3 py-7"
              icon={<ChartNoAxesColumn aria-hidden />}
              title="No expenses this month"
              description="Expenses logged in the selected month will be grouped here."
            />
          ) : (
            <div className="flex flex-col gap-3.5">
              {breakdown.slice(0, 6).map((slice) => {
                const meta = categoryMeta(slice.category);
                return (
                  <div key={slice.category} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2 text-xs font-medium text-foreground">
                        <span
                          className="size-2 flex-none rounded-full"
                          style={{ backgroundColor: meta.color }}
                          aria-hidden
                        />
                        <span className="truncate">{slice.category}</span>
                        <span className="font-mono text-[10px] text-muted-foreground">
                          {slice.count}×
                        </span>
                      </span>
                      <span className="flex-none font-mono text-[11.5px] font-medium tabular-nums text-foreground">
                        {hideBalances ? '••••' : formatMoney(slice.amount, currency)}
                        <span className="text-muted-foreground"> · {Math.round(slice.pct)}%</span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/[0.07]">
                      <motion.span
                        className="block h-full rounded-full"
                        style={{ backgroundColor: meta.color }}
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.max(2, slice.pct)}%` }}
                        transition={{ duration: 0.55, ease: [0.32, 0.72, 0, 1] }}
                      />
                    </div>
                  </div>
                );
              })}
              {breakdown.length > 6 && (
                <p className="text-[11px] text-muted-foreground">
                  +{breakdown.length - 6} more categories included in the total
                </p>
              )}
              <div className="mt-1 flex items-center justify-between border-t border-border/70 pt-3 text-xs">
                <span className="text-muted-foreground">Total spent</span>
                <span className="font-mono font-semibold tabular-nums text-foreground">
                  {hideBalances ? '••••' : formatMoney(monthStats.expenses, currency)}
                </span>
              </div>
            </div>
          )}
        </Card>
      </div>

      <TransactionDialog
        open={txOpen}
        onClose={() => setTxOpen(false)}
        initialType={txType}
      />
      <WalletDialog
        open={walletOpen}
        onClose={() => setWalletOpen(false)}
        wallet={editingWallet}
      />
    </motion.div>
  );
}

function RecentRow({
  transaction,
  wallets,
  hideBalances,
  fallbackCurrency,
}: {
  transaction: Transaction;
  wallets: Wallet[];
  hideBalances: boolean;
  fallbackCurrency: string;
}) {
  const wallet = wallets.find((item) => item.id === transaction.accountId);
  const destination =
    transaction.type === 'transfer'
      ? wallets.find((item) => item.id === transaction.toAccountId)
      : undefined;
  const currency = wallet?.currency ?? fallbackCurrency;
  const sign = transaction.type === 'income' ? '+' : transaction.type === 'expense' ? '-' : '';
  const amountClass =
    transaction.type === 'income'
      ? 'text-success-ink'
      : transaction.type === 'transfer'
        ? 'text-violet'
        : 'text-foreground';
  const context =
    transaction.type === 'transfer'
      ? `${wallet?.name ?? 'Wallet'} → ${destination?.name ?? 'Wallet'}`
      : `${transaction.category} · ${wallet?.name ?? 'Deleted wallet'}`;
  return (
    <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
      <CategoryTile category={transaction.category} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] font-medium leading-snug text-foreground">
          {transaction.merchant}
        </p>
        <p className="mt-0.5 truncate text-[11.5px] text-muted-foreground">{context}</p>
      </div>
      <div className="flex-none text-right">
        <p className={cn('font-mono text-[13px] font-semibold tabular-nums', amountClass)}>
          {hideBalances ? '••••' : `${sign}${formatMoney(transaction.amount, currency)}`}
        </p>
        <p className="mt-0.5 text-[10.5px] text-muted-foreground">
          {relativeDay(transaction.date)}
        </p>
      </div>
    </div>
  );
}
