import { DateTime } from "../../shared/date";
import { centsToDecimalBr, toCsv, type CsvCell } from "../../shared/csv";
import { DomainError } from "../../shared/result";
import { invoiceBalanceCents, type CashCategory, type InvoiceStatus } from "../../domain/entities/Invoice";
import type { OrderSource, OrderStatus } from "../../domain/entities/Order";
import type { CashRepository } from "../ports/CashRepository";
import type { InvoiceRepository } from "../ports/InvoiceRepository";
import type { SalesRepository } from "../ports/SalesRepository";

export type ExportKind = "sales" | "invoices" | "cash";

export interface ExportFile {
  filename: string;
  content: string;
}

/** Enough for a small store's month; the last line says so when the file is cut. */
export const EXPORT_ROW_LIMIT = 5000;

const withCutNotice = (rows: CsvCell[][], fetched: number): CsvCell[][] =>
  fetched >= EXPORT_ROW_LIMIT ? [...rows, [`Planilha cortada em ${EXPORT_ROW_LIMIT} linhas. Fale com o suporte para receber o mês completo.`]] : rows;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

// Spreadsheet text is user-facing, so it is in Portuguese.
const ORDER_STATUS: Record<OrderStatus, string> = {
  pending: "Aguardando",
  confirmed: "Confirmada",
  rejected: "Recusada",
  cancelled: "Cancelada",
};
const ORDER_SOURCE: Record<OrderSource, string> = { owner: "Loja", customer: "App" };
const INVOICE_STATUS: Record<InvoiceStatus, string> = {
  open: "Em aberto",
  payment_reported: "Pagamento informado",
  partially_paid: "Pago em parte",
  paid: "Paga",
  overdue: "Vencida",
  cancelled: "Cancelada",
};
const CASH_CATEGORY: Record<CashCategory, string> = {
  invoice: "Fatura recebida",
  sale: "Venda à vista",
  other_income: "Outra entrada",
  ingredients: "Ingredientes",
  packaging: "Embalagens",
  gas: "Gás",
  delivery: "Entrega",
  other_expense: "Outra despesa",
};

const dateBr = (iso: string) => DateTime.parse(iso).format("DD/MM/YYYY");

/** Monthly spreadsheets (sales, invoices, cash book) for the store's own records or the accountant. */
export class ExportMonthCsv {
  constructor(
    private readonly sales: Pick<SalesRepository, "list">,
    private readonly invoices: Pick<InvoiceRepository, "list">,
    private readonly cash: Pick<CashRepository, "list">,
  ) {}

  async execute(input: { storeId: string; storeSlug: string; month: string; kind: ExportKind }): Promise<ExportFile> {
    if (!MONTH_RE.test(input.month)) throw new DomainError("invalid_month", "Mês inválido.");
    const filename = `${input.storeSlug}-${KIND_FILE[input.kind]}-${input.month}.csv`;
    const content =
      input.kind === "sales" ? await this.salesCsv(input) : input.kind === "invoices" ? await this.invoicesCsv(input) : await this.cashCsv(input);
    return { filename, content };
  }

  private async salesCsv({ storeId, month }: { storeId: string; month: string }) {
    const start = DateTime.parse(`${month}-01`).startOfMonth();
    const orders = await this.sales.list({
      storeId,
      salesOnly: true,
      from: start.toISO(),
      to: start.addMonths(1).toISO(),
      limit: EXPORT_ROW_LIMIT,
    });
    const rows = [...orders]
      .sort((a, b) => a.orderedAt.localeCompare(b.orderedAt))
      .map((o) => {
        const at = DateTime.parse(o.orderedAt);
        return [
          at.format("DD/MM/YYYY"),
          at.format("HH:mm"),
          o.customerName,
          ORDER_SOURCE[o.source],
          ORDER_STATUS[o.status],
          o.items.map((i) => `${i.quantity}x ${i.productName}${i.variantName ? ` (${i.variantName})` : ""}`).join(", "),
          centsToDecimalBr(o.subtotalCents),
          centsToDecimalBr(o.discountCents),
          centsToDecimalBr(o.deliveryFeeCents),
          centsToDecimalBr(o.totalCents),
          o.invoiceId ? "Sim" : "Não",
          o.notes,
        ];
      });
    return toCsv(
      ["Data", "Hora", "Cliente", "Origem", "Situação", "Itens", "Subtotal", "Desconto", "Entrega", "Total", "Na fatura", "Observação"],
      withCutNotice(rows, orders.length),
    );
  }

  private async invoicesCsv({ storeId, month }: { storeId: string; month: string }) {
    const invoices = await this.invoices.list({ storeId, periodMonth: month, limit: EXPORT_ROW_LIMIT });
    const rows = [...invoices]
      .sort((a, b) => a.number - b.number)
      .map((i) => [
        i.number,
        i.customerName,
        INVOICE_STATUS[i.status],
        dateBr(i.issuedAt),
        dateBr(i.dueDate),
        centsToDecimalBr(i.ordersTotalCents),
        centsToDecimalBr(i.adjustmentCents),
        centsToDecimalBr(i.totalCents),
        centsToDecimalBr(i.paidCents),
        centsToDecimalBr(invoiceBalanceCents(i)),
        i.paidAt ? dateBr(i.paidAt) : null,
      ]);
    return toCsv(
      ["Número", "Cliente", "Situação", "Emitida em", "Vencimento", "Vendas", "Ajuste", "Total", "Pago", "Falta pagar", "Paga em"],
      withCutNotice(rows, invoices.length),
    );
  }

  private async cashCsv({ storeId, month }: { storeId: string; month: string }) {
    const start = DateTime.parse(`${month}-01`).startOfMonth();
    const entries = await this.cash.list(storeId, start.toDateString(), start.addMonths(1).toDateString(), EXPORT_ROW_LIMIT);
    const rows = [...entries]
      .sort((a, b) => a.occurredOn.localeCompare(b.occurredOn))
      .map((e) => [
        dateBr(e.occurredOn),
        e.kind === "in" ? "Entrada" : "Saída",
        CASH_CATEGORY[e.category],
        e.description,
        centsToDecimalBr(e.kind === "in" ? e.amountCents : -e.amountCents),
      ]);
    return toCsv(["Data", "Tipo", "Categoria", "Descrição", "Valor"], withCutNotice(rows, entries.length));
  }
}

const KIND_FILE: Record<ExportKind, string> = { sales: "vendas", invoices: "faturas", cash: "caixa" };
