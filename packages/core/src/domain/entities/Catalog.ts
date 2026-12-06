export interface ProductCategory {
  id: string;
  storeId: string;
  name: string;
  sortOrder: number;
}

export interface ProductVariant {
  id: string;
  productId: string;
  name: string;
  priceCents: number;
  isDefault: boolean;
  isActive: boolean;
  sortOrder: number;
}

export interface Product {
  id: string;
  storeId: string;
  categoryId: string | null;
  name: string;
  description: string | null;
  /** Storage path of the product photo ("store/product/<random>.<ext>"), null without a photo. */
  imagePath: string | null;
  /** Public URL of the photo, null without a photo. */
  imageUrl: string | null;
  isActive: boolean;
  sortOrder: number;
  variants: ProductVariant[];
}
