-- Phase 5 tests: payment reminders and automatic month closing.
begin;
select plan(12);

insert into public.users (id, clerk_user_id, name, platform_role) values
  ('00000000-0000-0000-0000-000000000001', 'user_tia', 'Tia', 'store_owner'),
  ('00000000-0000-0000-0000-000000000002', 'user_ana', 'Ana', 'customer'),
  ('00000000-0000-0000-0000-000000000004', 'user_outro', 'Outro', 'store_owner');
insert into public.stores (id, owner_user_id, slug, name, default_payment_term_days, auto_close_month) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'tia', 'Tia', 30, true),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000004', 'outro', 'Outro', 30, false);
insert into public.store_customers (id, store_id, user_id, display_name) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', 'Ana'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', null, 'Zé');
insert into public.products (id, store_id, name) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Marmita'),
  ('30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'Pastel');
insert into public.product_variants (id, product_id, store_id, name, price_cents, is_default) values
  ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'P', 2000, true),
  ('40000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'U', 800, true);

create function pg_temp.login(sub text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', sub, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.backend() returns void language sql as $$
  select set_config('request.jwt.claims', '{"role":"service_role"}', true);
$$;

set local role authenticated;
select pg_temp.login('user_tia');
select public.register_sale('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
  '[{"variant_id":"40000000-0000-0000-0000-000000000001","quantity":1}]', null, null, null, 0, '2026-11-10 12:00-03');
select pg_temp.login('user_outro');
select public.register_sale('10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002',
  '[{"variant_id":"40000000-0000-0000-0000-000000000002","quantity":1}]', null, null, null, 0, '2026-11-10 12:00-03');

-- app users cannot run the jobs, nor pretend to act for a store
select pg_temp.login('user_tia');
select throws_ok($$ select public.auto_close_months('2026-12-01') $$, '42501', null, 'owners cannot run the month job');
select throws_ok($$ select public.queue_payment_reminders() $$, '42501', null, 'owners cannot queue reminders');
select pg_temp.login('user_outro');
select set_config('freguesia.acting_store', '10000000-0000-0000-0000-000000000001', true);
select throws_ok($$ select public.close_month('10000000-0000-0000-0000-000000000001', '2026-11') $$, '42501', null,
  'the acting-store setting means nothing without the backend role');
select set_config('freguesia.acting_store', '', true);
select lives_ok($$ update public.stores set send_payment_reminders = false, auto_close_month = true
  where id = '10000000-0000-0000-0000-000000000002' $$, 'owners change the automation settings');

-- the backend job (service role)
reset role;
set local role service_role;
select pg_temp.backend();
select is(public.auto_close_months('2026-12-08'), 0, 'after the first week the month job does nothing');
select is(public.auto_close_months('2026-12-02'), 2, 'a missed 1st is caught up: last month closes for the stores that opted in');
select is((select count(*)::int from public.invoices where period_month = '2026-11'), 2, 'one invoice per store customer');
select is(public.auto_close_months('2026-12-03'), 0, 'each store closes a month once, even if the job runs again');

reset role;
update public.invoices set due_date = (now() at time zone 'America/Sao_Paulo')::date + 2, issued_at = now() - interval '2 days'
  where store_id = '10000000-0000-0000-0000-000000000001';
update public.invoices set due_date = (now() at time zone 'America/Sao_Paulo')::date - 1, status = 'overdue'
  where store_id = '10000000-0000-0000-0000-000000000002';
set local role service_role;
select pg_temp.backend();
select is(public.queue_payment_reminders(), 1, 'a reminder for the invoice due in 2 days (the other store turned reminders off)');
select is(public.queue_payment_reminders(), 0, 'each reminder is queued once');
reset role;
select is((select count(*)::int from public.outbox_events where type = 'invoice.due_soon'), 1, 'the reminder goes to the outbox');
update public.stores set send_payment_reminders = true where id = '10000000-0000-0000-0000-000000000002';
set local role service_role;
select pg_temp.backend();
select is(public.queue_payment_reminders(), 1, 'overdue invoices get a reminder too');

select * from finish();
rollback;
