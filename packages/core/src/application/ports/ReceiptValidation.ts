import type { PaymentSource, PaymentStatus } from "../../domain/entities/Invoice";
import type { ExtractedReceipt, ReceiptValidationResult } from "../../domain/receipts/ReceiptValidation";

export interface StoredReceiptFile {
  bytes: Uint8Array;
  mimeType: string;
}

/** Reads amount, date, receiver and Pix id from a receipt file. null when it can't read anything. */
export interface ReceiptExtractor {
  extract(file: StoredReceiptFile): Promise<ExtractedReceipt | null>;
}

/** What the validation worker needs about one payment (loaded with the service role). */
export interface ReceiptValidationContext {
  paymentId: string;
  storeId: string;
  invoiceId: string;
  storagePath: string;
  source: PaymentSource;
  status: PaymentStatus;
  amountCents: number;
  paidOn: string;
  invoiceIssuedOn: string;
  /** Open balance this payment may cover (adds the payment back when it is already confirmed). */
  balanceCents: number;
  store: { pixReceiverName: string | null; pixKey: string | null };
}

export interface SavedReceiptValidation {
  status: "done" | "failed";
  mimeType: string | null;
  sha256: string | null;
  extracted: ExtractedReceipt | null;
  result: ReceiptValidationResult | null;
  error: string | null;
}

/** Receipt validation storage. Writes go through save_receipt_validation (service role only). */
export interface ReceiptValidationRepository {
  load(paymentId: string): Promise<ReceiptValidationContext | null>;
  /** Payments whose receipt is still pending after `olderThanMinutes` (their event was lost or failed). */
  listStale(olderThanMinutes: number, limit: number): Promise<string[]>;
  /** Other payments of the store with the same file hash or the same Pix id. */
  countReuse(storeId: string, paymentId: string, sha256: string, txid: string | null): Promise<{ sameFile: number; sameTxid: number }>;
  /** Returns whether the payment was confirmed automatically (store setting + approved receipt). */
  save(paymentId: string, data: SavedReceiptValidation): Promise<{ autoConfirmed: boolean }>;
}
