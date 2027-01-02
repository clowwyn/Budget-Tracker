-- 0006: wallet archive, 3-decimal currency precision, atomic reminder payment
--
-- - archived_at keeps a wallet in history for transaction labels while hiding
--   it from active totals/pickers.
-- - numeric(18, 3) preserves 3-decimal currencies (KWD, BHD).
-- - mark_reminder_paid performs the expense insert + reminder update + optional
--   auto-renew insert in one transaction.

alter table public.wallets
  add column if not exists archived_at timestamptz;

alter table public.wallets
  alter column balance type numeric(18, 3) using balance;

alter table public.transactions
  alter column amount type numeric(18, 3) using amount;

alter table public.reminders
  alter column amount type numeric(18, 3) using amount;

create index if not exists wallets_active_user_idx
  on public.wallets (user_id)
  where archived_at is null;

create or replace function public.mark_reminder_paid(p_reminder_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_reminder public.reminders%rowtype;
  v_wallet public.wallets%rowtype;
  v_transaction_id uuid;
  v_renewed_id uuid;
  v_next_due date;
  v_guard int := 0;
begin
  if v_user is null then
    raise exception 'Sign in required.' using errcode = '42501';
  end if;

  select * into v_reminder
  from public.reminders
  where id = p_reminder_id and user_id = v_user
  for update;

  if not found then
    raise exception 'That reminder no longer exists.' using errcode = 'P0002';
  end if;

  if v_reminder.is_paid then
    raise exception 'This bill is already paid.' using errcode = 'P0001';
  end if;

  -- Log the Bills expense. The transactions trigger updates the wallet balance.
  if v_reminder.account_id is not null then
    select * into v_wallet
    from public.wallets
    where id = v_reminder.account_id and user_id = v_user
    for update;

    if found then
      insert into public.transactions (
        user_id, wallet_id, type, amount, category, merchant, occurred_at,
        affects_balance, source
      )
      values (
        v_user, v_wallet.id, 'expense', v_reminder.amount, 'Bills', v_reminder.name,
        now(), true, 'manual'
      )
      returning id into v_transaction_id;
    end if;
  end if;

  update public.reminders
  set is_paid = true,
      paid_date = current_date,
      snoozed_until = null
  where id = v_reminder.id and user_id = v_user;

  if v_reminder.auto_renew then
    v_next_due := (v_reminder.due_date + interval '1 month')::date;
    while v_next_due < current_date and v_guard < 24 loop
      v_next_due := (v_next_due + interval '1 month')::date;
      v_guard := v_guard + 1;
    end loop;

    insert into public.reminders (
      user_id, name, amount, due_date, category, account_id, auto_renew,
      is_paid, icon
    )
    values (
      v_user, v_reminder.name, v_reminder.amount, v_next_due, v_reminder.category,
      v_reminder.account_id, true, false, v_reminder.icon
    )
    returning id into v_renewed_id;
  end if;

  return jsonb_build_object(
    'reminder_id', v_reminder.id,
    'transaction_id', v_transaction_id,
    'renewed_id', v_renewed_id,
    'next_due', v_next_due
  );
end;
$$;

revoke all on function public.mark_reminder_paid(uuid) from public, anon;
grant execute on function public.mark_reminder_paid(uuid) to authenticated;
