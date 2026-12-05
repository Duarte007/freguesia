-- Phase 5: payment reminders and automatic month closing (both per store, run by the daily cron).

alter table public.stores add column if not exists send_payment_reminders boolean not null default true;
alter table public.stores add column if not exists auto_close_month boolean not null default false;
grant update (send_payment_reminders, auto_close_month) on public.stores to authenticated;

alter table public.invoices add column if not exists due_reminder_sent_at timestamptz;
alter table public.invoices add column if not exists overdue_reminder_sent_at timestamptz;

-- true only for the backend (service role JWT), never for app users
create or replace function private.is_backend() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') = 'service_role'
$$;

-- The backend acts as a member of one store at a time (set by the job, transaction-local), so the
-- owner's functions (close_month, close_invoice) can run unchanged from the daily job.
create or replace function private.is_store_member(p_store uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.store_members
    where store_id = p_store and user_id = private.current_user_id()
  ) or (private.is_backend() and current_setting('freguesia.acting_store', true) = p_store::text)
$$;

-- Queues reminders: 3 days before the due date, and every 7 days while overdue. Returns how many.
create or replace function public.queue_payment_reminders() returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_today date := private.today_sp();
  v_count int := 0;
  r record;
begin
  for r in
    select i.id, i.store_id from public.invoices i
    join public.stores s on s.id = i.store_id and s.deleted_at is null and s.send_payment_reminders
    where i.status in ('open', 'partially_paid') and i.due_reminder_sent_at is null
      and i.due_date between v_today and v_today + 3
    for update of i skip locked
  loop
    update public.invoices set due_reminder_sent_at = now() where id = r.id;
    perform private.enqueue('invoice.due_soon', r.store_id, jsonb_build_object('invoice_id', r.id));
    v_count := v_count + 1;
  end loop;
  for r in
    select i.id, i.store_id from public.invoices i
    join public.stores s on s.id = i.store_id and s.deleted_at is null and s.send_payment_reminders
    where i.status = 'overdue'
      and (i.overdue_reminder_sent_at is null or i.overdue_reminder_sent_at < now() - interval '7 days')
    for update of i skip locked
  loop
    update public.invoices set overdue_reminder_sent_at = now() where id = r.id;
    perform private.enqueue('invoice.overdue', r.store_id, jsonb_build_object('invoice_id', r.id));
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

-- On the 1st (São Paulo), closes last month for every store that asked for it. Returns invoices created.
-- A store that fails (e.g. suspended) is skipped; the others still close.
create or replace function public.auto_close_months(p_today date default null) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_today date := coalesce(p_today, private.today_sp());
  v_month text := to_char(v_today - interval '1 month', 'YYYY-MM');
  v_total int := 0;
  v_store uuid;
begin
  if extract(day from v_today) <> 1 then
    return 0;
  end if;
  if not private.is_backend() then
    raise exception 'only the backend runs this' using errcode = '42501';
  end if;
  for v_store in select id from public.stores where auto_close_month and status = 'active' and deleted_at is null loop
    begin
      perform set_config('freguesia.acting_store', v_store::text, true);
      v_total := v_total + public.close_month(v_store, v_month);
    exception when others then
      raise warning 'auto_close_months: store % failed: %', v_store, sqlerrm;
    end;
  end loop;
  perform set_config('freguesia.acting_store', '', true);
  return v_total;
end $$;

revoke execute on function public.queue_payment_reminders(), public.auto_close_months(date) from public, anon, authenticated;
grant execute on function public.queue_payment_reminders(), public.auto_close_months(date) to service_role;
revoke execute on function private.is_backend() from public, anon;
