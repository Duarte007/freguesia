import { describe, expect, it } from "vitest";
import { FakeDirectory, FakeSales, InMemoryCatalog, InMemoryCustomers, InMemoryStores, InMemoryUsers } from "../../test/fakes";
import { CreateStore } from "./CreateStore";
import { EnsureUserFromAuth } from "./EnsureUserFromAuth";
import { RegisterSale } from "./RegisterSale";
import { SaveCustomer } from "./SaveCustomer";
import { SaveProduct } from "./SaveProduct";
import { CancelSale, UpdateStoreSettings } from "./StoreAdmin";

const profile = { authUserId: "user_1", name: "Duarte", email: "d@x.com", phoneE164: null };

describe("EnsureUserFromAuth", () => {
  it("creates the user on first access and mirrors the role to the provider", async () => {
    const users = new InMemoryUsers();
    const dir = new FakeDirectory();
    const { user, roleChanged } = await new EnsureUserFromAuth(users, dir).execute(profile, null);
    expect(user.platformRole).toBe("customer");
    expect(roleChanged).toBe(true);
    expect(dir.calls).toEqual([["user_1", "customer"]]);
  });

  it("writes nothing when profile and role already match", async () => {
    const users = new InMemoryUsers();
    await users.upsertProfile(profile);
    const dir = new FakeDirectory();
    const r = await new EnsureUserFromAuth(users, dir).execute(profile, "customer");
    expect(r.roleChanged).toBe(false);
    expect(dir.calls).toEqual([]);
  });

  it("database is the source of truth: a role promoted in the database goes to the token", async () => {
    const users = new InMemoryUsers();
    const u = await users.upsertProfile(profile);
    await users.setPlatformRole(u.id, "super_admin");
    const dir = new FakeDirectory();
    await new EnsureUserFromAuth(users, dir).execute({ ...profile, name: "Duarte C." }, "customer");
    expect(dir.calls).toEqual([["user_1", "super_admin"]]);
    expect((await users.findByAuthId("user_1"))?.name).toBe("Duarte C.");
  });
});

const noPix = { pixKeyType: null, pixKey: null, pixReceiverName: null, pixReceiverCity: null };

describe("CreateStore", () => {
  const setup = async () => {
    const users = new InMemoryUsers();
    const customer = await users.upsertProfile(profile);
    const user = { ...customer, platformRole: "store_owner" as const };
    const stores = new InMemoryStores();
    return { customer, user, stores, uc: new CreateStore(() => stores) };
  };

  it("rejects customers: only store owners and admins create stores", async () => {
    const { customer, stores, uc } = await setup();
    await expect(uc.execute(customer, { name: "Marmitas da Tia" })).rejects.toThrow(/contas de loja/);
    expect(await stores.isSlugTaken("marmitas-da-tia")).toBe(false);
    await expect(uc.execute({ ...customer, platformRole: "super_admin" }, { name: "Loja do admin" })).resolves.toBeTruthy();
  });

  it("saves the Pix key given at creation, or none when skipped", async () => {
    const { uc, user } = await setup();
    const skipped = await uc.execute(user, { name: "Sem Pix" });
    expect(skipped.pixKey).toBeNull();
    const withPix = await uc.execute(user, {
      name: "Com Pix",
      pix: { pixKeyType: "phone", pixKey: "(31) 98888-1234", pixReceiverName: "Ana", pixReceiverCity: "BH" },
    });
    expect(withPix.pixKey).toBe("+5531988881234");
    await expect(uc.execute(user, { name: "Pix ruim", pix: { pixKeyType: "email", pixKey: "ana@", pixReceiverName: "Ana", pixReceiverCity: "BH" } })).rejects.toThrow("Email inválido");
  });

  it("creates a store with an automatic slug and resolves collisions", async () => {
    const { uc, user } = await setup();
    const a = await uc.execute(user, { name: "Marmitas da Tia", phone: "(31) 99999-0000" });
    const b = await uc.execute(user, { name: "Marmitas da Tia" });
    expect([a.slug, b.slug]).toEqual(["marmitas-da-tia", "marmitas-da-tia-2"]);
    expect(a.phone).toBe("+5531999990000");
    expect(a.visibility).toBe("customers_only");
  });

  it("taken custom slug and empty name fail", async () => {
    const { uc, user } = await setup();
    await uc.execute(user, { name: "Loja", slug: "minha-loja" });
    await expect(uc.execute(user, { name: "Outra", slug: "minha-loja" })).rejects.toThrow(/em uso/);
    await expect(uc.execute(user, { name: " " })).rejects.toThrow(/nome/);
  });
});

describe("SaveProduct", () => {
  it("ensures exactly one default variant and names it 'Único' when empty", async () => {
    const cat = new InMemoryCatalog();
    const p = await new SaveProduct(cat).execute({
      storeId: "s",
      categoryId: null,
      name: " Marmita ",
      description: "",
      isActive: true,
      variants: [
        { name: "", priceCents: 1500, isDefault: false, isActive: true },
        { name: "G", priceCents: 2000, isDefault: false, isActive: true },
      ],
    });
    expect(p.name).toBe("Marmita");
    expect(p.description).toBeNull();
    expect(p.variants.map((v) => [v.name, v.isDefault])).toEqual([["Único", true], ["G", false]]);
  });

  it("keeps the chosen default when it is active", async () => {
    const cat = new InMemoryCatalog();
    const p = await new SaveProduct(cat).execute({
      storeId: "s", categoryId: null, name: "X", description: null, isActive: true,
      variants: [
        { name: "P", priceCents: 1, isDefault: false, isActive: true },
        { name: "G", priceCents: 2, isDefault: true, isActive: true },
      ],
    });
    expect(p.variants.find((v) => v.isDefault)?.name).toBe("G");
  });

  it("validates name, variants, price, duplicates and active variant", async () => {
    const uc = new SaveProduct(new InMemoryCatalog());
    const base = { storeId: "s", categoryId: null, description: null, isActive: true };
    await expect(uc.execute({ ...base, name: "", variants: [] })).rejects.toThrow(/nome/);
    await expect(uc.execute({ ...base, name: "X", variants: [] })).rejects.toThrow(/ao menos um/);
    await expect(uc.execute({ ...base, name: "X", variants: [{ name: "P", priceCents: -1, isDefault: true, isActive: true }] })).rejects.toThrow(/Preço/);
    await expect(uc.execute({ ...base, name: "X", variants: [{ name: "P", priceCents: 1.5, isDefault: true, isActive: true }] })).rejects.toThrow(/Preço/);
    await expect(
      uc.execute({ ...base, name: "X", variants: [
        { name: "P", priceCents: 1, isDefault: true, isActive: true },
        { name: "p", priceCents: 2, isDefault: false, isActive: true },
      ] }),
    ).rejects.toThrow(/mesmo nome/);
    await expect(uc.execute({ ...base, name: "X", variants: [{ name: "P", priceCents: 1, isDefault: true, isActive: false }] })).rejects.toThrow(/ativa/);
  });
});

describe("SaveCustomer", () => {
  it("normalizes email and phone", async () => {
    const repo = new InMemoryCustomers();
    const c = await new SaveCustomer(repo).execute({ storeId: "s", displayName: " Ana ", email: " ANA@X.COM ", phone: "31 99999-0000" });
    expect([c.displayName, c.email, c.phoneE164, c.paymentTermDays]).toEqual(["Ana", "ana@x.com", "+5531999990000", null]);
  });

  it("validates name, email, payment term and discount", async () => {
    const uc = new SaveCustomer(new InMemoryCustomers());
    await expect(uc.execute({ storeId: "s", displayName: "" })).rejects.toThrow(/nome/);
    await expect(uc.execute({ storeId: "s", displayName: "A", email: "x" })).rejects.toThrow(/Email/);
    await expect(uc.execute({ storeId: "s", displayName: "A", paymentTermDays: 400 })).rejects.toThrow(/Prazo/);
    await expect(uc.execute({ storeId: "s", displayName: "A", defaultDiscountPercent: 101 })).rejects.toThrow(/Desconto/);
  });
});

describe("RegisterSale", () => {
  const base = {
    storeId: "s", storeCustomerId: "c", discountCents: null, discountPercent: null,
    discountReason: "  ", deliveryFeeCents: null, orderedAt: null, notes: "",
  };

  it("merges repeated items, drops zero quantities and clears empty text", async () => {
    const sales = new FakeSales();
    await new RegisterSale(sales).execute({
      ...base,
      items: [{ variantId: "v1", quantity: 1 }, { variantId: "v2", quantity: 0 }, { variantId: "v1", quantity: 2 }],
    });
    expect(sales.registered[0]?.items).toEqual([{ variantId: "v1", quantity: 3 }]);
    expect(sales.registered[0]?.discountReason).toBeNull();
    expect(sales.registered[0]?.notes).toBeNull();
  });

  it("validates items, discount and fee", async () => {
    const uc = new RegisterSale(new FakeSales());
    const one = [{ variantId: "v", quantity: 1 }];
    await expect(uc.execute({ ...base, items: [] })).rejects.toThrow(/ao menos um/);
    await expect(uc.execute({ ...base, items: [{ variantId: "v", quantity: 1.5 }] })).rejects.toThrow(/inteira/);
    await expect(uc.execute({ ...base, items: one, discountCents: 1, discountPercent: 1 })).rejects.toThrow(/não os dois/);
    await expect(uc.execute({ ...base, items: one, discountCents: -1 })).rejects.toThrow(/Desconto/);
    await expect(uc.execute({ ...base, items: one, discountPercent: 120 })).rejects.toThrow(/Desconto/);
    await expect(uc.execute({ ...base, items: one, deliveryFeeCents: -5 })).rejects.toThrow(/Taxa/);
  });
});

describe("UpdateStoreSettings", () => {
  const base = {
    name: "Marmitas",
    description: null,
    phone: "(31) 99999-0000",
    city: null,
    neighborhood: null,
    visibility: "customers_only" as const,
    cuisineTags: [] as string[],
    brandColor: null,
    openingHours: null,
    acceptsCustomerOrders: false,
    pixKeyType: null,
    pixKey: null,
    pixReceiverName: null,
    pixReceiverCity: null,
    defaultPaymentTermDays: 30,
    defaultDeliveryFeeCents: 0,
    autoConfirmReceipts: false,
    sendPaymentReminders: true,
    autoCloseMonth: false,
  };

  it("keeps only known cuisines and valid hours, and checks the color", async () => {
    const stores = new InMemoryStores();
    const created = await stores.create({ ownerUserId: "u1", slug: "m", name: "M", description: null, phone: null, city: null, neighborhood: null, visibility: "public", ...noPix });
    const saved = await new UpdateStoreSettings(stores).execute(created.id, {
      ...base,
      cuisineTags: ["marmitas", "x", "marmitas"],
      openingHours: { days: [1], open: "11:00", close: "11:00" },
    });
    expect(saved.cuisineTags).toEqual(["marmitas"]);
    expect(saved.openingHours).toBeNull();
    await expect(new UpdateStoreSettings(stores).execute(created.id, { ...base, brandColor: "red" })).rejects.toThrow("Cor");
  });

  it("normalizes the phone and saves", async () => {
    const stores = new InMemoryStores();
    const created = await stores.create({ ownerUserId: "u1", slug: "m", name: "M", description: null, phone: null, city: null, neighborhood: null, visibility: "customers_only", ...noPix });
    const saved = await new UpdateStoreSettings(stores).execute(created.id, base);
    expect(saved.phone).toBe("+5531999990000");
  });

  it("validates the Pix key and saves it normalized", async () => {
    const stores = new InMemoryStores();
    const created = await stores.create({ ownerUserId: "u1", slug: "m", name: "M", description: null, phone: null, city: null, neighborhood: null, visibility: "public", ...noPix });
    const uc = new UpdateStoreSettings(stores);
    const pix = { pixKeyType: "cpf" as const, pixKey: "529.982.247-25", pixReceiverName: "Ana Souza", pixReceiverCity: "Belo Horizonte" };
    const saved = await uc.execute(created.id, { ...base, ...pix });
    expect(saved.pixKey).toBe("52998224725");
    await expect(uc.execute(created.id, { ...base, ...pix, pixKey: "529.982.247-24" })).rejects.toThrow("CPF inválido");
    await expect(uc.execute(created.id, { ...base, ...pix, pixReceiverCity: " " })).rejects.toThrow("cidade");
    // a key saved before the strict checks does not block other settings while unchanged
    await stores.update(created.id, { ...base, ...pix, pixKey: "12345678900", pixReceiverName: null });
    const legacy = await uc.execute(created.id, { ...base, ...pix, pixKey: "12345678900", pixReceiverName: null, defaultPaymentTermDays: 15 });
    expect(legacy.defaultPaymentTermDays).toBe(15);
    const cleared = await uc.execute(created.id, base);
    expect(cleared.pixKey).toBeNull();
  });

  it("requires pix type and key together, a valid term and fee", async () => {
    const uc = new UpdateStoreSettings(new InMemoryStores());
    await expect(uc.execute("s", { ...base, pixKeyType: "cpf" })).rejects.toThrow("Pix");
    await expect(uc.execute("s", { ...base, pixKey: "abc" })).rejects.toThrow("Pix");
    await expect(uc.execute("s", { ...base, defaultPaymentTermDays: 400 })).rejects.toThrow("Prazo");
    await expect(uc.execute("s", { ...base, defaultDeliveryFeeCents: -1 })).rejects.toThrow("Taxa");
    await expect(uc.execute("s", { ...base, name: " " })).rejects.toThrow("nome");
  });
});

describe("Store admin commands", () => {
  it("delegate to the repositories", async () => {
    const sales = new FakeSales();
    await new CancelSale(sales).execute("o1", "  ");
    expect(sales.cancelled).toEqual([{ orderId: "o1", reason: null }]);
  });
});
