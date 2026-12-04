-- Phase 2 review fixes:
-- * close_month locks the store before picking customers (no failure when a customer was closed concurrently)
-- * report_payment counts payments waiting for review against the balance
-- * receipts limited to 4 MB (Vercel caps function request bodies at 4.5 MB)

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
  -- same lock as close_invoice: a concurrent close of one customer finishes first and its
  -- sales are no longer open when the customers are picked below
  perform 1 from public.stores where id = p_store_id for update;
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
  -- payments still waiting for review count against the balance
  if p_amount_cents + coalesce((select sum(amount_cents) from public.payments
                                where invoice_id = p_invoice_id and status = 'reported'), 0)
     > private.invoice_balance(p_invoice_id) then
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

do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    update storage.buckets set file_size_limit = 4194304 where id = 'receipts';
  end if;
end $$;
