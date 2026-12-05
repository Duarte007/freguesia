import { afterEach, describe, expect, it } from "vitest";
import type { Invoice, Payment } from "../../domain/entities/Invoice";
import { DateTime, FixedClock } from "../../shared/date";
import type { InvoiceRepository } from "../ports/InvoiceRepository";
import type { EmailMessage, InvoiceNotificationContext, OutboxEvent } from "../ports/Notifications";
import { ManageCash, ManageInvoices, ReportPayment } from "./Invoicing";
import { ProcessOutbox, buildEmails, buildInvoicePushes, localizedUrl } from "./ProcessOutbox";

const invoice: Invoice = {
  id: "inv1", storeId: "st1", storeCustomerId: "c1", customerName: "Ana", number: 3, periodMonth: "2026-11",
  status: "open", ordersTotalCents: 6000, adjustmentCents: 0, adjustmentReason: null, totalCents: 6000, paidCents: 1000,
  issuedAt: "2026-12-01T12:00:00Z", dueDate: "2026-12-31", paidAt: null, cancelledAt: null, cancelReason: null,
};

function fakeRepo(found: Invoice | null = invoice, pending: Payment[] = []) {
  const calls: Record<string, unknown[]> = {};
  const rec = (k: string) => (...a: unknown[]) => { calls[k] = a; return Promise.resolve("id" as never); };
  const repo = {
    findById: () => Promise.resolve(found),
    payments: () => Promise.resolve(pending),
    reportPayment: rec("reportPayment"),
    registerOwnerPayment: rec("registerOwnerPayment"),
    close: rec("close"),
    reviewPayment: rec("reviewPayment"),
  } as unknown as InvoiceRepository;
  return { repo, calls };
}
const storage = () => {
  const uploads: string[] = [];
  const removed: string[] = [];
  return {
    uploads,
    removed,
    s: { upload: async (p: string) => void uploads.push(p), remove: async (p: string) => void removed.push(p), signedUrl: async () => null, download: async () => null },
  };
};
const png = { bytes: new Uint8Array([1, 2, 3]), contentType: "image/png" };

describe("ReportPayment", () => {
  afterEach(() => DateTime.resetClock());

  it("uploads the receipt under store/invoice and reports the payment", async () => {
    DateTime.useClock(FixedClock.at("2026-12-04T15:00:00Z"));
    const { repo, calls } = fakeRepo();
    const st = storage();
    await new ReportPayment(repo, st.s, () => "r1").execute({ invoiceId: "inv1", amountCents: 5000, paidOn: "2026-12-04", receipt: png });
    expect(st.uploads).toEqual(["st1/inv1/r1.png"]);
    expect(calls.reportPayment?.[0]).toMatchObject({ amountCents: 5000, receiptPath: "st1/inv1/r1.png" });
  });

  it("rejects above balance, future dates, bad files and other people's invoices", async () => {
    DateTime.useClock(FixedClock.at("2026-12-04T15:00:00Z"));
    const st = storage();
    const uc = new ReportPayment(fakeRepo().repo, st.s, () => "r1");
    await expect(uc.execute({ invoiceId: "inv1", amountCents: 5001, paidOn: "2026-12-04", receipt: png })).rejects.toThrow("saldo");
    await expect(uc.execute({ invoiceId: "inv1", amountCents: 100, paidOn: "2026-12-05", receipt: png })).rejects.toThrow("futuro");
    await expect(uc.execute({ invoiceId: "inv1", amountCents: 100, paidOn: "2026-12-04", receipt: { ...png, contentType: "text/html" } })).rejects.toThrow("PDF");
    await expect(new ReportPayment(fakeRepo(null).repo, st.s, () => "r").execute({ invoiceId: "x", amountCents: 1, paidOn: "2026-12-04", receipt: png })).rejects.toThrow("não encontrada");
    expect(st.uploads).toEqual([]);
  });
});

describe("ReportPayment pending and cleanup", () => {
  afterEach(() => DateTime.resetClock());

  it("counts payments waiting for review against the balance", async () => {
    DateTime.useClock(FixedClock.at("2026-12-04T15:00:00Z"));
    const reported = { id: "p1", status: "reported", amountCents: 4000 } as Payment;
    const uc = new ReportPayment(fakeRepo(invoice, [reported]).repo, storage().s, () => "r");
    await expect(uc.execute({ invoiceId: "inv1", amountCents: 1001, paidOn: "2026-12-04", receipt: png })).rejects.toThrow("saldo");
  });

  it("removes the uploaded receipt when saving the payment fails", async () => {
    DateTime.useClock(FixedClock.at("2026-12-04T15:00:00Z"));
    const { repo } = fakeRepo();
    (repo as { reportPayment: unknown }).reportPayment = () => Promise.reject(new Error("db"));
    const st = storage();
    await expect(new ReportPayment(repo, st.s, () => "r1").execute({ invoiceId: "inv1", amountCents: 100, paidOn: "2026-12-04", receipt: png })).rejects.toThrow("db");
    expect(st.removed).toEqual(["st1/inv1/r1.png"]);
  });
});

describe("ManageInvoices", () => {
  it("requires a reason for adjustments, rejections and cancellations", async () => {
    const m = new ManageInvoices(fakeRepo().repo, storage().s, () => "x");
    expect(() => m.close({ storeId: "s", storeCustomerId: "c", month: "2026-11", adjustmentCents: -100, adjustmentReason: " ", dueDate: null })).toThrow("motivo");
    expect(() => m.close({ storeId: "s", storeCustomerId: "c", month: "2026-13", adjustmentCents: 0, adjustmentReason: null, dueDate: null })).toThrow("Mês");
    expect(() => m.review("p", false, "")).toThrow("motivo");
    expect(() => m.cancel("i", "  ")).toThrow("motivo");
  });

  it("registers an owner payment without a receipt", async () => {
    const { repo, calls } = fakeRepo();
    const st = storage();
    await new ManageInvoices(repo, st.s, () => "x").registerPayment({
      storeId: "st1", invoiceId: "inv1", amountCents: 2000, paidOn: "2026-01-01", method: "cash", note: " dinheiro ", receipt: null,
    });
    expect(st.uploads).toEqual([]);
    expect(calls.registerOwnerPayment?.[0]).toMatchObject({ method: "cash", note: "dinheiro", receiptPath: null });
  });
});

describe("ManageCash", () => {
  it("only accepts categories that match the kind", () => {
    const m = new ManageCash({ add: async () => {}, remove: async () => {}, list: async () => [], summary: async () => ({ inCents: 0, outCents: 0 }) });
    expect(() => m.add({ storeId: "s", kind: "in", category: "gas", amountCents: 100, occurredOn: "2026-12-01", description: null })).toThrow("Categoria");
    expect(() => m.add({ storeId: "s", kind: "out", category: "gas", amountCents: 0, occurredOn: "2026-12-01", description: null })).toThrow("valor");
  });
});

const ctx: InvoiceNotificationContext = {
  storeName: "Marmitas da Tia", ownerUserId: "u-tia", customerUserId: null, ownerEmail: "tia@example.com", customerName: "Ana", customerEmail: "ana@example.com",
  invoiceNumber: 3, periodMonth: "2026-11", totalCents: 6000, balanceCents: 6000, dueDate: "2026-12-31",
  payment: { amountCents: 2000, paidOn: "2026-12-04", rejectionReason: "valor diferente" },
  customerInvoiceUrl: "https://app/c/invoices/inv1", ownerInvoiceUrl: "https://app/s/st1/invoices/inv1",
  ownerLocale: "pt", customerLocale: "pt",
};

describe("notifications", () => {
  it("writes each email in its recipient's language", () => {
    const mixed = { ...ctx, customerLocale: "en" as const };
    const [toCustomer, toOwner] = buildEmails("invoice.paid", mixed);
    expect(toCustomer?.subject).toBe("Marmitas da Tia: invoice no. 3 paid in full");
    expect(toCustomer?.text).toContain("https://app/en/c/invoices/inv1");
    expect(toOwner?.subject).toBe("Fatura nº 3 de Ana quitada");
    expect(toOwner?.text).toContain("https://app/s/st1/invoices/inv1");
    expect(buildEmails("invoice.issued", mixed)[0]?.text).toContain("Due date: 31/12/2026");
  });

  it("has copy for every invoice event in both languages", () => {
    const types = ["invoice.issued", "invoice.due_soon", "invoice.overdue", "payment.reported", "payment.rejected", "invoice.paid"];
    const withUser = { ...ctx, customerUserId: "u-ana" };
    for (const locale of ["pt", "en"] as const) {
      const c = { ...withUser, customerLocale: locale, ownerLocale: locale };
      for (const type of types) {
        const mails = buildEmails(type, c);
        const pushes = buildInvoicePushes(type, c, "inv1");
        expect(mails.length, `${locale} ${type}`).toBeGreaterThan(0);
        expect(pushes.length, `${locale} ${type}`).toBeGreaterThan(0);
        if (locale === "en") expect([...mails.map((m) => m.text), ...pushes.map((p) => p.message.body)].join(" ")).not.toMatch(/Olá|Fatura|Pagamento/);
      }
    }
  });

  it("localizes only absolute app links", () => {
    expect(localizedUrl("https://app.example/c/x", "en")).toBe("https://app.example/en/c/x");
    expect(localizedUrl("https://app.example", "en")).toBe("https://app.example/en");
    expect(localizedUrl("https://app.example/c/x", "pt")).toBe("https://app.example/c/x");
  });

  it("builds one email per recipient", () => {
    const issued = buildEmails("invoice.issued", ctx);
    expect(issued.map((m) => m.to)).toEqual(["ana@example.com"]);
    expect(issued[0]?.text).toContain("Vencimento: 31/12/2026");
    expect(buildEmails("payment.reported", ctx).map((m) => m.to)).toEqual(["tia@example.com"]);
    expect(buildEmails("payment.rejected", ctx)[0]?.text).toContain("valor diferente");
    expect(buildEmails("invoice.paid", ctx)).toHaveLength(2);
    expect(buildEmails("invoice.issued", { ...ctx, customerEmail: null })).toEqual([]);
  });

  it("reminds the customer before and after the due date, only while something is owed", () => {
    const soon = buildEmails("invoice.due_soon", { ...ctx, balanceCents: 4000 });
    expect(soon[0]?.subject).toBe("Marmitas da Tia: sua fatura vence 31/12/2026");
    expect(soon[0]?.text).toContain("Falta pagar: R$ 40,00");
    expect(buildEmails("invoice.overdue", ctx)[0]?.text).toContain("venceu em 31/12/2026");
    expect(buildEmails("invoice.due_soon", { ...ctx, balanceCents: 0 })).toEqual([]);
    expect(buildInvoicePushes("invoice.overdue", { ...ctx, customerUserId: "u-ana" })[0]!.message.title).toBe("Fatura vencida");
    expect(buildInvoicePushes("invoice.overdue", { ...ctx, customerUserId: "u-ana", balanceCents: 0 })).toEqual([]);
  });

  it("pushes invoice events to users with an account", async () => {
    expect(buildInvoicePushes("invoice.issued", ctx)).toEqual([]);
    expect(buildInvoicePushes("invoice.issued", { ...ctx, customerUserId: "u-ana" })[0]).toMatchObject({
      userId: "u-ana",
      message: { title: "Fatura de 11/2026 chegou", url: "https://app/c/invoices/inv1" },
    });
    expect(buildInvoicePushes("payment.reported", ctx)[0]!.userId).toBe("u-tia");
    const pushed: string[] = [];
    await new ProcessOutbox(
      { claim: async () => [{ id: "e1", type: "invoice.paid", payload: { invoice_id: "inv1" }, attempts: 0 }], markDone: async () => {}, markFailed: async () => {} },
      { load: async () => ({ ...ctx, customerUserId: "u-ana" }) },
      { send: async () => {} },
      {},
      { send: async (u) => void pushed.push(u) },
    ).execute();
    expect(pushed).toEqual(["u-ana", "u-tia"]);
    expect(buildInvoicePushes("invoice.issued", { ...ctx, customerUserId: "u-ana" }, "inv1")[0]!.message.tag).toBe("invoice-inv1");
  });

  it("pushes once even when the email fails and the event is retried", async () => {
    const pushed: string[] = [];
    const failed: string[] = [];
    const run = (attempts: number) =>
      new ProcessOutbox(
        { claim: async () => [{ id: "e1", type: "invoice.issued", payload: { invoice_id: "inv1" }, attempts }], markDone: async () => {}, markFailed: async (id) => void failed.push(id) },
        { load: async () => ({ ...ctx, customerUserId: "u-ana" }) },
        { send: async () => { throw new Error("resend down"); } },
        {},
        { send: async (u) => void pushed.push(u) },
      ).execute();
    await run(0);
    await run(1);
    expect(pushed).toEqual(["u-ana"]);
    expect(failed).toEqual(["e1", "e1"]);
  });

  it("escapes HTML", () => {
    expect(buildEmails("invoice.issued", { ...ctx, customerName: "<b>Ana</b>" })[0]?.html).toContain("&lt;b&gt;Ana");
  });

  it("marks events done, retries failures and gives up after 5 attempts", async () => {
    DateTime.useClock(FixedClock.at("2026-12-04T15:00:00Z"));
    const events: OutboxEvent[] = [
      { id: "e1", type: "invoice.issued", payload: { invoice_id: "inv1" }, attempts: 0 },
      { id: "e2", type: "invoice.issued", payload: { invoice_id: "inv1" }, attempts: 0 },
      { id: "e3", type: "invoice.issued", payload: { invoice_id: "inv1" }, attempts: 4 },
    ];
    const marks: string[] = [];
    let n = 0;
    const sent: EmailMessage[] = [];
    const uc = new ProcessOutbox(
      { claim: async () => events, markDone: async (id) => void marks.push(`done:${id}`), markFailed: async (id, _e, at) => void marks.push(`fail:${id}:${at ? "retry" : "gave-up"}`) },
      { load: async () => ctx },
      { send: async (m) => { n++; if (n > 1) throw new Error("smtp down"); sent.push(m); } },
    );
    expect(await uc.execute()).toEqual({ done: 1, failed: 2 });
    expect(marks).toEqual(["done:e1", "fail:e2:retry", "fail:e3:gave-up"]);
    DateTime.resetClock();
  });
});
