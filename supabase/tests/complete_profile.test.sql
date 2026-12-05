-- complete_profile: name/phone typed in the app, placeholder names replaced, store-typed names kept.
begin;
select plan(8);

insert into public.users (id, clerk_user_id, name, email, platform_role) values
  ('00000000-0000-0000-0000-000000000001', 'user_tia', 'Tia', null, 'store_owner'),
  ('00000000-0000-0000-0000-000000000002', 'user_ana', 'ana.souza', 'ana.souza@x.com', 'customer');
insert into public.stores (id, owner_user_id, slug, name, default_payment_term_days) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'tia', 'Tia', 30),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'tia2', 'Tia 2', 30);
insert into public.store_customers (id, store_id, user_id, display_name, phone_e164) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', 'ana.souza', null),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000002', 'Ana da padaria', '+5531988887777');

create function pg_temp.login(sub text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', sub, 'role', 'authenticated')::text, true);
$$;

-- signed-in users cannot call it directly
set local role authenticated;
select pg_temp.login('user_ana');
select throws_ok(
  $$ select * from public.complete_profile('00000000-0000-0000-0000-000000000002', 'Ana', '+5531999990000', array['ana.souza']) $$,
  '42501', null, 'authenticated cannot call complete_profile');
reset role;

set local role service_role;
select throws_ok(
  $$ select * from public.complete_profile('00000000-0000-0000-0000-000000000002', ' ', '+5531999990000', array['ana.souza']) $$,
  '22023', 'invalid name', 'rejects an empty name');
select throws_ok(
  $$ select * from public.complete_profile('00000000-0000-0000-0000-000000000002', 'Ana', '31999990000', array['ana.souza']) $$,
  '22023', 'invalid phone', 'rejects a phone that is not E.164');
select results_eq(
  $$ select name, phone_e164 from public.complete_profile('00000000-0000-0000-0000-000000000002', ' Ana Souza ', '+5531999990000', array['ana.souza', 'Sem nome']) $$,
  $$ values ('Ana Souza'::text, '+5531999990000'::text) $$,
  'saves the trimmed name and the phone');
reset role;

select is((select display_name from public.store_customers where id = '20000000-0000-0000-0000-000000000001'), 'Ana Souza', 'placeholder store name replaced');
select is((select phone_e164 from public.store_customers where id = '20000000-0000-0000-0000-000000000001'), '+5531999990000', 'missing store phone filled');
select is((select display_name from public.store_customers where id = '20000000-0000-0000-0000-000000000002'), 'Ana da padaria', 'store-typed name kept');
select is((select phone_e164 from public.store_customers where id = '20000000-0000-0000-0000-000000000002'), '+5531988887777', 'store-typed phone kept');

select * from finish();
rollback;
