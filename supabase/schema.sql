-- Phase 2 (Supabase/Postgres). Mirrors src/types/domain.ts.
create table subcategories (
  id         uuid primary key,
  user_id    uuid not null default auth.uid() references auth.users,
  category   text not null check (category in ('expense', 'earning', 'loan')),
  name       text not null check (btrim(name) <> ''),
  created_at timestamptz not null default now(),
  unique (id, user_id, category)
);
create unique index subcategory_name on subcategories (user_id, category, lower(name));

create table entries (
  id             uuid primary key,
  user_id        uuid not null default auth.uid() references auth.users,
  subcategory_id uuid not null,
  kind           text not null check (kind in
    ('expense.quick', 'expense.distributed', 'earning', 'loan.debit', 'loan.credit')),
  category       text generated always as (split_part(kind, '.', 1)) stored,
  title          text not null check (btrim(title) <> ''),
  amount_cents   bigint not null check (amount_cents > 0),
  date           date,
  start_date     date,
  end_date       date,
  created_at     timestamptz not null default now(),
  archived_at    timestamptz,
  unique (id, user_id),
  foreign key (subcategory_id, user_id, category)
    references subcategories (id, user_id, category),
  check (case when kind = 'expense.distributed'
    then date is null and start_date is not null and end_date is not null and end_date >= start_date
    else date is not null and start_date is null and end_date is null
  end)
);

-- Derived from the parent with allocate(); removed with it.
create table distributed_allocations (
  parent_id    uuid not null,
  user_id      uuid not null default auth.uid() references auth.users,
  month_date   date not null, -- first covered day in that month
  days         integer not null check (days > 0),
  amount_cents bigint not null check (amount_cents >= 0),
  primary key (parent_id, month_date),
  foreign key (parent_id, user_id) references entries (id, user_id) on delete cascade
);

create table settings (
  user_id        uuid primary key default auth.uid() references auth.users,
  retention_mode text not null default 'off'
    check (retention_mode in ('off', 'archive', 'delete'))
);

create table loan_carry_forward (
  user_id        uuid not null default auth.uid() references auth.users,
  subcategory_id uuid not null,
  category       text not null default 'loan' check (category = 'loan'),
  amount_cents   bigint not null,
  primary key (user_id, subcategory_id),
  foreign key (subcategory_id, user_id, category)
    references subcategories (id, user_id, category)
);

alter table subcategories      enable row level security;
alter table entries            enable row level security;
alter table distributed_allocations enable row level security;
alter table settings           enable row level security;
alter table loan_carry_forward enable row level security;

create policy own_rows on subcategories for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_rows on entries for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_rows on settings for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_rows on loan_carry_forward for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_rows on distributed_allocations for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
