import { describe, expect, it } from "vitest";
import { FakeDirectory, FakeSales, InMemoryCatalog, InMemoryCustomers, InMemoryStores, InMemoryUsers } from "../../test/fakes";
import { BecomeStoreOwner } from "./BecomeStoreOwner";
import { EnsureUserFromAuth } from "./EnsureUserFromAuth";
import { RegisterSale } from "./RegisterSale";
import { SaveCustomer } from "./SaveCustomer";
import { SaveProduct } from "./SaveProduct";

const profile = { authUserId: "user_1", name: "Duarte", email: "d@x.com", phoneE164: null };

describe("EnsureUserFromAuth", () => {
  it("cria o usuário no primeiro acesso e espelha a role no provedor", async () => {
    const users = new InMemoryUsers();
    const dir = new FakeDirectory();
    const { user, roleChanged } = await new EnsureUserFromAuth(users, dir).execute(profile, null);
    expect(user.platformRole).toBe("customer");
    expect(roleChanged).toBe(true);
    expect(dir.calls).toEqual([["user_1", "customer"]]);
  });

  it("não escreve nada quando perfil e role já batem", async () => {
    const users = new InMemoryUsers();
    await users.upsertProfile(profile);
    const dir = new FakeDirectory();
    const r = await new EnsureUserFromAuth(users, dir).execute(profile, "customer");
    expect(r.roleChanged).toBe(false);
    expect(dir.calls).toEqual([]);
  });

  it("banco é a fonte da verdade: role promovida no banco vai para o token", async () => {
    const users = new InMemoryUsers();
    const u = await users.upsertProfile(profile);
    await users.setPlatformRole(u.id, "super_admin");
    const dir = new FakeDirectory();
    await new EnsureUserFromAuth(users, dir).execute({ ...profile, name: "Duarte C." }, "customer");
    expect(dir.calls).toEqual([["user_1", "super_admin"]]);
    expect((await users.findByAuthId("user_1"))?.name).toBe("Duarte C.");
  });
});

describe("BecomeStoreOwner", () => {
  const setup = async () => {
    const users = new InMemoryUsers();
    const user = await users.upsertProfile(profile);
    const dir = new FakeDirectory();
    const stores = new InMemoryStores();
    return { users, user, dir, stores, uc: new BecomeStoreOwner(users, dir, () => stores) };
  };

  it("promove cliente a dono no banco e no provedor", async () => {
    const { users, user, dir, uc } = await setup();
    await uc.promote(user);
    expect((await users.findByAuthId("user_1"))?.platformRole).toBe("store_owner");
    expect(dir.calls).toEqual([["user_1", "store_owner"]]);
  });

  it("não rebaixa nem repete para quem já é dono/admin", async () => {
    const { dir, uc, user } = await setup();
    await uc.promote({ ...user, platformRole: "super_admin" });
    expect(dir.calls).toEqual([]);
  });

  it("cria loja com slug automático e resolve colisão", async () => {
    const { uc, user } = await setup();
    const a = await uc.createStore(user, { name: "Marmitas da Tia", phone: "(31) 99999-0000" });
    const b = await uc.createStore(user, { name: "Marmitas da Tia" });
    expect([a.slug, b.slug]).toEqual(["marmitas-da-tia", "marmitas-da-tia-2"]);
    expect(a.phone).toBe("+5531999990000");
    expect(a.visibility).toBe("customers_only");
  });

  it("slug escolhido em uso e nome vazio dão erro", async () => {
    const { uc, user } = await setup();
    await uc.createStore(user, { name: "Loja", slug: "minha-loja" });
    await expect(uc.createStore(user, { name: "Outra", slug: "minha-loja" })).rejects.toThrow(/em uso/);
    await expect(uc.createStore(user, { name: " " })).rejects.toThrow(/nome/);
  });
});

describe("SaveProduct", () => {
  it("garante exatamente uma variação padrão e nome 'Único' quando vazio", async () => {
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

  it("respeita a padrão escolhida se estiver ativa", async () => {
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

  it("valida nome, variações, preço, duplicidade e variação ativa", async () => {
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
  it("normaliza email e telefone", async () => {
    const repo = new InMemoryCustomers();
    const c = await new SaveCustomer(repo).execute({ storeId: "s", displayName: " Ana ", email: " ANA@X.COM ", phone: "31 99999-0000" });
    expect([c.displayName, c.email, c.phoneE164, c.paymentTermDays]).toEqual(["Ana", "ana@x.com", "+5531999990000", null]);
  });

  it("valida nome, email, prazo e desconto", async () => {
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

  it("junta itens repetidos, descarta quantidade zero e limpa textos vazios", async () => {
    const sales = new FakeSales();
    await new RegisterSale(sales).execute({
      ...base,
      items: [{ variantId: "v1", quantity: 1 }, { variantId: "v2", quantity: 0 }, { variantId: "v1", quantity: 2 }],
    });
    expect(sales.registered[0]?.items).toEqual([{ variantId: "v1", quantity: 3 }]);
    expect(sales.registered[0]?.discountReason).toBeNull();
    expect(sales.registered[0]?.notes).toBeNull();
  });

  it("valida itens, desconto e taxa", async () => {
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
