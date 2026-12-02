create table if not exists public.store_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.store_admins enable row level security;

create or replace function public.is_store_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.store_admins
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_store_admin() from public;
grant execute on function public.is_store_admin() to anon, authenticated;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 120),
  description text not null default '',
  category text not null default '',
  price numeric(12, 2) check (price is null or price >= 0),
  currency text not null default 'NGN' check (currency = 'NGN'),
  image_path text,
  is_available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;

create or replace function public.set_product_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_product_updated_at on public.products;
create trigger set_product_updated_at
before update on public.products
for each row execute function public.set_product_updated_at();

alter table public.products enable row level security;

drop policy if exists "Public can read available products" on public.products;
create policy "Public can read available products"
on public.products for select
to anon, authenticated
using (is_available or (select public.is_store_admin()));

drop policy if exists "Store owners can add products" on public.products;
create policy "Store owners can add products"
on public.products for insert
to authenticated
with check ((select public.is_store_admin()));

drop policy if exists "Store owners can update products" on public.products;
create policy "Store owners can update products"
on public.products for update
to authenticated
using ((select public.is_store_admin()))
with check ((select public.is_store_admin()));

drop policy if exists "Store owners can delete products" on public.products;
create policy "Store owners can delete products"
on public.products for delete
to authenticated
using ((select public.is_store_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Product images are publicly viewable" on storage.objects;
drop policy if exists "Store owners can list product images" on storage.objects;
create policy "Store owners can list product images"
on storage.objects for select
to authenticated
using (
  bucket_id = 'product-images'
  and (select public.is_store_admin())
);

drop policy if exists "Store owners can upload product images" on storage.objects;
create policy "Store owners can upload product images"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'product-images'
  and (select public.is_store_admin())
);

drop policy if exists "Store owners can update product images" on storage.objects;
create policy "Store owners can update product images"
on storage.objects for update
to authenticated
using (
  bucket_id = 'product-images'
  and (select public.is_store_admin())
)
with check (
  bucket_id = 'product-images'
  and (select public.is_store_admin())
);

drop policy if exists "Store owners can delete product images" on storage.objects;
create policy "Store owners can delete product images"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'product-images'
  and (select public.is_store_admin())
);
