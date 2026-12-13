-- Harn Na Phuean System - Supabase Schema
-- Run this in Supabase Dashboard -> SQL Editor

create extension if not exists "pgcrypto";

-- 1. Hangout circles (events)
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  date text not null default '',
  cleared_member_ids text[] not null default '{}',
  created_at timestamptz not null default now()
);

-- 2. Members in each circle
create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null,
  "group" text not null check ("group" in ('drinker', 'sober')),
  prompt_pay text not null default '',
  sort_order integer not null default 0
);

create index if not exists members_event_id_idx on public.members (event_id);

-- 3. Bills in each circle
create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  source text not null default '',
  payer_id uuid,
  delivery_fee numeric(12, 2) not null default 0,
  discount numeric(12, 2) not null default 0,
  slip_data_url text,
  created_at timestamptz not null default now()
);

create index if not exists bills_event_id_idx on public.bills (event_id);

-- 4. Line items in each bill
create table if not exists public.bill_items (
  id uuid primary key default gen_random_uuid(),
  bill_id uuid not null references public.bills(id) on delete cascade,
  name text not null,
  amount numeric(12, 2) not null default 0,
  category text not null check (category in ('food', 'alcohol', 'other')),
  member_ids text[] not null default '{}',
  sort_order integer not null default 0
);

create index if not exists bill_items_bill_id_idx on public.bill_items (bill_id);

-- Row Level Security (shareable unguessable UUID links without mandatory login)
alter table public.events enable row level security;
alter table public.members enable row level security;
alter table public.bills enable row level security;
alter table public.bill_items enable row level security;

drop policy if exists "Allow public access to events" on public.events;
create policy "Allow public access to events"
  on public.events for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "Allow public access to members" on public.members;
create policy "Allow public access to members"
  on public.members for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "Allow public access to bills" on public.bills;
create policy "Allow public access to bills"
  on public.bills for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "Allow public access to bill_items" on public.bill_items;
create policy "Allow public access to bill_items"
  on public.bill_items for all
  to anon, authenticated
  using (true)
  with check (true);

-- Storage bucket for receipt slips (optional; falls back to inline data URL if omitted)
insert into storage.buckets (id, name, public)
values ('slips', 'slips', true)
on conflict (id) do nothing;

drop policy if exists "Allow public read slips" on storage.objects;
create policy "Allow public read slips"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'slips');

drop policy if exists "Allow public upload slips" on storage.objects;
create policy "Allow public upload slips"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'slips');

drop policy if exists "Allow public delete slips" on storage.objects;
create policy "Allow public delete slips"
  on storage.objects for delete
  to anon, authenticated
  using (bucket_id = 'slips');

-- Enable Realtime updates for live multi-device sync
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'events'
  ) then
    alter publication supabase_realtime add table public.events;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'members'
  ) then
    alter publication supabase_realtime add table public.members;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'bills'
  ) then
    alter publication supabase_realtime add table public.bills;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'bill_items'
  ) then
    alter publication supabase_realtime add table public.bill_items;
  end if;
end $$;
