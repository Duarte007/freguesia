-- Phase 1 tests: customers, menu and sales.
begin;
select plan(28);

insert into public.users (id, clerk_user_id, name, platform_role) values
  ('00000000-0000-0000-0000-000000000001', 'user_tia', 'Tia', 'store_owner'),
  ('00000000-0000-0000-0000-000000000002', 'user_ana', 'Ana', 'customer'),
  ('00000000-0000-0000-0000-000000000003', 'user_bia', 'Bia', 'customer'),
  ('00000000-0000-0000-0000-000000000004', 'user_outro', 'Outro dono', 'store_owner');

insert into public.stores (id, owner_user_id, slug, name, visibility, default_delivery_fee_cents) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'tia', 'Marmitas da Tia', 'customers_only', 300),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000004', 'outro', 'Outro', 'customers_only', 0);

insert into public.store_customers (id, store_id, user_id, display_name) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', 'Ana'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003', 'Bia'),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', null, 'Cliente do outro');

insert into public.products (id, store_id, name, is_active) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Marmita', true),
  ('30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'Lasanha (fora do cardápio)', false),
  ('30000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', 'Produto do outro', true);
insert into public.product_variants (id, product_id, store_id, name, price_cents, is_default) values
  ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'P', 1500, true),
  ('40000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'G', 2000, false),
  ('40000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', 'Único', 999, true);

select throws_ok($$ insert into public.product_variants (product_id, store_id, name, price_cents)
  values ('30000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', 'x', 1) $$,
  '23514', null, 'variant cannot point to another store''s product');

create function pg_temp.login(sub text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', sub, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;

-- ===== Owner =====
select pg_temp.login('user_tia');
select is((select count(*)::int from public.store_customers), 2, 'owner only sees their own store''s customers');
select is((select count(*)::int from public.products), 2, 'owner sees every store product, including inactive ones');
select lives_ok($$ insert into public.store_customers (store_id, display_name, phone_e164)
  values ('10000000-0000-0000-0000-000000000001', 'Carla', '+5531999990000') $$, 'owner registers a customer without an account');
select throws_ok($$ insert into public.store_customers (store_id, display_name)
  values ('10000000-0000-0000-0000-000000000002', 'Intruso') $$, '42501', null, 'owner cannot register a customer in another store');
select throws_ok($$ delete from public.products where id = '30000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'products are never hard-deleted (soft delete)');

-- sale: 2 x G (4000) + 1 x P (1500) = 5500; 10% discount = 550; store default fee 300 => 5250
select lives_ok($$ select public.register_sale(
  '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
  '[{"variant_id":"40000000-0000-0000-0000-000000000002","quantity":2},{"variant_id":"40000000-0000-0000-0000-000000000001","quantity":1}]',
  p_discount_percent => 10, p_discount_reason => 'cliente fiel') $$, 'owner registers a sale');
select results_eq($$ select subtotal_cents, discount_cents, delivery_fee_cents, total_cents, status::text, source::text
  from public.orders where store_customer_id = '20000000-0000-0000-0000-000000000001' $$,
  $$ values (5500, 550, 300, 5250, 'confirmed', 'owner') $$, 'totals computed in the database with database prices');
select is((select count(*)::int from public.order_items), 2, 'items stored with snapshot');

select lives_ok($$ select public.register_sale(
  '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002',
  '[{"variant_id":"40000000-0000-0000-0000-000000000001","quantity":1}]',
  p_discount_cents => 99999, p_delivery_fee_cents => 0) $$, 'discount above subtotal is capped');
select results_eq($$ select discount_cents, total_cents from public.orders where store_customer_id = '20000000-0000-0000-0000-000000000002' $$,
  $$ values (1500, 0) $$, 'total is never negative');

select throws_ok($$ select public.register_sale('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
  '[{"variant_id":"40000000-0000-0000-0000-000000000003","quantity":1}]') $$, '23514', null,
  'cannot sell another store''s variant');
select throws_ok($$ select public.register_sale('10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000003',
  '[{"variant_id":"40000000-0000-0000-0000-000000000003","quantity":1}]') $$, '42501', null,
  'cannot register a sale in another store');
select throws_ok($$ insert into public.orders (store_id, store_customer_id, source, status, subtotal_cents, total_cents)
  values ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'owner', 'confirmed', 1, 1) $$,
  '42501', null, 'orders cannot be inserted directly (function only)');
select is((select unbilled_cents from public.v_customer_balance where store_customer_id = '20000000-0000-0000-0000-000000000001'),
  5250, 'balance sums confirmed, not invoiced sales');

select throws_ok($$ insert into public.store_customers (store_id, display_name, user_id)
  values ('10000000-0000-0000-0000-000000000001', 'Forced link', '00000000-0000-0000-0000-000000000003') $$,
  '42501', null, 'owner cannot link a user to a customer record without an invite');
update public.products set is_active = false where id = '30000000-0000-0000-0000-000000000001';
select throws_ok($$ select public.register_sale('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
  '[{"variant_id":"40000000-0000-0000-0000-000000000001","quantity":1}]') $$, '23514', null, 'paused products cannot be sold');
update public.products set is_active = true where id = '30000000-0000-0000-0000-000000000001';
select results_eq($$ select confirmed_orders, total_cents::int from public.sales_summary('10000000-0000-0000-0000-000000000001',
  now() - interval '1 day', now() + interval '1 day') $$, $$ values (2, 5250) $$, 'sales summary sums confirmed sales in the period');
select throws_ok($$ select public.save_product('10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001',
  null, null, 'Marmita', null, true,
  '[{"id":"40000000-0000-0000-0000-000000000003","name":"x","price_cents":1,"is_default":true,"is_active":true}]') $$,
  'P0001', null, 'save_product cannot touch another product''s variant');
select is((select count(*)::int from public.product_variants where product_id = '30000000-0000-0000-0000-000000000001' and deleted_at is null),
  2, 'failed save_product leaves the variants untouched (atomic)');

-- ===== Customer Ana =====
select pg_temp.login('user_ana');
select is((select count(*)::int from public.orders), 1, 'customer only sees their own orders');
select is((select count(*)::int from public.order_items), 2, 'customer sees their own order items');
select results_eq($$ select slug from public.stores $$, array['tia'], 'customer sees the private store they belong to');
select results_eq($$ select name from public.products $$, array['Marmita'], 'customer only sees active products');
select is((select count(*)::int from public.store_customers), 0, 'customer cannot read store_customers (owner notes stay private)');
select results_eq($$ select store_name, unbilled_cents from public.my_customer_accounts() $$,
  $$ values ('Marmitas da Tia'::text, 5250) $$, 'customer reads their own account and balance through the function');
select throws_ok($$ select public.register_sale('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
  '[{"variant_id":"40000000-0000-0000-0000-000000000001","quantity":1}]') $$, '42501', null,
  'customer cannot register a sale as owner');

-- ===== Other owner =====
select pg_temp.login('user_outro');
select is((select count(*)::int from public.orders where store_id = '10000000-0000-0000-0000-000000000001'), 0,
  'another store owner cannot see tia''s orders');

select * from finish();
rollback;
