-- Testes da fase 1: clientes, cardápio e vendas.
begin;
select plan(22);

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
  '23514', null, 'variação não pode apontar para produto de outra loja');

create function pg_temp.login(sub text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', sub, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;

-- ===== Dona =====
select pg_temp.login('user_tia');
select is((select count(*)::int from public.store_customers), 2, 'dona vê só os clientes da própria loja');
select is((select count(*)::int from public.products), 2, 'dona vê todos os produtos da loja, inclusive inativos');
select lives_ok($$ insert into public.store_customers (store_id, display_name, phone_e164)
  values ('10000000-0000-0000-0000-000000000001', 'Carla', '+5531999990000') $$, 'dona cadastra cliente sem conta');
select throws_ok($$ insert into public.store_customers (store_id, display_name)
  values ('10000000-0000-0000-0000-000000000002', 'Intruso') $$, '42501', null, 'dona não cadastra cliente em loja alheia');
select throws_ok($$ delete from public.products where id = '30000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'produto não é apagado de verdade (soft delete)');

-- venda: 2 x G (4000) + 1 x P (1500) = 5500; desconto 10% = 550; taxa padrão da loja 300 => 5250
select lives_ok($$ select public.register_sale(
  '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
  '[{"variant_id":"40000000-0000-0000-0000-000000000002","quantity":2},{"variant_id":"40000000-0000-0000-0000-000000000001","quantity":1}]',
  p_discount_percent => 10, p_discount_reason => 'cliente fiel') $$, 'dona registra venda');
select results_eq($$ select subtotal_cents, discount_cents, delivery_fee_cents, total_cents, status::text, source::text
  from public.orders where store_customer_id = '20000000-0000-0000-0000-000000000001' $$,
  $$ values (5500, 550, 300, 5250, 'confirmed', 'owner') $$, 'totais calculados no banco com preços do banco');
select is((select count(*)::int from public.order_items), 2, 'itens gravados com snapshot');

select lives_ok($$ select public.register_sale(
  '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002',
  '[{"variant_id":"40000000-0000-0000-0000-000000000001","quantity":1}]',
  p_discount_cents => 99999, p_delivery_fee_cents => 0) $$, 'desconto maior que o subtotal é limitado');
select results_eq($$ select discount_cents, total_cents from public.orders where store_customer_id = '20000000-0000-0000-0000-000000000002' $$,
  $$ values (1500, 0) $$, 'total nunca fica negativo');

select throws_ok($$ select public.register_sale('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
  '[{"variant_id":"40000000-0000-0000-0000-000000000003","quantity":1}]') $$, '23514', null,
  'não vende variação de outra loja');
select throws_ok($$ select public.register_sale('10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000003',
  '[{"variant_id":"40000000-0000-0000-0000-000000000003","quantity":1}]') $$, '42501', null,
  'não lança venda em loja alheia');
select throws_ok($$ insert into public.orders (store_id, store_customer_id, source, status, subtotal_cents, total_cents)
  values ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'owner', 'confirmed', 1, 1) $$,
  '42501', null, 'pedido não é inserido direto na tabela (só pela função)');
select is((select unbilled_cents from public.v_customer_balance where store_customer_id = '20000000-0000-0000-0000-000000000001'),
  5250, 'quanto devo soma vendas confirmadas não faturadas');

-- ===== Cliente Ana =====
select pg_temp.login('user_ana');
select is((select count(*)::int from public.orders), 1, 'cliente só vê os próprios pedidos');
select is((select count(*)::int from public.order_items), 2, 'cliente vê os itens do próprio pedido');
select results_eq($$ select slug from public.stores $$, array['tia'], 'cliente vê a loja privada da qual é cliente');
select results_eq($$ select name from public.products $$, array['Marmita'], 'cliente vê só produtos ativos');
select is((select count(*)::int from public.store_customers), 1, 'cliente vê só o próprio cadastro');
select throws_ok($$ select public.register_sale('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
  '[{"variant_id":"40000000-0000-0000-0000-000000000001","quantity":1}]') $$, '42501', null,
  'cliente não lança venda como dona');

-- ===== Outro dono =====
select pg_temp.login('user_outro');
select is((select count(*)::int from public.orders where store_id = '10000000-0000-0000-0000-000000000001'), 0,
  'dono de outra loja não vê pedidos da tia');

select * from finish();
rollback;
