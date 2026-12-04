import { CASH_EXPENSE_CATEGORIES, CASH_INCOME_CATEGORIES, acceptsPayment, invoiceBalanceCents, type PaymentMethod } from "../../domain/entities/Invoice";
import { DateTime } from "../../shared/date";
import { DomainError } from "../../shared/result";
import type { AddCashEntryInput, CashRepository } from "../ports/CashRepository";
import type { CloseInvoiceInput, InvoiceRepository } from "../ports/InvoiceRepository";
import type { ReceiptStorage } from "../ports/ReceiptStorage";

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const RECEIPT_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};
/** 4 MB: Vercel caps function request bodies at 4.5 MB. */
export const RECEIPT_MAX_BYTES = 4 * 1024 * 1024;

export interface ReceiptFile {
  bytes: Uint8Array;
  contentType: string;
}

function assertMonth(month: string): void {
  if (!MONTH.test(month)) throw new DomainError("invoice.invalid_month", "Mês inválido.");
}

function assertAmount(cents: number): void {
  if (!Number.isInteger(cents) || cents <= 0) throw new DomainError("payment.invalid_amount", "Informe o valor pago.");
}

/** Payment date: valid "YYYY-MM-DD", not in the future (São Paulo time). */
function assertPaidOn(day: string): void {
  if (!DAY.test(day)) throw new DomainError("payment.invalid_date", "Data do pagamento inválida.");
  if (day > DateTime.now().toDateString()) throw new DomainError("payment.future_date", "A data do pagamento não pode ser no futuro.");
}

function validateReceipt(file: ReceiptFile): string {
  const ext = RECEIPT_TYPES[file.contentType];
  if (!ext) throw new DomainError("receipt.invalid_type", "Envie uma foto (JPG, PNG ou WebP) ou um PDF.");
  if (file.bytes.byteLength === 0) throw new DomainError("receipt.empty", "O arquivo está vazio.");
  if (file.bytes.byteLength > RECEIPT_MAX_BYTES) throw new DomainError("receipt.too_large", "O arquivo passa de 4 MB.");
  return ext;
}

/** "store/invoice/<random>.<ext>": the database checks the first two segments. */
function receiptPath(storeId: string, invoiceId: string, ext: string, randomId: string): string {
  return `${storeId}/${invoiceId}/${randomId}.${ext}`;
}

/** Saves the payment; if that fails, the uploaded receipt is removed so no orphan file stays behind. */
async function withReceiptCleanup<T>(storage: ReceiptStorage, path: string | null, save: () => Promise<T>): Promise<T> {
  try {
    return await save();
  } catch (e) {
    if (path) await storage.remove(path).catch(() => {});
    throw e;
  }
}

/** Owner side: closing invoices and handling payments. */
export class ManageInvoices {
  constructor(
    private readonly invoices: InvoiceRepository,
    private readonly storage: ReceiptStorage,
    private readonly newId: () => string,
  ) {}

  close(input: CloseInvoiceInput): Promise<string> {
    assertMonth(input.month);
    if (!Number.isInteger(input.adjustmentCents)) throw new DomainError("invoice.invalid_adjustment", "Ajuste inválido.");
    const reason = input.adjustmentReason?.trim() || null;
    if (input.adjustmentCents !== 0 && !reason) throw new DomainError("invoice.adjustment_reason", "Informe o motivo do ajuste.");
    if (input.dueDate !== null && !DAY.test(input.dueDate)) throw new DomainError("invoice.invalid_due", "Vencimento inválido.");
    return this.invoices.close({ ...input, adjustmentReason: reason });
  }

  closeMonth(storeId: string, month: string): Promise<number> {
    assertMonth(month);
    return this.invoices.closeMonth(storeId, month);
  }

  cancel(invoiceId: string, reason: string): Promise<void> {
    const r = reason.trim();
    if (!r) throw new DomainError("invoice.cancel_reason", "Informe o motivo do cancelamento.");
    return this.invoices.cancel(invoiceId, r);
  }

  review(paymentId: string, approve: boolean, reason: string | null): Promise<void> {
    const r = reason?.trim() || null;
    if (!approve && !r) throw new DomainError("payment.reject_reason", "Informe o motivo da recusa.");
    return this.invoices.reviewPayment(paymentId, approve, r);
  }

  async registerPayment(input: {
    storeId: string;
    invoiceId: string;
    amountCents: number;
    paidOn: string;
    method: PaymentMethod;
    note: string | null;
    receipt: ReceiptFile | null;
  }): Promise<string> {
    assertAmount(input.amountCents);
    assertPaidOn(input.paidOn);
    const ext = input.receipt ? validateReceipt(input.receipt) : null;
    // RLS: only members find the invoice; check before storing anything
    const invoice = await this.invoices.findById(input.invoiceId);
    if (!invoice || invoice.storeId !== input.storeId) throw new DomainError("invoice.not_found", "Fatura não encontrada.");
    if (!acceptsPayment(invoice.status)) throw new DomainError("invoice.closed", "Esta fatura não aceita pagamento.");
    if (input.amountCents > invoiceBalanceCents(invoice)) {
      throw new DomainError("payment.above_balance", "O valor é maior que o saldo da fatura.");
    }
    let path: string | null = null;
    if (input.receipt && ext) {
      path = receiptPath(input.storeId, input.invoiceId, ext, this.newId());
      await this.storage.upload(path, input.receipt.bytes, input.receipt.contentType);
    }
    return withReceiptCleanup(this.storage, path, () =>
      this.invoices.registerOwnerPayment({
        invoiceId: input.invoiceId,
        amountCents: input.amountCents,
        paidOn: input.paidOn,
        method: input.method,
        note: input.note?.trim() || null,
        receiptPath: path,
      }),
    );
  }
}

/** Customer side: reports a payment with the receipt. */
export class ReportPayment {
  constructor(
    private readonly invoices: InvoiceRepository,
    private readonly storage: ReceiptStorage,
    private readonly newId: () => string,
  ) {}

  async execute(input: { invoiceId: string; amountCents: number; paidOn: string; receipt: ReceiptFile }): Promise<string> {
    assertAmount(input.amountCents);
    assertPaidOn(input.paidOn);
    const ext = validateReceipt(input.receipt);
    // RLS: the customer only finds their own invoice
    const invoice = await this.invoices.findById(input.invoiceId);
    if (!invoice) throw new DomainError("invoice.not_found", "Fatura não encontrada.");
    if (invoice.status === "paid" || invoice.status === "cancelled") {
      throw new DomainError("invoice.closed", "Esta fatura não aceita pagamento.");
    }
    // payments still waiting for the owner's review count against the balance
    const pending = (await this.invoices.payments(invoice.id))
      .filter((p) => p.status === "reported")
      .reduce((a, p) => a + p.amountCents, 0);
    if (input.amountCents + pending > invoiceBalanceCents(invoice)) {
      throw new DomainError("payment.above_balance", "O valor é maior que o saldo da fatura.");
    }
    const path = receiptPath(invoice.storeId, invoice.id, ext, this.newId());
    await this.storage.upload(path, input.receipt.bytes, input.receipt.contentType);
    return withReceiptCleanup(this.storage, path, () =>
      this.invoices.reportPayment({ invoiceId: invoice.id, amountCents: input.amountCents, paidOn: input.paidOn, receiptPath: path }),
    );
  }
}

/** Manual cash book entries (expenses and other income). */
export class ManageCash {
  constructor(private readonly cash: CashRepository) {}

  add(input: AddCashEntryInput): Promise<void> {
    const allowed: readonly string[] = input.kind === "in" ? CASH_INCOME_CATEGORIES : CASH_EXPENSE_CATEGORIES;
    if (!allowed.includes(input.category)) throw new DomainError("cash.invalid_category", "Categoria inválida.");
    if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) throw new DomainError("cash.invalid_amount", "Informe o valor.");
    if (!DAY.test(input.occurredOn)) throw new DomainError("cash.invalid_date", "Data inválida.");
    return this.cash.add({ ...input, description: input.description?.trim() || null });
  }

  remove(entryId: string): Promise<void> {
    return this.cash.remove(entryId);
  }
}
