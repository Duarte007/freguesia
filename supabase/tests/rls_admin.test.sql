-- Phase 5 tests: super admin console (roles, store suspension, impersonation log, overview).
begin;
select plan(22);

insert into public.users (id, clerk_user_id, name, email, platform_role) values
  ('00000000-0000-0000-0000-000000000001', 'user_admin', 'Admin', 'admin@x.com', 'super_admin'),
  ('00000000-0000-0000-0000-000000000002', 'user_tia', 'Tia Ana', 'tia@x.com', 'store_owner'),
  ('00000000-0000-0000-0000-000000000003', 'user_ze', 'José Cliente', 'ze@x.com', 'customer');
insert into public.stores (id, owner_user_id, slug, name, visibility, accepts_customer_orders, default_payment_term_days) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', 'tia', 'Tia', 'public', true, 30);
insert into public.products (id, store_id, name) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Marmita');
insert into public.product_variants (id, product_id, store_id, name, price_cents, is_default) values
  ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'P', 2000, true);

create function pg_temp.login(sub text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', sub, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;

-- regular users cannot use the admin functions or read the log
select pg_temp.login('user_tia');
select throws_ok($$ select public.admin_overview() $$, '42501', null, 'owners cannot read the overview');
select throws_ok($$ select public.admin_set_user_role('00000000-0000-0000-0000-000000000003', 'store_owner') $$, '42501', null, 'owners cannot change roles');
select throws_ok($$ select public.admin_set_store_status('10000000-0000-0000-0000-000000000001', 'active') $$, '42501', null, 'owners cannot change a store status');
select throws_ok($$ select * from public.admin_search_users() $$, '42501', null, 'owners cannot search users');
select throws_ok($$ update public.stores set status = 'active' $$, '42501', null, 'the status column is not writable directly');

select pg_temp.login('user_admin');
select is((public.admin_overview() ->> 'stores_active')::int, 1, 'the overview counts active stores');
select is((select count(*)::int from public.admin_search_users('jose')), 1, 'search ignores accents');
select is((select stores_count from public.admin_search_users('tia@')), 1, 'search shows how many stores a user owns');

-- roles
select throws_ok($$ select public.admin_set_user_role('00000000-0000-0000-0000-000000000001', 'customer') $$, 'P0001', null, 'the admin cannot change their own role');
select throws_ok($$ select public.admin_set_user_role('00000000-0000-0000-0000-000000000002', 'customer') $$, 'P0001', null, 'a store owner with stores cannot become a customer');
select lives_ok($$ select public.admin_set_user_role('00000000-0000-0000-0000-000000000003', 'store_owner', 'vai vender salgados') $$, 'the admin promotes a customer');
select is((select platform_role::text from public.users where id = '00000000-0000-0000-0000-000000000003'), 'store_owner', 'the role changes');

-- suspension
select throws_ok($$ select public.admin_set_store_status('10000000-0000-0000-0000-000000000001', 'suspended', ' ') $$, 'P0001', null, 'suspending needs a reason');
select lives_ok($$ select public.admin_set_store_status('10000000-0000-0000-0000-000000000001', 'suspended', 'Denúncia de golpe') $$, 'the admin suspends a store');
select pg_temp.login('user_ze');
select is((select count(*)::int from public.search_stores(null, null, null, 20)), 0, 'a suspended store leaves the storefront');
select pg_temp.login('user_tia');
select throws_ok($$ insert into public.products (store_id, name) values ('10000000-0000-0000-0000-000000000001', 'Pastel') $$, 'P0001', null, 'a suspended store cannot change its menu');
select is((select reason from public.store_suspensions where store_id = '10000000-0000-0000-0000-000000000001'), 'Denúncia de golpe', 'the owner sees why');
reset role;
select set_config('request.jwt.claims', '', true);
insert into public.store_customers (store_id, user_id, display_name) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003', 'Zé');
set local role authenticated;
select pg_temp.login('user_ze');
select is((select count(*)::int from public.stores where id = '10000000-0000-0000-0000-000000000001'), 1, 'a customer still sees the store row');
select is((select count(*)::int from public.store_suspensions), 0, 'but not why it was suspended');

select pg_temp.login('user_admin');
select public.admin_set_store_status('10000000-0000-0000-0000-000000000001', 'active');
select public.admin_log_impersonation('00000000-0000-0000-0000-000000000002');
select results_eq($$ select action from public.admin_audit_log order by created_at, action $$,
  $$ values ('impersonation.started'::text), ('store.reactivated'), ('store.suspended'), ('user.role_changed') $$,
  'every admin action is in the log');
select throws_ok($$ insert into public.admin_audit_log (actor_user_id, action, target_type, target_id)
  values ('00000000-0000-0000-0000-000000000001', 'store.suspended', 'store', '10000000-0000-0000-0000-000000000001') $$, '42501', null, 'the log cannot be written directly');

select pg_temp.login('user_tia');
select is((select count(*)::int from public.admin_audit_log), 0, 'owners do not see the log');

select * from finish();
rollback;
