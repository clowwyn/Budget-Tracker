-- 0005: Row Level Security and explicit grants
--
-- Every table with user data is owner-scoped through auth.uid().
-- bank_connection_secrets, bank_sync_runs and bank_webhook_events are
-- service-role-only (RLS enabled with no policies, and no grants to anon or
-- authenticated).

alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.wallets enable row level security;
alter table public.transactions enable row level security;
alter table public.reminders enable row level security;
alter table public.bank_connections enable row level security;
alter table public.bank_connection_secrets enable row level security;
alter table public.bank_accounts enable row level security;
alter table public.bank_sync_runs enable row level security;
alter table public.bank_webhook_events enable row level security;

-- Profiles ------------------------------------------------------------------
create policy profiles_select_own
on public.profiles for select
to authenticated
using ((select auth.uid()) = id);

create policy profiles_update_own
on public.profiles for update
to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

-- Settings ------------------------------------------------------------------
create policy user_settings_select_own
on public.user_settings for select
to authenticated
using ((select auth.uid()) = user_id);

create policy user_settings_update_own
on public.user_settings for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

-- Wallets -------------------------------------------------------------------
create policy wallets_select_own
on public.wallets for select
to authenticated
using ((select auth.uid()) = user_id);

create policy wallets_insert_own
on public.wallets for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy wallets_update_own
on public.wallets for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy wallets_delete_own
on public.wallets for delete
to authenticated
using ((select auth.uid()) = user_id);

-- Transactions --------------------------------------------------------------
create policy transactions_select_own
on public.transactions for select
to authenticated
using ((select auth.uid()) = user_id);

create policy transactions_insert_own
on public.transactions for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy transactions_update_own
on public.transactions for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy transactions_delete_own
on public.transactions for delete
to authenticated
using ((select auth.uid()) = user_id);

-- Reminders -----------------------------------------------------------------
create policy reminders_select_own
on public.reminders for select
to authenticated
using ((select auth.uid()) = user_id);

create policy reminders_insert_own
on public.reminders for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy reminders_update_own
on public.reminders for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy reminders_delete_own
on public.reminders for delete
to authenticated
using ((select auth.uid()) = user_id);

-- Bank connections & accounts: users may read metadata; writes are server-side
create policy bank_connections_select_own
on public.bank_connections for select
to authenticated
using ((select auth.uid()) = user_id);

create policy bank_accounts_select_own
on public.bank_accounts for select
to authenticated
using ((select auth.uid()) = user_id);

-- No policies on bank_connection_secrets, bank_sync_runs or
-- bank_webhook_events: only the service role (which bypasses RLS) can use them.

-- Grants --------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;

revoke all on all tables in schema public from anon;
revoke all on all tables in schema public from authenticated;

grant select, update on public.profiles to authenticated;
grant select, update on public.user_settings to authenticated;
grant select, insert, update, delete on public.wallets to authenticated;
grant select, insert, update, delete on public.transactions to authenticated;
grant select, insert, update, delete on public.reminders to authenticated;
grant select on public.bank_connections to authenticated;
grant select on public.bank_accounts to authenticated;

-- Server-side worker / API routes use the service role.
grant all privileges on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

revoke all on public.bank_connection_secrets from anon, authenticated;
revoke all on public.bank_sync_runs from anon, authenticated;
revoke all on public.bank_webhook_events from anon, authenticated;
grant all privileges on public.bank_connection_secrets to service_role;
grant all privileges on public.bank_sync_runs to service_role;
grant all privileges on public.bank_webhook_events to service_role;
