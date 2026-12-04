-- Phase 3 tests: payment receipts, validation results and auto-confirmation.
begin;
select plan(20);

insert into public.users (id, clerk_user_id, name, platform_role) values
  ('00000000-0000-0000-0000-000000000001', 'user_tia', 'Tia', 'store_owner'),
  ('00000000-0000-0000-0000-000000000002', 'user_ana', 'Ana', 'customer'),
  ('00000000-0000-0000-0000-000000000004', 'user_outro', 'Outro dono', 'store_owner'),
  ('00000000-0000-0000-0000-000000000005', 'user_admin', 'Admin', 'super_admin');

insert into public.stores (id, owner_user_id, slug, name, default_payment_term_days) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'tia', 'Marmitas da Tia', 30),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000004', 'outro', 'Outro', 30);

insert into public.store_customers (id, store_id, user_id, display_name) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', 'Ana');

insert into public.products (id, store_id, name, is_active) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Marmita', true);
insert into public.product_variants (id, product_id, store_id, name, price_cents, is_default) values
  ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'P', 2000, true);

create function pg_temp.login(sub text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', sub, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.login('user_tia');
select public.register_sale('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
  '[{"variant_id":"40000000-0000-0000-0000-000000000001","quantity":3}]', null, null, null, 0, now() - interval '2 days');
select public.close_month('10000000-0000-0000-0000-000000000001', to_char((now() - interval '2 days') at time zone 'America/Sao_Paulo', 'YYYY-MM'));
create temp table t_inv on commit drop as select id from public.invoices limit 1;
grant select on t_inv to authenticated, service_role;

-- Customer reports two payments with receipts
select pg_temp.login('user_ana');
select lives_ok($$ select public.report_payment((select id from t_inv), 2000, (now() at time zone 'America/Sao_Paulo')::date,
  '10000000-0000-0000-0000-000000000001/' || (select id from t_inv) || '/a.png') $$, 'customer reports a payment with a receipt');
select is((select count(*)::int from public.payment_receipts), 0, 'customers cannot read receipt validations');

select pg_temp.login('user_tia');
select results_eq($$ select status, storage_path like '%/a.png' from public.payment_receipts $$,
  $$ values ('pending'::text, true) $$, 'saving the payment creates a pending receipt row the owner can read');
select throws_ok($$ update public.payment_receipts set verdict = 'approve' $$, '42501', null, 'the owner cannot write validation results');
select throws_ok($$ select public.save_receipt_validation((select payment_id from public.payment_receipts limit 1), '{"verdict":"approve"}') $$,
  '42501', null, 'only the service role saves validation results');
select lives_ok($$ select public.register_owner_payment((select id from t_inv), 1000, (now() at time zone 'America/Sao_Paulo')::date, 'pix', null,
  '10000000-0000-0000-0000-000000000001/' || (select id from t_inv) || '/b.pdf') $$, 'owner registers a payment with a receipt');
select is((select count(*)::int from public.payment_receipts), 2, 'owner entries with a receipt are validated too');
select is((select count(*)::int from public.payments where receipt_path is null), 0, 'sanity: every payment here has a receipt');

select pg_temp.login('user_outro');
select is((select count(*)::int from public.payment_receipts), 0, 'other store owners see nothing');
select pg_temp.login('user_admin');
select is((select count(*)::int from public.payment_receipts), 2, 'the super admin reads every receipt');

-- Worker (service role)
reset role;
set local role service_role;
select is((select count(*)::int from public.outbox_events where type = 'receipt.validate'), 2, 'one receipt.validate event per receipt');
create temp table t_pay on commit drop as
  select id from public.payments where source = 'customer_report' limit 1;

select is(public.save_receipt_validation((select id from t_pay),
  ('{"status":"done","sha256":"' || repeat('a', 64) || '","extractor":"pdf_text","amount_cents":2000,"paid_on":"2026-12-04","txid":"E123","confidence":0.9,"score":1,"verdict":"approve","rules":[{"id":"amount","outcome":"pass"}]}')::jsonb),
  false, 'an approved receipt is not confirmed when the store did not turn on auto-confirmation');
select results_eq($$ select r.status, r.verdict, r.validation_score, r.extracted_amount_cents, r.validation_result_json->0->>'id', p.status::text
  from public.payment_receipts r join public.payments p on p.id = r.payment_id where p.id = (select id from t_pay) $$,
  $$ values ('done'::text, 'approve'::text, 1.000::numeric(4,3), 2000, 'amount'::text, 'reported'::text) $$,
  'the result is saved and the payment waits for the owner');

update public.stores set auto_confirm_receipts = true where id = '10000000-0000-0000-0000-000000000001';
select is(public.save_receipt_validation((select id from t_pay), '{"status":"done","verdict":"review","score":0.7}'),
  false, 'a receipt that needs review is never auto-confirmed');
select is(public.save_receipt_validation((select id from t_pay), '{"status":"done","verdict":"approve","score":0.95}'),
  true, 'with auto-confirmation on, an approved receipt confirms the payment');
select results_eq($$ select p.status::text, p.auto_confirmed, i.paid_cents, (select count(*)::int from public.cash_entries c where c.payment_id = p.id)
  from public.payments p join public.invoices i on i.id = p.invoice_id where p.id = (select id from t_pay) $$,
  $$ values ('confirmed'::text, true, 3000, 1) $$, 'auto-confirmation adds the payment to the invoice and books the cash entry');
select is(public.save_receipt_validation((select id from t_pay), '{"status":"done","verdict":"approve","score":0.95}'),
  false, 'a payment already confirmed is not confirmed twice');
select is((select paid_cents from public.invoices where id = (select id from t_inv)), 3000, 'paid amount unchanged after the repeat');

-- Reuse is re-checked when saving: the same file approved on another payment is rejected.
select public.save_receipt_validation((select id from t_pay),
  ('{"status":"done","sha256":"' || repeat('a', 64) || '","score":1,"verdict":"approve"}')::jsonb);
select is(public.save_receipt_validation((select id from public.payments where id <> (select id from t_pay) limit 1),
  ('{"status":"done","sha256":"' || repeat('a', 64) || '","score":1,"verdict":"approve"}')::jsonb),
  false, 'a receipt whose file was already used in the store is never auto-confirmed');
select results_eq($$ select verdict, validation_score from public.payment_receipts where payment_id <> (select id from t_pay) $$,
  $$ values ('reject'::text, 0.000::numeric(4,3)) $$, 'the reused receipt is saved as reject with score zero');

select * from finish();
rollback;
