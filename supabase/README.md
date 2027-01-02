# Bloom Budget — cloud database (Supabase / Postgres)

Cloud schema for Bloom Budget, built for Supabase Auth + Postgres (Singapore region
recommended, `ap-southeast-1`). Migrations live in `migrations/` and are ordered
by timestamp:

1. `20270102000100_extensions_enums.sql` — enums and updated-at helper.
2. `20270102000200_profiles_settings.sql` — profiles, user settings and the
   `auth.users` signup trigger.
3. `20270102000300_wallets_transactions_reminders.sql` — wallets, transactions,
   reminders, ownership guards and the wallet-balance trigger.
4. `20270102000400_bank_connections.sql` — bank/e-wallet aggregator connections,
   encrypted token storage, linked accounts, sync runs and webhook events.
5. `20270102000500_rls_and_grants.sql` — Row Level Security and explicit grants.
6. `20270103000100_archive_reminder_rpc_currency_precision.sql` — wallet
   `archived_at`, `numeric(18,3)` money precision for KWD/BHD, and the
   `mark_reminder_paid` RPC.

Auth in the app: Google OAuth is primary, email + password with confirmation is
the fallback. Configure them in Supabase Dashboard → Authentication → Sign In /
Providers, and add the app URLs under Authentication → URL Configuration:

- Site URL: `https://budget-tracker-nu-topaz.vercel.app`
- Redirect URLs: `https://budget-tracker-nu-topaz.vercel.app/**`,
  `http://localhost:5173/**`
- Google Cloud OAuth redirect URI:
  `https://kusntdpmtnccjhcjcmhb.supabase.co/auth/v1/callback`

Browser env vars (Vercel + local `.env.local`):

- `VITE_SUPABASE_URL=https://kusntdpmtnccjhcjcmhb.supabase.co`
- `VITE_SUPABASE_ANON_KEY` — publishable/anon key only.

## Tables

| Table | Purpose | Access |
| --- | --- | --- |
| `profiles` | display name, avatar, timestamps (1:1 with `auth.users`) | owner select/update |
| `user_settings` | theme, primary currency, notifications, onboarding, timezone | owner select/update |
| `wallets` | banks, e-wallets, cards, cash; cached balance, type, institution, gradient, last four | owner CRUD |
| `transactions` | expenses, income and transfers; source + external id for dedupe | owner CRUD |
| `reminders` | recurring bills, due dates, paid/snoozed state | owner CRUD |
| `bank_connections` | provider connection metadata (institution, status, consent expiry, last sync) | owner select; server writes |
| `bank_connection_secrets` | encrypted aggregator tokens | service role only |
| `bank_accounts` | external bank account metadata linked to a wallet | owner select; server writes |
| `bank_sync_runs` | sync job history and stats | service role only |
| `bank_webhook_events` | deduped, signed aggregator webhooks | service role only |

## Security model

- **Auth:** Supabase Auth (passkeys/email OTP recommended). The local PIN and
  biometrics stay device-local UI locks and are never stored in Postgres.
- **RLS:** every user table is scoped with `auth.uid()`. Cross-user wallet
  references are rejected by `enforce_transaction_wallets`,
  `enforce_reminder_wallet` and `enforce_bank_account_ownership`.
- **Bank tokens:** stored only in `bank_connection_secrets`, encrypted by the
  backend with AES-256-GCM envelope encryption (ciphertext + key id). Never send
  tokens to the browser; use the service role only in server routes/workers.
- **Write path for bank data:** aggregator webhooks are signature-verified,
  persisted to `bank_webhook_events` for replay protection, then processed by a
  sync worker that writes `bank_accounts`, synced transactions and wallet
  balances. Bank-synced history uses `affects_balance = false`; the worker sets
  the wallet balance from the aggregator's reported balance.
- **Manual / imported transactions** use `affects_balance = true`; the
  `transactions_apply_balance` trigger atomically updates wallet balances
  (including both legs of transfers and edit/delete reversals).
- **Grants:** `anon` has no access to any `public` table. `authenticated` only
  has grants for owner-scoped tables and read-only access to bank connection
  metadata. The service-role-only tables have RLS enabled with no policies.

## Applying the migrations

The migrations have already been applied to the hosted `bloom` project
(`kusntdpmtnccjhcjcmhb`) through the Supabase SQL editor, and the OpenCode
Supabase MCP is configured in the global config. The hosted project is currently
in **West Europe (London, eu-west-2)**; for lower PH latency recreate/move it to
**Southeast Asia (Singapore, ap-southeast-1)** when convenient.

From a terminal logged into the Supabase CLI (after restarting OpenCode for the
MCP config, or running `npx supabase login`):

```powershell
npx supabase link --project-ref kusntdpmtnccjhcjcmhb
# These five were applied via SQL editor; record them before future db push:
npx supabase migration repair --status applied 20270102000100 20270102000200 20270102000300 20270102000400 20270102000500
npx supabase db push
```

Or paste the migration files in order into the Supabase SQL editor. The
migrations were also verified locally against PostgreSQL 18 (signup trigger,
RLS isolation, balance trigger for expense/income/transfer edit/delete, and
service-role-only bank token access).

## Server-side environment variables (future API / sync worker)

Keep these in Vercel/server env, **never** in Vite client variables:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY` (safe for browser; still use from server routes as needed)
- `SUPABASE_SERVICE_ROLE_KEY` (server only; bypasses RLS)
- `BANK_AGGREGATOR_PROVIDER` / `BANK_AGGREGATOR_API_KEY` / `BANK_AGGREGATOR_WEBHOOK_SECRET`
- `BANK_TOKEN_ENCRYPTION_KEY` (base64 32-byte AES-256-GCM key) and
  `BANK_TOKEN_ENCRYPTION_KEY_ID` (or an AWS KMS key id)

Public client variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.

## Local data migration

Existing local IndexedDB data can be imported per user by a server-side importer:
wallets first, then transactions/reminders referencing the new UUIDs. For
already-counted local history set `affects_balance = false` and keep the
imported wallet balance, or set `affects_balance = true` with an opening
balance of zero. The local JSON backup format remains supported.
