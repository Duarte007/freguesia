import { sanitizeExtracted, validateReceipt, type ExtractedReceipt } from "../../domain/receipts/ReceiptValidation";
import { DateTime } from "../../shared/date";
import type { ReceiptStorage } from "../ports/ReceiptStorage";
import type { ReceiptExtractor, ReceiptValidationRepository } from "../ports/ReceiptValidation";

export type ValidateReceiptOutcome =
  | { kind: "skipped" }
  | { kind: "failed"; error: string }
  | { kind: "validated"; verdict: "approve" | "review" | "reject"; score: number; autoConfirmed: boolean };

/**
 * Worker for "receipt.validate": hashes the file, extracts its data, runs the validation rules and saves
 * the result. Extraction problems never fail the job: the receipt then goes to the owner for review.
 */
export class ValidateReceipt {
  constructor(
    private readonly repo: ReceiptValidationRepository,
    private readonly storage: ReceiptStorage,
    private readonly extractor: ReceiptExtractor,
    private readonly sha256: (bytes: Uint8Array) => Promise<string>,
  ) {}

  /**
   * Safety net for the daily cron: validates receipts left pending (e.g. an event that gave up).
   * One receipt that keeps failing is marked as failed so it never blocks the others.
   */
  async executeStale(limit = 20): Promise<{ checked: number; failed: number }> {
    const ids = await this.repo.listStale(30, limit);
    let failed = 0;
    for (const id of ids) {
      try {
        await this.execute(id);
      } catch (e) {
        failed++;
        const error = `Conferência automática falhou: ${e instanceof Error ? e.message : String(e)}`.slice(0, 500);
        await this.repo
          .save(id, { status: "failed", mimeType: null, sha256: null, extracted: null, result: null, error })
          .catch(() => undefined);
      }
    }
    return { checked: ids.length, failed };
  }

  async execute(paymentId: string): Promise<ValidateReceiptOutcome> {
    const ctx = await this.repo.load(paymentId);
    if (!ctx) return { kind: "skipped" };

    const file = await this.storage.download(ctx.storagePath);
    if (!file) {
      const error = "Arquivo do comprovante não encontrado.";
      await this.repo.save(paymentId, { status: "failed", mimeType: null, sha256: null, extracted: null, result: null, error });
      return { kind: "failed", error };
    }

    const sha256 = await this.sha256(file.bytes);
    let extracted: ExtractedReceipt | null = null;
    let error: string | null = null;
    try {
      extracted = sanitizeExtracted(await this.extractor.extract(file));
    } catch (e) {
      error = `Leitura automática falhou: ${e instanceof Error ? e.message : String(e)}`.slice(0, 500);
    }

    const reuse = await this.repo.countReuse(ctx.storeId, paymentId, sha256, extracted?.txid ?? null);
    const result = validateReceipt({
      extracted,
      reportedAmountCents: ctx.amountCents,
      reportedPaidOn: ctx.paidOn,
      balanceCents: ctx.balanceCents,
      invoiceIssuedOn: ctx.invoiceIssuedOn,
      today: DateTime.now().toDateString(),
      store: ctx.store,
      reuse,
    });
    const { autoConfirmed } = await this.repo.save(paymentId, {
      status: "done",
      mimeType: file.mimeType,
      sha256,
      extracted,
      result,
      error,
    });
    return { kind: "validated", verdict: result.verdict, score: result.score, autoConfirmed };
  }
}
