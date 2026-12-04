import type { Order, OrderStatus } from "../../domain/entities/Order";

export interface RegisterSaleInput {
  storeId: string;
  storeCustomerId: string;
  items: Array<{ variantId: string; quantity: number }>;
  discountCents: number | null;
  discountPercent: number | null;
  discountReason: string | null;
  /** null = store default fee */
  deliveryFeeCents: number | null;
  orderedAt: string | null;
  notes: string | null;
}

export interface PlaceOrderInput {
  storeId: string;
  items: Array<{ variantId: string; quantity: number }>;
  /** `YYYY-MM-DD`, null = as soon as possible. */
  requestedFor: string | null;
  notes: string | null;
}

export interface ReviewOrderInput {
  orderId: string;
  accept: boolean;
  reason: string | null;
  /** Adjustments when accepting (null keeps the order's value). */
  deliveryFeeCents: number | null;
  discountCents: number | null;
}

export interface ListOrdersFilter {
  storeId?: string;
  /**
   * Sales history: confirmed sales and cancelled ones that were real sales (app orders the store
   * never accepted stay out).
   */
  salesOnly?: boolean;
  /** Only these statuses (default: all). */
  statuses?: OrderStatus[];
  /** Only orders placed through the app (`customer`) or by the store (`owner`). */
  source?: "owner" | "customer";
  storeCustomerId?: string;
  invoiceId?: string;
  /** ISO, inclusive */
  from?: string;
  /** ISO, exclusive */
  to?: string;
  limit?: number;
}

export interface SalesSummary {
  confirmedOrders: number;
  totalCents: number;
}

export interface SalesRepository {
  /** Stores the sale atomically; the database recomputes prices and totals. Returns the id. */
  registerSale(input: RegisterSaleInput): Promise<string>;
  cancel(orderId: string, reason: string | null): Promise<void>;
  /** Customer order through the app (pending until the store answers). Returns the id. */
  placeOrder(input: PlaceOrderInput): Promise<string>;
  reviewOrder(input: ReviewOrderInput): Promise<void>;
  /** The customer cancels a pending order. */
  cancelMyOrder(orderId: string): Promise<void>;
  /** Pending app orders of a store. */
  countPending(storeId: string): Promise<number>;
  list(filter: ListOrdersFilter): Promise<Order[]>;
  /** Confirmed sales in [from, to), aggregated in the database. */
  summary(storeId: string, from: string, to: string): Promise<SalesSummary>;
}
