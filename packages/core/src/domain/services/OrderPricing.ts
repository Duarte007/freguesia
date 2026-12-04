import { DomainError } from "../../shared/result";
import { Money } from "../value-objects/Money";

export interface PricedLine {
  unitPrice: Money;
  quantity: number;
}

export type Discount = { kind: "none" } | { kind: "amount"; value: Money } | { kind: "percent"; value: number };

export interface OrderTotals {
  subtotal: Money;
  discount: Money;
  deliveryFee: Money;
  total: Money;
}

/**
 * Order pricing rule (the same one register_sale applies in the database):
 * subtotal = sum of items; discount as amount or %, never above the subtotal;
 * total = subtotal - discount + delivery fee.
 */
export function priceOrder(lines: PricedLine[], discount: Discount, deliveryFee: Money): OrderTotals {
  if (lines.length === 0) throw new DomainError("order.empty", "Adicione ao menos um item.");
  for (const l of lines) {
    if (!Number.isInteger(l.quantity) || l.quantity <= 0) {
      throw new DomainError("order.invalid_quantity", "Quantidade deve ser um número inteiro maior que zero.");
    }
    if (l.unitPrice.isNegative()) throw new DomainError("order.invalid_price", "Preço inválido.");
  }
  if (deliveryFee.isNegative()) throw new DomainError("order.invalid_fee", "Taxa de entrega inválida.");

  const subtotal = Money.sum(lines.map((l) => l.unitPrice.multiply(l.quantity)));
  let raw = Money.ZERO;
  if (discount.kind === "amount") {
    if (discount.value.isNegative()) throw new DomainError("order.invalid_discount", "Desconto inválido.");
    raw = discount.value;
  } else if (discount.kind === "percent") {
    raw = subtotal.percent(discount.value);
  }
  const discountValue = raw.min(subtotal);
  return { subtotal, discount: discountValue, deliveryFee, total: subtotal.subtract(discountValue).add(deliveryFee) };
}
