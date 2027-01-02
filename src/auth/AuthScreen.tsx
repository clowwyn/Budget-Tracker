import {
  ArrowRight,
  Bell,
  CheckCircle2,
  Download,
  Mail,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import bloomMark from '@/assets/bloom-mark.png';
import { useAuth } from '@/auth/AuthProvider';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

type Mode = 'signin' | 'signup' | 'reset';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function GoogleGlyph() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="size-[18px] flex-none">
      <path
        fill="#FFC107"
        d="M43.611 20.083H42V20H24v8h11.303C33.654 32.657 29.223 36 24 36c-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"
      />
      <path
        fill="#FF3D00"
        d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0124 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 01-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"
      />
    </svg>
  );
}

export function AuthScreen({ onOpenDownload }: { onOpenDownload?: () => void }) {
  const {
    configured,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
  } = useAuth();
  const { toast } = useToast();
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'google' | 'email' | null>(null);
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setAwaitingConfirmation(false);
    setResetSent(false);
    if (next !== 'signin') setPassword('');
  };

  const handleGoogle = async () => {
    setError(null);
    setBusy('google');
    const result = await signInWithGoogle();
    if (result.error) {
      setError(result.error);
      setBusy(null);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (mode === 'reset') {
      setBusy('email');
      try {
        const result = await sendPasswordReset(cleanEmail);
        if (result.error) {
          setError(result.error);
          return;
        }
        setResetSent(true);
      } finally {
        setBusy(null);
      }
      return;
    }
    if (password.length < 8) {
      setError('Use a password with at least 8 characters.');
      return;
    }
    setBusy('email');
    try {
      if (mode === 'signup') {
        const result = await signUpWithEmail(cleanEmail, password);
        if (result.error) {
          setError(result.error);
          return;
        }
        if (result.needsConfirmation) {
          setAwaitingConfirmation(true);
          toast({ title: 'Confirmation sent', description: 'Check your inbox.', tone: 'success' });
        }
      } else {
        const result = await signInWithEmail(cleanEmail, password);
        if (result.error) {
          setError(result.error);
        }
      }
    } finally {
      setBusy(null);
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
              Synced to your account
            </p>
            <h1 className="mt-2 text-[34px] font-semibold leading-[1.04] tracking-[-0.04em] text-foreground sm:text-[46px]">
              Money, in <span className="brand-text">full bloom.</span>
            </h1>
            <p className="mt-3 max-w-[420px] text-[13.5px] leading-[1.6] text-muted-foreground">
              Your wallets, bills and spending — safe in one place.
            </p>
          </div>

          <ul className="flex flex-wrap gap-2">
            {[
              { icon: Wallet, title: 'Wallets' },
              { icon: Bell, title: 'Bills' },
              { icon: ShieldCheck, title: 'Private' },
            ].map((feature, index) => {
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

        <Card className="w-full p-5 sm:p-7">
          {awaitingConfirmation ? (
            <div className="flex flex-col gap-4 py-2">
              <span className="grid size-11 place-items-center rounded-2xl border border-primary/25 bg-primary/12 text-primary-ink">
                <CheckCircle2 className="size-5" aria-hidden />
              </span>
              <div>
                <h2 className="text-[21px] font-semibold tracking-[-0.03em] text-foreground">
                  Check your email
                </h2>
                <p className="mt-1 text-xs leading-[1.55] text-muted-foreground">
                  We sent a confirmation link to{' '}
                  <span className="font-medium text-foreground">{email.trim()}</span>. Confirm it,
                  then Bloom opens automatically.
                </p>
              </div>
              <Button variant="secondary" onClick={() => switchMode('signin')}>
                Back to sign in
              </Button>
            </div>
          ) : resetSent ? (
            <div className="flex flex-col gap-4 py-2">
              <span className="grid size-11 place-items-center rounded-2xl border border-primary/25 bg-primary/12 text-primary-ink">
                <Mail className="size-5" aria-hidden />
              </span>
              <div>
                <h2 className="text-[21px] font-semibold tracking-[-0.03em] text-foreground">
                  Check your email
                </h2>
                <p className="mt-1 text-xs leading-[1.55] text-muted-foreground">
                  If an account exists for{' '}
                  <span className="font-medium text-foreground">{email.trim()}</span>, we sent a
                  password reset link.
                </p>
              </div>
              <Button variant="secondary" onClick={() => switchMode('signin')}>
                Back to sign in
              </Button>
            </div>
          ) : (
            <form className="flex flex-col gap-4" onSubmit={(event) => void handleSubmit(event)}>
              <div>
                <h2 className="text-[21px] font-semibold tracking-[-0.03em] text-foreground">
                  {mode === 'signin'
                    ? 'Welcome back'
                    : mode === 'signup'
                      ? 'Create your account'
                      : 'Reset password'}
                </h2>
                <p className="mt-1 text-xs leading-[1.55] text-muted-foreground">
                  {mode === 'signin'
                    ? 'Sign in to open your Bloom ledger.'
                    : mode === 'signup'
                      ? 'Use Google or email to get started.'
                      : 'We will email you a reset link.'}
                </p>
              </div>

              {!configured && (
                <Alert tone="error">
                  Cloud login is not configured. Missing Supabase environment variables.
                </Alert>
              )}

              {mode !== 'reset' && (
                <>
                  <Button
                    variant="secondary"
                    size="lg"
                    type="button"
                    className="w-full"
                    onClick={() => void handleGoogle()}
                    disabled={busy !== null || !configured}
                  >
                    <GoogleGlyph />
                    {busy === 'google' ? 'Opening Google…' : 'Continue with Google'}
                  </Button>
                  <div className="flex items-center gap-3">
                    <span className="h-px flex-1 bg-border" aria-hidden="true" />
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted-foreground">
                      or email
                    </span>
                    <span className="h-px flex-1 bg-border" aria-hidden="true" />
                  </div>
                </>
              )}

              <Field label="Email" htmlFor="auth-email">
                <Input
                  id="auth-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setError(null);
                  }}
                  disabled={busy !== null}
                  required
                />
              </Field>

              {mode !== 'reset' && (
                <Field label="Password" htmlFor="auth-password" hint={mode === 'signup' ? 'At least 8 characters.' : undefined}>
                  <Input
                    id="auth-password"
                    type="password"
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    placeholder="••••••••"
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      setError(null);
                    }}
                    disabled={busy !== null}
                    required
                  />
                </Field>
              )}

              {error && (
                <Alert tone="error" role="alert">
                  {error}
                </Alert>
              )}

              <Button size="lg" type="submit" disabled={busy !== null || !configured}>
                {busy === 'email'
                  ? 'Please wait…'
                  : mode === 'signin'
                    ? 'Sign in'
                    : mode === 'signup'
                      ? 'Create account'
                      : 'Send reset link'}
                {busy !== 'email' && <ArrowRight aria-hidden />}
              </Button>

              <div className="flex flex-col gap-2 text-center text-[11.5px] text-muted-foreground">
                {mode === 'signin' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => switchMode('signup')}
                      className="font-medium text-primary-ink underline-offset-4 hover:underline"
                    >
                      New to Bloom? Create an account
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('reset')}
                      className="underline-offset-4 hover:text-foreground hover:underline"
                    >
                      Forgot password?
                    </button>
                  </>
                ) : mode === 'signup' ? (
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="font-medium text-primary-ink underline-offset-4 hover:underline"
                  >
                    Already have an account? Sign in
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="font-medium text-primary-ink underline-offset-4 hover:underline"
                  >
                    Back to sign in
                  </button>
                )}
              </div>

              <p className="text-center text-[10.5px] leading-snug text-muted-foreground">
                Your data is stored securely in Supabase.
              </p>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
