import type { ReceiptValidationContext, ReceiptValidationRepository, SavedReceiptValidation } from "@freguesia/core";
import { DateTime } from "@freguesia/core/date";
import type { SupabaseClient } from "@supabase/supabase-js";
import { check } from "./errors";

interface PaymentRow {
  id: string;
  store_id: string;
  invoice_id: string;
  amount_cents: number;
  paid_on: string;
  source: "customer_report" | "owner_entry";
  status: "reported" | "confirmed" | "rejected";
  invoices: { issued_at: string; total_cents: number; paid_cents: number };
  stores: { pix_receiver_name: string | null; pix_key: string | null };
  payment_receipts: { storage_path: string } | { storage_path: string }[] | null;
}

/** Receipt validation data for the worker (service role: runs outside any user request). */
export class SupabaseReceiptValidationRepository implements ReceiptValidationRepository {
  constructor(private readonly service: SupabaseClient) {}

  async load(paymentId: string): Promise<ReceiptValidationContext | null> {
    const row = check(
      await this.service
        .from("payments")
        .select(
          "id, store_id, invoice_id, amount_cents, paid_on, source, status, invoices(issued_at, total_cents, paid_cents), stores(pix_receiver_name, pix_key), payment_receipts(storage_path)",
        )
        .eq("id", paymentId)
        .maybeSingle(),
    ) as unknown as PaymentRow | null;
    const receipt = Array.isArray(row?.payment_receipts) ? row.payment_receipts[0] : row?.payment_receipts;
    if (!row || !receipt) return null;
    const open = Math.max(row.invoices.total_cents - row.invoices.paid_cents, 0);
    return {
      paymentId: row.id,
      storeId: row.store_id,
      invoiceId: row.invoice_id,
      storagePath: receipt.storage_path,
      source: row.source,
      status: row.status,
      amountCents: row.amount_cents,
      paidOn: row.paid_on,
      invoiceIssuedOn: DateTime.parse(row.invoices.issued_at).toDateString(),
      balanceCents: row.status === "confirmed" ? open + row.amount_cents : open,
      store: { pixReceiverName: row.stores.pix_receiver_name, pixKey: row.stores.pix_key },
    };
  }

  async listStale(olderThanMinutes: number, limit: number): Promise<string[]> {
    const before = DateTime.now().addHours(-olderThanMinutes / 60).toISO();
    const rows = check(
      await this.service
        .from("payment_receipts")
        .select("payment_id")
        .eq("status", "pending")
        .lt("created_at", before)
        .order("created_at")
        .limit(limit),
    ) as Array<{ payment_id: string }>;
    return rows.map((r) => r.payment_id);
  }

  async countReuse(storeId: string, paymentId: string, sha256: string, txid: string | null) {
    const count = async (column: "sha256" | "extracted_txid", value: string) => {
      const { count: n, error } = await this.service
        .from("payment_receipts")
        .select("id", { count: "exact", head: true })
        .eq("store_id", storeId)
        .eq(column, value)
        .neq("payment_id", paymentId);
      if (error) throw new Error(error.message);
      return n ?? 0;
    };
    const [sameFile, sameTxid] = await Promise.all([count("sha256", sha256), txid ? count("extracted_txid", txid) : 0]);
    return { sameFile, sameTxid };
  }

  async save(paymentId: string, d: SavedReceiptValidation): Promise<{ autoConfirmed: boolean }> {
    const e = d.extracted;
    const auto = check(
      await this.service.rpc("save_receipt_validation", {
        p_payment_id: paymentId,
        p_result: {
          status: d.status,
          mime_type: d.mimeType,
          sha256: d.sha256,
          extractor: e?.method ?? (d.status === "done" ? "none" : null),
          amount_cents: e?.amountCents ?? null,
          paid_on: e?.paidOn ?? null,
          receiver_name: e?.receiverName ?? null,
          receiver_key: e?.receiverKey ?? null,
          payer_name: e?.payerName ?? null,
          txid: e?.txid ?? null,
          confidence: e?.confidence ?? null,
          score: d.result?.score ?? null,
          verdict: d.result?.verdict ?? null,
          rules: d.result?.rules ?? null,
          error: d.error,
        },
      }),
    );
    return { autoConfirmed: Boolean(auto) };
  }
}
