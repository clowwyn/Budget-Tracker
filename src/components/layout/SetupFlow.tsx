import { Bell, Download, ShieldCheck, Wallet } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import bloomMark from '@/assets/bloom-mark.png';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, Input } from '@/components/ui/input';
import { CurrencyPicker } from '@/components/ui/currency-picker';
import { Switch } from '@/components/ui/switch';
import type { CurrencyCode, ThemePreference } from '@/domain/types';
import { isValidPin } from '@/lib/pin';
import { cn } from '@/lib/utils';
import { useAuth } from '@/auth/AuthProvider';
import { useBudget } from '@/store/BudgetProvider';
import { useTheme } from '@/theme/ThemeProvider';

const FEATURES = [
  { icon: Wallet, title: 'Wallets' },
  { icon: Bell, title: 'Bills' },
  { icon: ShieldCheck, title: 'Private' },
];

const THEME_CHOICES: Array<{ value: ThemePreference; label: string; preview: string }> = [
  { value: 'light', label: 'Bloom Rose', preview: 'linear-gradient(135deg, #fdf8fb, #f7e7ee)' },
  { value: 'dark', label: 'Midnight', preview: 'linear-gradient(135deg, #121214, #1d1a1f)' },
  { value: 'system', label: 'System', preview: 'linear-gradient(120deg, #fdf8fb 50%, #141416 50%)' },
];

interface SetupFlowProps {
  onComplete: () => void;
  onOpenDownload?: () => void;
}

/** First-run welcome: profile → look & optional PIN lock. */
export function SetupFlow({ onComplete, onOpenDownload }: SetupFlowProps) {
  const { setupProfile, setPin: savePin, data } = useBudget();
  const { suggestedName } = useAuth();
  const { theme, setTheme } = useTheme();

  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState(
    () => data.settings.userName.trim() || suggestedName || '',
  );
  const [currency, setCurrency] = useState<CurrencyCode>(data.settings.primaryCurrency);
  const [pinEnabled, setPinEnabled] = useState(false);
  const [pin, setPin] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const goNext = () => {
    if (!name.trim()) {
      setError('Tell us your name so the dashboard can greet you.');
      return;
    }
    setError(null);
    setStep(2);
  };

  const finish = async () => {
    if (!name.trim()) {
      setError('Tell us your name so the dashboard can greet you.');
      setStep(1);
      return;
    }
    if (pinEnabled) {
      if (!isValidPin(pin)) {
        setError('Your PIN must be exactly 4 digits.');
        return;
      }
      if (pin !== pinConfirm) {
        setError('The two PINs do not match.');
        return;
      }
    }
    setBusy(true);
    setError(null);
    try {
      if (pinEnabled) {
        const pinOk = await savePin(pin);
        if (!pinOk) {
          setError('Could not save your PIN. Try again.');
          return;
        }
      }
      await setupProfile({
        userName: name.trim(),
        primaryCurrency: currency,
        theme,
        onboarded: true,
        notificationsEnabled: data.settings.notificationsEnabled,
      });
      onComplete();
    } catch (finishError) {
      setError(
        finishError instanceof Error ? finishError.message : 'Could not save your profile. Try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="app-bg relative min-h-dvh overflow-hidden"
      style={{ paddingTop: 'var(--safe-top)', paddingBottom: 'var(--safe-bottom)' }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 -top-40 size-[520px] rounded-full bg-primary/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-48 -left-24 size-[460px] rounded-full bg-violet/10 blur-3xl"
      />

      <div
        className="relative mx-auto grid min-h-dvh w-full max-w-[1120px] items-center gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[minmax(0,1fr)_440px] lg:gap-14 lg:py-12"
        style={{ minHeight: 'calc(100dvh - var(--safe-top) - var(--safe-bottom))' }}
      >
        {/* Brand / onboarding story ----------------------------------------- */}
        <div className="flex flex-col gap-6">
          <div className="flex items-center justify-between gap-3 lg:justify-start">
            <div className="flex items-center gap-2.5">
              <img
                src={bloomMark}
                alt="Bloom Budget"
                draggable={false}
                className="size-11 rounded-2xl shadow-[0_14px_28px_-18px_rgb(0_0_0/0.45)]"
              />
              <div>
                <p className="text-[17px] font-semibold leading-none tracking-[-0.025em] text-foreground">
                  Bloom Budget
                </p>
                <p className="mt-1 font-mono text-[9px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
                  Personal finance
                </p>
              </div>
            </div>
            {onOpenDownload && (
              <Button variant="secondary" size="sm" onClick={onOpenDownload} className="flex-none">
                <Download aria-hidden />
                Download app
              </Button>
            )}
          </div>

          <div>
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-primary-ink">
              Synced · Private by default
            </p>
            <h1 className="mt-2 text-[34px] font-semibold leading-[1.04] tracking-[-0.04em] text-foreground sm:text-[46px]">
              Money, in <span className="brand-text">full bloom.</span>
            </h1>
            <p className="mt-3 max-w-[420px] text-[13.5px] leading-[1.6] text-muted-foreground">
              A calm, private budget tracker for your wallets and bills.
            </p>
          </div>

          <ul className="flex flex-wrap gap-2">
            {FEATURES.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <motion.li
                  key={feature.title}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 * index, type: 'spring', stiffness: 320, damping: 32 }}
                  className="inline-flex items-center gap-2 rounded-xl border border-border/80 bg-card/55 px-3 py-2 text-xs font-medium text-secondary-foreground"
                >
                  <Icon className="size-3.5 text-primary-ink" aria-hidden />
                  {feature.title}
                </motion.li>
              );
            })}
          </ul>
        </div>

        {/* Setup card -------------------------------------------------------- */}
        <Card className="w-full p-5 sm:p-7">
          <div className="flex items-center justify-between gap-3">
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-primary-ink">
              Step {step} of 2
            </p>
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className={cn('h-1.5 w-6 rounded-full', step >= 1 ? 'bg-primary' : 'bg-foreground/15')} />
              <span className={cn('h-1.5 w-6 rounded-full', step >= 2 ? 'bg-primary' : 'bg-foreground/15')} />
            </div>
          </div>

          {step === 1 ? (
            <div className="mt-4 flex flex-col gap-5">
              <div>
                <h2 className="text-[21px] font-semibold tracking-[-0.03em] text-foreground">
                  Let&apos;s get started
                </h2>
                <p className="mt-1 text-xs leading-[1.55] text-muted-foreground">
                  Two quick steps and you are in.
                </p>
              </div>

              <Field label="What should we call you?" htmlFor="setup-name">
                <Input
                  id="setup-name"
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value);
                    setError(null);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') goNext();
                  }}
                  placeholder="e.g. Alex Rivera"
                  maxLength={40}
                  autoComplete="name"
                  autoFocus
                />
              </Field>

              <div className="flex flex-col gap-2">
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                  Primary currency
                </p>
                <CurrencyPicker
                  ariaLabel="Primary currency"
                  value={currency}
                  onChange={setCurrency}
                />
                <p className="text-[11px] leading-snug text-muted-foreground">
                  Used for totals — each wallet can keep its own currency.
                </p>
              </div>

              {error && (
                <Alert tone="error" role="alert">
                  {error}
                </Alert>
              )}

              <Button size="lg" onClick={goNext}>
                Continue
              </Button>
              <p className="text-center text-[11px] leading-snug text-muted-foreground">
                Synced securely to your Bloom account.
              </p>
            </div>
          ) : (
            <div className="mt-4 flex flex-col gap-5">
              <div>
                <h2 className="text-[21px] font-semibold tracking-[-0.03em] text-foreground">
                  Make it yours
                </h2>
                <p className="mt-1 text-xs leading-[1.55] text-muted-foreground">
                  Pick a look and, optionally, add a PIN.
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                  Theme
                </p>
                <div className="grid grid-cols-3 gap-2" role="group" aria-label="Theme">
                  {THEME_CHOICES.map((choice) => {
                    const active = theme === choice.value;
                    return (
                      <button
                        key={choice.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setTheme(choice.value)}
                        className={cn(
                          'flex flex-col gap-2 rounded-2xl border p-2 text-left transition-colors',
                          active
                            ? 'border-primary/50 bg-primary/8'
                            : 'border-border bg-background/40 hover:bg-foreground/[0.03]',
                        )}
                      >
                        <span
                          className="relative block h-12 overflow-hidden rounded-xl border border-black/10 dark:border-white/10"
                          style={{ background: choice.preview }}
                          aria-hidden="true"
                        >
                          <span className="absolute left-1.5 top-1.5 h-1.5 w-7 rounded-full bg-primary" />
                          <span className="absolute left-1.5 top-4 h-1 w-10 rounded-full bg-foreground/25" />
                          <span className="absolute bottom-1.5 right-1.5 size-3 rounded-full bg-primary/60" />
                        </span>
                        <span className="px-0.5 text-[11px] font-medium text-foreground">
                          {choice.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-border bg-background/45 p-3.5 dark:bg-black/20">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[13px] font-medium text-foreground">Protect with a PIN</p>
                    <p className="mt-0.5 text-[11.5px] leading-snug text-muted-foreground">
                      Optional 4-digit lock on this device.
                    </p>
                  </div>
                  <Switch
                    checked={pinEnabled}
                    onCheckedChange={(checked) => {
                      setPinEnabled(checked);
                      setError(null);
                    }}
                    aria-label="Protect with a PIN"
                  />
                </div>

                {pinEnabled && (
                  <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                    <Field label="PIN" htmlFor="setup-pin">
                      <Input
                        id="setup-pin"
                        type="password"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={4}
                        value={pin}
                        onChange={(event) => {
                          setPin(event.target.value.replace(/\D/g, '').slice(0, 4));
                          setError(null);
                        }}
                        placeholder="••••"
                        className="text-center font-mono text-[18px] tracking-[0.45em]"
                      />
                    </Field>
                    <Field label="Confirm PIN" htmlFor="setup-pin-confirm">
                      <Input
                        id="setup-pin-confirm"
                        type="password"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={4}
                        value={pinConfirm}
                        onChange={(event) => {
                          setPinConfirm(event.target.value.replace(/\D/g, '').slice(0, 4));
                          setError(null);
                        }}
                        placeholder="••••"
                        className="text-center font-mono text-[18px] tracking-[0.45em]"
                      />
                    </Field>
                  </div>
                )}
              </div>

              {error && (
                <Alert tone="error" role="alert">
                  {error}
                </Alert>
              )}

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <Button
                  variant="secondary"
                  size="lg"
                  className="w-full sm:w-auto sm:flex-none sm:px-5"
                  onClick={() => {
                    setError(null);
                    setStep(1);
                  }}
                >
                  Back
                </Button>
                <Button
                  size="lg"
                  className="w-full sm:flex-1"
                  onClick={() => void finish()}
                  disabled={busy}
                >
                  Open Bloom
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
