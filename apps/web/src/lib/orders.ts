import type { Order, OrderStatus } from "@freguesia/core";

/** Sales history (store and "Minhas compras"): app orders waiting for or refused by the store stay out. */
export const SALE_STATUSES: OrderStatus[] = ["confirmed", "cancelled"];

export const ORDER_STATUS: Record<OrderStatus, { label: string; tone: "neutral" | "success" | "danger" | "brand" | "warning" }> = {
  pending: { label: "Aguardando a loja", tone: "warning" },
  confirmed: { label: "Aceito", tone: "success" },
  rejected: { label: "Recusado", tone: "danger" },
  cancelled: { label: "Cancelado", tone: "neutral" },
};

/** "2× Marmita P, 1× Suco" */
export const itemsSummary = (o: Pick<Order, "items">) =>
  o.items.map((i) => `${i.quantity}× ${i.productName}${i.variantName !== "Único" ? ` ${i.variantName}` : ""}`).join(", ");
