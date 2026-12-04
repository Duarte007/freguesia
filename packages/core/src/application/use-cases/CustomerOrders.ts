import { DateTime } from "../../shared/date";
import { DomainError } from "../../shared/result";
import type { PlaceOrderInput, ReviewOrderInput, SalesRepository } from "../ports/SalesRepository";

export const MAX_ORDER_QUANTITY = 99;
/** How far ahead a customer may schedule an order. */
export const MAX_ORDER_DAYS_AHEAD = 30;

/** Order placed by a customer through the app. Prices and totals always come from the database. */
export class PlaceOrder {
  constructor(private readonly sales: SalesRepository) {}

  async execute(input: PlaceOrderInput): Promise<string> {
    const merged = new Map<string, number>();
    for (const i of input.items) {
      if (!Number.isInteger(i.quantity) || i.quantity < 0) throw new DomainError("order.invalid_quantity", "Quantidade inválida.");
      if (i.quantity > 0) merged.set(i.variantId, (merged.get(i.variantId) ?? 0) + i.quantity);
    }
    if (merged.size === 0) throw new DomainError("order.empty", "Seu carrinho está vazio.");
    if ([...merged.values()].some((q) => q > MAX_ORDER_QUANTITY)) {
      throw new DomainError("order.invalid_quantity", `No máximo ${MAX_ORDER_QUANTITY} de cada item.`);
    }
    if (input.requestedFor) {
      const today = DateTime.now().toDateString();
      const last = DateTime.now().addDays(MAX_ORDER_DAYS_AHEAD).toDateString();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(input.requestedFor) || input.requestedFor < today || input.requestedFor > last) {
        throw new DomainError("order.invalid_date", `Escolha uma data entre hoje e os próximos ${MAX_ORDER_DAYS_AHEAD} dias.`);
      }
    }
    const notes = input.notes?.trim() || null;
    if (notes && notes.length > 500) throw new DomainError("order.notes_too_long", "Observação muito longa (até 500 letras).");
    return this.sales.placeOrder({
      ...input,
      items: [...merged].map(([variantId, quantity]) => ({ variantId, quantity })),
      notes,
    });
  }
}

/** The store accepts (optionally adjusting fee and discount) or rejects a pending app order. */
export class ReviewOrder {
  constructor(private readonly sales: SalesRepository) {}

  async execute(input: ReviewOrderInput): Promise<void> {
    const reason = input.reason?.trim() || null;
    if (!input.accept && !reason) throw new DomainError("order.reason_required", "Diga ao cliente o motivo da recusa.");
    for (const v of [input.deliveryFeeCents, input.discountCents]) {
      if (v !== null && (!Number.isInteger(v) || v < 0)) throw new DomainError("order.invalid_amount", "Valor inválido.");
    }
    return this.sales.reviewOrder({ ...input, reason: input.accept ? null : reason });
  }
}
