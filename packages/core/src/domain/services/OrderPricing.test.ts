import { describe, expect, it } from "vitest";
import { Money } from "../value-objects/Money";
import { priceOrder } from "./OrderPricing";

const m = Money.fromCents;

describe("priceOrder", () => {
  it("soma itens, aplica desconto % e taxa (mesma conta do banco)", () => {
    const t = priceOrder(
      [{ unitPrice: m(2000), quantity: 2 }, { unitPrice: m(1500), quantity: 1 }],
      { kind: "percent", value: 10 },
      m(300),
    );
    expect([t.subtotal.cents, t.discount.cents, t.deliveryFee.cents, t.total.cents]).toEqual([5500, 550, 300, 5250]);
  });

  it("desconto em valor nunca passa do subtotal", () => {
    const t = priceOrder([{ unitPrice: m(1500), quantity: 1 }], { kind: "amount", value: m(99999) }, m(0));
    expect([t.discount.cents, t.total.cents]).toEqual([1500, 0]);
  });

  it("sem desconto", () => {
    expect(priceOrder([{ unitPrice: m(1000), quantity: 3 }], { kind: "none" }, m(0)).total.cents).toBe(3000);
  });

  it("rejeita pedido vazio, quantidade, preço, taxa e desconto inválidos", () => {
    expect(() => priceOrder([], { kind: "none" }, m(0))).toThrow(/ao menos um item/);
    expect(() => priceOrder([{ unitPrice: m(1), quantity: 0 }], { kind: "none" }, m(0))).toThrow(/Quantidade/);
    expect(() => priceOrder([{ unitPrice: m(1), quantity: 1.5 }], { kind: "none" }, m(0))).toThrow(/Quantidade/);
    expect(() => priceOrder([{ unitPrice: m(-1), quantity: 1 }], { kind: "none" }, m(0))).toThrow(/Preço/);
    expect(() => priceOrder([{ unitPrice: m(1), quantity: 1 }], { kind: "none" }, m(-1))).toThrow(/Taxa/);
    expect(() => priceOrder([{ unitPrice: m(1), quantity: 1 }], { kind: "amount", value: m(-1) }, m(0))).toThrow(/Desconto/);
  });
});
