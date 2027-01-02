import { ArrowDown } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useToast } from '@/components/ui/toast';
import { categoriesForType, defaultCategoryForType } from '@/data/categories';
import {
  currencyDecimals,
  currencySymbol,
  formatAmountInput,
  formatMoney,
  parseAmount,
} from '@/lib/format';
import { cn } from '@/lib/utils';
import { activeWallets } from '@/domain/selectors';
import type { TransactionType } from '@/domain/types';
import { useBudget } from '@/store/BudgetProvider';
import { CategoryTile, WalletTile } from '@/features/shared/parts';

interface TransactionDialogProps {
  open: boolean;
  onClose: () => void;
  initialType?: TransactionType;
  initialAccountId?: string | null;
  initialToAccountId?: string | null;
  initialCategory?: string;
}

function toLocalDateTimeInput(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const TYPE_OPTIONS = [
  { value: 'expense' as const, label: 'Expense' },
  { value: 'income' as const, label: 'Income' },
  { value: 'transfer' as const, label: 'Transfer' },
];

export function TransactionDialog({
  open,
  onClose,
  initialType,
  initialAccountId,
  initialToAccountId,
  initialCategory,
}: TransactionDialogProps) {
  const { data, addTransaction } = useBudget();
  const { toast } = useToast();
  const wallets = useMemo(() => activeWallets(data.wallets), [data.wallets]);
  const [saving, setSaving] = useState(false);

  const [type, setType] = useState<TransactionType>(initialType ?? 'expense');
  const [amountText, setAmountText] = useState('');
  const [accountId, setAccountId] = useState<string | null>(null);
  const [toAccountId, setToAccountId] = useState<string | null>(null);
  const [category, setCategory] = useState('Dining');
  const [merchant, setMerchant] = useState('');
  const [dateText, setDateText] = useState(() => toLocalDateTimeInput(new Date()));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const startType = initialType ?? 'expense';
    const preferredCurrency = data.settings.primaryCurrency;
    const preferred =
      wallets.find((wallet) => wallet.id === initialAccountId) ??
      wallets.find((wallet) => wallet.currency === preferredCurrency) ??
      wallets[0] ??
      null;
    const destination =
      wallets.find((wallet) => wallet.id === initialToAccountId && wallet.id !== preferred?.id) ??
      wallets.find((wallet) => wallet.id !== preferred?.id && wallet.currency === preferredCurrency) ??
      wallets.find((wallet) => wallet.id !== preferred?.id) ??
      null;
    setType(startType);
    setAmountText('');
    setCategory(initialCategory ?? defaultCategoryForType(startType));
    setMerchant('');
    setDateText(toLocalDateTimeInput(new Date()));
    setError(null);
    setAccountId(preferred?.id ?? null);
    setToAccountId(destination?.id ?? null);
  }, [open, initialType, initialAccountId, initialToAccountId, initialCategory, wallets, data.settings.primaryCurrency]);

  const source = useMemo(
    () => wallets.find((wallet) => wallet.id === accountId),
    [wallets, accountId],
  );
  const destination = useMemo(
    () => wallets.find((wallet) => wallet.id === toAccountId),
    [wallets, toAccountId],
  );
  const currency = source?.currency ?? data.settings.primaryCurrency;
  const categories = categoriesForType(type);

  const handleTypeChange = (next: TransactionType) => {
    setType(next);
    setCategory(defaultCategoryForType(next));
    setError(null);
    if (next === 'transfer' && (toAccountId == null || toAccountId === accountId)) {
      setToAccountId(wallets.find((wallet) => wallet.id !== accountId)?.id ?? null);
    }
  };

  const selectAccount = (id: string) => {
    setAccountId(id);
    setError(null);
    if (type === 'transfer' && toAccountId === id) {
      setToAccountId(wallets.find((wallet) => wallet.id !== id)?.id ?? null);
    }
  };

  const handleSave = async () => {
    if (saving) return;
    if (!accountId) {
      setError('Choose a wallet first.');
      return;
    }
    const amount = parseAmount(amountText);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter an amount greater than zero.');
      return;
    }
    if (type === 'transfer' && (!toAccountId || toAccountId === accountId)) {
      setError('Choose the wallet to transfer to.');
      return;
    }
    let iso: string | undefined;
    if (dateText) {
      const parsed = new Date(dateText);
      if (!Number.isNaN(parsed.getTime())) iso = parsed.toISOString();
    }
    setSaving(true);
    try {
      const result = await addTransaction({
        type,
        amount,
        accountId,
        toAccountId: type === 'transfer' ? toAccountId : null,
        category,
        merchant,
        date: iso,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      const detail =
        type === 'transfer' && destination && source
          ? `${formatMoney(amount, currency)} · ${source.name} → ${destination.name}`
          : `${type === 'income' ? '+' : '-'}${formatMoney(amount, currency)} · ${merchant.trim() || category}`;
      toast({ title: result.message ?? 'Transaction recorded.', description: detail, tone: 'success' });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const amountTone =
    type === 'income' ? 'text-success-ink' : type === 'transfer' ? 'text-violet' : 'text-primary-ink';

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="New transaction"
      description="Log spending, income or a transfer between your wallets."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={() => void handleSave()} disabled={saving || wallets.length === 0}>
            {saving
              ? 'Saving…'
              : type === 'expense'
                ? 'Save expense'
                : type === 'income'
                  ? 'Save income'
                  : 'Save transfer'}
          </Button>
        </>
      }
    >
      {wallets.length === 0 ? (
        <Alert tone="info">
          Add a wallet first, then come back to log your first transaction.
        </Alert>
      ) : (
        <div className="flex flex-col gap-5">
          <SegmentedControl
            aria-label="Transaction type"
            value={type}
            options={TYPE_OPTIONS}
            onChange={(value) => handleTypeChange(value as TransactionType)}
          />

          <div className="rounded-2xl border border-border bg-background/50 px-4 py-5 text-center dark:bg-black/20">
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
              {type === 'expense' ? 'Expense amount' : type === 'income' ? 'Income amount' : 'Transfer amount'}
            </p>
            <div className="mt-1.5 flex items-center justify-center gap-1">
              <span className={cn('font-mono text-2xl font-semibold leading-none', amountTone)}>
                {currencySymbol(currency)}
              </span>
              <input
                value={amountText}
                onChange={(event) =>
                  setAmountText(
                    formatAmountInput(event.target.value, false, currencyDecimals(currency)),
                  )
                }
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void handleSave();
                }}
                inputMode="decimal"
                placeholder={
                  currencyDecimals(currency) === 0
                    ? '0'
                    : `0.${'0'.repeat(currencyDecimals(currency))}`
                }
                aria-label="Amount"
                autoComplete="off"
                className="w-full max-w-[230px] bg-transparent text-center font-mono text-[34px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-foreground outline-none placeholder:text-muted-foreground/35"
              />
            </div>
            {source && (
              <p className="mt-2.5 text-[11px] text-muted-foreground">
                {type === 'transfer' ? 'Available in' : type === 'income' ? 'Adds to' : 'Available in'}{' '}
                <span className="font-medium text-foreground">{source.name}</span> ·{' '}
                <span className="font-mono tabular-nums">
                  {formatMoney(source.balance, source.currency)}
                </span>
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
              {type === 'transfer' ? 'From wallet' : 'Wallet'}
            </p>
            <div
              role="radiogroup"
              aria-label={type === 'transfer' ? 'From wallet' : 'Wallet'}
              className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
            >
              {wallets.map((wallet) => {
                const active = wallet.id === accountId;
                return (
                  <button
                    key={wallet.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => selectAccount(wallet.id)}
                    className={cn(
                      'flex min-w-[142px] flex-none items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors',
                      active
                        ? 'border-primary/45 bg-primary/10'
                        : 'border-border bg-background/40 hover:bg-foreground/[0.03]',
                    )}
                  >
                    <WalletTile wallet={wallet} size="sm" />
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-medium text-foreground">
                        {wallet.name}
                      </span>
                      <span className="block font-mono text-[10px] tabular-nums text-muted-foreground">
                        {formatMoney(wallet.balance, wallet.currency)}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {type === 'transfer' && (
            <>
              <div className="-my-1.5 flex items-center justify-center text-muted-foreground">
                <span className="grid size-7 place-items-center rounded-full border border-border bg-background/60">
                  <ArrowDown className="size-3.5" aria-hidden />
                </span>
              </div>
              <div className="flex flex-col gap-2">
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                  To wallet
                </p>
                <div
                  role="radiogroup"
                  aria-label="To wallet"
                  className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
                >
                  {wallets
                    .filter((wallet) => wallet.id !== accountId)
                    .map((wallet) => {
                      const active = wallet.id === toAccountId;
                      return (
                        <button
                          key={wallet.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => {
                            setToAccountId(wallet.id);
                            setError(null);
                          }}
                          className={cn(
                            'flex min-w-[142px] flex-none items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors',
                            active
                              ? 'border-violet/45 bg-violet/10'
                              : 'border-border bg-background/40 hover:bg-foreground/[0.03]',
                          )}
                        >
                          <WalletTile wallet={wallet} size="sm" />
                          <span className="min-w-0">
                            <span className="block truncate text-xs font-medium text-foreground">
                              {wallet.name}
                            </span>
                            <span className="block font-mono text-[10px] tabular-nums text-muted-foreground">
                              {formatMoney(wallet.balance, wallet.currency)}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                </div>
              </div>
            </>
          )}

          {type !== 'transfer' && (
            <div className="flex flex-col gap-2">
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                Category
              </p>
              <div
                role="radiogroup"
                aria-label="Category"
                className="grid grid-cols-4 gap-2 sm:grid-cols-5"
              >
                {categories.map((item) => {
                  const active = category === item.name;
                  return (
                    <button
                      key={item.name}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setCategory(item.name)}
                      className={cn(
                        'flex flex-col items-center gap-1.5 rounded-xl border px-1 py-2.5 transition-colors',
                        active
                          ? 'border-primary/45 bg-primary/10'
                          : 'border-border bg-background/40 hover:bg-foreground/[0.03]',
                      )}
                    >
                      <CategoryTile category={item.name} size="sm" />
                      <span className="text-[11px] font-medium leading-tight text-foreground">
                        {item.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_210px]">
            <Field label="Description / merchant" htmlFor="tx-merchant">
              <Input
                id="tx-merchant"
                value={merchant}
                onChange={(event) => setMerchant(event.target.value)}
                placeholder={
                  type === 'income'
                    ? 'e.g. Salary, freelance project'
                    : type === 'transfer'
                      ? 'e.g. Move to savings'
                      : 'e.g. L’Avenue Bistro'
                }
                maxLength={64}
                autoComplete="off"
              />
            </Field>
            <Field label="Date & time" htmlFor="tx-date">
              <Input
                id="tx-date"
                type="datetime-local"
                value={dateText}
                onChange={(event) => setDateText(event.target.value)}
              />
            </Field>
          </div>

          {error && (
            <Alert tone="error" role="alert">
              {error}
            </Alert>
          )}
        </div>
      )}
    </Dialog>
  );
}
