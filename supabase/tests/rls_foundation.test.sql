-- Foundation RLS tests: users and stores.
begin;
select plan(15);

-- Test data (as superuser, without RLS)
insert into public.users (id, clerk_user_id, name, platform_role) values
  ('00000000-0000-0000-0000-000000000001', 'user_tia', 'Tia', 'store_owner'),
  ('00000000-0000-0000-0000-000000000002', 'user_cliente', 'Cliente', 'customer'),
  ('00000000-0000-0000-0000-000000000003', 'user_outro_dono', 'Outro dono', 'store_owner'),
  ('00000000-0000-0000-0000-000000000004', 'user_admin', 'Admin', 'super_admin');

insert into public.stores (id, owner_user_id, slug, name, visibility) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'marmitas-da-tia', 'Marmitas da Tia', 'customers_only'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003', 'lanches-publicos', 'Lanches', 'public');

create function pg_temp.login(sub text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', sub, 'role', 'authenticated')::text, true);
$$;

select is((select count(*)::int from public.store_members where store_id = '10000000-0000-0000-0000-000000000001' and role = 'owner'), 1,
  'store creator becomes an owner member automatically');

set local role authenticated;

-- Store owner
select pg_temp.login('user_tia');
select is((select count(*)::int from public.users), 1, 'regular user only sees their own profile');
select results_eq($$ select slug from public.stores order by slug $$, array['lanches-publicos', 'marmitas-da-tia'],
  'owner sees their own (private) store and public stores');
select lives_ok($$ update public.stores set name = 'Marmitas da Tia Ana' where id = '10000000-0000-0000-0000-000000000001' $$,
  'owner edits their own store');
update public.stores set name = 'invadida' where id = '10000000-0000-0000-0000-000000000002';
select is((select name from public.stores where id = '10000000-0000-0000-0000-000000000002'), 'Lanches',
  'owner cannot edit another owner''s store');
select throws_ok($$ update public.users set platform_role = 'super_admin' where clerk_user_id = 'user_tia' $$, '42501', null,
  'nobody can promote themselves to super admin');
select throws_ok($$ update public.stores set owner_user_id = '00000000-0000-0000-0000-000000000002' $$, '42501', null,
  'store owner cannot be changed through the API');
select lives_ok($$ insert into public.stores (owner_user_id, slug, name) values ('00000000-0000-0000-0000-000000000001', 'segunda-loja', 'Segunda loja') $$,
  'owner creates a second store (N stores per owner)');
select lives_ok($$ insert into public.stores (owner_user_id, slug, name) values ('00000000-0000-0000-0000-000000000001', 'terceira-loja', 'Terceira loja') returning id $$,
  'owner creates a store and reads it back in the same statement (insert ... returning, as the API does)');

-- Customer
select pg_temp.login('user_cliente');
select results_eq($$ select slug from public.stores $$, array['lanches-publicos'],
  'customer only sees public stores');
select throws_ok($$ insert into public.stores (owner_user_id, slug, name) values ('00000000-0000-0000-0000-000000000002', 'x', 'X') $$,
  '42501', null, 'customer (without store_owner role) cannot create a store');
select is((select count(*)::int from public.store_members), 0, 'customer cannot see store members');
select throws_ok($$ insert into public.stores (owner_user_id, slug, name) values ('00000000-0000-0000-0000-000000000001', 'fake', 'Fake') $$,
  '42501', null, 'nobody creates a store on behalf of someone else');

-- Super admin
select pg_temp.login('user_admin');
select is((select count(*)::int from public.stores), 4, 'super admin sees every store');

-- Anonymous
reset role;
set local role anon;
select pg_temp.login('');
select is((select count(*)::int from public.stores), 0, 'anonymous sees no store through the table');

select * from finish();
rollback;
