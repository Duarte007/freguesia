-- Phase 4 tests: orders placed by customers through the app and the store's review.
begin;
select plan(22);

insert into public.users (id, clerk_user_id, name, email, platform_role) values
  ('00000000-0000-0000-0000-000000000001', 'user_tia', 'Tia', 'tia@x.com', 'store_owner'),
  ('00000000-0000-0000-0000-000000000002', 'user_ana', 'Ana Lima', 'ana@x.com', 'customer'),
  ('00000000-0000-0000-0000-000000000003', 'user_bia', 'Bia', 'bia@x.com', 'customer'),
  ('00000000-0000-0000-0000-000000000004', 'user_outro', 'Outro', 'o@x.com', 'store_owner');

insert into public.stores (id, owner_user_id, slug, name, visibility, accepts_customer_orders, default_delivery_fee_cents, default_payment_term_days) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'tia', 'Tia', 'public', true, 300, 30),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'fechada', 'Fechada', 'public', false, 0, 30),
  ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000004', 'outro', 'Outro', 'public', true, 0, 30);

insert into public.products (id, store_id, name, is_active) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Marmita', true),
  ('30000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003', 'Pastel', true);
insert into public.product_variants (id, product_id, store_id, name, price_cents, is_default) values
  ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'P', 2000, true),
  ('40000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003', 'Único', 800, true);

-- Bia is already in the store's notebook (no account linked yet), and was removed from "outro".
insert into public.store_customers (id, store_id, user_id, display_name, email, deleted_at) values
  ('20000000-0000-0000-0000-000000000009', '10000000-0000-0000-0000-000000000001', null, 'Bia do caderno', 'BIA@x.com', null::timestamptz),
  ('20000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000003', 'Bia', null, now());

create function pg_temp.login(sub text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', sub, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.login('user_ana');
select public.place_order('10000000-0000-0000-0000-000000000001',
  '[{"variant_id":"40000000-0000-0000-0000-000000000001","quantity":2,"price_cents":1}]', null, 'sem cebola');
create temp table t_order on commit drop as select id from public.orders limit 1;
grant select on t_order to authenticated, service_role;

select results_eq($$ select status::text, source::text, subtotal_cents, delivery_fee_cents, total_cents, notes from public.orders $$,
  $$ values ('pending'::text, 'customer'::text, 4000, 300, 4300, 'sem cebola'::text) $$,
  'the order is pending, with prices from the database and the store fee');
select is((select display_name from public.my_customer_accounts() limit 1), 'Ana Lima', 'the first order makes the user a customer of the store');
select is((select count(*)::int from public.order_items), 1, 'the customer sees the items of their order');
select throws_ok($$ select public.place_order('10000000-0000-0000-0000-000000000002',
  '[{"variant_id":"40000000-0000-0000-0000-000000000001","quantity":1}]') $$, 'P0001', null, 'stores that do not accept orders refuse them');
select throws_ok($$ select public.place_order('10000000-0000-0000-0000-000000000001',
  '[{"variant_id":"40000000-0000-0000-0000-000000000003","quantity":1}]') $$, '23514', null, 'products from another store are refused');
select throws_ok($$ select public.place_order('10000000-0000-0000-0000-000000000001',
  '[{"variant_id":"40000000-0000-0000-0000-000000000001","quantity":100}]') $$, '22023', null, 'absurd quantities are refused');
select throws_ok($$ select public.place_order('10000000-0000-0000-0000-000000000001',
  '[{"variant_id":"40000000-0000-0000-0000-000000000001","quantity":1}]', (now() at time zone 'America/Sao_Paulo')::date - 1) $$, '22023', null,
  'a desired date in the past is refused');
select throws_ok($$ select public.review_order((select id from t_order), true) $$, '42501', null, 'customers cannot accept their own order');

select pg_temp.login('user_bia');
select is((select count(*)::int from public.orders), 0, 'other customers do not see the order');
select throws_ok($$ select public.cancel_my_order((select id from t_order)) $$, 'P0001', null, 'other customers cannot cancel it');

select pg_temp.login('user_outro');
select throws_ok($$ select public.review_order((select id from t_order), true) $$, '42501', null, 'another store cannot review it');

select pg_temp.login('user_tia');
select throws_ok($$ select public.place_order('10000000-0000-0000-0000-000000000001',
  '[{"variant_id":"40000000-0000-0000-0000-000000000001","quantity":1}]') $$, 'P0001', null, 'store members do not order from their own store');
select throws_ok($$ select public.review_order((select id from t_order), false, ' ') $$, '22023', null, 'rejecting needs a reason');
select lives_ok($$ select public.review_order((select id from t_order), true, null, 0, 500) $$, 'the store accepts with adjustments');
select results_eq($$ select status::text, delivery_fee_cents, discount_cents, total_cents from public.orders $$,
  $$ values ('confirmed'::text, 0, 500, 3500) $$, 'the accepted order is recomputed and confirmed');
select throws_ok($$ select public.review_order((select id from t_order), false, 'x') $$, 'P0001', null, 'an answered order cannot be reviewed again');

-- A second order, cancelled by the customer
select pg_temp.login('user_ana');
select public.place_order('10000000-0000-0000-0000-000000000001', '[{"variant_id":"40000000-0000-0000-0000-000000000001","quantity":1}]',
  (now() at time zone 'America/Sao_Paulo')::date + 1);
select lives_ok($$ select public.cancel_my_order((select id from public.orders where status = 'pending')) $$, 'the customer cancels a pending order');
select throws_ok($$ select public.cancel_my_order((select id from t_order)) $$, 'P0001', null, 'a confirmed order cannot be cancelled by the customer');

select pg_temp.login('user_bia');
select public.place_order('10000000-0000-0000-0000-000000000001', '[{"variant_id":"40000000-0000-0000-0000-000000000001","quantity":1}]');
select is((select store_customer_id from public.orders where created_by = '00000000-0000-0000-0000-000000000003'),
  '20000000-0000-0000-0000-000000000009'::uuid, 'the order links the existing customer record with the same email');
select throws_ok($$ select public.place_order('10000000-0000-0000-0000-000000000003',
  '[{"variant_id":"40000000-0000-0000-0000-000000000003","quantity":1}]') $$, 'P0001', null,
  'a customer the store removed cannot come back by ordering');

reset role;
set local role service_role;
select is((select array_agg(type order by type)::text from public.outbox_events where type like 'order.%'),
  '{order.confirmed,order.placed,order.placed,order.placed}', 'placing and accepting orders queue notifications');
select is((select count(*)::int from public.v_customer_balance where unbilled_cents = 3500), 1, 'only the confirmed order counts in the balance');

select * from finish();
rollback;
