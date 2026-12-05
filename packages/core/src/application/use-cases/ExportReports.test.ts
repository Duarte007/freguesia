import { describe, expect, it } from "vitest";
import { centsToDecimalBr, toCsv } from "../../shared/csv";
import type { CashEntry, Invoice } from "../../domain/entities/Invoice";
import type { Order } from "../../domain/entities/Order";
import type { ListInvoicesFilter } from "../ports/InvoiceRepository";
import type { ListOrdersFilter } from "../ports/SalesRepository";
import { EXPORT_ROW_LIMIT, ExportMonthCsv } from "./ExportReports";

const order = (o: Partial<Order>): Order => ({
  id: "o1",
  storeId: "s1",
  storeCustomerId: "c1",
  customerName: "Ana",
  source: "owner",
  status: "confirmed",
  invoiceId: null,
  orderedAt: "2026-11-10T15:00:00.000Z",
  requestedFor: null,
  rejectionReason: null,
  notes: null,
  subtotalCents: 4000,
  discountCents: 500,
  discountReason: null,
  deliveryFeeCents: 0,
  totalCents: 3500,
  items: [{ productName: "Marmita", variantName: "P", unitPriceCents: 2000, quantity: 2, lineTotalCents: 4000 }],
  ...o,
});

const invoice = (i: Partial<Invoice>): Invoice => ({
  id: "i1",
  storeId: "s1",
  storeCustomerId: "c1",
  customerName: "Ana",
  number: 1,
  periodMonth: "2026-11",
  status: "partially_paid",
  ordersTotalCents: 3500,
  adjustmentCents: 0,
  adjustmentReason: null,
  totalCents: 3500,
  paidCents: 1000,
  issuedAt: "2026-12-01T12:00:00.000Z",
  dueDate: "2026-12-31",
  paidAt: null,
  cancelledAt: null,
  cancelReason: null,
  ...i,
});

function setup() {
  const calls: { sales?: ListOrdersFilter; invoices?: ListInvoicesFilter; cash?: unknown[] } = {};
  const cash: CashEntry[] = [
    { id: "e2", kind: "out", category: "gas", amountCents: 12000, occurredOn: "2026-11-20", description: "=HYPERLINK(1)", paymentId: null },
    { id: "e1", kind: "in", category: "invoice", amountCents: 1000, occurredOn: "2026-11-05", description: null, paymentId: "p1" },
  ];
  const useCase = new ExportMonthCsv(
    { list: async (f) => ((calls.sales = f), [order({ id: "o2", orderedAt: "2026-11-20T15:00:00.000Z", customerName: 'Zé "da banca"' }), order({})]) },
    { list: async (f) => ((calls.invoices = f), [invoice({})]) },
    { list: async (...args) => ((calls.cash = args), cash) },
  );
  return { useCase, calls };
}

describe("csv helpers", () => {
  it("formats cents as Brazilian decimals", () => {
    expect(centsToDecimalBr(123456)).toBe("1234,56");
    expect(centsToDecimalBr(-5)).toBe("-0,05");
    expect(centsToDecimalBr(0)).toBe("0,00");
  });

  it("quotes separators and neutralizes formulas, but keeps negative numbers", () => {
    const csv = toCsv(["a", "b"], [["x;y", "=1+1"], ["-12,50", null]]);
    expect(csv.startsWith("﻿a;b\r\n")).toBe(true);
    expect(csv).toContain('"x;y";\'=1+1\r\n');
    expect(csv).toContain("-12,50;\r\n");
  });
});

describe("ExportMonthCsv", () => {
  it("exports the month's sales in Sao Paulo time, oldest first", async () => {
    const { useCase, calls } = setup();
    const file = await useCase.execute({ storeId: "s1", storeSlug: "tia", month: "2026-11", kind: "sales" });
    expect(file.filename).toBe("tia-vendas-2026-11.csv");
    expect(calls.sales).toMatchObject({ storeId: "s1", salesOnly: true, from: "2026-11-01T03:00:00.000Z", to: "2026-12-01T03:00:00.000Z" });
    const lines = file.content.split("\r\n");
    expect(lines[1]).toBe("10/11/2026;12:00;Ana;Loja;Confirmada;2x Marmita (P);40,00;5,00;0,00;35,00;Não;");
    expect(lines[2]).toContain('"Zé ""da banca"""');
  });

  it("exports the month's invoices with what is still owed", async () => {
    const { useCase, calls } = setup();
    const file = await useCase.execute({ storeId: "s1", storeSlug: "tia", month: "2026-11", kind: "invoices" });
    expect(calls.invoices).toMatchObject({ storeId: "s1", periodMonth: "2026-11" });
    expect(file.content.split("\r\n")[1]).toBe("1;Ana;Pago em parte;01/12/2026;31/12/2026;35,00;0,00;35,00;10,00;25,00;");
  });

  it("exports the cash book with signed values", async () => {
    const { useCase, calls } = setup();
    const file = await useCase.execute({ storeId: "s1", storeSlug: "tia", month: "2026-11", kind: "cash" });
    expect(calls.cash).toEqual(["s1", "2026-11-01", "2026-12-01", 5000]);
    const lines = file.content.split("\r\n");
    expect(lines[1]).toBe("05/11/2026;Entrada;Fatura recebida;;10,00");
    expect(lines[2]).toBe("20/11/2026;Saída;Gás;'=HYPERLINK(1);-120,00");
  });

  it("says so in the last line when the month hits the row limit", async () => {
    const many = Array.from({ length: EXPORT_ROW_LIMIT }, (_, i) => ({
      id: `e${i}`, kind: "in" as const, category: "sale" as const, amountCents: 100, occurredOn: "2026-11-05", description: null, paymentId: null,
    }));
    const useCase = new ExportMonthCsv({ list: async () => [] }, { list: async () => [] }, { list: async () => many });
    const lines = (await useCase.execute({ storeId: "s1", storeSlug: "tia", month: "2026-11", kind: "cash" })).content.trim().split("\r\n");
    expect(lines).toHaveLength(EXPORT_ROW_LIMIT + 2);
    expect(lines.at(-1)).toContain("Planilha cortada em 5000 linhas");
  });

  it("rejects an invalid month", async () => {
    const { useCase } = setup();
    await expect(useCase.execute({ storeId: "s1", storeSlug: "tia", month: "2026-13", kind: "cash" })).rejects.toThrow("Mês inválido.");
  });
});
