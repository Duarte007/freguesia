import type { CatalogRepository, Product, ProductCategory, ProductVariant, SaveProductInput } from "@freguesia/core";
import { DateTime } from "@freguesia/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { check, checkOne } from "./errors";

interface VariantRow {
  id: string;
  product_id: string;
  name: string;
  price_cents: number;
  is_default: boolean;
  is_active: boolean;
  sort_order: number;
  deleted_at: string | null;
}
interface ProductRow {
  id: string;
  store_id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  is_active: boolean;
  sort_order: number;
  product_variants: VariantRow[];
}

const toVariant = (v: VariantRow): ProductVariant => ({
  id: v.id,
  productId: v.product_id,
  name: v.name,
  priceCents: v.price_cents,
  isDefault: v.is_default,
  isActive: v.is_active,
  sortOrder: v.sort_order,
});

const toProduct = (r: ProductRow): Product => ({
  id: r.id,
  storeId: r.store_id,
  categoryId: r.category_id,
  name: r.name,
  description: r.description,
  isActive: r.is_active,
  sortOrder: r.sort_order,
  variants: r.product_variants
    .filter((v) => !v.deleted_at)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map(toVariant),
});

const PRODUCT_COLS =
  "id, store_id, category_id, name, description, is_active, sort_order, product_variants(id, product_id, name, price_cents, is_default, is_active, sort_order, deleted_at)";

export class SupabaseCatalogRepository implements CatalogRepository {
  constructor(private readonly db: SupabaseClient) {}

  async listCategories(storeId: string): Promise<ProductCategory[]> {
    const rows = check(
      await this.db
        .from("product_categories")
        .select("id, store_id, name, sort_order")
        .eq("store_id", storeId)
        .is("deleted_at", null)
        .order("sort_order")
        .order("name"),
    );
    return (rows ?? []).map((r) => ({ id: r.id, storeId: r.store_id, name: r.name, sortOrder: r.sort_order }));
  }

  async createCategory(storeId: string, name: string): Promise<ProductCategory> {
    const r = checkOne(
      await this.db.from("product_categories").insert({ store_id: storeId, name }).select("id, store_id, name, sort_order").single(),
    );
    return { id: r.id, storeId: r.store_id, name: r.name, sortOrder: r.sort_order };
  }

  async listProducts(storeId: string, opts?: { onlyActive?: boolean }): Promise<Product[]> {
    let q = this.db.from("products").select(PRODUCT_COLS).eq("store_id", storeId).is("deleted_at", null);
    if (opts?.onlyActive) q = q.eq("is_active", true);
    const rows = check(await q.order("sort_order").order("name")) as unknown as ProductRow[];
    return rows.map(toProduct).map((p) => (opts?.onlyActive ? { ...p, variants: p.variants.filter((v) => v.isActive) } : p));
  }

  async findProduct(id: string): Promise<Product | null> {
    const row = check(await this.db.from("products").select(PRODUCT_COLS).eq("id", id).is("deleted_at", null).maybeSingle());
    return row ? toProduct(row as unknown as ProductRow) : null;
  }

  async saveProduct(input: SaveProductInput): Promise<Product> {
    const fields = {
      category_id: input.categoryId,
      name: input.name,
      description: input.description,
      is_active: input.isActive,
    };
    let productId = input.id;
    if (productId) {
      check(await this.db.from("products").update(fields).eq("id", productId).select("id").single());
    } else {
      const created = checkOne(await this.db.from("products").insert({ ...fields, store_id: input.storeId }).select("id").single());
      productId = created.id as string;
    }

    const existing = check(
      await this.db.from("product_variants").select("id").eq("product_id", productId).is("deleted_at", null),
    ) as Array<{ id: string }>;
    const keep = new Set(input.variants.map((v) => v.id).filter(Boolean));
    const removed = existing.filter((e) => !keep.has(e.id)).map((e) => e.id);
    if (removed.length) {
      check(
        await this.db
          .from("product_variants")
          .update({ deleted_at: DateTime.now().toISO(), is_default: false })
          .in("id", removed),
      );
    }
    // primeiro tira a marca de padrão, para não haver duas no meio da troca
    check(await this.db.from("product_variants").update({ is_default: false }).eq("product_id", productId));
    for (const [i, v] of input.variants.entries()) {
      const row = { name: v.name, price_cents: v.priceCents, is_default: v.isDefault, is_active: v.isActive, sort_order: i };
      if (v.id) check(await this.db.from("product_variants").update(row).eq("id", v.id));
      else check(await this.db.from("product_variants").insert({ ...row, product_id: productId, store_id: input.storeId }));
    }
    const saved = await this.findProduct(productId);
    if (!saved) throw new Error("Produto não encontrado após salvar");
    return saved;
  }

  async setProductActive(id: string, active: boolean): Promise<void> {
    check(await this.db.from("products").update({ is_active: active }).eq("id", id));
  }

  async softDeleteProduct(id: string): Promise<void> {
    check(await this.db.from("products").update({ deleted_at: DateTime.now().toISO(), is_active: false }).eq("id", id));
  }
}
