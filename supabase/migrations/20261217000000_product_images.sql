-- Product photos.
-- Files live in the public "product-images" bucket (the storefront is public, visitors see the photos).
-- Uploads and deletes go through the server with the service role after the app checks that the user
-- manages the store; the row only keeps the object path, and the check below pins it to the product's own
-- folder, so a product can never point at another store's file or at an outside URL.
-- (products.image_url from phase 1 was never used and stays empty.)

alter table public.products add column if not exists image_path text;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'products_image_path_format') then
    alter table public.products add constraint products_image_path_format check (
      image_path is null
      or image_path ~ ('^' || store_id::text || '/' || id::text || '/[A-Za-z0-9-]{8,64}\.(webp|jpg|png)$')
    );
  end if;
end $$;

-- RLS (products_update) already limits updates to store members; this only opens the new column.
grant update (image_path) on public.products to authenticated;

-- Public storefront: same as before, plus each product's photo path.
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
        'image_path', p.image_path,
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

-- ---------- storage (product photos) ----------
-- Public read; 2 MB per file (the app shrinks photos in the browser before sending, to about 200 KB).
do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'storage')
     and exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
                 where n.nspname = 'storage' and c.relname = 'buckets') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('product-images', 'product-images', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
    on conflict (id) do nothing;
  end if;
end $$;
