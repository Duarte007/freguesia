-- Phase 0: users, stores, members and RLS helpers.
-- Identity comes from Clerk (Third-Party Auth): auth.jwt()->>'sub' = Clerk user id.

create schema if not exists private;

-- ---------- utilities ----------
create or replace function private.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------- users ----------
create type public.platform_role as enum ('customer', 'store_owner', 'super_admin');

create table public.users (
  id uuid primary key default gen_random_uuid(),
  clerk_user_id text not null unique,
  name text not null,
  email text,
  phone_e164 text,
  platform_role public.platform_role not null default 'customer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create trigger users_updated_at before update on public.users
  for each row execute function private.set_updated_at();

-- ---------- RLS helpers (security definer: not subject to RLS, avoid recursion) ----------
create or replace function private.current_user_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.users
  where clerk_user_id = (auth.jwt() ->> 'sub') and deleted_at is null
$$;

create or replace function private.current_platform_role() returns public.platform_role
language sql stable security definer set search_path = '' as $$
  select platform_role from public.users
  where clerk_user_id = (auth.jwt() ->> 'sub') and deleted_at is null
$$;

create or replace function private.is_super_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.current_platform_role() = 'super_admin', false)
$$;

-- ---------- stores ----------
create type public.store_visibility as enum ('public', 'customers_only');
create type public.store_status as enum ('active', 'suspended');
create type public.pix_key_type as enum ('cpf', 'cnpj', 'email', 'phone', 'random');

create table public.stores (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references public.users(id),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(trim(name)) > 0),
  description text,
  logo_url text,
  cover_url text,
  brand_color text,
  cuisine_tags text[] not null default '{}',
  city text,
  neighborhood text,
  lat double precision,
  lng double precision,
  opening_hours jsonb,
  phone text,
  visibility public.store_visibility not null default 'customers_only',
  pix_key_type public.pix_key_type,
  pix_key text,
  pix_receiver_name text,
  pix_receiver_city text,
  default_payment_term_days int not null default 30 check (default_payment_term_days between 0 and 365),
  default_delivery_fee_cents int not null default 0 check (default_delivery_fee_cents >= 0),
  accepts_customer_orders boolean not null default false,
  auto_confirm_receipts boolean not null default false,
  status public.store_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index stores_owner_idx on public.stores(owner_user_id);
create trigger stores_updated_at before update on public.stores
  for each row execute function private.set_updated_at();

create type public.store_member_role as enum ('owner', 'staff');

create table public.store_members (
  store_id uuid not null references public.stores(id) on delete cascade,
  user_id uuid not null references public.users(id),
  role public.store_member_role not null default 'owner',
  created_at timestamptz not null default now(),
  primary key (store_id, user_id)
);
create index store_members_user_idx on public.store_members(user_id);

create table public.store_legal_info (
  store_id uuid primary key references public.stores(id) on delete cascade,
  document_type text check (document_type in ('cpf', 'cnpj')),
  document_number text,
  legal_name text,
  address text,
  updated_at timestamptz not null default now()
);
create trigger store_legal_info_updated_at before update on public.store_legal_info
  for each row execute function private.set_updated_at();

create or replace function private.is_store_member(p_store uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.store_members
    where store_id = p_store and user_id = private.current_user_id()
  )
$$;

create or replace function private.is_store_owner(p_store uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.store_members
    where store_id = p_store and user_id = private.current_user_id() and role = 'owner'
  )
$$;

-- Whoever creates the store becomes an owner member automatically.
create or replace function private.add_store_owner_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.store_members (store_id, user_id, role) values (new.id, new.owner_user_id, 'owner');
  return new;
end $$;
create trigger stores_add_owner after insert on public.stores
  for each row execute function private.add_store_owner_member();

-- ---------- RLS ----------
alter table public.users enable row level security;
alter table public.stores enable row level security;
alter table public.store_members enable row level security;
alter table public.store_legal_info enable row level security;

-- users: each user sees and edits their own profile (without changing the role); super admin sees all.
create policy users_select on public.users for select to authenticated
  using (id = private.current_user_id() or private.is_super_admin());
create policy users_update_self on public.users for update to authenticated
  using (id = private.current_user_id())
  with check (id = private.current_user_id() and platform_role = private.current_platform_role());

-- stores: members and super admin see everything; any signed-in user sees active public stores.
create policy stores_select on public.stores for select to authenticated
  using (
    private.is_store_member(id)
    or private.is_super_admin()
    or (visibility = 'public' and status = 'active' and deleted_at is null)
  );
create policy stores_insert on public.stores for insert to authenticated
  with check (
    owner_user_id = private.current_user_id()
    and private.current_platform_role() in ('store_owner', 'super_admin')
  );
create policy stores_update on public.stores for update to authenticated
  using (private.is_store_owner(id) or private.is_super_admin())
  with check (private.is_store_owner(id) or private.is_super_admin());
-- no delete policy: deletion is a soft delete (deleted_at).

create policy store_members_select on public.store_members for select to authenticated
  using (private.is_store_member(store_id) or private.is_super_admin());
create policy store_members_write on public.store_members for all to authenticated
  using (private.is_store_owner(store_id))
  with check (private.is_store_owner(store_id));

create policy store_legal_info_all on public.store_legal_info for all to authenticated
  using (private.is_store_owner(store_id) or private.is_super_admin())
  with check (private.is_store_owner(store_id) or private.is_super_admin());

-- The role column and the store owner cannot be changed by regular users.
-- (column-level grants: a table grant would cover every column)
revoke update on public.users from anon, authenticated;
grant update (name, email, phone_e164) on public.users to authenticated;
revoke update on public.stores from anon, authenticated;
grant update (slug, name, description, logo_url, cover_url, brand_color, cuisine_tags, city, neighborhood, lat, lng,
  opening_hours, phone, visibility, pix_key_type, pix_key, pix_receiver_name, pix_receiver_city,
  default_payment_term_days, default_delivery_fee_cents, accepts_customer_orders, auto_confirm_receipts, deleted_at)
  on public.stores to authenticated;
-- status (suspending a store) only by super admin through the backend (service role).
revoke insert, update, delete on public.users from anon, authenticated;
grant update (name, email, phone_e164) on public.users to authenticated;

-- Functions in the private schema are not directly callable through the API.
revoke all on schema private from anon, authenticated;
grant usage on schema private to authenticated;
revoke execute on all functions in schema private from public, anon;
grant execute on function private.current_user_id(), private.current_platform_role(), private.is_super_admin(),
  private.is_store_member(uuid), private.is_store_owner(uuid) to authenticated;
