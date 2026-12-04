-- Phase 4 tests: storefront search, store page visibility and favorites.
begin;
select plan(16);

insert into public.users (id, clerk_user_id, name, platform_role) values
  ('00000000-0000-0000-0000-000000000001', 'user_tia', 'Tia', 'store_owner'),
  ('00000000-0000-0000-0000-000000000002', 'user_ana', 'Ana', 'customer'),
  ('00000000-0000-0000-0000-000000000003', 'user_bia', 'Bia', 'customer');

insert into public.stores (id, owner_user_id, slug, name, description, cuisine_tags, neighborhood, visibility, pix_key, default_payment_term_days) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'tia', 'Marmitas da Tia Ana', 'Comida caseira', '{marmitas}', 'Savassi', 'public', 'segredo@pix', 30),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'privada', 'Lanches Secretos', null, '{lanches}', 'Centro', 'customers_only', null, 30),
  ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001', 'doces', 'Doceria Açúcar', null, '{doces}', 'Savassi', 'public', null, 30);

insert into public.store_customers (id, store_id, user_id, display_name) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000002', 'Ana');

insert into public.products (id, store_id, name, is_active) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Feijoada', true),
  ('30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'Escondido', false);
insert into public.product_variants (id, product_id, store_id, name, price_cents, is_default) values
  ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'P', 1800, true),
  ('40000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'G', 2500, false),
  ('40000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'P', 900, true);

create function pg_temp.login(sub text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', sub, 'role', 'authenticated')::text, true);
$$;

-- Visitors (anon)
set local role anon;
select is((select count(*)::int from public.search_stores()), 2, 'visitors see only public stores');
select is((select name from public.search_stores('marmita')), 'Marmitas da Tia Ana', 'search by store name');
select is((select name from public.search_stores('feijoda')), 'Marmitas da Tia Ana', 'search by product name tolerates typos');
select is((select name from public.search_stores('acucar')), 'Doceria Açúcar', 'search ignores accents');
select is((select count(*)::int from public.search_stores(null, 'doces')), 1, 'filter by cuisine');
select is((select min_price_cents from public.search_stores('tia')), 1800, 'cheapest active variant, inactive products ignored');
select is((public.storefront('tia')->>'name'), 'Marmitas da Tia Ana', 'visitors open a public store page');
select ok(public.storefront('tia')->'pix_key' is null, 'the store page never exposes the Pix key');
select is(jsonb_array_length(public.storefront('tia')->'products'), 1, 'only active products are listed');
select is(public.storefront('privada'), null, 'private stores are hidden from visitors');
select throws_ok($$ select * from public.store_favorites $$, '42501', null, 'visitors cannot read favorites');

-- Signed-in users
set local role authenticated;
select pg_temp.login('user_ana');
select is((public.storefront('privada')->>'is_customer')::boolean, true, 'a customer opens the private store page');
select lives_ok($$ insert into public.store_favorites (user_id, store_id) values
  ('00000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000003') $$, 'a user favorites a store');
select is((select name from public.search_stores() limit 1), 'Doceria Açúcar', 'favorites come first without a query');
select throws_ok($$ insert into public.store_favorites (user_id, store_id) values
  ('00000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001') $$, '42501', null,
  'nobody favorites a store for someone else');
select pg_temp.login('user_bia');
select is((select count(*)::int from public.store_favorites), 0, 'users see only their own favorites');

select * from finish();
rollback;
