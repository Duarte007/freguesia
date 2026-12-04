import type { ListOrdersFilter, Order, OrderSource, OrderStatus, RegisterSaleInput, SalesRepository, SalesSummary } from "@freguesia/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { check } from "./errors";

interface OrderRow {
  id: string;
  store_id: string;
  store_customer_id: string;
  invoice_id: string | null;
  source: OrderSource;
  status: OrderStatus;
  ordered_at: string;
  notes: string | null;
  subtotal_cents: number;
  discount_cents: number;
  discount_reason: string | null;
  delivery_fee_cents: number;
  total_cents: number;
  store_customers: { display_name: string } | null;
  order_items: Array<{
    product_name_snapshot: string;
    variant_name_snapshot: string;
    unit_price_cents_snapshot: number;
    quantity: number;
    line_total_cents: number;
  }>;
}

const COLS =
  "id, store_id, store_customer_id, invoice_id, source, status, ordered_at, notes, subtotal_cents, discount_cents, discount_reason, delivery_fee_cents, total_cents, store_customers(display_name), order_items(product_name_snapshot, variant_name_snapshot, unit_price_cents_snapshot, quantity, line_total_cents)";

const toOrder = (r: OrderRow): Order => ({
  id: r.id,
  storeId: r.store_id,
  storeCustomerId: r.store_customer_id,
  invoiceId: r.invoice_id,
  customerName: r.store_customers?.display_name ?? "",
  source: r.source,
  status: r.status,
  orderedAt: r.ordered_at,
  notes: r.notes,
  subtotalCents: r.subtotal_cents,
  discountCents: r.discount_cents,
  discountReason: r.discount_reason,
  deliveryFeeCents: r.delivery_fee_cents,
  totalCents: r.total_cents,
  items: r.order_items.map((i) => ({
    productName: i.product_name_snapshot,
    variantName: i.variant_name_snapshot,
    unitPriceCents: i.unit_price_cents_snapshot,
    quantity: i.quantity,
    lineTotalCents: i.line_total_cents,
  })),
});

export class SupabaseSalesRepository implements SalesRepository {
  constructor(private readonly db: SupabaseClient) {}

  async registerSale(input: RegisterSaleInput): Promise<string> {
    const id = check(
      await this.db.rpc("register_sale", {
        p_store_id: input.storeId,
        p_store_customer_id: input.storeCustomerId,
        p_items: input.items.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })),
        p_discount_cents: input.discountCents,
        p_discount_percent: input.discountPercent,
        p_discount_reason: input.discountReason,
        p_delivery_fee_cents: input.deliveryFeeCents,
        p_ordered_at: input.orderedAt,
        p_notes: input.notes,
      }),
    );
    return id as string;
  }

  async cancel(orderId: string, reason: string | null): Promise<void> {
    check(await this.db.rpc("cancel_order", { p_order_id: orderId, p_reason: reason }));
  }

  async list(filter: ListOrdersFilter): Promise<Order[]> {
    let q = this.db.from("orders").select(COLS);
    if (filter.storeId) q = q.eq("store_id", filter.storeId);
    if (filter.storeCustomerId) q = q.eq("store_customer_id", filter.storeCustomerId);
    if (filter.invoiceId) q = q.eq("invoice_id", filter.invoiceId);
    if (filter.from) q = q.gte("ordered_at", filter.from);
    if (filter.to) q = q.lt("ordered_at", filter.to);
    const rows = check(await q.order("ordered_at", { ascending: false }).limit(filter.limit ?? 200)) as unknown as OrderRow[];
    return rows.map(toOrder);
  }

  async summary(storeId: string, from: string, to: string): Promise<SalesSummary> {
    const rows = check(await this.db.rpc("sales_summary", { p_store_id: storeId, p_from: from, p_to: to })) as Array<{
      confirmed_orders: number;
      total_cents: number | string;
    }>;
    const r = rows[0];
    return { confirmedOrders: r?.confirmed_orders ?? 0, totalCents: Number(r?.total_cents ?? 0) };
  }
}
