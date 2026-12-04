import type { Order } from "../../domain/entities/Order";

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

export interface ListOrdersFilter {
  storeId?: string;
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
  list(filter: ListOrdersFilter): Promise<Order[]>;
  /** Confirmed sales in [from, to), aggregated in the database. */
  summary(storeId: string, from: string, to: string): Promise<SalesSummary>;
}
