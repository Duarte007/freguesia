import type { CashCategory, InvoiceStatus, PaymentMethod, PaymentStatus } from "@freguesia/core";

export const INVOICE_STATUS: Record<InvoiceStatus, { label: string; tone: "neutral" | "success" | "danger" | "brand" }> = {
  open: { label: "Em aberto", tone: "brand" },
  payment_reported: { label: "Pagamento informado", tone: "brand" },
  partially_paid: { label: "Pago em parte", tone: "brand" },
  paid: { label: "Paga", tone: "success" },
  overdue: { label: "Vencida", tone: "danger" },
  cancelled: { label: "Cancelada", tone: "neutral" },
};

export const PAYMENT_STATUS: Record<PaymentStatus, { label: string; tone: "neutral" | "success" | "danger" | "brand" }> = {
  reported: { label: "Aguardando confirmação", tone: "brand" },
  confirmed: { label: "Confirmado", tone: "success" },
  rejected: { label: "Recusado", tone: "danger" },
};

export const PAYMENT_METHOD: Record<PaymentMethod, string> = { pix: "Pix", cash: "Dinheiro", other: "Outro" };

export const CASH_CATEGORY: Record<CashCategory, string> = {
  invoice: "Fatura recebida",
  sale: "Venda à vista",
  other_income: "Outra entrada",
  ingredients: "Ingredientes",
  packaging: "Embalagens",
  gas: "Gás",
  delivery: "Entrega",
  other_expense: "Outra despesa",
};

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** "2026-12" -> "dezembro de 2026" */
export function monthLabel(month: string): string {
  const [y, m] = month.split("-");
  return `${MONTHS[Number(m) - 1] ?? m} de ${y}`;
}

/** "2026-12" -> "2026-11" (delta = -1) */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const idx = y * 12 + (m - 1) + delta;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`;
}

export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
