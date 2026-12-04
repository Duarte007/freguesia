-- Phase 2: monthly invoices, payments (reported by the customer or entered by the owner), cash book
-- and a transactional outbox for notifications.
-- Invoices, payments and automatic cash entries are written only through the functions below.

-- ---------- invoices ----------
create type public.invoice_status as enum ('open', 'payment_reported', 'partially_paid', 'paid', 'overdue', 'cancelled');

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id),
  store_customer_id uuid not null references public.store_customers(id),
  number int not null check (number > 0),
  period_month text not null check (period_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  status public.invoice_status not null default 'open',
  orders_total_cents int not null check (orders_total_cents >= 0),
  adjustment_cents int not null default 0,
  adjustment_reason text,
  total_cents int not null check (total_cents >= 0),
  paid_cents int not null default 0 check (paid_cents >= 0),
  issued_at timestamptz not null default now(),
  due_date date not null,
  paid_at timestamptz,
  cancelled_at timestamptz,
  cancel_reason text,
  created_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, number),
  check (total_cents = orders_total_cents + adjustment_cents),
  check (adjustment_cents = 0 or nullif(trim(coalesce(adjustment_reason, '')), '') is not null)
);
create index invoices_customer_status_idx on public.invoices(store_customer_id, status);
create index invoices_store_issued_idx on public.invoices(store_id, issued_at desc);
create trigger invoices_updated_at before update on public.invoices
  for each row execute function private.set_updated_at();

alter table public.orders
  add constraint orders_invoice_fk foreign key (invoice_id) references public.invoices(id);
create index orders_invoice_idx on public.orders(invoice_id);

-- ---------- payments ----------
create type public.payment_method as enum ('pix', 'cash', 'other');
create type public.payment_source as enum ('customer_report', 'owner_entry');
create type public.payment_status as enum ('reported', 'confirmed', 'rejected');

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id),
  invoice_id uuid not null references public.invoices(id),
  amount_cents int not null check (amount_cents > 0),
  paid_on date not null,
  method public.payment_method not null default 'pix',
  source public.payment_source not null,
  status public.payment_status not null,
  receipt_path text,
  note text,
  rejection_reason text,
  created_by uuid references public.users(id),
  reviewed_by uuid references public.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_invoice_idx on public.payments(invoice_id);
create index payments_store_status_idx on public.payments(store_id, status);
create trigger payments_updated_at before update on public.payments
  for each row execute function private.set_updated_at();

-- ---------- cash book ----------
create type public.cash_kind as enum ('in', 'out');

create table public.cash_entries (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id),
  kind public.cash_kind not null,
  category text not null check (category in
    ('invoice', 'sale', 'other_income', 'ingredients', 'packaging', 'gas', 'delivery', 'other_expense')),
  amount_cents int not null check (amount_cents > 0),
  occurred_on date not null,
  description text,
  payment_id uuid unique references public.payments(id),
  created_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  -- automatic entries (from a payment) are always "invoice" income; manual ones never are
  check ((payment_id is null) = (category <> 'invoice')),
  check (kind = 'in' or category in ('ingredients', 'packaging', 'gas', 'delivery', 'other_expense')),
  check (kind = 'out' or category in ('invoice', 'sale', 'other_income'))
);
create index cash_entries_store_date_idx on public.cash_entries(store_id, occurred_on desc);
create trigger cash_entries_updated_at before update on public.cash_entries
  for each row execute function private.set_updated_at();

-- ---------- outbox (notifications) ----------
create table public.outbox_events (
  id uuid primary key default gen_random_uuid(),
  type text not null,
  store_id uuid references public.stores(id),
  payload jsonb not null default '{}',
  status text not null default 'pending' check (status in ('pending', 'processing', 'done', 'failed')),
  attempts int not null default 0,
  next_attempt_at timestamptz not null default now(),
  processed_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);
create index outbox_events_pending_idx on public.outbox_events(next_attempt_at) where status in ('pending', 'processing');

-- ---------- RLS ----------
alter table public.invoices enable row level security;
alter table public.payments enable row level security;
alter table public.cash_entries enable row level security;
alter table public.outbox_events enable row level security; -- no policies: service role only

create policy invoices_select on public.invoices for select to authenticated
  using (private.is_store_member(store_id) or private.is_super_admin()
    or store_customer_id in (select private.customer_ids_of_current_user()));

create policy payments_select on public.payments for select to authenticated
  using (private.is_store_member(store_id) or private.is_super_admin()
    or exists (select 1 from public.invoices i where i.id = invoice_id
               and i.store_customer_id in (select private.customer_ids_of_current_user())));

create policy cash_entries_select on public.cash_entries for select to authenticated
  using (private.is_store_member(store_id) or private.is_super_admin());
create policy cash_entries_insert on public.cash_entries for insert to authenticated
  with check (private.is_store_member(store_id) and payment_id is null);
create policy cash_entries_update on public.cash_entries for update to authenticated
  using (private.is_store_member(store_id) and payment_id is null)
  with check (private.is_store_member(store_id) and payment_id is null);

revoke all on public.invoices, public.payments, public.cash_entries, public.outbox_events from anon;
revoke insert, update, delete on public.invoices, public.payments from authenticated;
revoke all on public.outbox_events from authenticated;
revoke insert, update, delete on public.cash_entries from authenticated;
grant insert (store_id, kind, category, amount_cents, occurred_on, description) on public.cash_entries to authenticated;
grant update (deleted_at) on public.cash_entries to authenticated;

-- ---------- helpers ----------
create or replace function private.today_sp() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'America/Sao_Paulo')::date
$$;

-- First instant after the competence month (São Paulo time), e.g. '2026-12' -> 2027-01-01 00:00 -03.
create or replace function private.month_end(p_month text) returns timestamptz
language sql immutable set search_path = '' as $$
  select ((to_date(p_month || '-01', 'YYYY-MM-DD') + interval '1 month')::timestamp at time zone 'America/Sao_Paulo')
$$;

create or replace function private.enqueue(p_type text, p_store uuid, p_payload jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into public.outbox_events (type, store_id, payload) values (p_type, p_store, p_payload)
$$;

-- Derives the invoice status from its payments and due date (never changes a cancelled invoice).
create or replace function private.refresh_invoice_status(p_invoice uuid) returns public.invoice_status
language plpgsql security definer set search_path = '' as $$
declare
  v public.invoices%rowtype;
  v_status public.invoice_status;
begin
  select * into v from public.invoices where id = p_invoice for update;
  if v.status = 'cancelled' then return v.status; end if;
  if v.paid_cents >= v.total_cents then
    v_status := 'paid';
  elsif exists (select 1 from public.payments p where p.invoice_id = p_invoice and p.status = 'reported') then
    v_status := 'payment_reported';
  elsif v.due_date < private.today_sp() then
    v_status := 'overdue';
  elsif v.paid_cents > 0 then
    v_status := 'partially_paid';
  else
    v_status := 'open';
  end if;
  update public.invoices
  set status = v_status,
      paid_at = case when v_status = 'paid' then coalesce(paid_at, now()) else null end
  where id = p_invoice;
  return v_status;
end $$;

-- Confirms a payment: adds it to the invoice, books the cash entry and enqueues invoice.paid when settled.
create or replace function private.apply_confirmed_payment(p_payment uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p public.payments%rowtype;
  v_status public.invoice_status;
begin
  select * into p from public.payments where id = p_payment;
  update public.invoices set paid_cents = paid_cents + p.amount_cents where id = p.invoice_id;
  insert into public.cash_entries (store_id, kind, category, amount_cents, occurred_on, description, payment_id, created_by)
  values (p.store_id, 'in', 'invoice', p.amount_cents, p.paid_on,
          'Fatura nº ' || (select number from public.invoices where id = p.invoice_id), p.id, private.current_user_id());
  v_status := private.refresh_invoice_status(p.invoice_id);
  if v_status = 'paid' then
    perform private.enqueue('invoice.paid', p.store_id, jsonb_build_object('invoice_id', p.invoice_id, 'payment_id', p.id));
  end if;
end $$;

-- Open balance of an invoice (total minus confirmed payments).
create or replace function private.invoice_balance(p_invoice uuid) returns int
language sql stable security definer set search_path = '' as $$
  select greatest(total_cents - paid_cents, 0) from public.invoices where id = p_invoice
$$;

-- ---------- close an invoice ----------
-- Takes every confirmed, not yet invoiced order of the customer up to the end of the competence month,
-- creates the invoice (due date = today + customer term, or store term, unless given) and links the orders.
-- Errors use P0001 so their (Portuguese, user-facing) message reaches the UI.
create or replace function public.close_invoice(
  p_store_id uuid,
  p_store_customer_id uuid,
  p_month text,
  p_adjustment_cents int default 0,
  p_adjustment_reason text default null,
  p_due_date date default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_number int;
  v_orders_total int;
  v_term int;
  v_adjust int := coalesce(p_adjustment_cents, 0);
begin
  if not private.is_store_member(p_store_id) then
    raise exception 'sem permissão nesta loja' using errcode = '42501';
  end if;
  if p_month is null or p_month !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then
    raise exception 'mês inválido' using errcode = 'P0001';
  end if;
  select coalesce(c.payment_term_days, s.default_payment_term_days) into v_term
  from public.store_customers c join public.stores s on s.id = c.store_id
  where c.id = p_store_customer_id and c.store_id = p_store_id and c.deleted_at is null;
  if not found then
    raise exception 'cliente não pertence à loja' using errcode = 'P0001';
  end if;
  if v_adjust <> 0 and nullif(trim(coalesce(p_adjustment_reason, '')), '') is null then
    raise exception 'informe o motivo do ajuste' using errcode = 'P0001';
  end if;

  -- serializes invoice numbering per store
  perform 1 from public.stores where id = p_store_id for update;

  perform 1 from public.orders o
  where o.store_customer_id = p_store_customer_id and o.store_id = p_store_id
    and o.status = 'confirmed' and o.invoice_id is null and o.ordered_at < private.month_end(p_month)
  for update;
  select coalesce(sum(o.total_cents), 0)::int into v_orders_total from public.orders o
  where o.store_customer_id = p_store_customer_id and o.store_id = p_store_id
    and o.status = 'confirmed' and o.invoice_id is null and o.ordered_at < private.month_end(p_month);
  if v_orders_total = 0 and not exists (
    select 1 from public.orders o where o.store_customer_id = p_store_customer_id and o.store_id = p_store_id
      and o.status = 'confirmed' and o.invoice_id is null and o.ordered_at < private.month_end(p_month)) then
    raise exception 'nenhuma venda em aberto até o fim deste mês' using errcode = 'P0001';
  end if;
  if v_orders_total + v_adjust < 0 then
    raise exception 'o ajuste deixa a fatura negativa' using errcode = 'P0001';
  end if;

  select coalesce(max(number), 0) + 1 into v_number from public.invoices where store_id = p_store_id;

  insert into public.invoices (store_id, store_customer_id, number, period_month, orders_total_cents,
    adjustment_cents, adjustment_reason, total_cents, due_date, created_by)
  values (p_store_id, p_store_customer_id, v_number, p_month, v_orders_total,
    v_adjust, case when v_adjust <> 0 then trim(p_adjustment_reason) end, v_orders_total + v_adjust,
    coalesce(p_due_date, private.today_sp() + v_term), private.current_user_id())
  returning id into v_id;

  update public.orders set invoice_id = v_id
  where store_customer_id = p_store_customer_id and store_id = p_store_id
    and status = 'confirmed' and invoice_id is null and ordered_at < private.month_end(p_month);

  perform private.refresh_invoice_status(v_id);
  perform private.enqueue('invoice.issued', p_store_id, jsonb_build_object('invoice_id', v_id));
  return v_id;
end $$;

-- Closes the month for every customer with open sales up to the end of the month. Returns how many invoices.
create or replace function public.close_month(p_store_id uuid, p_month text) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_customer uuid;
  v_count int := 0;
begin
  if not private.is_store_member(p_store_id) then
    raise exception 'sem permissão nesta loja' using errcode = '42501';
  end if;
  if p_month is null or p_month !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then
    raise exception 'mês inválido' using errcode = 'P0001';
  end if;
  for v_customer in
    select distinct o.store_customer_id from public.orders o
    join public.store_customers c on c.id = o.store_customer_id and c.deleted_at is null
    where o.store_id = p_store_id and o.status = 'confirmed' and o.invoice_id is null
      and o.ordered_at < private.month_end(p_month)
  loop
    perform public.close_invoice(p_store_id, v_customer, p_month);
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

-- Cancels an invoice without confirmed payments; its orders go back to "not invoiced".
create or replace function public.cancel_invoice(p_invoice_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.invoices%rowtype;
begin
  select * into v from public.invoices where id = p_invoice_id for update;
  if not found or not private.is_store_member(v.store_id) then
    raise exception 'fatura não encontrada' using errcode = '42501';
  end if;
  if v.status = 'cancelled' then
    raise exception 'a fatura já está cancelada' using errcode = 'P0001';
  end if;
  if v.paid_cents > 0 then
    raise exception 'a fatura tem pagamento confirmado e não pode ser cancelada' using errcode = 'P0001';
  end if;
  if nullif(trim(coalesce(p_reason, '')), '') is null then
    raise exception 'informe o motivo do cancelamento' using errcode = 'P0001';
  end if;
  update public.payments set status = 'rejected', rejection_reason = 'fatura cancelada',
    reviewed_by = private.current_user_id(), reviewed_at = now()
  where invoice_id = p_invoice_id and status = 'reported';
  update public.orders set invoice_id = null where invoice_id = p_invoice_id;
  update public.invoices set status = 'cancelled', cancelled_at = now(), cancel_reason = trim(p_reason)
  where id = p_invoice_id;
end $$;

-- ---------- payments ----------
-- The customer reports a payment on their own invoice (receipt already uploaded by the server).
create or replace function public.report_payment(
  p_invoice_id uuid,
  p_amount_cents int,
  p_paid_on date,
  p_receipt_path text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v public.invoices%rowtype;
  v_id uuid;
begin
  select * into v from public.invoices where id = p_invoice_id for update;
  if not found or not (v.store_customer_id in (select private.customer_ids_of_current_user())) then
    raise exception 'fatura não encontrada' using errcode = '42501';
  end if;
  if v.status in ('paid', 'cancelled') then
    raise exception 'esta fatura não aceita pagamento' using errcode = 'P0001';
  end if;
  if p_amount_cents is null or p_amount_cents <= 0 then
    raise exception 'informe o valor pago' using errcode = 'P0001';
  end if;
  if p_amount_cents > private.invoice_balance(p_invoice_id) then
    raise exception 'o valor é maior que o saldo da fatura' using errcode = 'P0001';
  end if;
  if p_paid_on is null or p_paid_on > private.today_sp() then
    raise exception 'a data do pagamento não pode ser no futuro' using errcode = 'P0001';
  end if;
  if nullif(trim(coalesce(p_receipt_path, '')), '') is null
     or split_part(p_receipt_path, '/', 1) <> v.store_id::text
     or split_part(p_receipt_path, '/', 2) <> v.id::text then
    raise exception 'envie o comprovante' using errcode = 'P0001';
  end if;
  insert into public.payments (store_id, invoice_id, amount_cents, paid_on, method, source, status, receipt_path, created_by)
  values (v.store_id, v.id, p_amount_cents, p_paid_on, 'pix', 'customer_report', 'reported', p_receipt_path,
          private.current_user_id())
  returning id into v_id;
  perform private.refresh_invoice_status(v.id);
  perform private.enqueue('payment.reported', v.store_id, jsonb_build_object('invoice_id', v.id, 'payment_id', v_id));
  return v_id;
end $$;

-- The owner confirms or rejects a payment reported by the customer.
create or replace function public.review_payment(p_payment_id uuid, p_approve boolean, p_reason text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare p public.payments%rowtype;
begin
  select * into p from public.payments where id = p_payment_id for update;
  if not found or not private.is_store_member(p.store_id) then
    raise exception 'pagamento não encontrado' using errcode = '42501';
  end if;
  if p.status <> 'reported' then
    raise exception 'este pagamento já foi revisado' using errcode = 'P0001';
  end if;
  if p_approve then
    if p.amount_cents > private.invoice_balance(p.invoice_id) then
      raise exception 'o valor é maior que o saldo da fatura' using errcode = 'P0001';
    end if;
    update public.payments set status = 'confirmed', reviewed_by = private.current_user_id(), reviewed_at = now()
    where id = p_payment_id;
    perform private.apply_confirmed_payment(p_payment_id);
  else
    if nullif(trim(coalesce(p_reason, '')), '') is null then
      raise exception 'informe o motivo da recusa' using errcode = 'P0001';
    end if;
    update public.payments set status = 'rejected', rejection_reason = trim(p_reason),
      reviewed_by = private.current_user_id(), reviewed_at = now()
    where id = p_payment_id;
    perform private.refresh_invoice_status(p.invoice_id);
    perform private.enqueue('payment.rejected', p.store_id, jsonb_build_object('invoice_id', p.invoice_id, 'payment_id', p.id));
  end if;
end $$;

-- The owner registers a payment received (Pix, cash...), with an optional receipt. Confirmed right away.
create or replace function public.register_owner_payment(
  p_invoice_id uuid,
  p_amount_cents int,
  p_paid_on date,
  p_method public.payment_method,
  p_note text default null,
  p_receipt_path text default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v public.invoices%rowtype;
  v_id uuid;
begin
  select * into v from public.invoices where id = p_invoice_id for update;
  if not found or not private.is_store_member(v.store_id) then
    raise exception 'fatura não encontrada' using errcode = '42501';
  end if;
  if v.status in ('paid', 'cancelled') then
    raise exception 'esta fatura não aceita pagamento' using errcode = 'P0001';
  end if;
  if p_amount_cents is null or p_amount_cents <= 0 then
    raise exception 'informe o valor pago' using errcode = 'P0001';
  end if;
  if p_amount_cents > private.invoice_balance(p_invoice_id) then
    raise exception 'o valor é maior que o saldo da fatura' using errcode = 'P0001';
  end if;
  if p_paid_on is null or p_paid_on > private.today_sp() then
    raise exception 'a data do pagamento não pode ser no futuro' using errcode = 'P0001';
  end if;
  if p_receipt_path is not null and (split_part(p_receipt_path, '/', 1) <> v.store_id::text
     or split_part(p_receipt_path, '/', 2) <> v.id::text) then
    raise exception 'comprovante inválido' using errcode = 'P0001';
  end if;
  insert into public.payments (store_id, invoice_id, amount_cents, paid_on, method, source, status, receipt_path, note,
    created_by, reviewed_by, reviewed_at)
  values (v.store_id, v.id, p_amount_cents, p_paid_on, coalesce(p_method, 'pix'), 'owner_entry', 'confirmed',
    p_receipt_path, nullif(trim(coalesce(p_note, '')), ''), private.current_user_id(), private.current_user_id(), now())
  returning id into v_id;
  perform private.apply_confirmed_payment(v_id);
  return v_id;
end $$;

-- Marks open invoices past their due date as overdue (daily cron; also safe to call any time).
create or replace function public.refresh_overdue_invoices() returns int
language plpgsql security definer set search_path = '' as $$
declare v_count int;
begin
  update public.invoices set status = 'overdue'
  where status in ('open', 'partially_paid') and due_date < private.today_sp();
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- ---------- balances ----------
-- Adds open invoice balances to the existing per-customer view (new columns go at the end).
create or replace view public.v_customer_balance with (security_invoker = true) as
select
  c.store_id,
  c.id as store_customer_id,
  coalesce((select sum(o.total_cents) from public.orders o
            where o.store_customer_id = c.id and o.status = 'confirmed' and o.invoice_id is null), 0)::int as unbilled_cents,
  (select count(*) from public.orders o
   where o.store_customer_id = c.id and o.status = 'confirmed' and o.invoice_id is null)::int as unbilled_orders,
  (select max(o.ordered_at) from public.orders o where o.store_customer_id = c.id and o.status = 'confirmed') as last_order_at,
  coalesce((select sum(i.total_cents - i.paid_cents) from public.invoices i
            where i.store_customer_id = c.id and i.status not in ('paid', 'cancelled')), 0)::int as invoiced_open_cents,
  (select count(*) from public.invoices i
   where i.store_customer_id = c.id and i.status = 'overdue')::int as overdue_invoices
from public.store_customers c
where c.deleted_at is null;

-- Open invoice balance per store account of the signed-in customer (complements my_customer_accounts).
create or replace function public.my_invoice_balances()
returns table (store_customer_id uuid, invoiced_open_cents int, open_invoices int)
language sql stable security definer set search_path = '' as $$
  select c.id,
    coalesce(sum(i.total_cents - i.paid_cents) filter (where i.status not in ('paid', 'cancelled')), 0)::int,
    (count(i.id) filter (where i.status not in ('paid', 'cancelled')))::int
  from public.store_customers c
  left join public.invoices i on i.store_customer_id = c.id
  where c.user_id = private.current_user_id() and c.deleted_at is null
  group by c.id
$$;

-- Pix data the customer needs to pay an invoice (store_customers and Pix fields stay hidden otherwise).
create or replace function public.invoice_payment_info(p_invoice_id uuid)
returns table (store_name text, customer_name text, pix_key_type text, pix_key text, pix_receiver_name text,
  pix_receiver_city text)
language sql stable security definer set search_path = '' as $$
  select s.name, c.display_name, s.pix_key_type::text, s.pix_key, s.pix_receiver_name, s.pix_receiver_city
  from public.invoices i
  join public.stores s on s.id = i.store_id
  join public.store_customers c on c.id = i.store_customer_id
  where i.id = p_invoice_id
    and (private.is_store_member(i.store_id) or private.is_super_admin()
         or i.store_customer_id in (select private.customer_ids_of_current_user()))
$$;

-- Cash summary for a period (members only, via RLS).
create or replace function public.cash_summary(p_store_id uuid, p_from date, p_to date)
returns table (in_cents bigint, out_cents bigint)
language sql stable security invoker set search_path = '' as $$
  select coalesce(sum(amount_cents) filter (where kind = 'in'), 0)::bigint,
         coalesce(sum(amount_cents) filter (where kind = 'out'), 0)::bigint
  from public.cash_entries
  where store_id = p_store_id and deleted_at is null and occurred_on >= p_from and occurred_on < p_to
$$;

-- ---------- grants ----------
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.current_user_id(), private.current_platform_role(), private.is_super_admin(),
  private.is_store_member(uuid), private.is_store_owner(uuid), private.customer_ids_of_current_user(),
  private.is_store_customer(uuid), private.can_view_catalog(uuid) to authenticated;

revoke execute on function public.close_invoice(uuid, uuid, text, int, text, date) from public, anon;
grant execute on function public.close_invoice(uuid, uuid, text, int, text, date) to authenticated;
revoke execute on function public.close_month(uuid, text) from public, anon;
grant execute on function public.close_month(uuid, text) to authenticated;
revoke execute on function public.cancel_invoice(uuid, text) from public, anon;
grant execute on function public.cancel_invoice(uuid, text) to authenticated;
revoke execute on function public.report_payment(uuid, int, date, text) from public, anon;
grant execute on function public.report_payment(uuid, int, date, text) to authenticated;
revoke execute on function public.review_payment(uuid, boolean, text) from public, anon;
grant execute on function public.review_payment(uuid, boolean, text) to authenticated;
revoke execute on function public.register_owner_payment(uuid, int, date, public.payment_method, text, text) from public, anon;
grant execute on function public.register_owner_payment(uuid, int, date, public.payment_method, text, text) to authenticated;
revoke execute on function public.refresh_overdue_invoices() from public, anon, authenticated;
revoke execute on function public.my_invoice_balances() from public, anon;
grant execute on function public.my_invoice_balances() to authenticated;
revoke execute on function public.invoice_payment_info(uuid) from public, anon;
grant execute on function public.invoice_payment_info(uuid) to authenticated;
revoke execute on function public.cash_summary(uuid, date, date) from public, anon;
grant execute on function public.cash_summary(uuid, date, date) to authenticated;

-- ---------- storage (receipts) ----------
-- Private bucket; uploads and signed URLs go through the server (service role) after an RLS-checked read.
do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'storage')
     and exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
                 where n.nspname = 'storage' and c.relname = 'buckets') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('receipts', 'receipts', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
    on conflict (id) do nothing;
  end if;
end $$;
