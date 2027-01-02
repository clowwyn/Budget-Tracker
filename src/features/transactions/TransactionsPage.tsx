import { Plus, Receipt, Search, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Select, SearchInput } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/progress';
import { useToast } from '@/components/ui/toast';
import type { Transaction, TransactionType } from '@/domain/types';
import {
  activeWallets,
  monthTotals,
  sortedTransactions,
  transactionInMonth,
} from '@/domain/selectors';
import {
  CategoryTile,
  MonthNav,
  PageHeader,
} from '@/features/shared/parts';
import { TransactionDialog } from '@/features/transactions/TransactionDialog';
import { formatMonthYear, relativeDay, timeOfDay } from '@/lib/date';
import { formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useBudget } from '@/store/BudgetProvider';

interface TransactionsPageProps {
  autoOpenAdd?: boolean;
  onAutoOpenHandled?: () => void;
}

type TypeFilter = 'all' | TransactionType;

export function TransactionsPage({ autoOpenAdd = false, onAutoOpenHandled }: TransactionsPageProps) {
  const { data, deleteTransaction } = useBudget();
  const { toast } = useToast();
  const { wallets, transactions } = data;
  const now = new Date();

  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [walletFilter, setWalletFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogType, setDialogType] = useState<TransactionType>('expense');
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);

  useEffect(() => {
    if (!autoOpenAdd) return;
    setDialogType('expense');
    setDialogOpen(true);
    onAutoOpenHandled?.();
  }, [autoOpenAdd, onAutoOpenHandled]);

  const liveWallets = useMemo(() => activeWallets(wallets), [wallets]);
  const monthTransactions = useMemo(
    () =>
      sortedTransactions(transactions).filter((tx) => transactionInMonth(tx, year, month)),
    [transactions, year, month],
  );
  const stats = useMemo(() => monthTotals(transactions, year, month), [transactions, year, month]);
  const categoriesPresent = useMemo(
    () => Array.from(new Set(monthTransactions.map((tx) => tx.category))).sort(),
    [monthTransactions],
  );

  const walletLabel = (id?: string) =>
    wallets.find((wallet) => wallet.id === id)?.name ?? 'Deleted wallet';

  const query = search.trim().toLowerCase();
  const filtered = monthTransactions.filter((tx) => {
    if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
    if (walletFilter !== 'all') {
      const id = walletFilter;
      if (tx.accountId !== id && tx.toAccountId !== id) return false;
    }
    if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
    if (query) {
      const haystack = [
        tx.merchant,
        tx.category,
        walletLabel(tx.accountId),
        tx.toAccountId != null ? walletLabel(tx.toAccountId) : '',
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  const hasFilters =
    search.trim() !== '' ||
    typeFilter !== 'all' ||
    walletFilter !== 'all' ||
    categoryFilter !== 'all';

  const clearFilters = () => {
    setSearch('');
    setTypeFilter('all');
    setWalletFilter('all');
    setCategoryFilter('all');
  };

  const openDialog = (type: TransactionType = 'expense') => {
    setDialogType(type);
    setDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const wallet = wallets.find((item) => item.id === deleteTarget.accountId);
    const result = await deleteTransaction(deleteTarget.id);
    if (result.error) {
      toast({ title: 'Could not delete', description: result.error, tone: 'error' });
      return;
    }
    toast({
      title: 'Transaction deleted',
      description: `${deleteTarget.merchant} · ${formatMoney(deleteTarget.amount, wallet?.currency)}. ${result.message ?? ''}`.trim(),
      tone: 'default',
    });
    setDeleteTarget(null);
  };

  return (
    <motion.div
      key="transactions"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 34 }}
      className="flex flex-col gap-5 lg:gap-6"
    >
      <PageHeader
        eyebrow="Ledger"
        title="Transactions"
        description="All money in and out of your wallets."
        actions={
          <>
            <MonthNav year={year} month={month} onChange={(y, m) => { setYear(y); setMonth(m); }} />
            <Button
              className="h-9 px-3 text-xs sm:h-10 sm:px-4 sm:text-[13.5px]"
              onClick={() => openDialog('expense')}
            >
              <Plus aria-hidden />
              Add transaction
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <Card className="min-w-0 p-3 sm:p-4">
          <p className="truncate font-mono text-[9px] font-medium uppercase tracking-[0.1em] text-muted-foreground sm:text-[9.5px] sm:tracking-[0.12em]">
            Income · {formatMonthYear(year, month).split(' ')[0].slice(0, 3)}
          </p>
          <p className="mt-1.5 truncate font-mono text-[13px] font-semibold tabular-nums text-success-ink sm:text-[19px]">
            {formatMoney(stats.income, data.settings.primaryCurrency, { showPlus: true })}
          </p>
          <p className="mt-1 truncate text-[10px] text-muted-foreground sm:text-[10.5px]">
            {stats.incomeCount} entr{stats.incomeCount === 1 ? 'y' : 'ies'}
          </p>
        </Card>
        <Card className="min-w-0 p-3 sm:p-4">
          <p className="truncate font-mono text-[9px] font-medium uppercase tracking-[0.1em] text-muted-foreground sm:text-[9.5px] sm:tracking-[0.12em]">
            Expenses
          </p>
          <p className="mt-1.5 truncate font-mono text-[13px] font-semibold tabular-nums text-foreground sm:text-[19px]">
            -{formatMoney(stats.expenses, data.settings.primaryCurrency)}
          </p>
          <p className="mt-1 truncate text-[10px] text-muted-foreground sm:text-[10.5px]">
            {stats.expenseCount} entr{stats.expenseCount === 1 ? 'y' : 'ies'}
          </p>
        </Card>
        <Card className="min-w-0 p-3 sm:p-4">
          <p className="truncate font-mono text-[9px] font-medium uppercase tracking-[0.1em] text-muted-foreground sm:text-[9.5px] sm:tracking-[0.12em]">
            Net
          </p>
          <p
            className={cn(
              'mt-1.5 truncate font-mono text-[13px] font-semibold tabular-nums sm:text-[19px]',
              stats.net >= 0 ? 'text-success-ink' : 'text-destructive-ink',
            )}
          >
            {formatMoney(stats.net, data.settings.primaryCurrency, { showPlus: true })}
          </p>
          <p className="mt-1 truncate text-[10px] text-muted-foreground sm:text-[10.5px]">
            {stats.count} total
          </p>
        </Card>
      </div>

      <Card className="flex flex-row flex-wrap items-center gap-2 p-3">
        <SearchInput
          className="min-w-[170px] flex-1 sm:max-w-[260px]"
          icon={<Search className="size-4" aria-hidden />}
          placeholder="Search merchant, wallet…"
          aria-label="Search transactions"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Select
          wrapperClassName="w-[124px]"
          aria-label="Filter by type"
          value={typeFilter}
          onChange={(event) => setTypeFilter(event.target.value as TypeFilter)}
        >
          <option value="all">All types</option>
          <option value="expense">Expense</option>
          <option value="income">Income</option>
          <option value="transfer">Transfer</option>
        </Select>
        <Select
          wrapperClassName="w-[154px]"
          aria-label="Filter by wallet"
          value={walletFilter}
          onChange={(event) => setWalletFilter(event.target.value)}
        >
          <option value="all">All wallets</option>
          {liveWallets.map((wallet) => (
            <option key={wallet.id} value={String(wallet.id)}>
              {wallet.name}
            </option>
          ))}
        </Select>
        {categoriesPresent.length > 0 && (
          <Select
            wrapperClassName="w-[142px]"
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
          >
            <option value="all">All categories</option>
            {categoriesPresent.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </Select>
        )}
        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            <X aria-hidden />
            Clear
          </Button>
        )}
        <span className="ml-auto hidden font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground sm:inline">
          {filtered.length} of {monthTransactions.length}
        </span>
      </Card>

      <Card className="overflow-hidden">
        {monthTransactions.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<Receipt aria-hidden />}
              title={`No transactions in ${formatMonthYear(year, month)}`}
              description="Log an expense or income, or switch months to browse history."
              action={
                <Button size="sm" onClick={() => openDialog('expense')}>
                  <Plus aria-hidden />
                  Add transaction
                </Button>
              }
            />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<Search aria-hidden />}
              title="No matching transactions"
              description="Try a different search or clear the filters to see the whole month."
              action={
                <Button variant="secondary" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              }
            />
          </div>
        ) : (
          <>
            <div className="hidden items-center gap-3 border-b border-border/70 px-5 py-2.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] text-muted-foreground md:flex lg:gap-4">
              <span className="size-10 flex-none" aria-hidden />
              <span className="min-w-0 flex-1">Transaction</span>
              <span className="w-[150px] flex-none">Wallet</span>
              <span className="hidden w-[92px] flex-none text-right lg:block">Date</span>
              <span className="w-[96px] flex-none text-right sm:w-[112px]">Amount</span>
              <span className="size-8 flex-none" aria-hidden />
            </div>
            <div className="divide-y divide-border/70">
              {filtered.map((tx) => {
                const wallet = wallets.find((item) => item.id === tx.accountId);
                const destination =
                  tx.type === 'transfer'
                    ? wallets.find((item) => item.id === tx.toAccountId)
                    : undefined;
                const currency = wallet?.currency ?? data.settings.primaryCurrency;
                const sign =
                  tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : '';
                const amountClass =
                  tx.type === 'income'
                    ? 'text-success-ink'
                    : tx.type === 'transfer'
                      ? 'text-violet'
                      : 'text-foreground';
                return (
                  <div
                    key={tx.id}
                    className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-foreground/[0.02] sm:px-5 lg:gap-4"
                  >
                    <CategoryTile category={tx.category} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-medium leading-snug text-foreground">
                        {tx.merchant}
                      </p>
                      <p className="mt-0.5 truncate text-[11.5px] text-muted-foreground">
                        {tx.category} · {relativeDay(tx.date)}
                        <span className="md:hidden"> · {wallet?.name ?? 'Deleted wallet'}</span>
                      </p>
                    </div>
                    <div className="hidden w-[150px] flex-none md:block">
                      <p className="truncate text-xs font-medium text-foreground">
                        {wallet?.name ?? 'Deleted wallet'}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[10.5px] text-muted-foreground">
                        {destination
                          ? `→ ${destination.name}`
                          : wallet?.lastFour
                            ? `•••• ${wallet.lastFour}`
                            : `•••• ${wallet?.currency ?? ''}`}
                      </p>
                    </div>
                    <div className="hidden w-[92px] flex-none text-right lg:block">
                      <p className="text-[11.5px] text-muted-foreground">{relativeDay(tx.date)}</p>
                      <p className="mt-0.5 font-mono text-[10.5px] text-muted-foreground">
                        {timeOfDay(tx.date)}
                      </p>
                    </div>
                    <div className="w-[96px] flex-none text-right sm:w-[112px]">
                      <p className={cn('font-mono text-[13px] font-semibold tabular-nums', amountClass)}>
                        {sign}
                        {formatMoney(tx.amount, currency)}
                      </p>
                      <p className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-muted-foreground">
                        {tx.type}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(tx)}
                      aria-label={`Delete ${tx.merchant}`}
                      title="Delete transaction"
                      className="grid size-8 flex-none place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive-ink"
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-between border-t border-border/70 px-5 py-3 text-[11px] text-muted-foreground">
              <span>
                Showing {filtered.length} of {monthTransactions.length} in{' '}
                {formatMonthYear(year, month)}
              </span>
              {hasFilters ? <Badge variant="primary">Filtered</Badge> : null}
            </div>
          </>
        )}
      </Card>

      <TransactionDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        initialType={dialogType}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        title="Delete this transaction?"
        description={
          deleteTarget
            ? `${deleteTarget.merchant} · ${formatMoney(
                deleteTarget.amount,
                wallets.find((item) => item.id === deleteTarget.accountId)?.currency,
              )}. ${
                deleteTarget.type === 'transfer'
                  ? 'Both wallet balances will be restored.'
                  : 'The wallet balance will be restored.'
              }`
            : undefined
        }
        confirmLabel="Delete transaction"
      />
    </motion.div>
  );
}
