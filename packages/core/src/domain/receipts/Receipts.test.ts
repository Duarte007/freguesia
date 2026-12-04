import { describe, expect, it } from "vitest";
import { parseReceiptText } from "./ReceiptTextParser";
import { isCalendarDate, sanitizeExtracted, validateReceipt, type ExtractedReceipt, type ReceiptValidationInput } from "./ReceiptValidation";

// Text layouts modelled on common Brazilian bank receipts (synthetic data).
const NUBANK_LIKE = `
Comprovante de transferência
04 DEZ 2026 - 12:41:07
Valor
R$ 47,80
Tipo de transferência
Pix
Destino
Nome
Ana Souza
CPF
•••.456.789-••
Instituição
BCO DO BRASIL S.A.
Chave Pix
+55 31 98888-1234
Origem
Nome
Maria Aparecida da Silva
Instituição
NU PAGAMENTOS - IP
ID da transação:
E18236120202612041541s0123456789
`;

const ITAU_LIKE = `
Pix realizado com sucesso
valor: R$ 1.250,00
data da transferência: 03/12/2026 às 09:15
dados do recebedor
nome do recebedor: ANA SOUZA MARMITAS
chave: ana@example.com
dados do pagador
nome: José Carlos
ID da transação E60701190202612030915abcdefghijk
`;

const MINIMAL = `Transferência enviada
R$ 8,00
Para: Ana Souza
2026-12-04`;

describe("parseReceiptText", () => {
  it("reads a receipt with headings on their own lines", () => {
    expect(parseReceiptText(NUBANK_LIKE)).toEqual({
      amountCents: 4780,
      paidOn: "2026-12-04",
      receiverName: "Ana Souza",
      receiverKey: "+55 31 98888-1234",
      payerName: "Maria Aparecida da Silva",
      txid: "E18236120202612041541s0123456789",
      confidence: 1,
      method: "pdf_text",
    });
  });

  it("reads a receipt with label: value lines and thousands separators", () => {
    const r = parseReceiptText(ITAU_LIKE)!;
    expect(r.amountCents).toBe(125000);
    expect(r.paidOn).toBe("2026-12-03");
    expect(r.receiverName).toBe("ANA SOUZA MARMITAS");
    expect(r.receiverKey).toBe("ana@example.com");
    expect(r.payerName).toBe("José Carlos");
    expect(r.txid).toBe("E60701190202612030915abcdefghijk");
  });

  it("reads a minimal receipt and lowers the confidence for what is missing", () => {
    const r = parseReceiptText(MINIMAL)!;
    expect(r).toMatchObject({ amountCents: 800, paidOn: "2026-12-04", receiverName: "Ana Souza", txid: null });
    expect(r.confidence).toBe(0.9);
  });

  it("returns null when nothing looks like a receipt", () => {
    expect(parseReceiptText("Lorem ipsum dolor sit amet")).toBeNull();
    expect(parseReceiptText("")).toBeNull();
  });
});

const extracted = (over: Partial<ExtractedReceipt> = {}): ExtractedReceipt => ({
  amountCents: 4780,
  paidOn: "2026-12-04",
  receiverName: "Ana Souza",
  receiverKey: null,
  payerName: "Maria",
  txid: "E18236120202612041541s0123456789",
  confidence: 1,
  method: "pdf_text",
  ...over,
});

const input = (over: Partial<ReceiptValidationInput> = {}): ReceiptValidationInput => ({
  extracted: extracted(),
  reportedAmountCents: 4780,
  reportedPaidOn: "2026-12-04",
  balanceCents: 4780,
  invoiceIssuedOn: "2026-12-01",
  today: "2026-12-04",
  store: { pixReceiverName: "ANA SOUZA", pixKey: "+5531988881234" },
  reuse: { sameFile: 0, sameTxid: 0 },
  ...over,
});

const outcome = (i: ReceiptValidationInput, id: string) => validateReceipt(i).rules.find((r) => r.id === id)!.outcome;

describe("validateReceipt", () => {
  it("approves a receipt that passes every rule", () => {
    const r = validateReceipt(input());
    expect(r.rules.every((x) => x.outcome === "pass")).toBe(true);
    expect(r.score).toBe(1);
    expect(r.verdict).toBe("approve");
  });

  it("always blocks a reused file or Pix id, with score zero", () => {
    for (const reuse of [{ sameFile: 1, sameTxid: 0 }, { sameFile: 0, sameTxid: 2 }]) {
      const r = validateReceipt(input({ reuse }));
      expect(r.verdict).toBe("reject");
      expect(r.score).toBe(0);
      expect(r.rules.find((x) => x.id === "not_reused")!.outcome).toBe("fail");
    }
  });

  it("blocks when the amount differs or exceeds the balance", () => {
    expect(validateReceipt(input({ extracted: extracted({ amountCents: 4700 }) })).verdict).toBe("reject");
    expect(validateReceipt(input({ reportedAmountCents: 5000, balanceCents: 4780, extracted: extracted({ amountCents: 5000 }) })).verdict).toBe("reject");
  });

  it("blocks a future date and asks for review on dates that don't match", () => {
    expect(validateReceipt(input({ extracted: extracted({ paidOn: "2026-12-05" }), reportedPaidOn: "2026-12-05" })).verdict).toBe("reject");
    const off = input({ reportedPaidOn: "2026-12-01" });
    expect(outcome(off, "date_matches")).toBe("fail");
    expect(validateReceipt(off).verdict).toBe("review");
    // one day of tolerance either way
    expect(outcome(input({ reportedPaidOn: "2026-12-03" }), "date_matches")).toBe("pass");
  });

  it("allows paying up to 3 days before the invoice is issued", () => {
    expect(outcome(input({ extracted: extracted({ paidOn: "2026-11-28" }), reportedPaidOn: "2026-11-28" }), "date_not_before")).toBe("pass");
    expect(outcome(input({ extracted: extracted({ paidOn: "2026-11-27" }), reportedPaidOn: "2026-11-27" }), "date_not_before")).toBe("fail");
  });

  it("matches the receiver by partial name without accents, or by the Pix key", () => {
    expect(outcome(input({ extracted: extracted({ receiverName: "Ana Souz" }) }), "receiver")).toBe("pass");
    expect(outcome(input({ store: { pixReceiverName: "Conceição Lima", pixKey: null }, extracted: extracted({ receiverName: "CONCEICAO LIMA ME" }) }), "receiver")).toBe("pass");
    expect(outcome(input({ extracted: extracted({ receiverName: "Fulano de Tal", receiverKey: "+55 31 98888-1234" }) }), "receiver")).toBe("pass");
    expect(outcome(input({ extracted: extracted({ receiverName: "Fulano de Tal" }) }), "receiver")).toBe("fail");
  });

  it("does not accept a lone first name or a masked key that only matches somewhere inside", () => {
    expect(outcome(input({ extracted: extracted({ receiverName: "Ana S" }) }), "receiver")).toBe("fail");
    expect(outcome(input({ extracted: extracted({ receiverName: "Ana" }) }), "receiver")).toBe("fail");
    const cpf = { pixReceiverName: null, pixKey: "123.456.789-00" };
    expect(outcome(input({ store: cpf, extracted: extracted({ receiverName: null, receiverKey: "***.456.789-**" }) }), "receiver")).toBe("pass");
    expect(outcome(input({ store: cpf, extracted: extracted({ receiverName: null, receiverKey: "***.345.678-**" }) }), "receiver")).toBe("fail");
    expect(outcome(input({ store: cpf, extracted: extracted({ receiverName: null, receiverKey: "*****6789" }) }), "receiver")).toBe("fail");
  });

  it("asks for review when the receipt could not be read, and never approves it", () => {
    const r = validateReceipt(input({ extracted: null }));
    expect(r.verdict).toBe("review");
    expect(r.rules.find((x) => x.id === "legibility")!.outcome).toBe("fail");
    expect(r.rules.find((x) => x.id === "amount")!.outcome).toBe("skip");
    expect(r.score).toBeLessThan(0.9);
  });

  it("asks for review when the extractor is unsure", () => {
    expect(validateReceipt(input({ extracted: extracted({ confidence: 0.4 }) })).verdict).toBe("review");
  });
});

describe("sanitizeExtracted", () => {
  it("drops impossible dates and absurd amounts", () => {
    expect(isCalendarDate("2026-02-28")).toBe(true);
    expect(isCalendarDate("2026-02-31")).toBe(false);
    expect(isCalendarDate("2026-13-05")).toBe(false);
    const r = sanitizeExtracted(extracted({ paidOn: "2026-02-31", amountCents: 9_999_999_999, confidence: 3 }))!;
    expect(r).toMatchObject({ paidOn: null, amountCents: null, confidence: 1 });
    expect(sanitizeExtracted(extracted())).toEqual(extracted());
    expect(sanitizeExtracted(null)).toBeNull();
  });
});
