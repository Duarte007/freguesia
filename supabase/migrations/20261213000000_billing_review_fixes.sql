-- Review fixes for billing automation.

-- Existing stores did not choose reminders: they start off (new stores keep the default on).
update public.stores set send_payment_reminders = false where created_at < '2026-12-05 12:00-03';

-- Last month closed by the job, so a missed run catches up in the first week without closing twice.
alter table public.stores add column if not exists auto_closed_month text
  check (auto_closed_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$');

-- Reminders: 3 days before the due date (not on the day the invoice is issued), and every 7 days
-- (by Sao Paulo date, so a cron running a few seconds earlier still counts as a week) while overdue.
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
      and (i.issued_at at time zone 'America/Sao_Paulo')::date < v_today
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
      and (i.overdue_reminder_sent_at is null
           or (i.overdue_reminder_sent_at at time zone 'America/Sao_Paulo')::date <= v_today - 7)
    for update of i skip locked
  loop
    update public.invoices set overdue_reminder_sent_at = now() where id = r.id;
    perform private.enqueue('invoice.overdue', r.store_id, jsonb_build_object('invoice_id', r.id));
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

-- Closes last month for every store that asked for it, on the 1st or, if the job missed it, on the
-- first run of days 2 to 7 (once per month per store). Suspended stores close too: billing keeps
-- working while suspended. A store that fails is skipped (and retried the next day); the others close.
create or replace function public.auto_close_months(p_today date default null) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_today date := coalesce(p_today, private.today_sp());
  v_month text := to_char(v_today - interval '1 month', 'YYYY-MM');
  v_total int := 0;
  v_store uuid;
begin
  if not private.is_backend() then
    raise exception 'only the backend runs this' using errcode = '42501';
  end if;
  if extract(day from v_today) > 7 then
    return 0;
  end if;
  for v_store in
    select id from public.stores
    where auto_close_month and deleted_at is null and auto_closed_month is distinct from v_month
  loop
    begin
      perform set_config('freguesia.acting_store', v_store::text, true);
      v_total := v_total + public.close_month(v_store, v_month);
      update public.stores set auto_closed_month = v_month where id = v_store;
    exception when others then
      raise warning 'auto_close_months: store % failed: %', v_store, sqlerrm;
    end;
  end loop;
  perform set_config('freguesia.acting_store', '', true);
  return v_total;
end $$;

revoke execute on function public.queue_payment_reminders(), public.auto_close_months(date) from public, anon, authenticated;
grant execute on function public.queue_payment_reminders(), public.auto_close_months(date) to service_role;
