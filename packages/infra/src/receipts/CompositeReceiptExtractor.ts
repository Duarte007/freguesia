import type { ExtractedReceipt, ReceiptExtractor, StoredReceiptFile } from "@freguesia/core";

/**
 * Tries the cheap extractor first (PDF text) and falls back to the next one (AI vision) when it reads
 * nothing or is unsure. Without a fallback (no API key), the text result is all there is.
 */
export class CompositeReceiptExtractor implements ReceiptExtractor {
  constructor(
    private readonly first: ReceiptExtractor,
    private readonly fallback: ReceiptExtractor | null,
    private readonly enoughConfidence = 0.7,
  ) {}

  async extract(file: StoredReceiptFile): Promise<ExtractedReceipt | null> {
    let firstResult: ExtractedReceipt | null = null;
    try {
      firstResult = await this.first.extract(file);
    } catch {
      firstResult = null; // unreadable PDF: let the fallback try
    }
    if (firstResult && firstResult.confidence >= this.enoughConfidence) return firstResult;
    if (!this.fallback) return firstResult;
    try {
      return (await this.fallback.extract(file)) ?? firstResult;
    } catch (e) {
      if (firstResult) return firstResult; // keep what the PDF text gave us
      throw e;
    }
  }
}
