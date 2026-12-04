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
  orderedAt: string;
  notes: string | null;
  subtotalCents: number;
  discountCents: number;
  discountReason: string | null;
  deliveryFeeCents: number;
  totalCents: number;
  items: OrderItem[];
}
