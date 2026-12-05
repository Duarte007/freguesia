import type { Order } from "@freguesia/core";

/** "2× Marmita P, 1× Suco" */
export const itemsSummary = (o: Pick<Order, "items">) =>
  o.items.map((i) => `${i.quantity}× ${i.productName}${i.variantName !== "Único" ? ` ${i.variantName}` : ""}`).join(", ");
