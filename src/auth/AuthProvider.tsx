import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { appBaseUrl, isSupabaseConfigured, supabase } from '@/lib/supabase';

interface AuthResult {
  error?: string;
}

interface SignUpResult extends AuthResult {
  needsConfirmation?: boolean;
}

interface AuthContextValue {
  status: 'loading' | 'ready';
  session: Session | null;
  user: User | null;
  email: string;
  suggestedName: string;
  welcomeNotice: string | null;
  clearWelcomeNotice: () => void;
  configured: boolean;
  signInWithGoogle: () => Promise<AuthResult>;
  signInWithEmail: (email: string, password: string) => Promise<AuthResult>;
  signUpWithEmail: (email: string, password: string) => Promise<SignUpResult>;
  sendPasswordReset: (email: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const INTENT_KEY = 'bloom-auth-intent';

function readIntent(): string | null {
  try {
    return window.localStorage.getItem(INTENT_KEY);
  } catch {
    return null;
  }
}

function writeIntent(value: string) {
  try {
    window.localStorage.setItem(INTENT_KEY, value);
  } catch {
    // ignore storage restrictions
  }
}

function clearIntent() {
  try {
    window.localStorage.removeItem(INTENT_KEY);
  } catch {
    // ignore
  }
}

function hasAuthCallbackInUrl(): boolean {
  const search = window.location.search;
  const hash = window.location.hash;
  return (
    /[?&](code|token_hash)=/.test(search) ||
    /[?&]error=/.test(search) ||
    /[#&](access_token|refresh_token|error)=/.test(hash)
  );
}

/** Remove ?code=... / hash tokens after Supabase has consumed them. */
function cleanAuthUrl() {
  try {
    const url = new URL(window.location.href);
    const dirty =
      url.searchParams.has('code') ||
      url.searchParams.has('token_hash') ||
      url.searchParams.has('type') ||
      url.searchParams.has('error') ||
      url.searchParams.has('error_description') ||
      /code=|access_token|refresh_token|type=/.test(url.hash);
    if (!dirty) return;
    url.search = '';
    url.hash = '';
    window.history.replaceState({}, '', url.toString());
  } catch {
    // ignore
  }
}

function suggestedNameFromUser(user: User | null): string {
  if (!user) return '';
  const metadata = user.user_metadata as Record<string, unknown> | undefined;
  const candidates = [
    metadata?.display_name,
    metadata?.full_name,
    metadata?.name,
    user.email?.split('@')[0],
  ];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim().slice(0, 40);
    }
  }
  return '';
}

function friendlyAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) return 'Email or password is incorrect.';
  if (lower.includes('email not confirmed')) {
    return 'Confirm your email first. Check your inbox for the link.';
  }
  if (lower.includes('user already registered')) {
    return 'An account with this email already exists. Sign in instead.';
  }
  if (lower.includes('password should be')) {
    return 'Use a password with at least 8 characters.';
  }
  if (lower.includes('rate limit') || lower.includes('too many')) {
    return 'Too many attempts. Wait a minute, then try again.';
  }
  if (lower.includes('unable to validate email') || lower.includes('invalid email')) {
    return 'Enter a valid email address.';
  }
  if (lower.includes('provider is not enabled')) {
    return 'Google sign-in is not enabled for this project yet. Use email instead.';
  }
  return message;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<'loading' | 'ready'>('loading');
  const [session, setSession] = useState<Session | null>(null);
  const [welcomeNotice, setWelcomeNotice] = useState<string | null>(() => {
    if (!hasAuthCallbackInUrl()) return null;
    const intent = readIntent();
    if (intent === 'signup') return 'Email confirmed. Redirecting…';
    if (intent === 'oauth') return 'Signed in. Redirecting…';
    if (intent === 'recovery') return 'Password reset link accepted.';
    return 'Email confirmed. Redirecting…';
  });

  useEffect(() => {
    let active = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session ?? null);
      setStatus('ready');
      if (data.session) {
        clearIntent();
        if (hasAuthCallbackInUrl()) cleanAuthUrl();
      }
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setStatus('ready');
      if (nextSession) {
        clearIntent();
        if (hasAuthCallbackInUrl()) cleanAuthUrl();
      }
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  const user = session?.user ?? null;

  const signInWithGoogle = useCallback(async (): Promise<AuthResult> => {
    if (!isSupabaseConfigured) {
      return { error: 'Cloud login is not configured. Missing Supabase environment variables.' };
    }
    writeIntent('oauth');
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: appBaseUrl(),
        queryParams: { prompt: 'select_account' },
      },
    });
    if (error) {
      clearIntent();
      return { error: friendlyAuthError(error.message) };
    }
    return {};
  }, []);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      if (!isSupabaseConfigured) {
        return { error: 'Cloud login is not configured. Missing Supabase environment variables.' };
      }
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (error) return { error: friendlyAuthError(error.message) };
      return {};
    },
    [],
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string): Promise<SignUpResult> => {
      if (!isSupabaseConfigured) {
        return { error: 'Cloud login is not configured. Missing Supabase environment variables.' };
      }
      const cleanEmail = email.trim().toLowerCase();
      writeIntent('signup');
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo: appBaseUrl(),
          data: { display_name: cleanEmail.split('@')[0]?.slice(0, 40) || 'Friend' },
        },
      });
      if (error) {
        clearIntent();
        return { error: friendlyAuthError(error.message) };
      }
      if (data.session) {
        clearIntent();
        return {};
      }
      return { needsConfirmation: true };
    },
    [],
  );

  const sendPasswordReset = useCallback(async (email: string): Promise<AuthResult> => {
    if (!isSupabaseConfigured) {
      return { error: 'Cloud login is not configured. Missing Supabase environment variables.' };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: appBaseUrl(),
    });
    if (error) return { error: friendlyAuthError(error.message) };
    return {};
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    clearIntent();
  }, []);

  const clearWelcomeNotice = useCallback(() => setWelcomeNotice(null), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      session,
      user,
      email: user?.email ?? '',
      suggestedName: suggestedNameFromUser(user),
      welcomeNotice,
      clearWelcomeNotice,
      configured: isSupabaseConfigured,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      sendPasswordReset,
      signOut,
    }),
    [
      status,
      session,
      user,
      welcomeNotice,
      clearWelcomeNotice,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      sendPasswordReset,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
