-- Phase 5 tests: store reports (monthly results, best sellers, receivables).
begin;
select plan(11);

insert into public.users (id, clerk_user_id, name, platform_role) values
  ('00000000-0000-0000-0000-000000000001', 'user_tia', 'Tia', 'store_owner'),
  ('00000000-0000-0000-0000-000000000002', 'user_ana', 'Ana', 'customer'),
  ('00000000-0000-0000-0000-000000000003', 'user_admin', 'Admin', 'super_admin'),
  ('00000000-0000-0000-0000-000000000004', 'user_outro', 'Outro', 'store_owner');
insert into public.stores (id, owner_user_id, slug, name, default_payment_term_days) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'tia', 'Tia', 30),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000004', 'outro', 'Outro', 30);
insert into public.store_customers (id, store_id, user_id, display_name) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', 'Ana');
insert into public.products (id, store_id, name) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Marmita'),
  ('30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'Suco');
insert into public.product_variants (id, product_id, store_id, name, price_cents, is_default) values
  ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'P', 2000, true),
  ('40000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'U', 500, true);

create function pg_temp.login(sub text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', sub, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.login('user_tia');
-- October: 1 sale of R$ 45 (2 marmitas + 1 suco); November: 1 sale of R$ 20 placed at 23:30 on Nov 30 (Sao Paulo)
select public.register_sale('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
  '[{"variant_id":"40000000-0000-0000-0000-000000000001","quantity":2},{"variant_id":"40000000-0000-0000-0000-000000000002","quantity":1}]',
  null, null, null, 0, '2026-10-10 12:00-03');
select public.register_sale('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
  '[{"variant_id":"40000000-0000-0000-0000-000000000001","quantity":1}]', null, null, null, 0, '2026-11-30 23:30-03');
insert into public.cash_entries (store_id, kind, category, amount_cents, occurred_on) values
  ('10000000-0000-0000-0000-000000000001', 'out', 'ingredients', 1500, '2026-11-05'),
  ('10000000-0000-0000-0000-000000000001', 'in', 'sale', 700, '2026-11-06');

select results_eq(
  $$ select month, sales_count, sales_cents, cash_in_cents, cash_out_cents
     from public.store_monthly_report('10000000-0000-0000-0000-000000000001', '2026-09', 3) $$,
  $$ values ('2026-09', 0, 0::bigint, 0::bigint, 0::bigint), ('2026-10', 1, 4500::bigint, 0::bigint, 0::bigint),
            ('2026-11', 1, 2000::bigint, 700::bigint, 1500::bigint) $$,
  'monthly report: one row per month, sales by Sao Paulo date, cash in and out');
select is((select count(*)::int from public.store_monthly_report('10000000-0000-0000-0000-000000000001', '2026-01', 100)), 24,
  'the report is capped at 24 months');
select results_eq(
  $$ select product_name, quantity, total_cents from public.store_top_products('10000000-0000-0000-0000-000000000001', '2026-10') $$,
  $$ values ('Marmita', 2::bigint, 4000::bigint), ('Suco', 1::bigint, 500::bigint) $$,
  'best sellers ordered by revenue');

select public.close_month('10000000-0000-0000-0000-000000000001', '2026-10');
select results_eq(
  $$ select open_cents, open_count, overdue_cents, overdue_count from public.store_receivables('10000000-0000-0000-0000-000000000001') $$,
  $$ values (4500::bigint, 1, 0::bigint, 0) $$, 'receivables: what open invoices still owe');
reset role;
update public.invoices set status = 'overdue', paid_cents = 1000 where store_id = '10000000-0000-0000-0000-000000000001';
set local role authenticated;
select results_eq(
  $$ select open_cents, open_count, overdue_cents, overdue_count from public.store_receivables('10000000-0000-0000-0000-000000000001') $$,
  $$ values (3500::bigint, 1, 3500::bigint, 1) $$, 'receivables: partial payments and overdue invoices');

-- other people
select pg_temp.login('user_outro');
select is((select sum(sales_cents)::int from public.store_monthly_report('10000000-0000-0000-0000-000000000001', '2026-09', 3)), 0,
  'another store owner sees no numbers');
select is((select count(*)::int from public.store_top_products('10000000-0000-0000-0000-000000000001', '2026-10')), 0,
  'another store owner sees no best sellers');
select pg_temp.login('user_ana');
select is((select sum(sales_cents)::int from public.store_monthly_report('10000000-0000-0000-0000-000000000001', '2026-09', 3)), 0,
  'a customer does not get store totals from her own orders');
select is((select open_cents::int from public.store_receivables('10000000-0000-0000-0000-000000000001')), 0,
  'a customer does not get store receivables from her own invoices');
select pg_temp.login('user_admin');
select is((select sum(sales_cents)::int from public.store_monthly_report('10000000-0000-0000-0000-000000000001', '2026-09', 3)), 6500,
  'the super admin sees the store report');
reset role;
set local role anon;
select throws_ok($$ select * from public.store_receivables('10000000-0000-0000-0000-000000000001') $$, '42501', null,
  'anonymous visitors cannot call the reports');

select * from finish();
rollback;
