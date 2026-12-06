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
  /** When set, a new category with this name is created and used (in the same transaction). */
  newCategory?: string | null;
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
  /** Atomically creates or updates the product and syncs its variants (missing ones are soft-deleted). */
  saveProduct(input: SaveProductInput): Promise<Product>;
  setProductActive(id: string, active: boolean): Promise<void>;
  /** Points the product at a photo already uploaded to storage (null removes it). */
  setProductImage(id: string, imagePath: string | null): Promise<void>;
  softDeleteProduct(id: string): Promise<void>;
}
