-- Bloom Budget cloud database
-- 0001: shared enums and helpers

create type public.wallet_type as enum ('bank', 'debit', 'credit', 'wallet', 'cash');

create type public.transaction_type as enum ('expense', 'income', 'transfer');

create type public.transaction_source as enum (
  'manual',
  'import',
  'bank_sync',
  'reminder',
  'adjustment'
);

create type public.theme_preference as enum ('light', 'dark', 'system');

create type public.bank_connection_status as enum (
  'pending',
  'active',
  'expired',
  'error',
  'revoked'
);

create type public.sync_run_status as enum (
  'queued',
  'running',
  'succeeded',
  'partial',
  'failed'
);

-- Keep updated_at accurate on every table that has it.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
