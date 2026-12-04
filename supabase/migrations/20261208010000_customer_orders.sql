-- Phase 4: orders placed by customers through the app. They stay pending until the store accepts
-- (optionally adjusting fee and discount) or rejects them. Prices always come from the database.

alter table public.orders add column if not exists requested_for date;
create index if not exists orders_pending_idx on public.orders(store_id, created_at) where status = 'pending';

-- p_items: [{"variant_id": uuid, "quantity": int}, ...]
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

  -- the first order makes the user a customer of the store
  select id, default_discount_percent into v_customer, v_discount_pct from public.store_customers
  where store_id = p_store_id and user_id = v_user and deleted_at is null;
  if v_customer is null then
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

-- The store accepts (with optional fee/discount adjustments) or rejects a pending order.
create or replace function public.review_order(
  p_order_id uuid,
  p_accept boolean,
  p_reason text default null,
  p_delivery_fee_cents int default null,
  p_discount_cents int default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  o public.orders%rowtype;
  v_fee int;
  v_discount int;
begin
  select * into o from public.orders where id = p_order_id for update;
  if not found or not private.is_store_member(o.store_id) then
    raise exception 'pedido não encontrado' using errcode = '42501';
  end if;
  if o.status <> 'pending' then
    raise exception 'este pedido já foi respondido' using errcode = 'P0001';
  end if;

  if not p_accept then
    if nullif(trim(p_reason), '') is null then
      raise exception 'diga ao cliente o motivo da recusa' using errcode = '22023';
    end if;
    update public.orders set status = 'rejected', rejection_reason = trim(p_reason),
      reviewed_by = private.current_user_id()
    where id = p_order_id;
    perform private.enqueue('order.rejected', o.store_id, jsonb_build_object('order_id', p_order_id));
    return;
  end if;

  v_fee := coalesce(p_delivery_fee_cents, o.delivery_fee_cents);
  v_discount := coalesce(p_discount_cents, o.discount_cents);
  if v_fee < 0 or v_discount < 0 then
    raise exception 'valores inválidos' using errcode = '22023';
  end if;
  v_discount := least(v_discount, o.subtotal_cents);
  update public.orders set
    status = 'confirmed',
    delivery_fee_cents = v_fee,
    discount_cents = v_discount,
    discount_reason = case when v_discount = 0 then null
                           when v_discount = o.discount_cents then o.discount_reason
                           else 'Ajuste da loja' end,
    total_cents = o.subtotal_cents - v_discount + v_fee,
    reviewed_by = private.current_user_id()
  where id = p_order_id;
  perform private.enqueue('order.confirmed', o.store_id, jsonb_build_object('order_id', p_order_id));
end $$;

-- The customer gives up on an order the store has not answered yet.
create or replace function public.cancel_my_order(p_order_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.orders set status = 'cancelled', cancelled_at = now(), rejection_reason = 'Cancelado pelo cliente'
  where id = p_order_id and status = 'pending'
    and store_customer_id in (select private.customer_ids_of_current_user());
  if not found then
    raise exception 'este pedido não pode mais ser cancelado' using errcode = 'P0001';
  end if;
end $$;

-- The store cancels confirmed sales only: pending app orders are answered with review_order, and
-- rejected ones stay as they are.
create or replace function public.cancel_order(p_order_id uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_store uuid;
begin
  select store_id into v_store from public.orders
  where id = p_order_id and invoice_id is null and status = 'confirmed';
  if v_store is null or not private.is_store_member(v_store) then
    raise exception 'pedido não encontrado ou já faturado' using errcode = '42501';
  end if;
  update public.orders set status = 'cancelled', cancelled_at = now(), rejection_reason = p_reason
  where id = p_order_id;
end $$;

revoke execute on function public.place_order(uuid, jsonb, date, text), public.review_order(uuid, boolean, text, int, int),
  public.cancel_my_order(uuid) from public, anon;
grant execute on function public.place_order(uuid, jsonb, date, text), public.review_order(uuid, boolean, text, int, int),
  public.cancel_my_order(uuid) to authenticated;
