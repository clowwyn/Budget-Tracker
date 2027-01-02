-- 0004: bank / e-wallet aggregator connections and sync tracking
--
-- The app never receives aggregator credentials. A server-side worker uses the
-- service role to read secrets, call the aggregator, and write connections /
-- accounts / synced transactions. Only non-secret metadata is readable by the
-- owning user.

create table public.bank_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  provider text not null check (char_length(btrim(provider)) between 1 and 32),
  external_connection_id text not null,
  institution_id text,
  institution_name text,
  status public.bank_connection_status not null default 'pending',
  consent_expires_at timestamptz,
  last_synced_at timestamptz,
  last_sync_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, external_connection_id),
  unique (id, user_id)
);

create index bank_connections_user_idx
  on public.bank_connections (user_id);

-- Encrypted aggregator tokens live in a separate service-role-only table so
-- they are never exposed through PostgREST queries made with the anon key.
create table public.bank_connection_secrets (
  connection_id uuid primary key
    references public.bank_connections (id) on delete cascade,
  encrypted_token text not null,
  encryption_key_id text not null,
  token_expires_at timestamptz,
  rotated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table public.bank_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  connection_id uuid not null
    references public.bank_connections (id) on delete cascade,
  wallet_id uuid references public.wallets (id) on delete set null,
  external_account_id text not null,
  account_name text,
  account_mask text,
  account_type text,
  currency text not null default 'PHP' check (currency ~ '^[A-Z]{3}$'),
  current_balance numeric(14, 2),
  available_balance numeric(14, 2),
  last_synced_at timestamptz,
  provider_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (connection_id, external_account_id)
);

-- One wallet may be linked to at most one external account.
create unique index bank_accounts_wallet_unique_idx
  on public.bank_accounts (wallet_id)
  where wallet_id is not null;

create index bank_accounts_user_idx
  on public.bank_accounts (user_id);

create index bank_accounts_connection_idx
  on public.bank_accounts (connection_id);

create table public.bank_sync_runs (
  id uuid primary key default gen_random_uuid(),
  connection_id uuid not null
    references public.bank_connections (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null,
  status public.sync_run_status not null default 'queued',
  started_at timestamptz,
  finished_at timestamptz,
  accounts_synced integer not null default 0 check (accounts_synced >= 0),
  transactions_added integer not null default 0 check (transactions_added >= 0),
  error text,
  created_at timestamptz not null default now()
);

create index bank_sync_runs_connection_created_idx
  on public.bank_sync_runs (connection_id, created_at desc);

create table public.bank_webhook_events (
  id bigint generated always as identity primary key,
  provider text not null,
  event_id text not null,
  payload jsonb not null,
  signature_verified boolean not null default false,
  processed_at timestamptz,
  error text,
  received_at timestamptz not null default now(),
  unique (provider, event_id)
);

create or replace function public.set_rotated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.rotated_at = now();
  return new;
end;
$$;

create trigger bank_connections_set_updated_at
before update on public.bank_connections
for each row execute function public.set_updated_at();

create trigger bank_connection_secrets_set_rotated_at
before update on public.bank_connection_secrets
for each row execute function public.set_rotated_at();

create trigger bank_accounts_set_updated_at
before update on public.bank_accounts
for each row execute function public.set_updated_at();

create or replace function public.enforce_bank_account_ownership()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.user_id is null then
    new.user_id := auth.uid();
  end if;

  if new.user_id is null then
    raise exception 'user_id is required' using errcode = '23502';
  end if;

  if not exists (
    select 1 from public.bank_connections c
    where c.id = new.connection_id and c.user_id = new.user_id
  ) then
    raise exception 'bank connection does not belong to this user' using errcode = '42501';
  end if;

  if new.wallet_id is not null and not exists (
    select 1 from public.wallets w
    where w.id = new.wallet_id and w.user_id = new.user_id
  ) then
    raise exception 'wallet does not belong to this user' using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger bank_accounts_enforce_ownership
before insert or update on public.bank_accounts
for each row execute function public.enforce_bank_account_ownership();
