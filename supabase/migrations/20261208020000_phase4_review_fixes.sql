-- Review fixes for the phase 4 functions:
-- * place_order: a customer the store removed cannot come back by ordering, and an existing customer
--   record without an account (same email) is linked instead of creating a duplicate.
-- * search_stores: the query is matched literally (no LIKE wildcards from user input).

create or replace function public.place_order(
  p_store_id uuid,
  p_items jsonb,
  p_requested_for date default null,
  p_notes text default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := private.current_user_id();
  v_store public.stores%rowtype;
  v_customer uuid;
  v_email text;
  v_discount_pct numeric;
  v_order_id uuid;
  v_subtotal int := 0;
  v_discount int := 0;
  v_item jsonb;
  v_qty int;
  v_variant record;
  v_today date := private.today_sp();
begin
  if v_user is null then
    raise exception 'entre na sua conta para fazer pedidos' using errcode = '42501';
  end if;
  select * into v_store from public.stores where id = p_store_id and deleted_at is null and status = 'active';
  if not found or not private.can_view_storefront(p_store_id) then
    raise exception 'loja não encontrada' using errcode = '42501';
  end if;
  if not v_store.accepts_customer_orders then
    raise exception 'esta loja não está recebendo pedidos pelo app' using errcode = 'P0001';
  end if;
  if private.is_store_member(p_store_id) then
    raise exception 'você faz parte desta loja: lance a venda pela venda rápida' using errcode = 'P0001';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'pedido sem itens' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) > 50 then
    raise exception 'itens demais num pedido só' using errcode = '22023';
  end if;
  if p_requested_for is not null and (p_requested_for < v_today or p_requested_for > v_today + 30) then
    raise exception 'escolha uma data entre hoje e os próximos 30 dias' using errcode = '22023';
  end if;
  if length(coalesce(p_notes, '')) > 500 then
    raise exception 'observação muito longa' using errcode = '22023';
  end if;

  -- a customer the store removed does not come back by ordering
  if exists (select 1 from public.store_customers
             where store_id = p_store_id and user_id = v_user and deleted_at is not null)
     and not exists (select 1 from public.store_customers
                     where store_id = p_store_id and user_id = v_user and deleted_at is null) then
    raise exception 'esta loja não está aceitando seus pedidos pelo app: fale com ela' using errcode = 'P0001';
  end if;

  select id, default_discount_percent into v_customer, v_discount_pct from public.store_customers
  where store_id = p_store_id and user_id = v_user and deleted_at is null;
  if v_customer is null then
    -- the store may already track this person (credit entered before they had an account): link by email
    select u.email into v_email from public.users u where u.id = v_user;
    if v_email is not null then
      select c.id, c.default_discount_percent into v_customer, v_discount_pct from public.store_customers c
      where c.store_id = p_store_id and c.user_id is null and c.deleted_at is null and lower(c.email) = lower(v_email)
      order by c.created_at
      limit 1
      for update;
      if v_customer is not null then
        update public.store_customers set user_id = v_user where id = v_customer;
      end if;
    end if;
  end if;
  if v_customer is null then
    -- otherwise the first order makes the user a customer of the store
    insert into public.store_customers (store_id, user_id, display_name, email, phone_e164)
    select p_store_id, u.id, coalesce(nullif(trim(u.name), ''), split_part(u.email, '@', 1), 'Cliente'), u.email, u.phone_e164
    from public.users u where u.id = v_user
    returning id into v_customer;
  end if;

  if (select count(*) from public.orders where store_customer_id = v_customer and status = 'pending') >= 10 then
    raise exception 'você já tem 10 pedidos esperando a loja responder' using errcode = 'P0001';
  end if;

  insert into public.orders (store_id, store_customer_id, source, status, ordered_at, requested_for, notes,
    subtotal_cents, discount_cents, delivery_fee_cents, total_cents, created_by)
  values (p_store_id, v_customer, 'customer', 'pending', now(), p_requested_for, nullif(trim(p_notes), ''),
    0, 0, 0, 0, v_user)
  returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'quantity')::int;
    if v_qty is null or v_qty <= 0 or v_qty > 99 then
      raise exception 'quantidade inválida' using errcode = '22023';
    end if;
    select v.id, v.name, v.price_cents, p.id as product_id, p.name as product_name into v_variant
    from public.product_variants v join public.products p on p.id = v.product_id
    where v.id = (v_item ->> 'variant_id')::uuid and v.store_id = p_store_id
      and v.deleted_at is null and p.deleted_at is null and v.is_active and p.is_active;
    if not found then
      raise exception 'um dos produtos saiu do cardápio: atualize a página' using errcode = '23514';
    end if;
    insert into public.order_items (order_id, product_id, variant_id, product_name_snapshot, variant_name_snapshot,
      unit_price_cents_snapshot, quantity, line_total_cents)
    values (v_order_id, v_variant.product_id, v_variant.id, v_variant.product_name, v_variant.name,
      v_variant.price_cents, v_qty, v_variant.price_cents * v_qty);
    v_subtotal := v_subtotal + v_variant.price_cents * v_qty;
  end loop;

  if v_discount_pct is not null then
    v_discount := least(round(v_subtotal * v_discount_pct / 100.0)::int, v_subtotal);
  end if;

  update public.orders set
    subtotal_cents = v_subtotal,
    discount_cents = v_discount,
    discount_reason = case when v_discount > 0 then 'Desconto de cliente' end,
    delivery_fee_cents = v_store.default_delivery_fee_cents,
    total_cents = v_subtotal - v_discount + v_store.default_delivery_fee_cents
  where id = v_order_id;

  perform private.enqueue('order.placed', p_store_id, jsonb_build_object('order_id', v_order_id));
  return v_order_id;
end $$;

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
        case when strpos(b.n_text, (select t from q)) > 0 then 0.6::real else 0::real end,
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

