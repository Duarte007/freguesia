import { DomainError } from "../../shared/result";
import type { RegisterSaleInput, SalesRepository } from "../ports/SalesRepository";

/** Quick sale entered by the store owner. Validates input; final prices and totals come from the database. */
export class RegisterSale {
  constructor(private readonly sales: SalesRepository) {}

  async execute(input: RegisterSaleInput): Promise<string> {
    const items = input.items.filter((i) => i.quantity > 0);
    if (items.length === 0) throw new DomainError("order.empty", "Adicione ao menos um item.");
    if (items.some((i) => !Number.isInteger(i.quantity))) {
      throw new DomainError("order.invalid_quantity", "Quantidade deve ser inteira.");
    }
    if (input.discountCents !== null && input.discountPercent !== null) {
      throw new DomainError("order.discount_conflict", "Use desconto em valor ou em %, não os dois.");
    }
    if (input.discountCents !== null && input.discountCents < 0) {
      throw new DomainError("order.invalid_discount", "Desconto inválido.");
    }
    if (input.discountPercent !== null && (input.discountPercent < 0 || input.discountPercent > 100)) {
      throw new DomainError("order.invalid_discount", "Desconto deve ser entre 0% e 100%.");
    }
    if (input.deliveryFeeCents !== null && input.deliveryFeeCents < 0) {
      throw new DomainError("order.invalid_fee", "Taxa de entrega inválida.");
    }
    // merge repeated variants into a single line
    const merged = new Map<string, number>();
    for (const i of items) merged.set(i.variantId, (merged.get(i.variantId) ?? 0) + i.quantity);
    return this.sales.registerSale({
      ...input,
      items: [...merged].map(([variantId, quantity]) => ({ variantId, quantity })),
      discountReason: input.discountReason?.trim() || null,
      notes: input.notes?.trim() || null,
    });
  }
}
