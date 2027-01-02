# Data, accounts & moving between phone and web

Bloom Budget is now **cloud-backed**. Supabase is the source of truth for
wallets, transactions, reminders, profile and settings, and Supabase Auth
handles sign-in.

## Short answers

| Question | Answer |
| --- | --- |
| Where does web data live? | In Supabase Postgres, scoped per account with Row Level Security. The app loads it through the authenticated browser client (`src/data/cloud.ts`). |
| Is there an account? | **Yes.** Sign in with Google (Gmail/Google account) or email + password. New email accounts confirm their address first, then Bloom says “Email confirmed” and redirects into the app. |
| Does the website read the phone app's data automatically? | **No.** The legacy Expo phone app still stores data locally in AsyncStorage. Use **Export Data Backup** there and **Import backup** on the website. |
| What stays on the device? | Supabase auth session token, the optional 4-digit PIN hash/salt, biometric enable flag, and small UI state. PIN/biometric secrets are never stored in Supabase. |
| Can I use it offline? | The PWA shell loads offline, but data screens need a network connection to reach Supabase. |
| Backups? | Settings exports a JSON backup from your cloud data and imports a backup into Supabase. Importing replaces cloud wallets/transactions/reminders and inserts historical transactions with `affects_balance = false` so balances are not doubled. |

## Cloud schema

Migrations live in `supabase/migrations/`:

1. enums + helpers
2. `profiles`, `user_settings`, auth signup trigger
3. `wallets`, `transactions`, `reminders`, ownership checks, balance trigger
4. bank connections, encrypted token storage, sync/webhook tables
5. RLS and grants
6. wallet `archived_at`, 3-decimal currency precision, `mark_reminder_paid` RPC

## Auth flow

- **Google OAuth** is primary (`Continue with Google`).
- **Email/password** is the fallback. Sign up shows “Check your email”; the
  confirmation link returns to the app, which briefly shows
  “Email confirmed. Redirecting…” before opening onboarding/dashboard.
- Returning users load their cloud data immediately. If a device PIN exists on
  that device, the local lock screen still appears first.
- Signing out clears the app state and Supabase session. Forgot PIN on the lock
  screen resets the local PIN and signs out; cloud data is not deleted.
- Settings → Reset app deletes cloud wallets/transactions/reminders and restarts
  onboarding for the same signed-in account.

## Currency support

47 popular currencies are supported with a searchable region-grouped picker.
Formatting uses each currency's minor-unit precision: 0 decimals for JPY, KRW,
VND and CLP; 3 decimals for KWD and BHD; 2 decimals for the rest. PHP is the
default primary currency. Wallet balances and transaction/reminder amounts are
stored as `numeric(18, 3)` in Postgres.

## Phone app

The legacy Expo app in `mobile/` is unchanged and still local-only. To move its
data into a cloud account, export a backup on the phone and use **Settings → Data
& storage → Import backup** on the web.
