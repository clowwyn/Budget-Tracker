import { Delete } from 'lucide-react';
import { motion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import bloomMark from '@/assets/bloom-mark.png';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useBudget } from '@/store/BudgetProvider';

interface LockScreenProps {
  onUnlocked: () => void;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

/** PIN lock shown on every launch when a PIN is set. */
export function LockScreen({ onUnlocked }: LockScreenProps) {
  const { data, verifyPin, resetAll } = useBudget();
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);
  const [resetOpen, setResetOpen] = useState(false);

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
    <div className="app-bg relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-5 py-8">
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
          Enter your 4-digit PIN to open Bloom.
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
          <p className="text-center text-[10.5px] leading-snug text-muted-foreground">
            Use the keypad or your keyboard. Your PIN never leaves this device.
          </p>
        </Card>

        <button
          type="button"
          onClick={() => setResetOpen(true)}
          className="mt-5 text-[11.5px] font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
        >
          Forgot PIN? Reset the app
        </button>
      </motion.div>

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={() => void resetAll()}
        title="Reset Bloom and erase data?"
        description="Resetting removes every wallet, transaction, reminder and your PIN from this browser so you can start over. This cannot be undone."
        confirmLabel="Erase everything"
      />
    </div>
  );
}
