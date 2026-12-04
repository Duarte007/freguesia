-- Phase 3: automatic payment receipt validation.
-- Every payment saved with a receipt gets a payment_receipts row (pending) and a "receipt.validate" outbox
-- event. The worker (service role) downloads the file, hashes it, extracts the data, runs the rules and saves
-- the result with save_receipt_validation. The owner still decides, unless the store turned on
-- auto-confirmation and the receipt passed every rule.

-- stores.auto_confirm_receipts (off by default) already exists since the foundation migration.

alter table public.payments add column auto_confirmed boolean not null default false;
comment on column public.payments.auto_confirmed is 'Confirmed by the receipt validation, not by a person.';

create table public.payment_receipts (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null unique references public.payments(id),
  store_id uuid not null references public.stores(id),
  storage_path text not null,
  status text not null default 'pending' check (status in ('pending', 'done', 'failed')),
  mime_type text,
  sha256 text check (sha256 ~ '^[0-9a-f]{64}$'),
  extractor text check (extractor in ('pdf_text', 'llm', 'none')),
  extracted_amount_cents int,
  extracted_paid_on date,
  extracted_receiver_name text,
  extracted_receiver_key text,
  extracted_payer_name text,
  extracted_txid text,
  extraction_confidence numeric(4, 3) check (extraction_confidence between 0 and 1),
  validation_score numeric(4, 3) check (validation_score between 0 and 1),
  verdict text check (verdict in ('approve', 'review', 'reject')),
  validation_result_json jsonb,
  error text,
  validated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.payment_receipts is
  'One per payment with a receipt: file hash, extracted data and the result of each validation rule.';
-- Reuse is detected by the "not reused" rule (it always blocks) rather than a unique index, so a reused
-- receipt is still recorded as evidence. The worker handles events one at a time.
create index payment_receipts_store_sha_idx on public.payment_receipts(store_id, sha256);
create index payment_receipts_store_txid_idx on public.payment_receipts(store_id, extracted_txid) where extracted_txid is not null;
create trigger payment_receipts_updated_at before update on public.payment_receipts
  for each row execute function private.set_updated_at();

alter table public.payment_receipts enable row level security;
create policy payment_receipts_select on public.payment_receipts for select to authenticated
  using (private.is_store_member(store_id) or private.is_super_admin());
revoke all on public.payment_receipts from anon;
revoke insert, update, delete on public.payment_receipts from authenticated;

-- ---------- queue the validation when a payment with a receipt is saved ----------
create or replace function private.queue_receipt_validation() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.receipt_path is not null then
    insert into public.payment_receipts (payment_id, store_id, storage_path)
    values (new.id, new.store_id, new.receipt_path);
    perform private.enqueue('receipt.validate', new.store_id,
      jsonb_build_object('invoice_id', new.invoice_id, 'payment_id', new.id));
  end if;
  return new;
end $$;

create trigger payments_queue_receipt_validation after insert on public.payments
  for each row execute function private.queue_receipt_validation();

-- Receipts sent before this migration get validated too.
insert into public.payment_receipts (payment_id, store_id, storage_path)
select p.id, p.store_id, p.receipt_path from public.payments p
where p.receipt_path is not null
  and not exists (select 1 from public.payment_receipts r where r.payment_id = p.id);
insert into public.outbox_events (type, store_id, payload)
select 'receipt.validate', p.store_id, jsonb_build_object('invoice_id', p.invoice_id, 'payment_id', p.id)
from public.payments p
where p.receipt_path is not null
  and not exists (select 1 from public.outbox_events e where e.type = 'receipt.validate' and e.payload->>'payment_id' = p.id::text);

-- ---------- worker: save the result (service role only) ----------
-- p_result keys: status ('done' | 'failed'), mime_type, sha256, extractor, amount_cents, paid_on, receiver_name,
-- receiver_key, payer_name, txid, confidence, score, verdict, rules (json), error.
-- Returns true when the payment was confirmed automatically.
create or replace function public.save_receipt_validation(p_payment_id uuid, p_result jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  p public.payments%rowtype;
  v_auto boolean;
begin
  select * into p from public.payments where id = p_payment_id for update;
  if not found then
    raise exception 'pagamento não encontrado' using errcode = 'P0002';
  end if;

  update public.payment_receipts set
    status = coalesce(p_result->>'status', 'done'),
    mime_type = p_result->>'mime_type',
    sha256 = p_result->>'sha256',
    extractor = p_result->>'extractor',
    extracted_amount_cents = (p_result->>'amount_cents')::int,
    extracted_paid_on = (p_result->>'paid_on')::date,
    extracted_receiver_name = p_result->>'receiver_name',
    extracted_receiver_key = p_result->>'receiver_key',
    extracted_payer_name = p_result->>'payer_name',
    extracted_txid = p_result->>'txid',
    extraction_confidence = (p_result->>'confidence')::numeric,
    validation_score = (p_result->>'score')::numeric,
    verdict = p_result->>'verdict',
    validation_result_json = p_result->'rules',
    error = p_result->>'error',
    validated_at = now()
  where payment_id = p_payment_id;

  select s.auto_confirm_receipts into v_auto from public.stores s where s.id = p.store_id;
  if coalesce(v_auto, false)
     and p_result->>'verdict' = 'approve'
     and p.source = 'customer_report'
     and p.status = 'reported'
     and p.amount_cents <= private.invoice_balance(p.invoice_id)
     and (select status from public.invoices where id = p.invoice_id) <> 'cancelled' then
    update public.payments set status = 'confirmed', auto_confirmed = true, reviewed_at = now()
    where id = p_payment_id;
    perform private.apply_confirmed_payment(p_payment_id);
    return true;
  end if;
  return false;
end $$;

revoke execute on function private.queue_receipt_validation() from public, anon, authenticated;
revoke execute on function public.save_receipt_validation(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.save_receipt_validation(uuid, jsonb) to service_role;
