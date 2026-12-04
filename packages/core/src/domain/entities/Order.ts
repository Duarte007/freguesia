export type OrderStatus = "pending" | "confirmed" | "rejected" | "cancelled";
export type OrderSource = "owner" | "customer";

export interface OrderItem {
  productName: string;
  variantName: string;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
}

export interface Order {
  id: string;
  storeId: string;
  storeCustomerId: string;
  customerName: string;
  source: OrderSource;
  status: OrderStatus;
  /** Set once the sale is part of an invoice (it can no longer be cancelled). */
  invoiceId: string | null;
  orderedAt: string;
  /** Date the customer wants it (`YYYY-MM-DD`), for orders placed through the app. */
  requestedFor: string | null;
  /** Why the store rejected (or the customer cancelled) the order. */
  rejectionReason: string | null;
  notes: string | null;
  subtotalCents: number;
  discountCents: number;
  discountReason: string | null;
  deliveryFeeCents: number;
  totalCents: number;
  items: OrderItem[];
}
