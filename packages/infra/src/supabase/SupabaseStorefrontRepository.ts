import {
  parseOpeningHours,
  type StorefrontPage,
  type StorefrontRepository,
  type StorefrontSearch,
  type StorefrontStore,
} from "@freguesia/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { check } from "./errors";
import { productImageUrl } from "./SupabaseProductImageStorage";

interface SearchRow {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  brand_color: string | null;
  cuisine_tags: string[] | null;
  city: string | null;
  neighborhood: string | null;
  opening_hours: unknown;
  accepts_customer_orders: boolean;
  default_delivery_fee_cents: number;
  min_price_cents: number | null;
  is_favorite: boolean;
}

interface PageJson extends Omit<SearchRow, "min_price_cents"> {
  phone: string | null;
  is_customer: boolean;
  is_member: boolean;
  categories: { id: string; name: string }[];
  products: {
    id: string;
    category_id: string | null;
    name: string;
    description: string | null;
    image_path: string | null;
    variants: { id: string; name: string; price_cents: number; is_default: boolean }[] | null;
  }[];
}

const toStore = (r: Omit<SearchRow, "min_price_cents">) => ({
  id: r.id,
  slug: r.slug,
  name: r.name,
  description: r.description,
  brandColor: r.brand_color,
  cuisineTags: r.cuisine_tags ?? [],
  city: r.city,
  neighborhood: r.neighborhood,
  openingHours: parseOpeningHours(r.opening_hours),
  acceptsCustomerOrders: r.accepts_customer_orders,
  defaultDeliveryFeeCents: r.default_delivery_fee_cents,
  isFavorite: r.is_favorite,
});

/** Storefront through security definer functions: safe columns only, also for visitors (anon). */
export class SupabaseStorefrontRepository implements StorefrontRepository {
  constructor(private readonly db: SupabaseClient) {}

  async search(params: StorefrontSearch): Promise<StorefrontStore[]> {
    const rows = check(
      await this.db.rpc("search_stores", {
        p_query: params.query?.trim() || null,
        p_cuisine: params.cuisine || null,
        p_neighborhood: params.neighborhood || null,
        p_limit: params.limit ?? 50,
      }),
    ) as SearchRow[];
    return rows.map((r) => ({ ...toStore(r), minPriceCents: r.min_price_cents }));
  }

  async neighborhoods(): Promise<{ name: string; stores: number }[]> {
    const rows = check(await this.db.rpc("storefront_neighborhoods")) as { neighborhood: string; stores: number }[];
    return rows.map((r) => ({ name: r.neighborhood, stores: r.stores }));
  }

  async findBySlug(slug: string): Promise<StorefrontPage | null> {
    const page = check(await this.db.rpc("storefront", { p_slug: slug })) as PageJson | null;
    if (!page) return null;
    return {
      ...toStore(page),
      phone: page.phone,
      isCustomer: page.is_customer,
      isMember: page.is_member,
      categories: page.categories,
      products: page.products.map((p) => ({
        id: p.id,
        categoryId: p.category_id,
        name: p.name,
        description: p.description,
        imageUrl: productImageUrl(this.db, p.image_path ?? null),
        variants: (p.variants ?? []).map((v) => ({ id: v.id, name: v.name, priceCents: v.price_cents, isDefault: v.is_default })),
      })),
    };
  }

  async setFavorite(userId: string, storeId: string, favorite: boolean): Promise<void> {
    if (favorite) {
      check(await this.db.from("store_favorites").upsert({ user_id: userId, store_id: storeId }, { ignoreDuplicates: true }));
    } else {
      check(await this.db.from("store_favorites").delete().eq("user_id", userId).eq("store_id", storeId));
    }
  }
}
