-- complete_profile with the account type: a customer becomes a store owner only on the first completion.
begin;
select plan(9);

insert into public.users (id, clerk_user_id, name, email, platform_role) values
  ('00000000-0000-0000-0000-000000000001', 'user_nova', 'nova', 'nova@x.com', 'customer'),
  ('00000000-0000-0000-0000-000000000002', 'user_cli', 'cli', 'cli@x.com', 'customer'),
  ('00000000-0000-0000-0000-000000000003', 'user_adm', 'adm', 'adm@x.com', 'super_admin');

create function pg_temp.login(sub text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', sub, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.login('user_cli');
select throws_ok(
  $$ select * from public.complete_profile('00000000-0000-0000-0000-000000000002', 'Cli', '+5531999990000', array['cli'], true) $$,
  '42501', null, 'authenticated cannot call complete_profile');
select throws_ok(
  $$ update public.users set profile_completed_at = null where clerk_user_id = 'user_cli' $$,
  '42501', null, 'users cannot reset the first-visit marker');
reset role;

set local role service_role;
select results_eq(
  $$ select platform_role::text, profile_completed_at is not null from public.complete_profile('00000000-0000-0000-0000-000000000001', 'Nova Dona', '+5531999990001', array['nova'], true) $$,
  $$ values ('store_owner'::text, true) $$,
  'first completion as store owner promotes the customer');
select results_eq(
  $$ select platform_role::text from public.complete_profile('00000000-0000-0000-0000-000000000002', 'Cliente', '+5531999990002', array['cli'], false) $$,
  $$ values ('customer'::text) $$,
  'first completion as buyer keeps the customer role');
select results_eq(
  $$ select platform_role::text from public.complete_profile('00000000-0000-0000-0000-000000000002', 'cli', '+5531999990002', array['cli'], true) $$,
  $$ values ('customer'::text) $$,
  'a later completion cannot turn a customer into a store owner');
select results_eq(
  $$ select platform_role::text from public.complete_profile('00000000-0000-0000-0000-000000000003', 'Admin', '+5531999990003', array['adm'], false) $$,
  $$ values ('super_admin'::text) $$,
  'admins are never demoted');
select results_eq(
  $$ select platform_role::text from public.complete_profile('00000000-0000-0000-0000-000000000003', 'Admin', '+5531999990003', array['adm'], true) $$,
  $$ values ('super_admin'::text) $$,
  'admins are not changed by the store-owner choice');
reset role;

-- the old signature marks the step as done too
update public.users set profile_completed_at = null where id = '00000000-0000-0000-0000-000000000002';
set local role service_role;
select lives_ok(
  $$ select * from public.complete_profile('00000000-0000-0000-0000-000000000002', 'Cliente', '+5531999990002', array['cli']) $$,
  'the 4-argument version still works');
reset role;
select ok((select profile_completed_at is not null from public.users where id = '00000000-0000-0000-0000-000000000002'),
  'the 4-argument version sets the first-visit marker');

select * from finish();
rollback;
