import type { Product, ProductCategory } from "../../domain/entities/Catalog";

export interface VariantInput {
  id?: string;
  name: string;
  priceCents: number;
  isDefault: boolean;
  isActive: boolean;
}

export interface SaveProductInput {
  id?: string;
  storeId: string;
  categoryId: string | null;
  name: string;
  description: string | null;
  isActive: boolean;
  variants: VariantInput[];
}

export interface CatalogRepository {
  listCategories(storeId: string): Promise<ProductCategory[]>;
  createCategory(storeId: string, name: string): Promise<ProductCategory>;
  listProducts(storeId: string, opts?: { onlyActive?: boolean }): Promise<Product[]>;
  findProduct(id: string): Promise<Product | null>;
  /** Creates or updates the product and syncs its variants (missing ones are soft-deleted). */
  saveProduct(input: SaveProductInput): Promise<Product>;
  setProductActive(id: string, active: boolean): Promise<void>;
  softDeleteProduct(id: string): Promise<void>;
}
