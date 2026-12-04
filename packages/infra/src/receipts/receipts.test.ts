import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { DateTime, FixedClock, validateReceipt, type ReceiptValidationInput } from "@freguesia/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CompositeReceiptExtractor } from "./CompositeReceiptExtractor";
import { PdfTextReceiptExtractor, pdfText } from "./PdfTextReceiptExtractor";

// Synthetic receipts made by scripts/generate-receipt-fixtures.cjs
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../test/fixtures/receipts");
const file = (name: string) => ({
  bytes: new Uint8Array(readFileSync(path.join(dir, name))),
  mimeType: name.endsWith(".pdf") ? "application/pdf" : "image/png",
});

/** No AI key: PDFs with text are read, images are not. */
const extractor = new CompositeReceiptExtractor(new PdfTextReceiptExtractor(), null);

async function verdictFor(name: string, over: Partial<ReceiptValidationInput> = {}) {
  const extracted = await extractor.extract(file(name));
  return validateReceipt({
    extracted,
    reportedAmountCents: 4780,
    reportedPaidOn: "2026-12-04",
    balanceCents: 4780,
    invoiceIssuedOn: "2026-12-01",
    today: "2026-12-04",
    store: { pixReceiverName: "ANA SOUZA", pixKey: "+5531988881234" },
    reuse: { sameFile: 0, sameTxid: 0 },
    ...over,
  });
}

describe("receipt fixtures", () => {
  beforeAll(() => DateTime.useClock(FixedClock.at("2026-12-04T18:00:00Z")));
  afterAll(() => DateTime.resetClock());

  it("extracts the text of a bank PDF line by line", async () => {
    const text = await pdfText(file("pix-ok.pdf").bytes);
    expect(text).toContain("R$ 47,80");
    expect(text.split("\n")).toContain("Destino");
  });

  it("reads every field of a PDF receipt without AI", async () => {
    expect(await extractor.extract(file("pix-ok.pdf"))).toEqual({
      amountCents: 4780,
      paidOn: "2026-12-04",
      receiverName: "Ana Souza",
      receiverKey: "+55 31 98888-1234",
      payerName: "Maria Aparecida da Silva",
      txid: "E18236120202612041241s0123456789",
      confidence: 1,
      method: "pdf_text",
    });
  });

  it("classifies each test receipt", async () => {
    expect((await verdictFor("pix-ok.pdf")).verdict).toBe("approve");
    expect((await verdictFor("pix-wrong-amount.pdf")).verdict).toBe("reject");
    expect((await verdictFor("pix-future-date.pdf", { reportedPaidOn: "2026-12-04" })).verdict).toBe("reject");
    expect((await verdictFor("pix-other-receiver.pdf")).verdict).toBe("review");
    // an image cannot be read without AI: the owner reviews it
    expect((await verdictFor("pix-ok.png")).verdict).toBe("review");
  });

  it("always blocks a duplicate, even when everything else matches", async () => {
    for (const reuse of [{ sameFile: 1, sameTxid: 0 }, { sameFile: 0, sameTxid: 1 }]) {
      const r = await verdictFor("pix-ok.pdf", { reuse });
      expect(r.verdict).toBe("reject");
      expect(r.score).toBe(0);
    }
  });
});
