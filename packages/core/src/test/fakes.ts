import type { Product } from "../domain/entities/Catalog";
import type { Store } from "../domain/entities/Store";
import type { StoreCustomer } from "../domain/entities/StoreCustomer";
import type { User } from "../domain/entities/User";
import type { PlatformRole } from "../domain/value-objects/PlatformRole";
import type { AuthDirectory } from "../application/ports/AuthDirectory";
import type { CatalogRepository, SaveProductInput } from "../application/ports/CatalogRepository";
import type { CustomerRepository, SaveCustomerInput } from "../application/ports/CustomerRepository";
import type { RegisterSaleInput, SalesRepository } from "../application/ports/SalesRepository";
import type { CreateStoreInput, StoreRepository, UpdateStoreInput } from "../application/ports/StoreRepository";
import type { CompleteProfileInput, UpsertUserInput, UserRepository } from "../application/ports/UserRepository";

export class InMemoryUsers implements UserRepository {
  rows = new Map<string, User>();
  deleted: string[] = [];
  async findByAuthId(id: string) {
    return this.rows.get(id) ?? null;
  }
  async upsertProfile(input: UpsertUserInput) {
    const existing = this.rows.get(input.authUserId);
    const user: User = {
      id: existing?.id ?? `u-${this.rows.size + 1}`,
      platformRole: existing?.platformRole ?? "customer",
      locale: existing?.locale ?? "pt",
      ...input,
      phoneE164: existing ? existing.phoneE164 : null,
    };
    this.rows.set(input.authUserId, user);
    return user;
  }
  async setLocale(userId: string, locale: "pt" | "en") {
    for (const [k, u] of this.rows) if (u.id === userId) this.rows.set(k, { ...u, locale });
  }
  async markDeleted(id: string) {
    this.deleted.push(id);
  }
  /** Ids whose profile was completed once (the database's profile_completed_at). */
  completed = new Set<string>();
  async completeProfile(userId: string, input: CompleteProfileInput) {
    for (const [k, u] of this.rows)
      if (u.id === userId) {
        const promote = input.storeOwner && !this.completed.has(userId) && u.platformRole === "customer";
        this.completed.add(userId);
        const user = { ...u, name: input.name, phoneE164: input.phoneE164, platformRole: promote ? ("store_owner" as const) : u.platformRole };
        this.rows.set(k, user);
        return user;
      }
    throw new Error("user not found");
  }
  async setPlatformRole(userId: string, role: PlatformRole) {
    for (const [k, u] of this.rows) if (u.id === userId) this.rows.set(k, { ...u, platformRole: role });
  }
}

export class FakeDirectory implements AuthDirectory {
  calls: Array<[string, PlatformRole]> = [];
  names: Array<[string, string, string]> = [];
  async setPlatformRole(authUserId: string, role: PlatformRole) {
    this.calls.push([authUserId, role]);
  }
  async setName(authUserId: string, firstName: string, lastName: string) {
    this.names.push([authUserId, firstName, lastName]);
  }
  async createImpersonationTicket(authUserId: string, actorAuthUserId: string) {
    return `ticket:${authUserId}:${actorAuthUserId}`;
  }
}

export class InMemoryStores implements StoreRepository {
  rows: Store[] = [];
  async listMine() {
    return this.rows;
  }
  async listReadable(limit: number) {
    return this.rows.slice(0, limit);
  }
  async findById(id: string) {
    return this.rows.find((s) => s.id === id) ?? null;
  }
  async isSlugTaken(slug: string) {
    return this.rows.some((s) => s.slug === slug);
  }
  async create(input: CreateStoreInput) {
    const store: Store = {
      ...input,
      id: `s-${this.rows.length + 1}`,
      cuisineTags: [],
      status: "active",
      suspendedReason: null,
      brandColor: null,
      openingHours: null,
      defaultPaymentTermDays: 30,
      defaultDeliveryFeeCents: 0,
      acceptsCustomerOrders: false,
      autoConfirmReceipts: false,
      sendPaymentReminders: true,
      autoCloseMonth: false,
    };
    this.rows.push(store);
    return store;
  }
  async update(id: string, input: UpdateStoreInput): Promise<Store> {
    const i = this.rows.findIndex((s) => s.id === id);
    if (i < 0) throw new Error("not found");
    const store = { ...this.rows[i]!, ...input };
    this.rows[i] = store;
    return store;
  }
}

export class InMemoryCatalog implements CatalogRepository {
  saved: SaveProductInput[] = [];
  products = new Map<string, Product>();
  /** Makes the next setProductImage fail. */
  failImageUpdate = false;
  async listCategories() {
    return [];
  }
  async createCategory(): Promise<never> {
    throw new Error("not used");
  }
  async listProducts() {
    return [];
  }
  async findProduct(id: string) {
    return this.products.get(id) ?? null;
  }
  async saveProduct(input: SaveProductInput): Promise<Product> {
    this.saved.push(input);
    return {
      id: input.id ?? "p-1",
      storeId: input.storeId,
      categoryId: input.categoryId,
      name: input.name,
      description: input.description,
      imagePath: null,
      imageUrl: null,
      isActive: input.isActive,
      sortOrder: 0,
      variants: input.variants.map((v, i) => ({ id: v.id ?? `v-${i}`, productId: "p-1", sortOrder: i, ...v })),
    };
  }
  async setProductActive() {}
  async setProductImage(id: string, imagePath: string | null) {
    if (this.failImageUpdate) throw new Error("update failed");
    const p = this.products.get(id);
    if (p) this.products.set(id, { ...p, imagePath, imageUrl: imagePath ? `https://cdn/${imagePath}` : null });
  }
  async softDeleteProduct() {}
}

export class InMemoryCustomers implements CustomerRepository {
  saved: SaveCustomerInput[] = [];
  async list() {
    return [];
  }
  async findById() {
    return null;
  }
  async save(input: SaveCustomerInput): Promise<StoreCustomer> {
    this.saved.push(input);
    return { id: input.id ?? "c-1", userId: null, inviteToken: "t", ...input };
  }
  async softDelete() {}
  async balances() {
    return [];
  }
  async myAccounts() {
    return [];
  }
  async previewInvite() {
    return null;
  }
  async acceptInvite(): Promise<string> {
    throw new Error("not implemented");
  }
}

export class FakeSales implements SalesRepository {
  registered: RegisterSaleInput[] = [];
  async registerSale(input: RegisterSaleInput) {
    this.registered.push(input);
    return "o-1";
  }
  cancelled: Array<{ orderId: string; reason: string | null }> = [];
  async cancel(orderId: string, reason: string | null) {
    this.cancelled.push({ orderId, reason });
  }
  async list() {
    return [];
  }
  async summary() {
    return { confirmedOrders: 0, totalCents: 0 };
  }
  async placeOrder() {
    return "o-2";
  }
  async reviewOrder() {}
  async cancelMyOrder() {}
  async countPending() {
    return 0;
  }
}
