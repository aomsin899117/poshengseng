-- ออเดอร์ล่วงหน้าจากหน้าลูกค้า (/order): ลูกค้าเข้าถึงได้ผ่าน 3 ฟังก์ชันนี้เท่านั้น ร้านอ่าน/แก้ได้เฉพาะพนักงาน
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_no bigint generated always as identity (start with 101),
  public_token uuid not null unique default gen_random_uuid(),
  customer_name text not null,
  phone text not null,
  pickup_at timestamptz not null,
  note text not null default '',
  items jsonb not null,
  total numeric not null,
  status text not null default 'new' check (status in ('new','confirmed','ready','done','rejected')),
  reason text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_status_created on public.orders (status, created_at desc);
create index if not exists orders_phone on public.orders (phone);
alter table public.orders enable row level security;
revoke all on public.orders from anon, authenticated;
grant select on public.orders to authenticated;
grant update (status, reason, updated_at) on public.orders to authenticated;
create policy "staff read orders" on public.orders for select to authenticated using ((select private.is_staff()));
create policy "staff update orders" on public.orders for update to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));

-- สินค้าที่ลูกค้าเห็น: มีชื่อและราคา ไม่รวมยาสูบ (กฎหมายห้ามขายออนไลน์)
create or replace function public.shop_catalog()
returns table (id text, name text, category text, unit text, price numeric, image_url text)
language sql stable security definer set search_path = '' as $$
  select p.id::text, p.name, p.category, p.unit, p.price::numeric, p.image_url from public.products p
  where p.active and coalesce(btrim(p.name),'') <> '' and p.price > 0
    and coalesce(p.category,'') <> 'บุหรี่' and p.name !~* '(บุหรี่|ยาเส้น|ยาสูบ)'
  order by p.code
$$;

-- ราคาและยอดรวมคิดจากฐานข้อมูลเสมอ ไม่เชื่อราคาที่ส่งมาจากหน้าเว็บ
create or replace function public.place_order(p_name text, p_phone text, p_pickup timestamptz, p_note text, p_items jsonb)
returns table (token uuid, order_no bigint)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_name text := btrim(coalesce(p_name,''));
  v_phone text := regexp_replace(coalesce(p_phone,''), '\D', '', 'g');
  v_items jsonb; v_total numeric; v_lines int;
begin
  if length(v_name) < 1 or length(v_name) > 60 then raise exception 'กรุณาใส่ชื่อ'; end if;
  if v_phone !~ '^0\d{8,9}$' then raise exception 'เบอร์โทรไม่ถูกต้อง'; end if;
  if p_pickup is null or p_pickup < now() - interval '15 minutes' or p_pickup > now() + interval '7 days' then raise exception 'เลือกเวลามารับภายใน 7 วันข้างหน้า'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 30 then raise exception 'เลือกสินค้าได้ 1 ถึง 30 รายการต่อออเดอร์'; end if;
  if exists (select 1 from jsonb_array_elements(p_items) e where coalesce(e->>'qty','') !~ '^[1-9][0-9]?$') then raise exception 'จำนวนสินค้าต้องเป็น 1 ถึง 99'; end if;
  -- กันออเดอร์ป่วน (ล็อกไว้ไม่ให้ยิงพร้อมกันจนหลุดเพดาน)
  perform pg_advisory_xact_lock(hashtext('public.place_order'));
  if (select count(*) from public.orders o where o.phone = v_phone and o.status in ('new','confirmed','ready')) >= 3 then raise exception 'เบอร์นี้มีออเดอร์ค้างอยู่ 3 รายการแล้ว กรุณาติดต่อร้าน'; end if;
  if (select count(*) from public.orders o where o.created_at > now() - interval '1 hour') >= 30
     or (select count(*) from public.orders o where o.status = 'new') >= 50 then raise exception 'ตอนนี้ออเดอร์เต็ม กรุณาลองใหม่ภายหลังหรือติดต่อร้าน'; end if;
  select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'unit',c.unit,'price',c.price,'qty',w.qty) order by w.n), sum(c.price * w.qty), count(*)
    into v_items, v_total, v_lines
    from (select e->>'id' as id, (e->>'qty')::int as qty, n from jsonb_array_elements(p_items) with ordinality as t(e,n)) w
    join public.shop_catalog() c on c.id = w.id;
  if v_lines is distinct from jsonb_array_length(p_items) then raise exception 'มีสินค้าที่เลิกขายแล้ว กรุณารีเฟรชหน้าแล้วเลือกใหม่'; end if;
  return query insert into public.orders (customer_name, phone, pickup_at, note, items, total)
    values (v_name, v_phone, p_pickup, left(btrim(coalesce(p_note,'')), 200), v_items, v_total)
    returning public.orders.public_token, public.orders.order_no;
end $$;

-- ดูสถานะได้เฉพาะคนที่ถือรหัสลับของออเดอร์ (ไม่ส่งชื่อ/เบอร์กลับ)
create or replace function public.order_status(p_tokens uuid[])
returns table (token uuid, order_no bigint, status text, reason text, items jsonb, total numeric, pickup_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select o.public_token, o.order_no, o.status, o.reason, o.items, o.total, o.pickup_at from public.orders o
  where o.public_token = any(p_tokens[1:20]) order by o.created_at desc
$$;

revoke all on function public.shop_catalog() from public;
revoke all on function public.place_order(text,text,timestamptz,text,jsonb) from public;
revoke all on function public.order_status(uuid[]) from public;
grant execute on function public.shop_catalog() to anon, authenticated;
grant execute on function public.place_order(text,text,timestamptz,text,jsonb) to anon, authenticated;
grant execute on function public.order_status(uuid[]) to anon, authenticated;
