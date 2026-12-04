-- Customer invite links: preview and accept.
begin;
select plan(9);

insert into public.users (id, clerk_user_id, name, platform_role) values
  ('00000000-0000-0000-0000-000000000001', 'user_owner', 'Owner', 'store_owner'),
  ('00000000-0000-0000-0000-000000000002', 'user_ana', 'Ana', 'customer'),
  ('00000000-0000-0000-0000-000000000003', 'user_bia', 'Bia', 'customer');
insert into public.stores (id, owner_user_id, slug, name) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'tia', 'Marmitas da Tia');
insert into public.store_customers (id, store_id, display_name, invite_token) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Ana', 'tok_ana'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'Ana (duplicate)', 'tok_dup');

create function pg_temp.login(sub text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', sub, 'role', 'authenticated')::text, true);
$$;
set local role authenticated;

select pg_temp.login('user_ana');
select results_eq($$ select store_name, customer_name, linked_to_me, linked_to_other from public.preview_store_invite('tok_ana') $$,
  $$ values ('Marmitas da Tia'::text, 'Ana'::text, false, false) $$, 'invitee previews a private store invite');
select is((select count(*)::int from public.preview_store_invite('nope')), 0, 'unknown token previews nothing');
select is((select count(*)::int from public.stores), 0, 'before accepting, the private store is hidden');
select is(public.accept_store_invite('tok_ana'), '10000000-0000-0000-0000-000000000001'::uuid, 'invitee accepts and gets the store id');
select is((select count(*)::int from public.stores), 1, 'after accepting, the customer sees the store');
select throws_ok($$ select public.accept_store_invite('tok_ana') $$, 'P0001', null, 'token is single use (rotated after linking)');
select throws_ok($$ select public.accept_store_invite('tok_dup') $$, 'P0001', null,
  'a user cannot be linked twice in the same store');

select pg_temp.login('user_bia');
select lives_ok($$ select public.accept_store_invite('tok_dup') $$, 'another person can still accept the other record');
reset role;
select is((select user_id from public.store_customers where id = '20000000-0000-0000-0000-000000000001'),
  '00000000-0000-0000-0000-000000000002'::uuid, 'record is linked to the invitee');

select * from finish();
rollback;
