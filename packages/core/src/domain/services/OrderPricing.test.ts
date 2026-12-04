import { describe, expect, it } from "vitest";
import { Money } from "../value-objects/Money";
import { priceOrder } from "./OrderPricing";

const m = Money.fromCents;

describe("priceOrder", () => {
  it("sums items, applies % discount and fee (same math as the database)", () => {
    const t = priceOrder(
      [{ unitPrice: m(2000), quantity: 2 }, { unitPrice: m(1500), quantity: 1 }],
      { kind: "percent", value: 10 },
      m(300),
    );
    expect([t.subtotal.cents, t.discount.cents, t.deliveryFee.cents, t.total.cents]).toEqual([5500, 550, 300, 5250]);
  });

  it("amount discount never exceeds the subtotal", () => {
    const t = priceOrder([{ unitPrice: m(1500), quantity: 1 }], { kind: "amount", value: m(99999) }, m(0));
    expect([t.discount.cents, t.total.cents]).toEqual([1500, 0]);
  });

  it("no discount", () => {
    expect(priceOrder([{ unitPrice: m(1000), quantity: 3 }], { kind: "none" }, m(0)).total.cents).toBe(3000);
  });

  it("rejects empty order and invalid quantity, price, fee and discount", () => {
    expect(() => priceOrder([], { kind: "none" }, m(0))).toThrow(/ao menos um item/);
    expect(() => priceOrder([{ unitPrice: m(1), quantity: 0 }], { kind: "none" }, m(0))).toThrow(/Quantidade/);
    expect(() => priceOrder([{ unitPrice: m(1), quantity: 1.5 }], { kind: "none" }, m(0))).toThrow(/Quantidade/);
    expect(() => priceOrder([{ unitPrice: m(-1), quantity: 1 }], { kind: "none" }, m(0))).toThrow(/Preço/);
    expect(() => priceOrder([{ unitPrice: m(1), quantity: 1 }], { kind: "none" }, m(-1))).toThrow(/Taxa/);
    expect(() => priceOrder([{ unitPrice: m(1), quantity: 1 }], { kind: "amount", value: m(-1) }, m(0))).toThrow(/Desconto/);
  });
});
