import type {
  ListOrdersFilter,
  Order,
  OrderSource,
  OrderStatus,
  PlaceOrderInput,
  RegisterSaleInput,
  ReviewOrderInput,
  SalesRepository,
  SalesSummary,
} from "@freguesia/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { check, readPaged } from "./errors";

interface OrderRow {
  id: string;
  store_id: string;
  store_customer_id: string;
  invoice_id: string | null;
  source: OrderSource;
  status: OrderStatus;
  ordered_at: string;
  requested_for: string | null;
  rejection_reason: string | null;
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
  "id, store_id, store_customer_id, invoice_id, source, status, ordered_at, requested_for, rejection_reason, notes, subtotal_cents, discount_cents, discount_reason, delivery_fee_cents, total_cents, store_customers(display_name), order_items(product_name_snapshot, variant_name_snapshot, unit_price_cents_snapshot, quantity, line_total_cents)";

const toOrder = (r: OrderRow): Order => ({
  id: r.id,
  storeId: r.store_id,
  storeCustomerId: r.store_customer_id,
  invoiceId: r.invoice_id,
  customerName: r.store_customers?.display_name ?? "",
  source: r.source,
  status: r.status,
  orderedAt: r.ordered_at,
  requestedFor: r.requested_for,
  rejectionReason: r.rejection_reason,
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

  async placeOrder(input: PlaceOrderInput): Promise<string> {
    const id = check(
      await this.db.rpc("place_order", {
        p_store_id: input.storeId,
        p_items: input.items.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })),
        p_requested_for: input.requestedFor,
        p_notes: input.notes,
      }),
    );
    return id as string;
  }

  async reviewOrder(input: ReviewOrderInput): Promise<void> {
    check(
      await this.db.rpc("review_order", {
        p_order_id: input.orderId,
        p_accept: input.accept,
        p_reason: input.reason,
        p_delivery_fee_cents: input.deliveryFeeCents,
        p_discount_cents: input.discountCents,
      }),
    );
  }

  async cancelMyOrder(orderId: string): Promise<void> {
    check(await this.db.rpc("cancel_my_order", { p_order_id: orderId }));
  }

  async countPending(storeId: string): Promise<number> {
    const res = await this.db.from("orders").select("id", { count: "exact", head: true }).eq("store_id", storeId).eq("status", "pending");
    check(res);
    return res.count ?? 0;
  }

  async list(filter: ListOrdersFilter): Promise<Order[]> {
    const rows = await readPaged(filter.limit ?? 200, (from, to) =>
      this.listQuery(filter).order("ordered_at", { ascending: false }).order("id").range(from, to),
    );
    return (rows as unknown as OrderRow[]).map(toOrder);
  }

  private listQuery(filter: ListOrdersFilter) {
    let q = this.db.from("orders").select(COLS);
    if (filter.storeId) q = q.eq("store_id", filter.storeId);
    if (filter.storeCustomerId) q = q.eq("store_customer_id", filter.storeCustomerId);
    if (filter.invoiceId) q = q.eq("invoice_id", filter.invoiceId);
    if (filter.statuses) q = q.in("status", filter.statuses);
    if (filter.salesOnly) q = q.in("status", ["confirmed", "cancelled"]).or("source.eq.owner,reviewed_by.not.is.null");
    if (filter.source) q = q.eq("source", filter.source);
    if (filter.from) q = q.gte("ordered_at", filter.from);
    if (filter.to) q = q.lt("ordered_at", filter.to);
    return q;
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
