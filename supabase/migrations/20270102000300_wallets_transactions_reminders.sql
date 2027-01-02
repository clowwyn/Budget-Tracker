-- 0003: wallets, transactions and bill reminders
--
-- wallets.balance is a cached running balance kept in sync by the transaction
-- trigger for manual/imported rows (affects_balance = true). Bank-synced
-- history is stored with affects_balance = false because the sync worker sets
-- the wallet balance from the aggregator's reported account balance.

create table public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  balance numeric(14, 2) not null default 0,
  type public.wallet_type not null default 'bank',
  institution text,
  color text not null default '#8F485D'
    check (color ~ '^#[0-9A-Fa-f]{6}$'),
  gradient text[] not null default array['#8F485D', '#5E2A3D'],
  last_four text check (last_four is null or last_four ~ '^[0-9]{4}$'),
  currency text not null default 'PHP' check (currency ~ '^[A-Z]{3}$'),
  balance_source text not null default 'manual'
    check (balance_source in ('manual', 'linked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index wallets_user_id_idx on public.wallets (user_id);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  wallet_id uuid not null references public.wallets (id) on delete cascade,
  to_wallet_id uuid references public.wallets (id) on delete cascade,
  type public.transaction_type not null,
  amount numeric(14, 2) not null check (amount > 0),
  category text not null default 'Other' check (char_length(btrim(category)) between 1 and 60),
  merchant text not null default '',
  occurred_at timestamptz not null default now(),
  notes text,
  affects_balance boolean not null default true,
  source public.transaction_source not null default 'manual',
  external_transaction_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint transactions_transfer_shape check (
    (type = 'transfer' and to_wallet_id is not null and to_wallet_id <> wallet_id)
    or (type <> 'transfer' and to_wallet_id is null)
  )
);

create index transactions_user_occurred_idx
  on public.transactions (user_id, occurred_at desc);

create index transactions_wallet_occurred_idx
  on public.transactions (wallet_id, occurred_at desc);

create index transactions_to_wallet_occurred_idx
  on public.transactions (to_wallet_id, occurred_at desc)
  where to_wallet_id is not null;

-- Dedupe imported / synced rows from the same source and account.
create unique index transactions_external_unique_idx
  on public.transactions (wallet_id, source, external_transaction_id)
  where external_transaction_id is not null;

create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  amount numeric(14, 2) not null check (amount >= 0),
  due_date date not null,
  category text not null default 'other'
    check (category in ('subscription', 'utility', 'rent', 'lifestyle', 'other')),
  account_id uuid references public.wallets (id) on delete set null,
  auto_renew boolean not null default false,
  is_paid boolean not null default false,
  paid_date date,
  icon text not null default 'receipt',
  snoozed_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reminders_paid_date_check check (
    (is_paid and paid_date is not null) or (not is_paid)
  )
);

create index reminders_user_due_idx
  on public.reminders (user_id, due_date);

create index reminders_unpaid_idx
  on public.reminders (user_id, due_date)
  where not is_paid;

create trigger wallets_set_updated_at
before update on public.wallets
for each row execute function public.set_updated_at();

create trigger transactions_set_updated_at
before update on public.transactions
for each row execute function public.set_updated_at();

create trigger reminders_set_updated_at
before update on public.reminders
for each row execute function public.set_updated_at();

-- Ensure every wallet referenced by a row belongs to the same user.
create or replace function public.enforce_transaction_wallets()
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
    select 1 from public.wallets w
    where w.id = new.wallet_id and w.user_id = new.user_id
  ) then
    raise exception 'wallet does not belong to this user' using errcode = '42501';
  end if;

  if new.to_wallet_id is not null and not exists (
    select 1 from public.wallets w
    where w.id = new.to_wallet_id and w.user_id = new.user_id
  ) then
    raise exception 'destination wallet does not belong to this user' using errcode = '42501';
  end if;

  return new;
end;
$$;

create or replace function public.enforce_reminder_wallet()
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

  if new.account_id is not null and not exists (
    select 1 from public.wallets w
    where w.id = new.account_id and w.user_id = new.user_id
  ) then
    raise exception 'reminder wallet does not belong to this user' using errcode = '42501';
  end if;

  return new;
end;
$$;

-- Keep wallets.balance in sync for every manual / imported / reminder row.
-- Transfers subtract from wallet_id and add to to_wallet_id.
create or replace function public.apply_transaction_balance()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    if old.affects_balance then
      if old.type = 'income' then
        update public.wallets as w
        set balance = w.balance - old.amount
        where w.id = old.wallet_id;
      elsif old.type = 'expense' then
        update public.wallets as w
        set balance = w.balance + old.amount
        where w.id = old.wallet_id;
      else
        update public.wallets as w
        set balance = w.balance + old.amount
        where w.id = old.wallet_id;
        update public.wallets as w
        set balance = w.balance - old.amount
        where w.id = old.to_wallet_id;
      end if;
    end if;
    return old;
  end if;

  -- Reverse the previous version on edit before applying the new values.
  if tg_op = 'UPDATE' and old.affects_balance then
    if old.type = 'income' then
      update public.wallets as w
      set balance = w.balance - old.amount
      where w.id = old.wallet_id;
    elsif old.type = 'expense' then
      update public.wallets as w
      set balance = w.balance + old.amount
      where w.id = old.wallet_id;
    else
      update public.wallets as w
      set balance = w.balance + old.amount
      where w.id = old.wallet_id;
      update public.wallets as w
      set balance = w.balance - old.amount
      where w.id = old.to_wallet_id;
    end if;
  end if;

  if new.affects_balance then
    if new.type = 'income' then
      update public.wallets as w
      set balance = w.balance + new.amount
      where w.id = new.wallet_id;
    elsif new.type = 'expense' then
      update public.wallets as w
      set balance = w.balance - new.amount
      where w.id = new.wallet_id;
    else
      update public.wallets as w
      set balance = w.balance - new.amount
      where w.id = new.wallet_id;
      update public.wallets as w
      set balance = w.balance + new.amount
      where w.id = new.to_wallet_id;
    end if;
  end if;

  return new;
end;
$$;

create trigger transactions_enforce_wallets
before insert or update on public.transactions
for each row execute function public.enforce_transaction_wallets();

create trigger transactions_apply_balance
after insert or update or delete on public.transactions
for each row execute function public.apply_transaction_balance();

create trigger reminders_enforce_wallet
before insert or update on public.reminders
for each row execute function public.enforce_reminder_wallet();
