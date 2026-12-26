-- Run in Supabase SQL Editor. Create ONE shared store login in Authentication > Users.
create table if not exists public.products (
 id text primary key, code text not null unique, name text not null default '', category text default '', unit text default 'ชิ้น',
 price numeric(12,2), promo_min text, promo_price numeric(12,2), note text, data_status text, active boolean default true,
 updated_at timestamptz default now()
);
create table if not exists public.sales (
 id text primary key, created_at timestamptz not null, items jsonb not null, total numeric(12,2) not null,
 paid numeric(12,2) not null, change_amount numeric(12,2) not null
);
alter table public.products enable row level security;
alter table public.sales enable row level security;
create policy "shared store users can read products" on public.products for select to authenticated using (true);
create policy "shared store users can insert products" on public.products for insert to authenticated with check (true);
create policy "shared store users can update products" on public.products for update to authenticated using (true) with check (true);
create policy "shared store users can read sales" on public.sales for select to authenticated using (true);
create policy "shared store users can insert sales" on public.sales for insert to authenticated with check (true);
create policy "shared store users can update sales" on public.sales for update to authenticated using (true) with check (true);

-- ระบบลูกค้า
create table if not exists public.customers (
 id text primary key, name text not null, phone text default '', note text default '',
 active boolean default true, updated_at timestamptz default now()
);
alter table public.customers add column if not exists favorites jsonb not null default '[]'::jsonb;
alter table public.sales add column if not exists customer_id text;
alter table public.sales add column if not exists customer_name text;
alter table public.sales add column if not exists reward jsonb;
alter table public.customers enable row level security;
create policy "shared store users can read customers" on public.customers for select to authenticated using (true);
create policy "shared store users can insert customers" on public.customers for insert to authenticated with check (true);
create policy "shared store users can update customers" on public.customers for update to authenticated using (true) with check (true);
