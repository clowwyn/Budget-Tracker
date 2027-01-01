import { Check, CreditCard, HandCoins, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useToast } from '@/components/ui/toast';
import {
  WALLET_GRADIENTS,
  WALLET_TYPES,
  gradientToCss,
  institutionParentOf,
  walletCardArt,
  walletGradient,
} from '@/data/wallets';
import type { CurrencyCode, Wallet, WalletType } from '@/domain/types';
import { SUPPORTED_CURRENCIES, currencySymbol, formatAmountInput, parseAmount } from '@/lib/format';
import { cn } from '@/lib/utils';
import { DEFAULT_WALLET_COLOR } from '@/data/wallets';
import { useBudget } from '@/store/BudgetProvider';
import { InstitutionPicker } from './InstitutionPicker';
import { WalletCard } from './WalletCard';

interface WalletDialogProps {
  open: boolean;
  onClose: () => void;
  /** Pass a wallet to edit it; omit/null to add a new one. */
  wallet?: Wallet | null;
}

export function WalletDialog({ open, onClose, wallet }: WalletDialogProps) {
  const { data, addWallet, updateWallet, deleteWallet } = useBudget();
  const { toast } = useToast();

  const [institution, setInstitution] = useState<string>('BDO');
  const [name, setName] = useState('');
  const [type, setType] = useState<WalletType>('bank');
  const [balanceText, setBalanceText] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('PHP');
  const [gradientName, setGradientName] = useState<string>(WALLET_GRADIENTS[0]!.name);
  const [customColors, setCustomColors] = useState<string[] | null>(null);
  const [lastFour, setLastFour] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setConfirmDelete(false);
    if (wallet) {
      setInstitution(wallet.type === 'cash' ? 'Cash' : wallet.institution || 'Other');
      setName(wallet.name);
      setType(wallet.type);
      setBalanceText(formatAmountInput(String(wallet.balance), true));
      setCurrency((wallet.currency as CurrencyCode) ?? 'PHP');
      const colors = walletGradient(wallet);
      const key = colors.join('|');
      const preset = WALLET_GRADIENTS.find((item) => item.colors.join('|') === key);
      if (preset) {
        setGradientName(preset.name);
        setCustomColors(null);
      } else {
        setGradientName('Custom');
        setCustomColors(colors);
      }
      setLastFour(wallet.lastFour ?? '');
    } else {
      setInstitution('BDO');
      setName('');
      setType('bank');
      setBalanceText('');
      setCurrency(data.settings.primaryCurrency);
      setGradientName(WALLET_GRADIENTS[0]!.name);
      setCustomColors(null);
      setLastFour('');
    }
  }, [open, wallet, data.settings.primaryCurrency]);

  const activeColors = useMemo(() => {
    if (customColors) return customColors;
    return WALLET_GRADIENTS.find((item) => item.name === gradientName)?.colors ?? WALLET_GRADIENTS[0]!.colors;
  }, [customColors, gradientName]);

  const providerArt = walletCardArt(type === 'cash' ? 'Cash' : institution);

  const handleInstitutionChange = (next: string) => {
    setInstitution(next);
    const parent = institutionParentOf(next);
    if (parent === 'ewallet' || next === 'PayPal' || next === 'Wise') {
      if (type === 'bank' || type === 'debit' || type === 'credit') setType('wallet');
    } else if (parent === 'bank' && type === 'wallet') {
      setType('bank');
    }
  };

  const handleTypeChange = (next: WalletType) => {
    setType(next);
    if (next === 'cash') {
      setInstitution('Cash');
    } else if (institution === 'Cash') {
      setInstitution(next === 'wallet' ? 'GCash' : 'BDO');
    }
  };

  const parsedBalance = parseAmount(balanceText === '' ? '0' : balanceText);
  const previewWallet: Wallet = {
    id: wallet?.id ?? 0,
    name: name.trim() || 'Wallet name',
    balance: Number.isFinite(parsedBalance) ? parsedBalance : 0,
    type,
    institution: institution === 'Other' ? undefined : institution,
    color: activeColors[0] ?? DEFAULT_WALLET_COLOR,
    gradient: activeColors,
    lastFour: /^\d{4}$/.test(lastFour) ? lastFour : wallet?.lastFour,
    currency,
  };

  const hasCardNumber = type === 'bank' || type === 'debit' || type === 'credit';
  const showLastFour = hasCardNumber;

  const handleSave = () => {
    setError(null);
    const balance = parseAmount(balanceText === '' ? '0' : balanceText);
    if (!name.trim()) {
      setError('Give this wallet a name.');
      return;
    }
    if (!Number.isFinite(balance)) {
      setError('Enter a valid balance.');
      return;
    }
    const input = {
      name,
      balance,
      type,
      institution,
      color: activeColors[0] ?? DEFAULT_WALLET_COLOR,
      gradient: activeColors,
      currency,
      lastFour: /^\d{4}$/.test(lastFour) ? lastFour : undefined,
    };
    const result = wallet ? updateWallet(wallet.id, input) : addWallet(input);
    if (result.error) {
      setError(result.error);
      return;
    }
    toast({
      title: result.message ?? (wallet ? 'Wallet updated.' : 'Wallet added.'),
      tone: 'success',
    });
    onClose();
  };

  const handleDelete = () => {
    if (!wallet) return;
    const result = deleteWallet(wallet.id);
    setConfirmDelete(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    toast({ title: 'Wallet deleted', description: result.message, tone: 'default' });
    onClose();
  };

  return (
    <>
      <Dialog
        open={open}
        onClose={() => {
          if (!confirmDelete) onClose();
        }}
        title={wallet ? 'Edit wallet' : 'Add a wallet'}
        description={
          wallet
            ? 'Update the nickname, balance, card style or currency.'
            : 'Bank accounts, e-wallets, cards and cash — one card each.'
        }
        size="lg"
        footer={
          <>
            {wallet && (
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive-ink hover:bg-destructive/10 hover:text-destructive-ink sm:mr-auto"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 aria-hidden />
                Delete wallet
              </Button>
            )}
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={handleSave}>{wallet ? 'Save changes' : 'Add wallet'}</Button>
          </>
        }
      >
        <div className="flex flex-col gap-5">
          <div className="rounded-2xl border border-border bg-background/45 p-3.5 dark:bg-black/20">
            <p className="mb-2.5 text-center font-mono text-[9.5px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
              Live card preview
            </p>
            <div className="mx-auto w-full max-w-[340px]">
              <WalletCard wallet={previewWallet} preview />
            </div>
          </div>

          {type === 'cash' ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-border bg-background/40 px-3.5 py-3 text-[11.5px] leading-[1.55] text-muted-foreground dark:bg-black/20">
              <HandCoins className="mt-0.5 size-4 flex-none text-primary-ink" aria-hidden />
              <span>
                <span className="font-medium text-foreground">Cash wallet</span> — no institution
                needed. Cash wallets use their own built-in banknote card design.
              </span>
            </div>
          ) : (
            <InstitutionPicker value={institution} onChange={handleInstitutionChange} />
          )}

          <Field label="Wallet nickname" htmlFor="wallet-name">
            <Input
              id="wallet-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Everyday spending"
              autoComplete="off"
              maxLength={40}
            />
          </Field>

          <div className="flex flex-col gap-2">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
              Account type
            </p>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Account type">
              {WALLET_TYPES.map((option) => {
                const active = type === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    title={option.hint}
                    onClick={() => handleTypeChange(option.value)}
                    className={cn(
                      'h-8 rounded-lg border px-2.5 text-xs font-medium transition-colors',
                      active
                        ? 'border-primary/40 bg-primary/14 text-primary-ink'
                        : 'border-border bg-background/40 text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground',
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_200px]">
            <Field
              label={wallet ? 'Current balance' : 'Starting balance'}
              htmlFor="wallet-balance"
              hint={type === 'credit' ? 'Credit balances can be negative.' : undefined}
            >
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-muted-foreground">
                  {currencySymbol(currency)}
                </span>
                <Input
                  id="wallet-balance"
                  value={balanceText}
                  onChange={(event) => setBalanceText(formatAmountInput(event.target.value, true))}
                  placeholder="0.00"
                  inputMode="decimal"
                  className="pl-8 font-mono tabular-nums"
                  autoComplete="off"
                />
              </div>
            </Field>
            <Field label="Currency">
              <SegmentedControl
                aria-label="Currency"
                value={currency}
                options={SUPPORTED_CURRENCIES.map((code) => ({ value: code, label: code }))}
                onChange={(value) => setCurrency(value as CurrencyCode)}
              />
            </Field>
          </div>

          {showLastFour && (
            <Field label="Card last four (optional)" hint="Leave blank and we will pick four digits for you.">
              <Input
                value={lastFour}
                onChange={(event) => setLastFour(event.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder={wallet?.lastFour ?? '4821'}
                inputMode="numeric"
                maxLength={4}
                className="w-[140px] font-mono tabular-nums"
                autoComplete="off"
              />
            </Field>
          )}

          {providerArt ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-border bg-background/40 px-3.5 py-3 text-[11.5px] leading-[1.55] text-muted-foreground dark:bg-black/20">
              <CreditCard className="mt-0.5 size-4 flex-none text-primary-ink" aria-hidden />
              <span>
                <span className="font-medium text-foreground">
                  {type === 'cash' ? 'Cash card art' : `${institution} card art`}
                </span>{' '}
                {type === 'cash'
                  ? 'is matched automatically — no gradient needed.'
                  : 'is matched automatically — the brand colour, glass lighting and logo change per provider while the rest of the card stays identical. Pick Other to use a custom gradient.'}
              </span>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                  Card style
                </p>
                <span className="text-[11px] text-muted-foreground">{gradientName}</span>
              </div>
              <div className="grid grid-cols-6 gap-2" role="group" aria-label="Card gradient">
                {WALLET_GRADIENTS.map((option) => {
                  const active = option.name === gradientName && !customColors;
                  return (
                    <button
                      key={option.name}
                      type="button"
                      aria-label={option.name}
                      aria-pressed={active}
                      title={option.name}
                      onClick={() => {
                        setGradientName(option.name);
                        setCustomColors(null);
                      }}
                      className={cn(
                        'relative h-9 rounded-lg border border-black/10 transition-transform active:scale-95 dark:border-white/10',
                        active && 'ring-2 ring-primary ring-offset-2 ring-offset-card',
                      )}
                      style={{ backgroundImage: gradientToCss(option.colors) }}
                    >
                      {active && (
                        <span className="absolute inset-0 grid place-items-center text-white drop-shadow-[0_1px_2px_rgb(0_0_0/0.6)]">
                          <Check className="size-3.5" strokeWidth={3} aria-hidden />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {error && (
            <Alert tone="error" role="alert">
              {error}
            </Alert>
          )}
        </div>
      </Dialog>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
        title={wallet ? `Delete ${wallet.name}?` : 'Delete wallet?'}
        description="Transactions and reminders stay in your history, but this wallet disappears from your balances."
        confirmLabel="Delete wallet"
      />
    </>
  );
}
