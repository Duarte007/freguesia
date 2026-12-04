-- Phase 4: public storefront (search, public store page) and favorite stores.
-- Visitors (anon) and signed-in users read public stores only through the functions below, which
-- return safe columns: no Pix key, legal data or customers.

create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;

-- lower + unaccent, immutable so it can be indexed
create or replace function private.normalize(p text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select lower(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(p, '')))
$$;

create index if not exists stores_name_trgm_idx on public.stores
  using gin (private.normalize(name) extensions.gin_trgm_ops);
create index if not exists products_name_trgm_idx on public.products
  using gin (private.normalize(name) extensions.gin_trgm_ops);

-- ---------- favorites ----------
create table public.store_favorites (
  user_id uuid not null references public.users(id),
  store_id uuid not null references public.stores(id),
  created_at timestamptz not null default now(),
  primary key (user_id, store_id)
);
create index store_favorites_store_idx on public.store_favorites(store_id);
alter table public.store_favorites enable row level security;

create policy store_favorites_select on public.store_favorites for select to authenticated
  using (user_id = private.current_user_id());
create policy store_favorites_insert on public.store_favorites for insert to authenticated
  with check (user_id = private.current_user_id() and exists (select 1 from public.stores s where s.id = store_id));
create policy store_favorites_delete on public.store_favorites for delete to authenticated
  using (user_id = private.current_user_id());
revoke all on public.store_favorites from anon;
revoke update on public.store_favorites from authenticated;

-- A store page is visible when the store is active and public, or the user is its customer or member.
create or replace function private.can_view_storefront(p_store uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.stores s
    where s.id = p_store and s.deleted_at is null
      and ((s.status = 'active' and (s.visibility = 'public' or private.is_store_customer(s.id)))
           or private.is_store_member(s.id))
  )
$$;

-- ---------- search ----------
-- Public stores matching the query by store name, description, cuisine tags or product name
-- (accent- and typo-tolerant). Without a query: favorites first, then by name.
create or replace function public.search_stores(
  p_query text default null,
  p_cuisine text default null,
  p_neighborhood text default null,
  p_limit int default 50
) returns table (
  id uuid, slug text, name text, description text, brand_color text, cuisine_tags text[], city text,
  neighborhood text, opening_hours jsonb, accepts_customer_orders boolean, default_delivery_fee_cents int,
  min_price_cents int, is_favorite boolean, score real
)
language sql stable security definer set search_path = '' as $$
  with q as (select nullif(trim(private.normalize(p_query)), '') as t),
  base as (
    select s.*, private.normalize(s.name) as n_name,
      private.normalize(concat_ws(' ', s.description, array_to_string(s.cuisine_tags, ' '), s.neighborhood, s.city)) as n_text
    from public.stores s
    where s.deleted_at is null and s.status = 'active' and s.visibility = 'public'
      and (p_cuisine is null or p_cuisine = any(s.cuisine_tags))
      and (p_neighborhood is null or private.normalize(s.neighborhood) = private.normalize(p_neighborhood))
  ),
  scored as (
    select b.*,
      case when (select t from q) is null then 0::real else greatest(
        extensions.word_similarity((select t from q), b.n_name),
        case when b.n_text like '%' || (select t from q) || '%' then 0.6::real else 0::real end,
        coalesce((select max(extensions.word_similarity((select t from q), private.normalize(p.name)))
                  from public.products p
                  where p.store_id = b.id and p.is_active and p.deleted_at is null), 0)
      ) end as score
    from base b
  )
  select sc.id, sc.slug, sc.name, sc.description, sc.brand_color, sc.cuisine_tags, sc.city, sc.neighborhood,
    sc.opening_hours, sc.accepts_customer_orders, sc.default_delivery_fee_cents,
    (select min(v.price_cents)::int from public.product_variants v join public.products p on p.id = v.product_id
     where v.store_id = sc.id and v.is_active and v.deleted_at is null and p.is_active and p.deleted_at is null),
    exists (select 1 from public.store_favorites f where f.store_id = sc.id and f.user_id = private.current_user_id()),
    sc.score
  from scored sc
  where (select t from q) is null or sc.score >= 0.4
  order by sc.score desc,
    exists (select 1 from public.store_favorites f where f.store_id = sc.id and f.user_id = private.current_user_id()) desc,
    sc.name
  limit least(greatest(coalesce(p_limit, 50), 1), 100)
$$;

-- Neighborhoods that have public stores (filter chips)
create or replace function public.storefront_neighborhoods() returns table (neighborhood text, stores int)
language sql stable security definer set search_path = '' as $$
  select min(s.neighborhood), count(*)::int from public.stores s
  where s.deleted_at is null and s.status = 'active' and s.visibility = 'public' and nullif(trim(s.neighborhood), '') is not null
  group by private.normalize(s.neighborhood)
  order by 2 desc, 1
$$;

-- ---------- store page ----------
-- Store (safe columns) with its active menu, or null when the user may not see it.
create or replace function public.storefront(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  s public.stores%rowtype;
begin
  select * into s from public.stores where slug = p_slug and deleted_at is null;
  if not found or not private.can_view_storefront(s.id) then
    return null;
  end if;
  return jsonb_build_object(
    'id', s.id, 'slug', s.slug, 'name', s.name, 'description', s.description, 'brand_color', s.brand_color,
    'cuisine_tags', to_jsonb(s.cuisine_tags), 'city', s.city, 'neighborhood', s.neighborhood, 'phone', s.phone,
    'opening_hours', s.opening_hours, 'visibility', s.visibility,
    'accepts_customer_orders', s.accepts_customer_orders and s.status = 'active',
    'default_delivery_fee_cents', s.default_delivery_fee_cents,
    'is_favorite', exists (select 1 from public.store_favorites f where f.store_id = s.id and f.user_id = private.current_user_id()),
    'is_customer', private.is_store_customer(s.id),
    'is_member', private.is_store_member(s.id),
    'categories', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.sort_order, c.name)
      from public.product_categories c where c.store_id = s.id and c.deleted_at is null), '[]'::jsonb),
    'products', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'category_id', p.category_id, 'name', p.name, 'description', p.description,
        'variants', (select jsonb_agg(jsonb_build_object('id', v.id, 'name', v.name, 'price_cents', v.price_cents,
                                                          'is_default', v.is_default)
                                      order by v.sort_order, v.price_cents)
                     from public.product_variants v
                     where v.product_id = p.id and v.is_active and v.deleted_at is null)
      ) order by p.sort_order, p.name)
      from public.products p
      where p.store_id = s.id and p.is_active and p.deleted_at is null
        and exists (select 1 from public.product_variants v where v.product_id = p.id and v.is_active and v.deleted_at is null)
    ), '[]'::jsonb)
  );
end $$;

revoke execute on function public.search_stores(text, text, text, int), public.storefront_neighborhoods(),
  public.storefront(text) from public;
grant execute on function public.search_stores(text, text, text, int), public.storefront_neighborhoods(),
  public.storefront(text) to anon, authenticated;
revoke execute on function private.normalize(text), private.can_view_storefront(uuid) from public, anon;
grant execute on function private.normalize(text), private.can_view_storefront(uuid) to authenticated;
-- anon needs the helpers used inside the security definer functions only through the definer: nothing else.
grant usage on schema extensions to anon, authenticated;
