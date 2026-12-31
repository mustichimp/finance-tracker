-- Finance Tracker cloud sync. Run once in Supabase: SQL Editor > New query > paste > Run.
-- Safe to run again.
--
-- Each account has ONE row holding its whole ledger (the same shape as the backup file).
-- A save is therefore all-or-nothing, and `version` stops two devices overwriting each other.

create table if not exists public.ledgers (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  document   jsonb not null check (jsonb_typeof(document) = 'object'),
  version    integer not null default 1 check (version > 0),
  updated_at timestamptz not null default now(),
  constraint ledger_size check (octet_length(document::text) <= 5 * 1024 * 1024)
);

-- Row Level Security: a signed-in user can only ever touch their own row.
alter table public.ledgers enable row level security;

drop policy if exists own_ledger on public.ledgers;
create policy own_ledger on public.ledgers for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Visitors who are not signed in get nothing at all.
revoke all on public.ledgers from anon, authenticated;
grant select, insert, update, delete on public.ledgers to authenticated;

-- "Delete my account and data". Removes only the caller; the ledger row goes with it.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Tell other signed-in devices when the ledger changes.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and schemaname = 'public'
                       and tablename = 'ledgers')
  then
    alter publication supabase_realtime add table public.ledgers;
  end if;
end;
$$;
