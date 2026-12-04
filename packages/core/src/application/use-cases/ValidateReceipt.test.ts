import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DateTime, FixedClock } from "../../shared/date";
import type { ReceiptStorage } from "../ports/ReceiptStorage";
import type { ReceiptValidationContext, ReceiptValidationRepository, SavedReceiptValidation } from "../ports/ReceiptValidation";
import { ValidateReceipt } from "./ValidateReceipt";

const ctx: ReceiptValidationContext = {
  paymentId: "p1",
  storeId: "s1",
  invoiceId: "i1",
  storagePath: "s1/i1/a.pdf",
  source: "customer_report",
  status: "reported",
  amountCents: 800,
  paidOn: "2026-12-04",
  invoiceIssuedOn: "2026-12-01",
  balanceCents: 800,
  store: { pixReceiverName: "Ana Souza", pixKey: null },
};

function setup(opts: { loadFails?: boolean; file?: boolean; extract?: () => Promise<unknown>; reuse?: { sameFile: number; sameTxid: number } } = {}) {
  const saved: SavedReceiptValidation[] = [];
  const reuseCalls: unknown[][] = [];
  const repo: ReceiptValidationRepository = {
    load: async (id) => {
      if (opts.loadFails) throw new Error("db down");
      return id === "p1" ? ctx : null;
    },
    listStale: async () => ["p1"],
    countReuse: async (...args) => {
      reuseCalls.push(args);
      return opts.reuse ?? { sameFile: 0, sameTxid: 0 };
    },
    save: async (_id, data) => {
      saved.push(data);
      return { autoConfirmed: data.result?.verdict === "approve" };
    },
  };
  const storage: ReceiptStorage = {
    upload: async () => {},
    remove: async () => {},
    signedUrl: async () => null,
    download: async () => (opts.file === false ? null : { bytes: new Uint8Array([1, 2, 3]), mimeType: "application/pdf" }),
  };
  const extractor = {
    extract: (opts.extract ??
      (async () => ({ amountCents: 800, paidOn: "2026-12-04", receiverName: "Ana Souza", receiverKey: null, payerName: null, txid: "E1", confidence: 1, method: "pdf_text" }))) as never,
  };
  const uc = new ValidateReceipt(repo, storage, extractor, async () => "f".repeat(64));
  return { uc, saved, reuseCalls };
}

describe("ValidateReceipt", () => {
  beforeAll(() => DateTime.useClock(FixedClock.at("2026-12-04T15:00:00Z")));
  afterAll(() => DateTime.resetClock());

  it("hashes, extracts, checks reuse and saves an approval", async () => {
    const { uc, saved, reuseCalls } = setup();
    expect(await uc.execute("p1")).toEqual({ kind: "validated", verdict: "approve", score: 1, autoConfirmed: true });
    expect(reuseCalls).toEqual([["s1", "p1", "f".repeat(64), "E1"]]);
    expect(saved[0]).toMatchObject({ status: "done", sha256: "f".repeat(64), mimeType: "application/pdf", error: null });
  });

  it("rejects a reused receipt", async () => {
    const { uc } = setup({ reuse: { sameFile: 1, sameTxid: 0 } });
    expect(await uc.execute("p1")).toMatchObject({ verdict: "reject", score: 0, autoConfirmed: false });
  });

  it("sends the receipt to review when extraction fails, keeping the error", async () => {
    const { uc, saved } = setup({ extract: async () => Promise.reject(new Error("timeout")) });
    expect(await uc.execute("p1")).toMatchObject({ kind: "validated", verdict: "review" });
    expect(saved[0]!.error).toContain("timeout");
    expect(saved[0]!.sha256).toBe("f".repeat(64));
  });

  it("revalidates stale receipts", async () => {
    const { uc, saved } = setup();
    expect(await uc.executeStale()).toEqual({ checked: 1, failed: 0 });
    expect(saved).toHaveLength(1);
  });

  it("marks a stale receipt that throws as failed instead of stopping the sweep", async () => {
    const { uc, saved } = setup({ loadFails: true });
    expect(await uc.executeStale()).toEqual({ checked: 1, failed: 1 });
    expect(saved[0]).toMatchObject({ status: "failed" });
    expect(saved[0]!.error).toContain("db down");
  });

  it("ignores an impossible date read from the receipt", async () => {
    const { uc, saved } = setup({
      extract: async () => ({ amountCents: 800, paidOn: "2026-02-31", receiverName: "Ana Souza", receiverKey: null, payerName: null, txid: null, confidence: 1, method: "pdf_text" }),
    });
    expect(await uc.execute("p1")).toMatchObject({ verdict: "review" });
    expect(saved[0]!.extracted!.paidOn).toBeNull();
  });

  it("marks a missing file as failed and skips unknown payments", async () => {
    const { uc, saved } = setup({ file: false });
    expect(await uc.execute("p1")).toEqual({ kind: "failed", error: "Arquivo do comprovante não encontrado." });
    expect(saved[0]!.status).toBe("failed");
    expect(await uc.execute("nope")).toEqual({ kind: "skipped" });
  });
});
