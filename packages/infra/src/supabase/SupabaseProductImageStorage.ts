import type { ProductImageStorage } from "@freguesia/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DomainError } from "@freguesia/core";

export const PRODUCT_IMAGES_BUCKET = "product-images";

/** Public URL of a product photo (built locally, no request). */
export function productImageUrl(db: SupabaseClient, path: string | null): string | null {
  return path ? db.storage.from(PRODUCT_IMAGES_BUCKET).getPublicUrl(path).data.publicUrl : null;
}

/** Product photos in the public bucket. Uses the service client: the use case checks the user manages the product. */
export class SupabaseProductImageStorage implements ProductImageStorage {
  constructor(private readonly service: SupabaseClient) {}

  async upload(path: string, bytes: Uint8Array, contentType: string): Promise<void> {
    const { error } = await this.service.storage
      .from(PRODUCT_IMAGES_BUCKET)
      // every upload has a new random name, so browsers and the CDN may keep it for a year
      .upload(path, bytes, { contentType, upsert: false, cacheControl: "31536000" });
    if (error) throw new DomainError("storage_error", "Não foi possível enviar a foto. Tente de novo.");
  }

  async remove(path: string): Promise<void> {
    await this.service.storage
      .from(PRODUCT_IMAGES_BUCKET)
      .remove([path])
      .catch(() => {});
  }
}
