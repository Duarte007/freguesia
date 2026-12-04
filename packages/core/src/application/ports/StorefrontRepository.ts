import type { StorefrontPage, StorefrontStore } from "../../domain/storefront/Storefront";

export interface StorefrontSearch {
  query?: string | null;
  cuisine?: string | null;
  neighborhood?: string | null;
  limit?: number;
}

/** Public storefront. Works for visitors (no session) and signed-in users. */
export interface StorefrontRepository {
  search(params: StorefrontSearch): Promise<StorefrontStore[]>;
  neighborhoods(): Promise<{ name: string; stores: number }[]>;
  /** null when the store does not exist or the user may not see it. */
  findBySlug(slug: string): Promise<StorefrontPage | null>;
  /** Signed-in only. */
  setFavorite(userId: string, storeId: string, favorite: boolean): Promise<void>;
}
