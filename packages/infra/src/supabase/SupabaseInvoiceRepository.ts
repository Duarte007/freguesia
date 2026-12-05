import type {
  CloseInvoiceInput,
  Invoice,
  InvoicePaymentInfo,
  InvoiceRepository,
  InvoiceStatus,
  ListInvoicesFilter,
  MyInvoiceBalance,
  Payment,
  PaymentMethod,
  PaymentReviewItem,
  PaymentSource,
  PaymentStatus,
  PixKeyType,
  ReceiptValidation,
  RegisterOwnerPaymentInput,
  ReportPaymentInput,
  RuleResult,
} from "@freguesia/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readPaged, check } from "./errors";

interface InvoiceRow {
  id: string;
  store_id: string;
  store_customer_id: string;
  number: number;
  period_month: string;
  status: InvoiceStatus;
  orders_total_cents: number;
  adjustment_cents: number;
  adjustment_reason: string | null;
  total_cents: number;
  paid_cents: number;
  issued_at: string;
  due_date: string;
  paid_at: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  store_customers: { display_name: string } | null;
}

const COLS =
  "id, store_id, store_customer_id, number, period_month, status, orders_total_cents, adjustment_cents, adjustment_reason, total_cents, paid_cents, issued_at, due_date, paid_at, cancelled_at, cancel_reason, store_customers(display_name)";

const toInvoice = (r: InvoiceRow): Invoice => ({
  id: r.id,
  storeId: r.store_id,
  storeCustomerId: r.store_customer_id,
  customerName: r.store_customers?.display_name ?? "",
  number: r.number,
  periodMonth: r.period_month,
  status: r.status,
  ordersTotalCents: r.orders_total_cents,
  adjustmentCents: r.adjustment_cents,
  adjustmentReason: r.adjustment_reason,
  totalCents: r.total_cents,
  paidCents: r.paid_cents,
  issuedAt: r.issued_at,
  dueDate: r.due_date,
  paidAt: r.paid_at,
  cancelledAt: r.cancelled_at,
  cancelReason: r.cancel_reason,
});

interface PaymentRow {
  id: string;
  invoice_id: string;
  amount_cents: number;
  paid_on: string;
  method: PaymentMethod;
  source: PaymentSource;
  status: PaymentStatus;
  receipt_path: string | null;
  note: string | null;
  rejection_reason: string | null;
  created_at: string;
  auto_confirmed: boolean;
  payment_receipts?: ReceiptRow | ReceiptRow[] | null;
}

interface ReceiptRow {
  status: "pending" | "done" | "failed";
  verdict: ReceiptValidation["verdict"];
  validation_score: number | string | null;
  validation_result_json: RuleResult[] | null;
  extractor: "pdf_text" | "llm" | "none" | null;
  extracted_amount_cents: number | null;
  extracted_paid_on: string | null;
  extracted_receiver_name: string | null;
  extracted_receiver_key: string | null;
  extracted_payer_name: string | null;
  extracted_txid: string | null;
  extraction_confidence: number | string | null;
  error: string | null;
}

const PAYMENT_COLS =
  "id, invoice_id, amount_cents, paid_on, method, source, status, receipt_path, note, rejection_reason, created_at, auto_confirmed, payment_receipts(status, verdict, validation_score, validation_result_json, extractor, extracted_amount_cents, extracted_paid_on, extracted_receiver_name, extracted_receiver_key, extracted_payer_name, extracted_txid, extraction_confidence, error)";

const num = (v: number | string | null) => (v === null ? null : Number(v));

function toValidation(raw: PaymentRow["payment_receipts"]): ReceiptValidation | null {
  const r = Array.isArray(raw) ? raw[0] : raw;
  if (!r) return null;
  return {
    status: r.status,
    verdict: r.verdict,
    score: num(r.validation_score),
    rules: r.validation_result_json ?? [],
    extracted: {
      amountCents: r.extracted_amount_cents,
      paidOn: r.extracted_paid_on,
      receiverName: r.extracted_receiver_name,
      receiverKey: r.extracted_receiver_key,
      payerName: r.extracted_payer_name,
      txid: r.extracted_txid,
      method: r.extractor,
      confidence: num(r.extraction_confidence),
    },
    error: r.error,
  };
}

const toPayment = (r: PaymentRow): Payment => ({
  id: r.id,
  invoiceId: r.invoice_id,
  amountCents: r.amount_cents,
  paidOn: r.paid_on,
  method: r.method,
  source: r.source,
  status: r.status,
  receiptPath: r.receipt_path,
  note: r.note,
  rejectionReason: r.rejection_reason,
  createdAt: r.created_at,
  autoConfirmed: r.auto_confirmed,
  validation: toValidation(r.payment_receipts),
});

/**
 * Invoices for the signed-in user. Customers read the invoice row (RLS), but the customer name comes
 * from store_customers, which only members can read; the name is then empty for customers.
 */
export class SupabaseInvoiceRepository implements InvoiceRepository {
  constructor(private readonly db: SupabaseClient) {}

  async close(input: CloseInvoiceInput): Promise<string> {
    return check(
      await this.db.rpc("close_invoice", {
        p_store_id: input.storeId,
        p_store_customer_id: input.storeCustomerId,
        p_month: input.month,
        p_adjustment_cents: input.adjustmentCents,
        p_adjustment_reason: input.adjustmentReason,
        p_due_date: input.dueDate,
      }),
    ) as string;
  }

  async closeMonth(storeId: string, month: string): Promise<number> {
    return check(await this.db.rpc("close_month", { p_store_id: storeId, p_month: month })) as number;
  }

  async cancel(invoiceId: string, reason: string): Promise<void> {
    check(await this.db.rpc("cancel_invoice", { p_invoice_id: invoiceId, p_reason: reason }));
  }

  async list(filter: ListInvoicesFilter): Promise<Invoice[]> {
    const rows = await readPaged(filter.limit ?? 200, (from, to) =>
      this.listQuery(filter).order("number", { ascending: false }).range(from, to),
    );
    return (rows as unknown as InvoiceRow[]).map(toInvoice);
  }

  private listQuery(filter: ListInvoicesFilter) {
    let q = this.db.from("invoices").select(COLS);
    if (filter.storeId) q = q.eq("store_id", filter.storeId);
    if (filter.storeCustomerId) q = q.eq("store_customer_id", filter.storeCustomerId);
    if (filter.statuses?.length) q = q.in("status", filter.statuses);
    if (filter.periodMonth) q = q.eq("period_month", filter.periodMonth);
    return q;
  }

  async findById(id: string): Promise<Invoice | null> {
    const row = check(await this.db.from("invoices").select(COLS).eq("id", id).maybeSingle()) as unknown as InvoiceRow | null;
    return row ? toInvoice(row) : null;
  }

  async payments(invoiceId: string): Promise<Payment[]> {
    const rows = check(
      await this.db
        .from("payments")
        .select(PAYMENT_COLS)
        .eq("invoice_id", invoiceId)
        .order("created_at", { ascending: false }),
    ) as PaymentRow[];
    return rows.map(toPayment);
  }

  async countReported(storeId: string): Promise<number> {
    const res = await this.db.from("payments").select("id", { count: "exact", head: true }).eq("store_id", storeId).eq("status", "reported");
    check(res);
    return res.count ?? 0;
  }

  async reviewQueue(storeId: string): Promise<PaymentReviewItem[]> {
    const rows = check(
      await this.db
        .from("payments")
        .select(`${PAYMENT_COLS}, invoices!inner(number, store_customers(display_name))`)
        .eq("store_id", storeId)
        .eq("status", "reported")
        .order("created_at"),
    ) as unknown as Array<PaymentRow & { invoices: { number: number; store_customers: { display_name: string } | null } }>;
    return rows.map((r) => ({
      payment: toPayment(r),
      invoiceNumber: r.invoices.number,
      customerName: r.invoices.store_customers?.display_name ?? "",
    }));
  }

  async paymentInfo(invoiceId: string): Promise<InvoicePaymentInfo | null> {
    const rows = check(await this.db.rpc("invoice_payment_info", { p_invoice_id: invoiceId })) as Array<{
      store_name: string;
      customer_name: string;
      pix_key_type: PixKeyType | null;
      pix_key: string | null;
      pix_receiver_name: string | null;
      pix_receiver_city: string | null;
    }>;
    const r = rows[0];
    return r
      ? {
          storeName: r.store_name,
          customerName: r.customer_name,
          pixKeyType: r.pix_key_type,
          pixKey: r.pix_key,
          pixReceiverName: r.pix_receiver_name,
          pixReceiverCity: r.pix_receiver_city,
        }
      : null;
  }

  async reportPayment(input: ReportPaymentInput): Promise<string> {
    return check(
      await this.db.rpc("report_payment", {
        p_invoice_id: input.invoiceId,
        p_amount_cents: input.amountCents,
        p_paid_on: input.paidOn,
        p_receipt_path: input.receiptPath,
      }),
    ) as string;
  }

  async reviewPayment(paymentId: string, approve: boolean, reason: string | null): Promise<void> {
    check(await this.db.rpc("review_payment", { p_payment_id: paymentId, p_approve: approve, p_reason: reason }));
  }

  async registerOwnerPayment(input: RegisterOwnerPaymentInput): Promise<string> {
    return check(
      await this.db.rpc("register_owner_payment", {
        p_invoice_id: input.invoiceId,
        p_amount_cents: input.amountCents,
        p_paid_on: input.paidOn,
        p_method: input.method,
        p_note: input.note,
        p_receipt_path: input.receiptPath,
      }),
    ) as string;
  }

  async myBalances(): Promise<MyInvoiceBalance[]> {
    const rows = check(await this.db.rpc("my_invoice_balances")) as Array<{
      store_customer_id: string;
      invoiced_open_cents: number;
      open_invoices: number;
    }>;
    return rows.map((r) => ({ storeCustomerId: r.store_customer_id, invoicedOpenCents: r.invoiced_open_cents, openInvoices: r.open_invoices }));
  }
}
