import { useEffect, useMemo, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/toast';
import { REMINDER_CATEGORIES, REMINDER_ICON_KEYS } from '@/data/categories';
import { reminderIcon } from '@/data/wallets';
import { addDays, isValidDateKey, toDateKey, todayKey } from '@/lib/date';
import {
  currencyDecimals,
  currencySymbol,
  formatAmountInput,
  formatMoney,
  parseAmount,
} from '@/lib/format';
import { cn } from '@/lib/utils';
import { useBudget } from '@/store/BudgetProvider';
import type { ReminderCategory } from '@/domain/types';
import { activeWallets } from '@/domain/selectors';
import { WalletTile } from '@/features/shared/parts';

interface ReminderDialogProps {
  open: boolean;
  onClose: () => void;
  /** Optional due date prefill (YYYY-MM-DD) when adding from the calendar. */
  initialDate?: string | null;
}

export function ReminderDialog({ open, onClose, initialDate }: ReminderDialogProps) {
  const { data, addReminder } = useBudget();
  const { toast } = useToast();
  const wallets = useMemo(() => activeWallets(data.wallets), [data.wallets]);

  const [name, setName] = useState('');
  const [amountText, setAmountText] = useState('');
  const [dueDate, setDueDate] = useState(() => toDateKey(addDays(new Date(), 3)));
  const [category, setCategory] = useState<ReminderCategory>('subscription');
  const [accountId, setAccountId] = useState<string | null>(null);
  const [autoRenew, setAutoRenew] = useState(false);
  const [icon, setIcon] = useState('movie');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const today = todayKey();
    const fallback = toDateKey(addDays(new Date(), 3));
    setDueDate(initialDate && isValidDateKey(initialDate) && initialDate >= today ? initialDate : fallback);
    setName('');
    setAmountText('');
    setCategory('subscription');
    setAutoRenew(false);
    setIcon('movie');
    setError(null);
    const preferred =
      wallets.find((wallet) => wallet.currency === data.settings.primaryCurrency) ?? wallets[0];
    setAccountId(preferred?.id ?? null);
  }, [open, initialDate, wallets, data.settings.primaryCurrency]);

  const selectedWallet = wallets.find((wallet) => wallet.id === accountId);
  const currency = selectedWallet?.currency ?? data.settings.primaryCurrency;
  const today = todayKey();

  const handleSave = async () => {
    if (saving) return;
    if (!accountId) {
      setError('Choose the wallet this bill is paid from.');
      return;
    }
    const amount = parseAmount(amountText);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter an amount greater than zero.');
      return;
    }
    if (!name.trim()) {
      setError('Give this bill a name.');
      return;
    }
    setSaving(true);
    try {
      const result = await addReminder({
        name,
        amount,
        dueDate,
        category,
        accountId,
        autoRenew,
        icon,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      toast({
        title: result.message ?? 'Reminder added.',
        description: `${formatMoney(amount, currency)} · due ${dueDate}`,
        tone: 'success',
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="New bill reminder"
      description="We will flag it on the dashboard when it is due soon."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={() => void handleSave()} disabled={saving || wallets.length === 0}>
            {saving ? 'Adding…' : 'Add reminder'}
          </Button>
        </>
      }
    >
      {wallets.length === 0 ? (
        <Alert tone="info">Add a wallet first so the bill knows where it gets paid from.</Alert>
      ) : (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_170px]">
            <Field label="Bill name" htmlFor="reminder-name">
              <Input
                id="reminder-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Netflix Premium"
                maxLength={48}
                autoComplete="off"
              />
            </Field>
            <Field label="Due date" htmlFor="reminder-date">
              <Input
                id="reminder-date"
                type="date"
                value={dueDate}
                min={today}
                onChange={(event) => setDueDate(event.target.value)}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <Field label="Amount" htmlFor="reminder-amount">
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-muted-foreground">
                  {currencySymbol(currency)}
                </span>
                <Input
                  id="reminder-amount"
                  value={amountText}
                  onChange={(event) =>
                    setAmountText(
                      formatAmountInput(event.target.value, false, currencyDecimals(currency)),
                    )
                  }
                  placeholder={
                    currencyDecimals(currency) === 0
                      ? '0'
                      : `0.${'0'.repeat(currencyDecimals(currency))}`
                  }
                  inputMode="decimal"
                  className="pl-8 font-mono tabular-nums"
                  autoComplete="off"
                />
              </div>
            </Field>
            <Field label="Category">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Category">
                {REMINDER_CATEGORIES.map((option) => {
                  const active = category === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setCategory(option.value)}
                      className={cn(
                        'inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors',
                        active
                          ? 'border-primary/40 bg-primary/14 text-primary-ink'
                          : 'border-border bg-background/40 text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground',
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className="size-1.5 rounded-full"
                        style={{ backgroundColor: option.color }}
                      />
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </Field>
          </div>

          <div className="flex flex-col gap-2">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
              Paid from
            </p>
            <div
              role="radiogroup"
              aria-label="Paid from wallet"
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
                    onClick={() => setAccountId(wallet.id)}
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

          <div className="flex flex-col gap-2">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
              Icon
            </p>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Reminder icon">
              {REMINDER_ICON_KEYS.map((key) => {
                const Icon = reminderIcon(key);
                const active = icon === key;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-label={key}
                    aria-pressed={active}
                    title={key}
                    onClick={() => setIcon(key)}
                    className={cn(
                      'grid size-9 place-items-center rounded-xl border transition-colors',
                      active
                        ? 'border-primary/45 bg-primary/14 text-primary-ink'
                        : 'border-border bg-background/40 text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground',
                    )}
                  >
                    <Icon className="size-4" aria-hidden />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-background/45 px-3.5 py-3 dark:bg-black/20">
            <div>
              <p className="text-[13px] font-medium text-foreground">Auto-renew monthly</p>
              <p className="mt-0.5 text-[11.5px] leading-snug text-muted-foreground">
                Marking it paid schedules the next month automatically.
              </p>
            </div>
            <Switch
              checked={autoRenew}
              onCheckedChange={setAutoRenew}
              aria-label="Auto-renew monthly"
            />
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
