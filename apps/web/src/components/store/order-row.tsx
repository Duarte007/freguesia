import type { Order } from "@freguesia/core";
import { getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/card";
import { brl, dateTimeBr } from "@/lib/format";

export async function OrderRow({ order, showCustomer = true }: { order: Order; showCustomer?: boolean }) {
  const t = await getTranslations("orders");
  const cancelled = order.status === "cancelled";
  const summary = order.items.map((i) => `${i.quantity}× ${i.productName}${i.variantName !== "Único" ? ` ${i.variantName}` : ""}`).join(", ");
  return (
    <div className={`flex items-start justify-between gap-3 px-4 py-3 ${cancelled ? "opacity-60" : ""}`}>
      <div className="w-0 min-w-0 flex-1">
        <p className="truncate font-medium">{showCustomer ? order.customerName : summary}</p>
        <p className="truncate text-sm text-muted">{showCustomer ? summary : null}</p>
        <p className="text-xs text-muted">{dateTimeBr(order.orderedAt)}</p>
      </div>
      <div className="grid justify-items-end gap-1">
        <span className={`font-semibold ${cancelled ? "line-through" : ""}`}>{brl(order.totalCents)}</span>
        {cancelled ? (
          <Badge tone="danger">{t("saleCancelled")}</Badge>
        ) : order.invoiceId ? (
          <Badge tone="success">{t("saleInvoiced")}</Badge>
        ) : order.discountCents > 0 ? (
          <Badge tone="brand">{t("saleDiscount")}</Badge>
        ) : null}
      </div>
    </div>
  );
}
