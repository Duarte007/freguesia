-- Two receipts with the same file or Pix id validated at the same time could both be approved
-- (each saw no reuse yet). Saving now takes a per-store lock and re-checks reuse in the database;
-- a reused receipt is always saved as "reject" and never auto-confirmed.
create or replace function public.save_receipt_validation(p_payment_id uuid, p_result jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  p public.payments%rowtype;
  v_auto boolean;
  v_verdict text := p_result->>'verdict';
  v_sha text := p_result->>'sha256';
  v_txid text := p_result->>'txid';
begin
  select * into p from public.payments where id = p_payment_id for update;
  if not found then
    raise exception 'pagamento não encontrado' using errcode = 'P0002';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('receipt:' || p.store_id::text, 0));

  if v_verdict is not null and v_verdict <> 'reject' and exists (
    select 1 from public.payment_receipts r
    where r.store_id = p.store_id and r.payment_id <> p_payment_id
      and ((v_sha is not null and r.sha256 = v_sha) or (v_txid is not null and r.extracted_txid = v_txid))
  ) then
    v_verdict := 'reject';
  end if;

  update public.payment_receipts set
    status = coalesce(p_result->>'status', 'done'),
    mime_type = p_result->>'mime_type',
    sha256 = v_sha,
    extractor = p_result->>'extractor',
    extracted_amount_cents = (p_result->>'amount_cents')::int,
    extracted_paid_on = (p_result->>'paid_on')::date,
    extracted_receiver_name = p_result->>'receiver_name',
    extracted_receiver_key = p_result->>'receiver_key',
    extracted_payer_name = p_result->>'payer_name',
    extracted_txid = v_txid,
    extraction_confidence = (p_result->>'confidence')::numeric,
    validation_score = case when v_verdict = 'reject' and p_result->>'verdict' <> 'reject' then 0
                            else (p_result->>'score')::numeric end,
    verdict = v_verdict,
    validation_result_json = p_result->'rules',
    error = case when v_verdict = 'reject' and p_result->>'verdict' <> 'reject'
                 then 'Este comprovante já foi enviado em outro pagamento desta loja.'
                 else p_result->>'error' end,
    validated_at = now()
  where payment_id = p_payment_id;

  select s.auto_confirm_receipts into v_auto from public.stores s where s.id = p.store_id;
  if coalesce(v_auto, false)
     and v_verdict = 'approve'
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

revoke execute on function public.save_receipt_validation(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.save_receipt_validation(uuid, jsonb) to service_role;
