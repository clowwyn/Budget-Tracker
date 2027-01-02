import { Delete, Fingerprint } from 'lucide-react';
import { motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import bloomMark from '@/assets/bloom-mark.png';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { disableBiometrics, getBiometricSupport, isBiometricEnabled, verifyBiometrics } from '@/lib/biometrics';
import { cn } from '@/lib/utils';
import { useAuth } from '@/auth/AuthProvider';
import { useBudget } from '@/store/BudgetProvider';

interface LockScreenProps {
  onUnlocked: () => void;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

/** PIN lock shown on every launch when a PIN is set. */
export function LockScreen({ onUnlocked }: LockScreenProps) {
  const { data, verifyPin, clearPin } = useBudget();
  const { signOut } = useAuth();
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);
  const [resetOpen, setResetOpen] = useState(false);
  const [bioEnabled, setBioEnabled] = useState(false);
  const [bioLabel, setBioLabel] = useState('biometrics');
  const [bioBusy, setBioBusy] = useState(false);
  const [bioMessage, setBioMessage] = useState<string | null>(null);
  const bioProcessing = useRef(false);
  const bioPrompted = useRef(false);

  const submit = useCallback(
    async (candidate: string) => {
      setBusy(true);
      const ok = await verifyPin(candidate);
      if (ok) {
        setError(false);
        onUnlocked();
        return;
      }
      setBusy(false);
      setError(true);
      setShake((value) => value + 1);
      window.setTimeout(() => {
        setPin('');
        setError(false);
      }, 480);
    },
    [verifyPin, onUnlocked],
  );

  const append = useCallback(
    (digit: string) => {
      if (busy) return;
      setPin((current) => {
        if (current.length >= 4) return current;
        const next = current + digit;
        if (next.length === 4) void submit(next);
        return next;
      });
    },
    [busy, submit],
  );

  const backspace = useCallback(() => {
    if (busy) return;
    setPin((current) => current.slice(0, -1));
  }, [busy]);

  const runBiometric = useCallback(async () => {
    if (bioProcessing.current) return;
    bioProcessing.current = true;
    setBioBusy(true);
    setBioMessage(null);
    const result = await verifyBiometrics();
    if (result.ok) {
      onUnlocked();
      return;
    }
    bioProcessing.current = false;
    setBioBusy(false);
    if (!result.cancelled) {
      setBioMessage('Biometric check did not complete. Use your PIN.');
    }
  }, [onUnlocked]);

  /* Offer biometric unlock on mount; Android prompts automatically, web waits for a tap. */
  useEffect(() => {
    let cancelled = false;
    if (!isBiometricEnabled()) return;
    void (async () => {
      const support = await getBiometricSupport();
      if (cancelled || !support.supported) return;
      setBioEnabled(true);
      setBioLabel(support.label);
      if (support.native && !bioPrompted.current) {
        bioPrompted.current = true;
        window.setTimeout(() => {
          if (!cancelled) void runBiometric();
        }, 420);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [runBiometric]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (/^[0-9]$/.test(event.key)) {
        append(event.key);
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        backspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [append, backspace]);

  const name = data.settings.userName.trim().split(/\s+/)[0] || 'there';

  return (
    <div
      className="app-bg relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-5 py-8"
      style={{
        paddingTop: 'calc(2rem + var(--safe-top))',
        paddingBottom: 'calc(2rem + var(--safe-bottom))',
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 size-[460px] -translate-x-1/2 rounded-full bg-primary/12 blur-3xl"
      />
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        className="relative flex w-full max-w-[360px] flex-col items-center"
      >
        <img
          src={bloomMark}
          alt=""
          draggable={false}
          className="size-16 rounded-[20px] shadow-[0_20px_40px_-22px_rgb(0_0_0/0.6)]"
        />
        <h1 className="mt-4 text-[22px] font-semibold tracking-[-0.03em] text-foreground">
          Welcome back, {name}
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          {bioEnabled
            ? `Use ${bioLabel} or enter your 4-digit PIN.`
            : 'Enter your 4-digit PIN to open Bloom.'}
        </p>

        <Card className="mt-6 w-full items-center gap-5 px-6 pb-6 pt-7">
          <motion.div
            key={shake}
            animate={error ? { x: [0, -10, 10, -8, 8, -4, 0] } : { x: 0 }}
            transition={{ duration: 0.4 }}
            className="flex items-center justify-center gap-3"
            role="status"
            aria-label={`${pin.length} of 4 digits entered${error ? ', incorrect PIN' : ''}`}
          >
            {[0, 1, 2, 3].map((index) => {
              const filled = index < pin.length;
              return (
                <span
                  key={index}
                  className={
                    'size-3.5 rounded-full border transition-all duration-150 ' +
                    (error
                      ? 'border-destructive bg-destructive/70'
                      : filled
                        ? 'scale-110 border-primary bg-primary'
                        : 'border-foreground/25 bg-transparent')
                  }
                />
              );
            })}
          </motion.div>

          {bioEnabled && (
            <button
              type="button"
              onClick={() => void runBiometric()}
              disabled={busy || bioBusy}
              className="inline-flex h-10 w-full max-w-[248px] items-center justify-center gap-2 rounded-xl border border-primary/30 bg-primary/10 text-[12.5px] font-medium text-foreground transition-[background-color,transform] duration-100 hover:bg-primary/15 active:scale-[0.98] disabled:opacity-60"
            >
              <Fingerprint
                className={cn('size-4 flex-none text-primary-ink', bioBusy && 'animate-pulse')}
                aria-hidden
              />
              {bioBusy ? 'Waiting for biometrics…' : `Unlock with ${bioLabel}`}
            </button>
          )}

          <div className="grid w-full max-w-[248px] grid-cols-3 justify-items-center gap-2.5">
            {KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => append(key)}
                disabled={busy}
                className="size-[68px] rounded-2xl border border-border bg-background/55 font-mono text-[22px] font-medium tabular-nums text-foreground transition-[background-color,transform] duration-100 hover:bg-foreground/[0.05] active:scale-95 disabled:opacity-50 dark:bg-white/[0.03]"
              >
                {key}
              </button>
            ))}
            <span aria-hidden="true" />
            <button
              type="button"
              onClick={() => append('0')}
              disabled={busy}
              className="size-[68px] rounded-2xl border border-border bg-background/55 font-mono text-[22px] font-medium tabular-nums text-foreground transition-[background-color,transform] duration-100 hover:bg-foreground/[0.05] active:scale-95 disabled:opacity-50 dark:bg-white/[0.03]"
            >
              0
            </button>
            <button
              type="button"
              onClick={backspace}
              disabled={busy || pin.length === 0}
              aria-label="Delete last digit"
              className="grid size-[68px] place-items-center rounded-2xl border border-transparent text-muted-foreground transition-colors hover:bg-foreground/[0.05] hover:text-foreground disabled:opacity-35"
            >
              <Delete className="size-5" aria-hidden />
            </button>
          </div>

          {error && (
            <p className="text-xs font-medium text-destructive-ink" role="alert">
              That PIN is not correct. Try again.
            </p>
          )}
          {bioMessage && (
            <p className="text-center text-xs font-medium text-destructive-ink" role="alert">
              {bioMessage}
            </p>
          )}
          <p className="text-center text-[10.5px] leading-snug text-muted-foreground">
            Your PIN stays on this device.
          </p>
        </Card>

        <button
          type="button"
          onClick={() => setResetOpen(true)}
          className="mt-5 text-[11.5px] font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
        >
          Forgot PIN? Sign out on this device
        </button>
      </motion.div>

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={() => {
          disableBiometrics();
          clearPin();
          void signOut();
        }}
        title="Sign out and reset PIN?"
        description="This clears your PIN on this device and signs you out. Your cloud data stays safe."
        confirmLabel="Sign out"
      />
    </div>
  );
}
