import type { CatalogRepository, Product, ProductCategory, ProductVariant, SaveProductInput } from "@freguesia/core";
import { DateTime, DomainError } from "@freguesia/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { check, checkOne } from "./errors";
import { productImageUrl } from "./SupabaseProductImageStorage";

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
  image_path: string | null;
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

const toProduct = (db: SupabaseClient, r: ProductRow): Product => ({
  id: r.id,
  storeId: r.store_id,
  categoryId: r.category_id,
  name: r.name,
  description: r.description,
  imagePath: r.image_path,
  imageUrl: productImageUrl(db, r.image_path),
  isActive: r.is_active,
  sortOrder: r.sort_order,
  variants: r.product_variants
    .filter((v) => !v.deleted_at)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map(toVariant),
});

const PRODUCT_COLS =
  "id, store_id, category_id, name, description, image_path, is_active, sort_order, product_variants(id, product_id, name, price_cents, is_default, is_active, sort_order, deleted_at)";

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
    return rows.map((r) => toProduct(this.db, r)).map((p) => (opts?.onlyActive ? { ...p, variants: p.variants.filter((v) => v.isActive) } : p));
  }

  async findProduct(id: string): Promise<Product | null> {
    const row = check(await this.db.from("products").select(PRODUCT_COLS).eq("id", id).is("deleted_at", null).maybeSingle());
    return row ? toProduct(this.db, row as unknown as ProductRow) : null;
  }

  async saveProduct(input: SaveProductInput): Promise<Product> {
    // One RPC = one transaction: a failure leaves the product and its variants untouched.
    const productId = checkOne(
      await this.db.rpc("save_product", {
        p_store_id: input.storeId,
        p_product_id: input.id ?? null,
        p_category_id: input.categoryId,
        p_new_category: input.newCategory ?? null,
        p_name: input.name,
        p_description: input.description,
        p_is_active: input.isActive,
        p_variants: input.variants.map((v) => ({
          id: v.id ?? null,
          name: v.name,
          price_cents: v.priceCents,
          is_default: v.isDefault,
          is_active: v.isActive,
        })),
      }),
    ) as string;
    const saved = await this.findProduct(productId);
    if (!saved) throw new Error("Product not found after save");
    return saved;
  }

  async setProductActive(id: string, active: boolean): Promise<void> {
    check(await this.db.from("products").update({ is_active: active }).eq("id", id));
  }

  async setProductImage(id: string, imagePath: string | null): Promise<void> {
    const rows = check(await this.db.from("products").update({ image_path: imagePath }).eq("id", id).select("id"));
    // RLS hides rows the user may not change: zero rows means the update did not happen
    if (!rows?.length) throw new DomainError("product.not_found", "Produto não encontrado.");
  }

  async softDeleteProduct(id: string): Promise<void> {
    check(await this.db.from("products").update({ deleted_at: DateTime.now().toISO(), is_active: false }).eq("id", id));
  }
}
