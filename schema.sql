-- Tribe schema
create extension if not exists "pgcrypto";

create table if not exists admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz default now()
);

create table if not exists settings (
  id int primary key default 1,
  store_name text not null default 'Tribe',
  whatsapp text default '',
  currency text default 'UGX',
  store_lat double precision default 0.3476,
  store_lng double precision default 32.5825,
  price_per_km numeric default 1000,
  base_fee numeric default 0,
  min_fee numeric default 0,
  free_delivery_over numeric,
  max_distance_km numeric,
  rounding_step numeric default 500,
  road_factor numeric default 1.3,
  published boolean default true,
  draft jsonb
);

create table if not exists rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  layout text default 'rail',
  panel_color text default '#1d8f50',
  sort_order int default 0,
  door_store boolean default false,
  door_sign text,
  published boolean default true,
  created_at timestamptz default now()
);

create table if not exists stores (
  id uuid primary key default gen_random_uuid(),
  room_id uuid references rooms(id) on delete cascade,
  sign_text text not null,
  category text,
  sort_order int default 0,
  hidden boolean default false,
  published boolean default true
);

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  room_id uuid references rooms(id) on delete set null,
  name text not null,
  price numeric not null default 0,
  label text default '',
  color_name text default '',
  color_hex text default '#1d8f50',
  sizes text[] default '{}',
  description text default '',
  details text[] default '{}',
  featured boolean default false,
  model_kind text default 'jacket',
  photo_cutout_url text,
  cutout_settings jsonb,
  glb_url text,
  published boolean default true,
  created_at timestamptz default now()
);

create table if not exists product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references products(id) on delete cascade,
  url text not null,
  sort_order int default 0
);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  items jsonb not null,
  subtotal numeric not null,
  delivery_fee numeric not null,
  total numeric not null,
  distance_km numeric,
  lat double precision,
  lng double precision,
  note text,
  phone text,
  mode text default 'delivery',
  status text default 'new',
  created_at timestamptz default now()
);

alter table settings enable row level security;
alter table rooms enable row level security;
alter table stores enable row level security;
alter table products enable row level security;
alter table product_images enable row level security;
alter table orders enable row level security;
alter table admins enable row level security;

-- public read published
create policy "pub read settings" on settings for select using (published = true);
create policy "pub read rooms" on rooms for select using (published = true);
create policy "pub read stores" on stores for select using (published = true and hidden = false);
create policy "pub read products" on products for select using (published = true);
create policy "pub read images" on product_images for select using (true);

-- admins full access
create policy "admin all settings" on settings for all using (exists(select 1 from admins where user_id=auth.uid()));
create policy "admin all rooms" on rooms for all using (exists(select 1 from admins where user_id=auth.uid()));
create policy "admin all stores" on stores for all using (exists(select 1 from admins where user_id=auth.uid()));
create policy "admin all products" on products for all using (exists(select 1 from admins where user_id=auth.uid()));
create policy "admin all images" on product_images for all using (exists(select 1 from admins where user_id=auth.uid()));
create policy "admin read orders" on orders for select using (exists(select 1 from admins where user_id=auth.uid()));
create policy "admin upd orders" on orders for update using (exists(select 1 from admins where user_id=auth.uid()));

-- security definer functions
create or replace function public.get_public_store()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare r jsonb;
begin
  select jsonb_build_object(
    'settings', (select to_jsonb(s) from public.settings s where s.published order by s.id limit 1),
    'rooms', (select coalesce(jsonb_agg(to_jsonb(r) order by r.sort_order), '[]'::jsonb) from public.rooms r where r.published),
    'stores', (select coalesce(jsonb_agg(to_jsonb(st) order by st.sort_order), '[]'::jsonb) from public.stores st where st.published and not st.hidden),
    'products', (select coalesce(jsonb_agg(to_jsonb(p)), '[]'::jsonb) from public.products p where p.published),
    'images', (select coalesce(jsonb_agg(to_jsonb(i)), '[]'::jsonb) from public.product_images i)
  ) into r;
  return r;
end; $$;
revoke execute on function public.get_public_store() from public;
grant execute on function public.get_public_store() to anon, authenticated;

create or replace function public.calc_delivery_fee(p_lat double precision, p_lng double precision, p_subtotal numeric)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare s public.settings%rowtype; dist double precision; fee numeric;
begin
  select * into s from public.settings where published order by id limit 1;
  dist := 6371 * 2 * asin(sqrt(
    pow(sin(radians(p_lat - s.store_lat)/2),2) +
    cos(radians(s.store_lat))*cos(radians(p_lat))*pow(sin(radians(p_lng - s.store_lng)/2),2)
  ));
  if s.max_distance_km is not null and dist > s.max_distance_km then
    return jsonb_build_object('too_far', true);
  end if;
  fee := s.base_fee + (dist * s.price_per_km);
  if fee < s.min_fee then fee := s.min_fee; end if;
  if s.free_delivery_over is not null and p_subtotal >= s.free_delivery_over then fee := 0; end if;
  if s.rounding_step is not null and s.rounding_step > 0 then
    fee := ceil(fee / s.rounding_step) * s.rounding_step;
  end if;
  return jsonb_build_object('distance_km', dist, 'fee', fee, 'too_far', false);
end; $$;
revoke execute on function public.calc_delivery_fee(double precision,double precision,numeric) from public;
grant execute on function public.calc_delivery_fee(double precision,double precision,numeric) to anon, authenticated;

create or replace function public.create_order(p_items jsonb, p_lat double precision, p_lng double precision, p_note text, p_phone text, p_mode text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare s public.settings%rowtype; subtotal numeric := 0; fee numeric := 0; total numeric; dist double precision; q jsonb; it jsonb; prod public.products%rowtype; price numeric;
begin
  select * into s from public.settings where published order by id limit 1;
  for it in select * from jsonb_array_elements(p_items) loop
    select * into prod from public.products where id = (it->>'id')::uuid and published;
    if not found then raise exception 'unknown product'; end if;
    price := prod.price;
    subtotal := subtotal + (price * coalesce((it->>'qty')::int,1));
  end loop;
  if p_mode = 'delivery' then
    dist := 6371 * 2 * asin(sqrt(pow(sin(radians(p_lat - s.store_lat)/2),2)+cos(radians(s.store_lat))*cos(radians(p_lat))*pow(sin(radians(p_lng - s.store_lng)/2),2)));
    fee := s.base_fee + (dist * s.price_per_km);
    if fee < s.min_fee then fee := s.min_fee; end if;
    if s.free_delivery_over is not null and subtotal >= s.free_delivery_over then fee := 0; end if;
    if s.rounding_step is not null and s.rounding_step > 0 then fee := ceil(fee/s.rounding_step)*s.rounding_step; end if;
  end if;
  total := subtotal + fee;
  insert into public.orders(items,subtotal,delivery_fee,total,distance_km,lat,lng,note,phone,mode)
  values (p_items,subtotal,fee,total,dist,p_lat,p_lng,p_note,p_phone,p_mode)
  returning id into q;
  return jsonb_build_object('order_id', q, 'subtotal', subtotal, 'fee', fee, 'total', total, 'distance_km', dist);
end; $$;
revoke execute on function public.create_order(jsonb,double precision,double precision,text,text,text) from public;
grant execute on function public.create_order(jsonb,double precision,double precision,text,text,text) to anon, authenticated;

insert into settings (id) values (1) on conflict (id) do nothing;
insert into rooms (name,layout,sort_order,door_store,door_sign) values
  ('Clothing','rail',1,false,null),
  ('Shoes','shelf',2,true,'Shoes'),
  ('Caps','pegs',3,false,null),
  ('Bags','rail',4,false,null)
on conflict do nothing;
" filePath">
C:\Users\user\Documents\trib\schema.sql