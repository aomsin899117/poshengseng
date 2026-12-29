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
alter table public.sales add column if not exists voided_at timestamptz, add column if not exists void_reason text, add column if not exists voided_by text;
alter table public.customers enable row level security;
create policy "shared store users can read customers" on public.customers for select to authenticated using (true);
create policy "shared store users can insert customers" on public.customers for insert to authenticated with check (true);
create policy "shared store users can update customers" on public.customers for update to authenticated using (true) with check (true);

-- รหัสบัตรสมาชิก
alter table public.customers add column if not exists qr_token uuid not null default gen_random_uuid() unique;

-- เฉพาะพนักงานในรายชื่อจึงเข้าถึงข้อมูลร้านได้
create schema if not exists private;
revoke all on schema private from public, anon;
create table if not exists private.staff (user_id uuid primary key references auth.users(id) on delete cascade, added_at timestamptz not null default now());
alter table private.staff enable row level security;
create or replace function private.is_staff() returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from private.staff where user_id = (select auth.uid())) $$;
revoke all on function private.is_staff() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.is_staff() to authenticated;
do $$
declare p record;
begin
  for p in select tablename, policyname, cmd from pg_policies where schemaname='public' and tablename in ('products','sales','customers') loop
    execute format('alter policy %I on public.%I %s %s', p.policyname, p.tablename,
      case when p.cmd <> 'INSERT' then 'using ((select private.is_staff()))' else '' end,
      case when p.cmd in ('INSERT','UPDATE') then 'with check ((select private.is_staff()))' else '' end);
  end loop;
end $$;
-- เพิ่มพนักงาน: insert into private.staff select id from auth.users where email='อีเมลพนักงาน';

-- บาร์โค้ดสินค้า
alter table public.products add column if not exists barcode text;

-- ต้นทุนสินค้า (พนักงานเท่านั้นที่เห็น)
alter table public.products add column if not exists cost numeric check (cost >= 0);
alter table public.products add column if not exists pack_size numeric check (pack_size > 0);

-- สินค้าขายดี (ดู migration add_product_popularity)
create or replace function public.product_popularity() returns table (id text, bills bigint)
language sql stable security invoker set search_path = '' as $$
  select item->>'id', count(distinct s.id) from public.sales s cross join lateral jsonb_array_elements(s.items) item
  where s.voided_at is null and s.created_at >= greatest(now() - interval '30 days', timestamptz '2026-12-28 00:00+07') group by 1
$$;
revoke all on function public.product_popularity() from public, anon;
grant execute on function public.product_popularity() to authenticated;

-- ส่วนลดท้ายบิล
alter table public.sales add column if not exists discount numeric check (discount >= 0);

-- รูปสินค้า
alter table public.products add column if not exists image_url text;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images','product-images',true,1048576,array['image/jpeg','image/png','image/webp']) on conflict (id) do nothing;
create policy "staff upload product images" on storage.objects for insert to authenticated with check (bucket_id='product-images' and (select private.is_staff()));
