import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DateTime, FixedClock } from "../../shared/date";
import type { PlaceOrderInput, ReviewOrderInput, SalesRepository } from "../ports/SalesRepository";
import { PlaceOrder, ReviewOrder } from "./CustomerOrders";
import { NotifyOrder, buildOrderEmails, buildOrderPushes } from "./ProcessOutbox";

function repo() {
  const placed: PlaceOrderInput[] = [];
  const reviewed: ReviewOrderInput[] = [];
  const sales = {
    placeOrder: async (i: PlaceOrderInput) => {
      placed.push(i);
      return "o1";
    },
    reviewOrder: async (i: ReviewOrderInput) => {
      reviewed.push(i);
    },
  } as unknown as SalesRepository;
  return { sales, placed, reviewed };
}

const base: PlaceOrderInput = { storeId: "s1", items: [{ variantId: "v1", quantity: 1 }], requestedFor: null, notes: null };

describe("PlaceOrder", () => {
  beforeAll(() => DateTime.useClock(FixedClock.at("2026-12-04T15:00:00Z")));
  afterAll(() => DateTime.resetClock());

  it("merges repeated items, drops zeros and trims notes", async () => {
    const { sales, placed } = repo();
    await new PlaceOrder(sales).execute({
      ...base,
      items: [{ variantId: "v1", quantity: 1 }, { variantId: "v2", quantity: 0 }, { variantId: "v1", quantity: 2 }],
      notes: "  sem cebola ",
      requestedFor: "2026-12-05",
    });
    expect(placed[0]).toEqual({ storeId: "s1", items: [{ variantId: "v1", quantity: 3 }], requestedFor: "2026-12-05", notes: "sem cebola" });
  });

  it("refuses an empty cart, odd quantities and dates out of range", async () => {
    const uc = new PlaceOrder(repo().sales);
    await expect(uc.execute({ ...base, items: [{ variantId: "v1", quantity: 0 }] })).rejects.toThrow("vazio");
    await expect(uc.execute({ ...base, items: [{ variantId: "v1", quantity: 1.5 }] })).rejects.toThrow("Quantidade");
    await expect(uc.execute({ ...base, items: [{ variantId: "v1", quantity: 100 }] })).rejects.toThrow("máximo");
    await expect(uc.execute({ ...base, requestedFor: "2026-12-03" })).rejects.toThrow("data");
    await expect(uc.execute({ ...base, requestedFor: "2027-01-04" })).rejects.toThrow("data");
    await expect(uc.execute({ ...base, requestedFor: "2026-12-04" })).resolves.toBe("o1");
  });
});

describe("ReviewOrder", () => {
  it("requires a reason to reject and drops it when accepting", async () => {
    const { sales, reviewed } = repo();
    const uc = new ReviewOrder(sales);
    await expect(uc.execute({ orderId: "o1", accept: false, reason: " ", deliveryFeeCents: null, discountCents: null })).rejects.toThrow("motivo");
    await expect(uc.execute({ orderId: "o1", accept: true, reason: null, deliveryFeeCents: -1, discountCents: null })).rejects.toThrow("inválido");
    await uc.execute({ orderId: "o1", accept: true, reason: "x", deliveryFeeCents: 0, discountCents: null });
    expect(reviewed[0]!.reason).toBeNull();
  });
});

describe("order emails", () => {
  const ctx = {
    storeName: "Tia Ana",
    ownerUserId: "u-owner",
    customerUserId: "u-cust",
    ownerEmail: "tia@x.com",
    customerName: "Maria",
    customerEmail: "maria@x.com",
    totalCents: 4300,
    itemsSummary: "2× Marmita P",
    requestedFor: "2026-12-05",
    notes: "sem cebola",
    rejectionReason: "Acabou o feijão",
    customerOrdersUrl: "https://app/c/orders",
    ownerOrdersUrl: "https://app/s/1/orders",
    ownerLocale: "pt" as const,
    customerLocale: "pt" as const,
  };

  it("tells the owner about a new order and the customer about the answer", async () => {
    const [placed] = buildOrderEmails("order.placed", ctx);
    expect(placed).toMatchObject({ to: "tia@x.com", subject: "Novo pedido de Maria: R$ 43,00" });
    expect(placed!.text).toContain("para 05/12/2026");
    expect(placed!.text).toContain("sem cebola");
    expect(buildOrderEmails("order.confirmed", ctx)[0]).toMatchObject({ to: "maria@x.com", subject: "Tia Ana aceitou seu pedido" });
    expect(buildOrderEmails("order.rejected", ctx)[0]!.text).toContain("Acabou o feijão");
    expect(buildOrderEmails("order.confirmed", { ...ctx, customerEmail: null })).toEqual([]);
  });

  it("NotifyOrder loads the order, emails and pushes; a push failure does not fail the event", async () => {
    const sent: string[] = [];
    const pushed: string[] = [];
    const uc = new NotifyOrder(
      { load: async (id) => (id === "o1" ? ctx : null) },
      { send: async (m) => void sent.push(m.to) },
      {
        send: async (userId, m) => {
          pushed.push(`${userId}: ${m.title}`);
          throw new Error("gone");
        },
      },
    );
    await uc.execute({ id: "e", type: "order.placed", payload: { order_id: "o1" }, attempts: 0 });
    await uc.execute({ id: "e", type: "order.placed", payload: { order_id: "nope" }, attempts: 0 });
    expect(sent).toEqual(["tia@x.com"]);
    expect(pushed).toEqual(["u-owner: Novo pedido: R$ 43,00"]);
  });

  it("pushes go to the right person and skip people without an account", () => {
    expect(buildOrderPushes("order.confirmed", ctx)[0]).toMatchObject({ userId: "u-cust", message: { url: "https://app/c/orders" } });
    expect(buildOrderPushes("order.rejected", ctx)[0]!.message.body).toBe("Acabou o feijão");
    expect(buildOrderPushes("order.confirmed", { ...ctx, customerUserId: null })).toEqual([]);
  });
});
