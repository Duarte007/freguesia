-- Phase 2 tests: invoices, payments, cash book and outbox.
begin;
select plan(45);

insert into public.users (id, clerk_user_id, name, platform_role) values
  ('00000000-0000-0000-0000-000000000001', 'user_tia', 'Tia', 'store_owner'),
  ('00000000-0000-0000-0000-000000000002', 'user_ana', 'Ana', 'customer'),
  ('00000000-0000-0000-0000-000000000003', 'user_bia', 'Bia', 'customer'),
  ('00000000-0000-0000-0000-000000000004', 'user_outro', 'Outro dono', 'store_owner');

insert into public.stores (id, owner_user_id, slug, name, default_payment_term_days, pix_key_type, pix_key) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'tia', 'Marmitas da Tia', 30, 'phone', '+5531988881234'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000004', 'outro', 'Outro', 30, null, null);

insert into public.store_customers (id, store_id, user_id, display_name, payment_term_days) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', 'Ana', 10),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003', 'Bia', null),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', null, 'Cliente do outro', null);

insert into public.products (id, store_id, name, is_active) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Marmita', true);
insert into public.product_variants (id, product_id, store_id, name, price_cents, is_default) values
  ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'P', 2000, true);

create function pg_temp.login(sub text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', sub, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.login('user_tia');

-- Sales: Ana 2 in November and 1 in December; Bia 1 in December.
select lives_ok($$ select public.register_sale('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
  '[{"variant_id":"40000000-0000-0000-0000-000000000001","quantity":1}]', null, null, null, 0, '2026-11-10 12:00-03') $$, 'sale 1');
select lives_ok($$ select public.register_sale('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
  '[{"variant_id":"40000000-0000-0000-0000-000000000001","quantity":2}]', null, null, null, 0, '2026-11-30 23:30-03') $$, 'sale 2 (last evening of the month, São Paulo time)');
select lives_ok($$ select public.register_sale('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
  '[{"variant_id":"40000000-0000-0000-0000-000000000001","quantity":1}]', null, null, null, 0, '2026-12-01 00:30-03') $$, 'sale 3 (next month)');
select lives_ok($$ select public.register_sale('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002',
  '[{"variant_id":"40000000-0000-0000-0000-000000000001","quantity":1}]', null, null, null, 0, '2026-12-02 12:00-03') $$, 'sale 4 (Bia)');

-- Close November for Ana
select throws_ok($$ select public.close_invoice('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '2026-11', 500, null) $$,
  'P0001', 'informe o motivo do ajuste', 'adjustment requires a reason');
select throws_ok($$ select public.close_invoice('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', '2026-11') $$,
  'P0001', 'nenhuma venda em aberto até o fim deste mês', 'no open sales in the month');
select lives_ok($$ select public.close_invoice('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '2026-11', -500, 'Cliente fiel') $$,
  'owner closes November for Ana with a discount adjustment');
select results_eq($$ select number, orders_total_cents, adjustment_cents, total_cents, status::text, due_date - (issued_at at time zone 'America/Sao_Paulo')::date
  from public.invoices where store_customer_id = '20000000-0000-0000-0000-000000000001' $$,
  $$ values (1, 6000, -500, 5500, 'open', 10) $$,
  'invoice #1 sums only November sales (São Paulo month), applies the adjustment and the customer term');
select is((select count(*)::int from public.orders where invoice_id is not null), 2, 'the two November sales are linked');
select throws_ok($$ select public.cancel_order((select id from public.orders where invoice_id is not null limit 1)) $$,
  '42501', null, 'an invoiced sale cannot be cancelled');
select throws_ok($$ select count(*) from public.outbox_events $$, '42501', null, 'outbox is not readable through the API');

-- Close December for everyone
select is(public.close_month('10000000-0000-0000-0000-000000000001', '2026-12'), 2, 'close_month issues one invoice per customer with open sales');
select results_eq($$ select number from public.invoices order by number $$, array[1, 2, 3], 'invoice numbers are sequential per store');
select is((select due_date - (issued_at at time zone 'America/Sao_Paulo')::date from public.invoices where store_customer_id = '20000000-0000-0000-0000-000000000002'), 30,
  'customer without a term uses the store term');

-- Balances
select results_eq($$ select unbilled_cents, invoiced_open_cents from public.v_customer_balance
  where store_customer_id = '20000000-0000-0000-0000-000000000001' $$,
  $$ values (0, 7500) $$, 'balance moves from unbilled to invoiced');

-- Other owner sees nothing
select pg_temp.login('user_outro');
select is((select count(*)::int from public.invoices), 0, 'another owner cannot see the invoices');
select throws_ok($$ select public.close_month('10000000-0000-0000-0000-000000000001', '2026-12') $$, '42501', null,
  'another owner cannot close the month');

-- Customer Ana
select pg_temp.login('user_ana');
select is((select count(*)::int from public.invoices), 2, 'Ana sees only her invoices');
select results_eq($$ select pix_key, store_name from public.invoice_payment_info((select id from public.invoices where number = 1)) $$,
  $$ values ('+5531988881234'::text, 'Marmitas da Tia'::text) $$, 'customer reads the Pix data of her invoice');
select is((select count(*)::int from public.invoice_payment_info((select id from public.invoices where number = 1))), 1, 'one row');
select throws_ok($$ select public.close_invoice('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '2026-12') $$,
  '42501', null, 'customer cannot close invoices');
select throws_ok($$ select public.report_payment((select id from public.invoices where number = 1), 9999, (now() at time zone 'America/Sao_Paulo')::date,
  '10000000-0000-0000-0000-000000000001/' || (select id from public.invoices where number = 1) || '/r.png') $$,
  'P0001', 'o valor é maior que o saldo da fatura', 'cannot report more than the balance');
select throws_ok($$ select public.report_payment((select id from public.invoices where number = 1), 3000, (now() at time zone 'America/Sao_Paulo')::date, 'outra/loja/r.png') $$,
  'P0001', 'envie o comprovante', 'receipt path must belong to the invoice');
select throws_ok($$ select public.report_payment((select id from public.invoices where number = 1), 3000, (now() at time zone 'America/Sao_Paulo')::date + 5,
  '10000000-0000-0000-0000-000000000001/' || (select id from public.invoices where number = 1) || '/r.png') $$,
  'P0001', 'a data do pagamento não pode ser no futuro', 'payment date cannot be in the future');
select lives_ok($$ select public.report_payment((select id from public.invoices where number = 1), 3000, (now() at time zone 'America/Sao_Paulo')::date,
  '10000000-0000-0000-0000-000000000001/' || (select id from public.invoices where number = 1) || '/r.png') $$,
  'Ana reports a partial payment with a receipt');
select is((select status::text from public.invoices where number = 1), 'payment_reported', 'invoice shows payment reported');
select throws_ok($$ select public.report_payment((select id from public.invoices where number = 1), 5000, (now() at time zone 'America/Sao_Paulo')::date,
  '10000000-0000-0000-0000-000000000001/' || (select id from public.invoices where number = 1) || '/r2.png') $$,
  'P0001', 'o valor é maior que o saldo da fatura', 'payments waiting for review count against the balance');
select throws_ok($$ select public.review_payment((select id from public.payments limit 1), true) $$, '42501', null,
  'customer cannot confirm her own payment');
select throws_ok($$ insert into public.cash_entries (store_id, kind, category, amount_cents, occurred_on)
  values ('10000000-0000-0000-0000-000000000001', 'in', 'sale', 100, (now() at time zone 'America/Sao_Paulo')::date) $$, '42501', null,
  'customer cannot write the cash book');

-- Customer Bia cannot touch Ana's invoice
select pg_temp.login('user_bia');
select throws_ok($$ select public.report_payment((select id from public.invoices where number = 1), 100, (now() at time zone 'America/Sao_Paulo')::date, 'x/y/z') $$,
  '42501', null, 'Bia cannot report on Ana''s invoice');
select is((select count(*)::int from public.payments), 0, 'Bia cannot see Ana''s payments');

-- Owner reviews
select pg_temp.login('user_tia');
select throws_ok($$ select public.review_payment((select id from public.payments limit 1), false, '') $$, 'P0001',
  'informe o motivo da recusa', 'rejection requires a reason');
select lives_ok($$ select public.review_payment((select id from public.payments limit 1), true) $$, 'owner confirms the payment');
select results_eq($$ select paid_cents, status::text from public.invoices where number = 1 $$, $$ values (3000, 'partially_paid') $$,
  'invoice is partially paid');
select results_eq($$ select kind::text, category, amount_cents from public.cash_entries $$, $$ values ('in', 'invoice', 3000) $$,
  'confirmed payment books an automatic cash entry');
update public.cash_entries set deleted_at = now();
select is((select count(*)::int from public.cash_entries where deleted_at is null), 1, 'automatic cash entries cannot be removed');
select throws_ok($$ select public.cancel_invoice((select id from public.invoices where number = 1), 'erro') $$, 'P0001',
  'a fatura tem pagamento confirmado e não pode ser cancelada', 'invoice with a confirmed payment cannot be cancelled');
select lives_ok($$ select public.register_owner_payment((select id from public.invoices where number = 1), 2500, (now() at time zone 'America/Sao_Paulo')::date, 'cash', 'pagou em dinheiro') $$,
  'owner registers the rest in cash, without a receipt');
select results_eq($$ select paid_cents, status::text, paid_at is not null from public.invoices where number = 1 $$,
  $$ values (5500, 'paid', true) $$, 'invoice is paid');

-- Cash book: manual expense, then remove it
select lives_ok($$ insert into public.cash_entries (store_id, kind, category, amount_cents, occurred_on, description)
  values ('10000000-0000-0000-0000-000000000001', 'out', 'ingredients', 4000, (now() at time zone 'America/Sao_Paulo')::date, 'Feira') $$, 'owner adds an expense');
select throws_ok($$ insert into public.cash_entries (store_id, kind, category, amount_cents, occurred_on)
  values ('10000000-0000-0000-0000-000000000001', 'in', 'invoice', 100, (now() at time zone 'America/Sao_Paulo')::date) $$, '23514', null,
  'manual entries cannot use the invoice category');
select results_eq($$ select in_cents, out_cents from public.cash_summary('10000000-0000-0000-0000-000000000001', (now() at time zone 'America/Sao_Paulo')::date, (now() at time zone 'America/Sao_Paulo')::date + 1) $$,
  $$ values (5500::bigint, 4000::bigint) $$, 'cash summary sums income and expenses');

-- Cancel Bia's invoice: her sale goes back to "not invoiced"
select lives_ok($$ select public.cancel_invoice((select id from public.invoices where store_customer_id = '20000000-0000-0000-0000-000000000002'), 'lançada errada') $$,
  'owner cancels an unpaid invoice');
select is((select count(*)::int from public.orders where store_customer_id = '20000000-0000-0000-0000-000000000002' and invoice_id is null), 1,
  'the cancelled invoice releases its sales');

reset role;
select bag_eq($$ select type from public.outbox_events where type <> 'receipt.validate' $$,
  $$ select unnest(array['invoice.issued', 'invoice.issued', 'invoice.issued', 'payment.reported', 'invoice.paid']) $$,
  'events are enqueued in the outbox');

select * from finish();
rollback;
