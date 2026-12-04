import type { ExtractedReceipt, RuleResult, Verdict } from "../receipts/ReceiptValidation";
export type InvoiceStatus = "open" | "payment_reported" | "partially_paid" | "paid" | "overdue" | "cancelled";
export type PaymentMethod = "pix" | "cash" | "other";
export type PaymentSource = "customer_report" | "owner_entry";
export type PaymentStatus = "reported" | "confirmed" | "rejected";

export interface Invoice {
  id: string;
  storeId: string;
  storeCustomerId: string;
  customerName: string;
  number: number;
  /** Competence month, "YYYY-MM". */
  periodMonth: string;
  status: InvoiceStatus;
  ordersTotalCents: number;
  adjustmentCents: number;
  adjustmentReason: string | null;
  totalCents: number;
  paidCents: number;
  issuedAt: string;
  /** "YYYY-MM-DD" */
  dueDate: string;
  paidAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
}

export interface Payment {
  id: string;
  invoiceId: string;
  amountCents: number;
  /** "YYYY-MM-DD" */
  paidOn: string;
  method: PaymentMethod;
  source: PaymentSource;
  status: PaymentStatus;
  receiptPath: string | null;
  note: string | null;
  rejectionReason: string | null;
  createdAt: string;
  /** Confirmed by the receipt validation (store setting), not by a person. */
  autoConfirmed: boolean;
  /** Receipt validation; null without a receipt or when the viewer can't see it (customers). */
  validation: ReceiptValidation | null;
}

/** What the automatic check found in a payment receipt (shown to the store). */
export interface ReceiptValidation {
  status: "pending" | "done" | "failed";
  verdict: Verdict | null;
  score: number | null;
  rules: RuleResult[];
  extracted: Omit<ExtractedReceipt, "method" | "confidence"> & { method: ExtractedReceipt["method"] | "none" | null; confidence: number | null };
  error: string | null;
}

/** What is still owed on an invoice. */
export const invoiceBalanceCents = (i: Pick<Invoice, "totalCents" | "paidCents" | "status">): number =>
  i.status === "cancelled" ? 0 : Math.max(i.totalCents - i.paidCents, 0);

/** Statuses that still accept a payment. */
export const acceptsPayment = (status: InvoiceStatus): boolean => status !== "paid" && status !== "cancelled";

export type CashKind = "in" | "out";
export const CASH_INCOME_CATEGORIES = ["sale", "other_income"] as const;
export const CASH_EXPENSE_CATEGORIES = ["ingredients", "packaging", "gas", "delivery", "other_expense"] as const;
export type CashCategory = "invoice" | (typeof CASH_INCOME_CATEGORIES)[number] | (typeof CASH_EXPENSE_CATEGORIES)[number];

export interface CashEntry {
  id: string;
  kind: CashKind;
  category: CashCategory;
  amountCents: number;
  /** "YYYY-MM-DD" */
  occurredOn: string;
  description: string | null;
  /** Set for automatic entries (a confirmed invoice payment); those cannot be removed. */
  paymentId: string | null;
}
