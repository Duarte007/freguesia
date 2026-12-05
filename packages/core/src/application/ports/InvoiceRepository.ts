import type { Invoice, InvoiceStatus, Payment, PaymentMethod } from "../../domain/entities/Invoice";
import type { PixKeyType } from "../../domain/entities/Store";

export interface CloseInvoiceInput {
  storeId: string;
  storeCustomerId: string;
  /** "YYYY-MM": includes every open sale up to the end of this month. */
  month: string;
  adjustmentCents: number;
  adjustmentReason: string | null;
  /** "YYYY-MM-DD"; null = today + customer (or store) payment term. */
  dueDate: string | null;
}

export interface ListInvoicesFilter {
  storeId?: string;
  storeCustomerId?: string;
  statuses?: InvoiceStatus[];
  /** Competence month, "YYYY-MM". */
  periodMonth?: string;
  limit?: number;
}

export interface InvoicePaymentInfo {
  storeName: string;
  customerName: string;
  pixKeyType: PixKeyType | null;
  pixKey: string | null;
  pixReceiverName: string | null;
  pixReceiverCity: string | null;
}

export interface RegisterOwnerPaymentInput {
  invoiceId: string;
  amountCents: number;
  paidOn: string;
  method: PaymentMethod;
  note: string | null;
  receiptPath: string | null;
}

export interface ReportPaymentInput {
  invoiceId: string;
  amountCents: number;
  paidOn: string;
  receiptPath: string;
}

/** Open invoice balance of one of the current customer's store accounts. */
export interface MyInvoiceBalance {
  storeCustomerId: string;
  invoicedOpenCents: number;
  openInvoices: number;
}

export interface PaymentReviewItem {
  payment: Payment;
  invoiceNumber: number;
  customerName: string;
}

export interface InvoiceRepository {
  close(input: CloseInvoiceInput): Promise<string>;
  /** Closes the month for every customer with open sales; returns how many invoices were issued. */
  closeMonth(storeId: string, month: string): Promise<number>;
  cancel(invoiceId: string, reason: string): Promise<void>;
  list(filter: ListInvoicesFilter): Promise<Invoice[]>;
  findById(id: string): Promise<Invoice | null>;
  payments(invoiceId: string): Promise<Payment[]>;
  /** Payments waiting for the owner's review in a store. */
  countReported(storeId: string): Promise<number>;
  /** Payments waiting for review, oldest first, with what the receipt check found. */
  reviewQueue(storeId: string): Promise<PaymentReviewItem[]>;
  paymentInfo(invoiceId: string): Promise<InvoicePaymentInfo | null>;
  reportPayment(input: ReportPaymentInput): Promise<string>;
  reviewPayment(paymentId: string, approve: boolean, reason: string | null): Promise<void>;
  registerOwnerPayment(input: RegisterOwnerPaymentInput): Promise<string>;
  myBalances(): Promise<MyInvoiceBalance[]>;
}
