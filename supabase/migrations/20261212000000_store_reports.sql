-- Store reports: monthly results, best sellers and receivables, aggregated in the database.
-- All functions are security invoker (RLS applies) and also answer only to members and super admins,
-- so a customer never gets store-wide totals from the rows RLS lets them read.

-- Months are competence months in Sao Paulo time ("YYYY-MM"), like invoices.
create or replace function public.store_monthly_report(p_store_id uuid, p_from_month text, p_months int)
returns table (month text, sales_count int, sales_cents bigint, cash_in_cents bigint, cash_out_cents bigint)
language sql stable security invoker set search_path = '' as $$
  with months as (
    select to_char(m, 'YYYY-MM') as month, m::date as starts_on, (m + interval '1 month')::date as ends_on
    from generate_series(to_date(p_from_month, 'YYYY-MM'),
                         to_date(p_from_month, 'YYYY-MM') + make_interval(months => greatest(least(p_months, 24), 1) - 1),
                         interval '1 month') as m
  ),
  sales as (
    select to_char(o.ordered_at at time zone 'America/Sao_Paulo', 'YYYY-MM') as month,
           count(*)::int as n, sum(o.total_cents)::bigint as cents
    from public.orders o
    where o.store_id = p_store_id and o.status = 'confirmed' and (private.is_store_member(p_store_id) or private.is_super_admin())
      and o.ordered_at >= (select min(starts_on) from months)::timestamp at time zone 'America/Sao_Paulo'
      and o.ordered_at < (select max(ends_on) from months)::timestamp at time zone 'America/Sao_Paulo'
    group by 1
  ),
  cash as (
    select to_char(c.occurred_on, 'YYYY-MM') as month,
           sum(c.amount_cents) filter (where c.kind = 'in')::bigint as cents_in,
           sum(c.amount_cents) filter (where c.kind = 'out')::bigint as cents_out
    from public.cash_entries c
    where c.store_id = p_store_id and c.deleted_at is null and (private.is_store_member(p_store_id) or private.is_super_admin())
      and c.occurred_on >= (select min(starts_on) from months) and c.occurred_on < (select max(ends_on) from months)
    group by 1
  )
  select m.month, coalesce(s.n, 0), coalesce(s.cents, 0), coalesce(c.cents_in, 0), coalesce(c.cents_out, 0)
  from months m
  left join sales s on s.month = m.month
  left join cash c on c.month = m.month
  order by m.month
$$;
revoke execute on function public.store_monthly_report(uuid, text, int) from public, anon;
grant execute on function public.store_monthly_report(uuid, text, int) to authenticated;

-- Best sellers of a month (confirmed sales), by revenue.
create or replace function public.store_top_products(p_store_id uuid, p_month text, p_limit int default 5)
returns table (product_id uuid, product_name text, quantity bigint, total_cents bigint)
language sql stable security invoker set search_path = '' as $$
  select i.product_id,
         (array_agg(i.product_name_snapshot order by o.ordered_at desc))[1],
         sum(i.quantity)::bigint,
         sum(i.line_total_cents)::bigint
  from public.order_items i
  join public.orders o on o.id = i.order_id
  where o.store_id = p_store_id and o.status = 'confirmed' and (private.is_store_member(p_store_id) or private.is_super_admin())
    and o.ordered_at >= to_date(p_month, 'YYYY-MM')::timestamp at time zone 'America/Sao_Paulo'
    and o.ordered_at < (to_date(p_month, 'YYYY-MM') + interval '1 month')::timestamp at time zone 'America/Sao_Paulo'
  group by i.product_id
  order by 4 desc, 3 desc
  limit greatest(least(p_limit, 20), 1)
$$;
revoke execute on function public.store_top_products(uuid, text, int) from public, anon;
grant execute on function public.store_top_products(uuid, text, int) to authenticated;

-- What customers still owe the store right now (open invoices), and how much of it is overdue.
create or replace function public.store_receivables(p_store_id uuid)
returns table (open_cents bigint, open_count int, overdue_cents bigint, overdue_count int)
language sql stable security invoker set search_path = '' as $$
  select coalesce(sum(greatest(i.total_cents - i.paid_cents, 0)), 0)::bigint,
         count(*) filter (where i.total_cents > i.paid_cents)::int,
         coalesce(sum(greatest(i.total_cents - i.paid_cents, 0)) filter (where i.status = 'overdue'), 0)::bigint,
         count(*) filter (where i.status = 'overdue' and i.total_cents > i.paid_cents)::int
  from public.invoices i
  where i.store_id = p_store_id and i.status not in ('paid', 'cancelled') and (private.is_store_member(p_store_id) or private.is_super_admin())
$$;
revoke execute on function public.store_receivables(uuid) from public, anon;
grant execute on function public.store_receivables(uuid) to authenticated;
