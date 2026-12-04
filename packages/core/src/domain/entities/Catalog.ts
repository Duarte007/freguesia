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
  isActive: boolean;
  sortOrder: number;
  variants: ProductVariant[];
}
