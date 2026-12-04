-- Phase 1: store customers, menu (categories, products, variants) and sales.
-- Orders are written only through functions (prices always read from the database).

-- ---------- store customers ----------
create table public.store_customers (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id),
  user_id uuid references public.users(id),
  display_name text not null check (length(trim(display_name)) > 0),
  email text,
  phone_e164 text check (phone_e164 is null or phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  invite_token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  payment_term_days int check (payment_term_days is null or payment_term_days between 0 and 365),
  default_discount_percent numeric(5,2) check (default_discount_percent is null or default_discount_percent between 0 and 100),
  notes text,
  notify_email boolean not null default true,
  notify_whatsapp boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index store_customers_store_user_uq on public.store_customers(store_id, user_id)
  where user_id is not null and deleted_at is null;
create index store_customers_store_idx on public.store_customers(store_id);
create index store_customers_user_idx on public.store_customers(user_id);
create trigger store_customers_updated_at before update on public.store_customers
  for each row execute function private.set_updated_at();

-- store_customers ids of the signed-in user (security definer: avoids RLS recursion)
create or replace function private.customer_ids_of_current_user() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select id from public.store_customers
  where user_id = private.current_user_id() and deleted_at is null
$$;

create or replace function private.is_store_customer(p_store uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.store_customers
    where store_id = p_store and user_id = private.current_user_id() and deleted_at is null
  )
$$;

-- a store's customer can also see the store (even a private one)
drop policy stores_select on public.stores;
create policy stores_select on public.stores for select to authenticated
  using (
    private.is_store_member(id)
    or private.is_super_admin()
    or (private.is_store_customer(id) and deleted_at is null)
    or (visibility = 'public' and status = 'active' and deleted_at is null)
  );

-- ---------- menu ----------
create table public.product_categories (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id),
  name text not null check (length(trim(name)) > 0),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index product_categories_store_idx on public.product_categories(store_id);
create trigger product_categories_updated_at before update on public.product_categories
  for each row execute function private.set_updated_at();

create table public.products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id),
  category_id uuid references public.product_categories(id),
  name text not null check (length(trim(name)) > 0),
  description text,
  image_url text,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index products_store_idx on public.products(store_id);
create trigger products_updated_at before update on public.products
  for each row execute function private.set_updated_at();

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id),
  store_id uuid not null references public.stores(id),
  name text not null check (length(trim(name)) > 0),
  price_cents int not null check (price_cents >= 0),
  sku text,
  is_default boolean not null default false,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index product_variants_product_idx on public.product_variants(product_id);
create trigger product_variants_updated_at before update on public.product_variants
  for each row execute function private.set_updated_at();

-- the variant belongs to the product's store
create or replace function private.check_variant_store() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.products p where p.id = new.product_id and p.store_id = new.store_id) then
    raise exception 'variação e produto de lojas diferentes' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger product_variants_store_check before insert or update on public.product_variants
  for each row execute function private.check_variant_store();

-- the product's category belongs to the same store
create or replace function private.check_product_category_store() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.category_id is not null and not exists (
    select 1 from public.product_categories c where c.id = new.category_id and c.store_id = new.store_id
  ) then
    raise exception 'categoria de outra loja' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger products_category_check before insert or update on public.products
  for each row execute function private.check_product_category_store();

-- ---------- orders ----------
create type public.order_source as enum ('owner', 'customer');
create type public.order_status as enum ('pending', 'confirmed', 'rejected', 'cancelled');

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id),
  store_customer_id uuid not null references public.store_customers(id),
  source public.order_source not null,
  status public.order_status not null,
  ordered_at timestamptz not null default now(),
  notes text,
  subtotal_cents int not null check (subtotal_cents >= 0),
  discount_cents int not null default 0 check (discount_cents >= 0),
  discount_reason text,
  delivery_fee_cents int not null default 0 check (delivery_fee_cents >= 0),
  total_cents int not null check (total_cents >= 0),
  invoice_id uuid,
  created_by uuid references public.users(id),
  reviewed_by uuid references public.users(id),
  rejection_reason text,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (discount_cents <= subtotal_cents),
  check (total_cents = subtotal_cents - discount_cents + delivery_fee_cents)
);
create index orders_store_customer_idx on public.orders(store_id, store_customer_id, ordered_at desc);
create trigger orders_updated_at before update on public.orders
  for each row execute function private.set_updated_at();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id),
  variant_id uuid not null references public.product_variants(id),
  product_name_snapshot text not null,
  variant_name_snapshot text not null,
  unit_price_cents_snapshot int not null check (unit_price_cents_snapshot >= 0),
  quantity int not null check (quantity > 0),
  line_total_cents int not null check (line_total_cents >= 0),
  created_at timestamptz not null default now()
);
create index order_items_order_idx on public.order_items(order_id);

-- ---------- RLS ----------
alter table public.store_customers enable row level security;
alter table public.product_categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- store_customers: only members (and super admin) read the table, because it holds the owner's private
-- notes. Customers read their own accounts through public.my_customer_accounts().
create policy store_customers_select on public.store_customers for select to authenticated
  using (private.is_store_member(store_id) or private.is_super_admin());
create policy store_customers_insert on public.store_customers for insert to authenticated
  with check (private.is_store_member(store_id));
create policy store_customers_update on public.store_customers for update to authenticated
  using (private.is_store_member(store_id))
  with check (private.is_store_member(store_id));

-- menu reads: members (everything), store customers and public stores (active only)
create or replace function private.can_view_catalog(p_store uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.stores s
    where s.id = p_store and s.deleted_at is null and s.status = 'active'
      and (s.visibility = 'public' or private.is_store_customer(s.id))
  )
$$;

create policy product_categories_select on public.product_categories for select to authenticated
  using (private.is_store_member(store_id) or private.is_super_admin()
    or (deleted_at is null and private.can_view_catalog(store_id)));
create policy product_categories_write on public.product_categories for insert to authenticated
  with check (private.is_store_member(store_id));
create policy product_categories_update on public.product_categories for update to authenticated
  using (private.is_store_member(store_id)) with check (private.is_store_member(store_id));

create policy products_select on public.products for select to authenticated
  using (private.is_store_member(store_id) or private.is_super_admin()
    or (is_active and deleted_at is null and private.can_view_catalog(store_id)));
create policy products_insert on public.products for insert to authenticated
  with check (private.is_store_member(store_id));
create policy products_update on public.products for update to authenticated
  using (private.is_store_member(store_id)) with check (private.is_store_member(store_id));

create policy product_variants_select on public.product_variants for select to authenticated
  using (private.is_store_member(store_id) or private.is_super_admin()
    or (is_active and deleted_at is null and private.can_view_catalog(store_id)));
create policy product_variants_insert on public.product_variants for insert to authenticated
  with check (private.is_store_member(store_id));
create policy product_variants_update on public.product_variants for update to authenticated
  using (private.is_store_member(store_id)) with check (private.is_store_member(store_id));

-- orders: readable by members and by the owning customer; written only by the functions below.
create policy orders_select on public.orders for select to authenticated
  using (private.is_store_member(store_id) or private.is_super_admin()
    or store_customer_id in (select private.customer_ids_of_current_user()));
create policy order_items_select on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id));

-- no deletes anywhere: soft delete via deleted_at
revoke delete on public.store_customers, public.product_categories, public.products, public.product_variants
  from anon, authenticated;
revoke insert, update, delete on public.orders, public.order_items from anon, authenticated;
revoke all on public.store_customers, public.product_categories, public.products, public.product_variants,
  public.orders, public.order_items from anon;
-- columns that cannot change through the API
revoke insert, update on public.store_customers from authenticated;
-- user_id and invite_token are set only by accept_store_invite / defaults, never by members
grant insert (store_id, display_name, email, phone_e164, payment_term_days, default_discount_percent, notes,
  notify_email, notify_whatsapp) on public.store_customers to authenticated;
grant update (display_name, email, phone_e164, payment_term_days, default_discount_percent, notes,
  notify_email, notify_whatsapp, deleted_at) on public.store_customers to authenticated;
revoke update on public.products from authenticated;
grant update (category_id, name, description, image_url, is_active, sort_order, deleted_at) on public.products to authenticated;
revoke update on public.product_variants from authenticated;
grant update (name, price_cents, sku, is_default, is_active, sort_order, deleted_at) on public.product_variants to authenticated;
revoke update on public.product_categories from authenticated;
grant update (name, sort_order, deleted_at) on public.product_categories to authenticated;

-- ---------- sale entered by the store owner ----------
-- p_items: [{"variant_id": uuid, "quantity": int}, ...]
-- discount: fixed amount (p_discount_cents) OR percentage (p_discount_percent); never above the subtotal.
-- delivery fee: when null, the store default is used.
create or replace function public.register_sale(
  p_store_id uuid,
  p_store_customer_id uuid,
  p_items jsonb,
  p_discount_cents int default null,
  p_discount_percent numeric default null,
  p_discount_reason text default null,
  p_delivery_fee_cents int default null,
  p_ordered_at timestamptz default null,
  p_notes text default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_order_id uuid;
  v_subtotal int := 0;
  v_discount int := 0;
  v_fee int;
  v_item jsonb;
  v_qty int;
  v_variant record;
begin
  if not private.is_store_member(p_store_id) then
    raise exception 'sem permissão nesta loja' using errcode = '42501';
  end if;
  if not exists (select 1 from public.store_customers c
                 where c.id = p_store_customer_id and c.store_id = p_store_id and c.deleted_at is null) then
    raise exception 'cliente não pertence à loja' using errcode = '23514';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'pedido sem itens' using errcode = '22023';
  end if;
  if p_discount_cents is not null and p_discount_percent is not null then
    raise exception 'informe desconto em valor ou em percentual, não os dois' using errcode = '22023';
  end if;

  insert into public.orders (store_id, store_customer_id, source, status, ordered_at, notes,
    subtotal_cents, discount_cents, discount_reason, delivery_fee_cents, total_cents, created_by, reviewed_by)
  values (p_store_id, p_store_customer_id, 'owner', 'confirmed', coalesce(p_ordered_at, now()), p_notes,
    0, 0, null, 0, 0, private.current_user_id(), private.current_user_id())
  returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'quantity')::int;
    if v_qty is null or v_qty <= 0 then
      raise exception 'quantidade inválida' using errcode = '22023';
    end if;
    select v.id, v.name, v.price_cents, p.id as product_id, p.name as product_name into v_variant
    from public.product_variants v join public.products p on p.id = v.product_id
    where v.id = (v_item ->> 'variant_id')::uuid and v.store_id = p_store_id
      and v.deleted_at is null and p.deleted_at is null and v.is_active and p.is_active;
    if not found then
      raise exception 'produto fora do cardápio ou de outra loja' using errcode = '23514';
    end if;
    insert into public.order_items (order_id, product_id, variant_id, product_name_snapshot, variant_name_snapshot,
      unit_price_cents_snapshot, quantity, line_total_cents)
    values (v_order_id, v_variant.product_id, v_variant.id, v_variant.product_name, v_variant.name,
      v_variant.price_cents, v_qty, v_variant.price_cents * v_qty);
    v_subtotal := v_subtotal + v_variant.price_cents * v_qty;
  end loop;

  if p_discount_cents is not null then
    v_discount := greatest(p_discount_cents, 0);
  elsif p_discount_percent is not null then
    if p_discount_percent < 0 or p_discount_percent > 100 then
      raise exception 'percentual de desconto inválido' using errcode = '22023';
    end if;
    v_discount := round(v_subtotal * p_discount_percent / 100.0)::int;
  end if;
  v_discount := least(v_discount, v_subtotal);

  select coalesce(p_delivery_fee_cents, s.default_delivery_fee_cents) into v_fee
  from public.stores s where s.id = p_store_id;
  if v_fee < 0 then
    raise exception 'taxa de entrega inválida' using errcode = '22023';
  end if;

  update public.orders set
    subtotal_cents = v_subtotal,
    discount_cents = v_discount,
    discount_reason = case when v_discount > 0 then p_discount_reason end,
    delivery_fee_cents = v_fee,
    total_cents = v_subtotal - v_discount + v_fee
  where id = v_order_id;

  return v_order_id;
end $$;

-- cancel a sale that is not invoiced yet
create or replace function public.cancel_order(p_order_id uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_store uuid;
begin
  select store_id into v_store from public.orders where id = p_order_id and invoice_id is null and status <> 'cancelled';
  if v_store is null or not private.is_store_member(v_store) then
    raise exception 'pedido não encontrado ou já faturado' using errcode = '42501';
  end if;
  update public.orders set status = 'cancelled', cancelled_at = now(), rejection_reason = p_reason
  where id = p_order_id;
end $$;

-- ---------- customer balance (before invoices: confirmed sales not invoiced yet) ----------
create view public.v_customer_balance with (security_invoker = true) as
select
  c.store_id,
  c.id as store_customer_id,
  coalesce(sum(o.total_cents) filter (where o.status = 'confirmed' and o.invoice_id is null), 0)::int as unbilled_cents,
  count(o.id) filter (where o.status = 'confirmed' and o.invoice_id is null)::int as unbilled_orders,
  max(o.ordered_at) filter (where o.status = 'confirmed') as last_order_at
from public.store_customers c
left join public.orders o on o.store_customer_id = c.id
where c.deleted_at is null
group by c.store_id, c.id;

grant select on public.v_customer_balance to authenticated;

revoke execute on function public.register_sale(uuid, uuid, jsonb, int, numeric, text, int, timestamptz, text) from public, anon;
grant execute on function public.register_sale(uuid, uuid, jsonb, int, numeric, text, int, timestamptz, text) to authenticated;
revoke execute on function public.cancel_order(uuid, text) from public, anon;
grant execute on function public.cancel_order(uuid, text) to authenticated;
revoke execute on all functions in schema private from public, anon;
grant execute on function private.customer_ids_of_current_user(), private.is_store_customer(uuid),
  private.can_view_catalog(uuid) to authenticated;

-- slugs are unique across all stores; RLS would hide other owners' private stores.
create or replace function public.is_store_slug_taken(p_slug text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.stores where slug = p_slug)
$$;
revoke execute on function public.is_store_slug_taken(text) from public, anon;
grant execute on function public.is_store_slug_taken(text) to authenticated;

-- ---------- customer invites ----------
-- The owner shares a link with the customer record's invite_token. The signed-in person who opens it
-- is linked to that record (single use: the token rotates after linking).
-- Errors use P0001 so their (Portuguese, user-facing) message reaches the UI.
create or replace function public.preview_store_invite(p_token text)
returns table (store_name text, customer_name text, linked_to_me boolean, linked_to_other boolean)
language sql stable security definer set search_path = '' as $$
  select s.name, c.display_name,
         c.user_id is not null and c.user_id = private.current_user_id(),
         c.user_id is not null and c.user_id is distinct from private.current_user_id()
  from public.store_customers c
  join public.stores s on s.id = c.store_id
  where c.invite_token = p_token and c.deleted_at is null and s.deleted_at is null
$$;

create or replace function public.accept_store_invite(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.current_user_id();
  v_row public.store_customers%rowtype;
begin
  if v_me is null then
    raise exception 'faça login para aceitar o convite' using errcode = 'P0001';
  end if;
  select * into v_row from public.store_customers
  where invite_token = p_token and deleted_at is null for update;
  if not found then
    raise exception 'convite inválido ou já usado' using errcode = 'P0001';
  end if;
  if v_row.user_id = v_me then
    return v_row.store_id;
  end if;
  if v_row.user_id is not null then
    raise exception 'este convite já foi usado por outra pessoa' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.store_customers
             where store_id = v_row.store_id and user_id = v_me and deleted_at is null) then
    raise exception 'você já é cliente desta loja com outro cadastro' using errcode = 'P0001';
  end if;
  update public.store_customers
  set user_id = v_me,
      invite_token = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
  where id = v_row.id;
  return v_row.store_id;
end $$;

revoke execute on function public.preview_store_invite(text) from public, anon;
grant execute on function public.preview_store_invite(text) to authenticated;
revoke execute on function public.accept_store_invite(text) from public, anon;
grant execute on function public.accept_store_invite(text) to authenticated;

-- ---------- menu writes ----------
-- Saves a product and its variants in one transaction (security invoker: RLS and column grants apply).
-- p_variants: [{"id": uuid|null, "name": text, "price_cents": int, "is_default": bool, "is_active": bool}, ...]
-- Variants missing from the list are soft-deleted. Optionally creates a new category first.
create or replace function public.save_product(
  p_store_id uuid,
  p_product_id uuid,
  p_category_id uuid,
  p_new_category text,
  p_name text,
  p_description text,
  p_is_active boolean,
  p_variants jsonb
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid := p_product_id;
  v_category uuid := p_category_id;
  v_keep uuid[];
  v jsonb;
  v_pos int := 0;
begin
  if p_variants is null or jsonb_typeof(p_variants) <> 'array' or jsonb_array_length(p_variants) = 0 then
    raise exception 'cadastre ao menos um tamanho/preço' using errcode = 'P0001';
  end if;
  if nullif(trim(coalesce(p_new_category, '')), '') is not null then
    insert into public.product_categories (store_id, name) values (p_store_id, trim(p_new_category))
    returning id into v_category;
  end if;

  if v_id is null then
    insert into public.products (store_id, category_id, name, description, is_active)
    values (p_store_id, v_category, p_name, p_description, p_is_active)
    returning id into v_id;
  else
    update public.products
    set category_id = v_category, name = p_name, description = p_description, is_active = p_is_active
    where id = v_id and store_id = p_store_id and deleted_at is null;
    if not found then
      raise exception 'produto não encontrado' using errcode = 'P0001';
    end if;
  end if;

  select coalesce(array_agg((e ->> 'id')::uuid) filter (where nullif(e ->> 'id', '') is not null), '{}')
  into v_keep from jsonb_array_elements(p_variants) e;

  update public.product_variants set deleted_at = now(), is_default = false
  where product_id = v_id and deleted_at is null and not (id = any (v_keep));
  update public.product_variants set is_default = false where product_id = v_id and is_default;

  for v in select * from jsonb_array_elements(p_variants) loop
    if nullif(v ->> 'id', '') is not null then
      update public.product_variants
      set name = v ->> 'name', price_cents = (v ->> 'price_cents')::int, is_default = (v ->> 'is_default')::boolean,
          is_active = (v ->> 'is_active')::boolean, sort_order = v_pos
      where id = (v ->> 'id')::uuid and product_id = v_id and deleted_at is null;
      if not found then
        raise exception 'tamanho/preço não encontrado neste produto' using errcode = 'P0001';
      end if;
    else
      insert into public.product_variants (product_id, store_id, name, price_cents, is_default, is_active, sort_order)
      values (v_id, p_store_id, v ->> 'name', (v ->> 'price_cents')::int, (v ->> 'is_default')::boolean,
              (v ->> 'is_active')::boolean, v_pos);
    end if;
    v_pos := v_pos + 1;
  end loop;
  return v_id;
end $$;
revoke execute on function public.save_product(uuid, uuid, uuid, text, text, text, boolean, jsonb) from public, anon;
grant execute on function public.save_product(uuid, uuid, uuid, text, text, text, boolean, jsonb) to authenticated;

-- ---------- aggregates ----------
-- Month/period totals computed in the database so lists can stay paginated.
create or replace function public.sales_summary(p_store_id uuid, p_from timestamptz, p_to timestamptz)
returns table (confirmed_orders int, total_cents bigint)
language sql stable security invoker set search_path = '' as $$
  select count(*)::int, coalesce(sum(o.total_cents), 0)::bigint
  from public.orders o
  where o.store_id = p_store_id and o.status = 'confirmed' and o.ordered_at >= p_from and o.ordered_at < p_to
$$;
revoke execute on function public.sales_summary(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.sales_summary(uuid, timestamptz, timestamptz) to authenticated;

-- The signed-in customer's accounts (one per store) with balances, without exposing the owner's notes.
create or replace function public.my_customer_accounts()
returns table (store_customer_id uuid, store_id uuid, store_name text, store_slug text, display_name text,
  unbilled_cents int, unbilled_orders int, last_order_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.id, s.id, s.name, s.slug, c.display_name,
    coalesce(sum(o.total_cents) filter (where o.status = 'confirmed' and o.invoice_id is null), 0)::int,
    (count(o.id) filter (where o.status = 'confirmed' and o.invoice_id is null))::int,
    max(o.ordered_at) filter (where o.status = 'confirmed')
  from public.store_customers c
  join public.stores s on s.id = c.store_id and s.deleted_at is null
  left join public.orders o on o.store_customer_id = c.id
  where c.user_id = private.current_user_id() and c.deleted_at is null
  group by c.id, s.id
  order by s.name
$$;
revoke execute on function public.my_customer_accounts() from public, anon;
grant execute on function public.my_customer_accounts() to authenticated;
