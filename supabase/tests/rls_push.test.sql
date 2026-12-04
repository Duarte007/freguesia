-- Phase 4 tests: push subscriptions and email preference.
begin;
select plan(12);

insert into public.users (id, clerk_user_id, name, platform_role) values
  ('00000000-0000-0000-0000-000000000001', 'user_tia', 'Tia', 'store_owner'),
  ('00000000-0000-0000-0000-000000000002', 'user_ana', 'Ana', 'customer'),
  ('00000000-0000-0000-0000-000000000003', 'user_bia', 'Bia', 'customer');
insert into public.stores (id, owner_user_id, slug, name, default_payment_term_days) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'tia', 'Tia', 30);
insert into public.store_customers (store_id, user_id, display_name) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', 'Ana'),
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003', 'Bia');

create function pg_temp.login(sub text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', sub, 'role', 'authenticated')::text, true);
$$;

set local role anon;
select throws_ok($$ select public.save_push_subscription('https://push.example/1', 'k', 'a') $$, '42501', null, 'visitors cannot subscribe');

set local role authenticated;
select pg_temp.login('user_ana');
select lives_ok($$ select public.save_push_subscription('https://push.example/1', 'k', 'a', 'Chrome') $$, 'a user saves this device');
select throws_ok($$ select public.save_push_subscription('http://push.example/2', 'k', 'a') $$, '22023', null, 'only https endpoints');
select throws_ok($$ insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
  values ('00000000-0000-0000-0000-000000000002', 'https://x', 'k', 'a') $$, '42501', null, 'no direct inserts');
select lives_ok($$ select public.set_my_email_notifications(false) $$, 'a customer turns store emails off');
select is(public.my_email_notifications(), false, 'and reads the preference back');

select pg_temp.login('user_bia');
select is((select count(*)::int from public.push_subscriptions), 0, 'users do not see other users devices');
select public.save_push_subscription('https://push.example/1', 'k2', 'a2');

reset role;
select is((select user_id from public.push_subscriptions where endpoint = 'https://push.example/1'),
  '00000000-0000-0000-0000-000000000003'::uuid, 'the device moves to the user who signed in last');
select results_eq($$ select display_name, notify_email from public.store_customers order by display_name $$,
  $$ values ('Ana'::text, false), ('Bia'::text, true) $$, 'the email preference changes only the user''s own records');

-- a store Ana joins later starts with her choice
insert into public.stores (id, owner_user_id, slug, name, default_payment_term_days) values
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'tia2', 'Tia 2', 30);
insert into public.store_customers (store_id, user_id, display_name) values
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000002', 'Ana 2');
select is((select notify_email from public.store_customers where display_name = 'Ana 2'), false, 'new stores inherit the user''s email choice');
insert into public.store_customers (id, store_id, display_name) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', 'Bia sem conta');
update public.users set notify_email = false where id = '00000000-0000-0000-0000-000000000003';
update public.store_customers set user_id = '00000000-0000-0000-0000-000000000003' where id = '20000000-0000-0000-0000-000000000001';
select is((select notify_email from public.store_customers where id = '20000000-0000-0000-0000-000000000001'), false, 'and so do records linked to the user later');

-- a user with no store yet keeps the choice
set local role authenticated;
select pg_temp.login('user_tia');
select public.set_my_email_notifications(false);
select is(public.my_email_notifications(), false, 'the preference sticks without any store_customers row');
reset role;

select * from finish();
rollback;
