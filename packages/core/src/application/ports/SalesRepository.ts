import type { Order } from "../../domain/entities/Order";

export interface RegisterSaleInput {
  storeId: string;
  storeCustomerId: string;
  items: Array<{ variantId: string; quantity: number }>;
  discountCents: number | null;
  discountPercent: number | null;
  discountReason: string | null;
  /** null = taxa padrão da loja */
  deliveryFeeCents: number | null;
  orderedAt: string | null;
  notes: string | null;
}

export interface ListOrdersFilter {
  storeId?: string;
  storeCustomerId?: string;
  /** ISO, inclusivo */
  from?: string;
  /** ISO, exclusivo */
  to?: string;
  limit?: number;
}

export interface SalesRepository {
  /** Grava a venda de forma atômica; o banco recalcula preços e totais. Retorna o id. */
  registerSale(input: RegisterSaleInput): Promise<string>;
  cancel(orderId: string, reason: string | null): Promise<void>;
  list(filter: ListOrdersFilter): Promise<Order[]>;
}
