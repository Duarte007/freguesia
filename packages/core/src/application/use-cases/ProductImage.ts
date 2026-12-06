import { DomainError } from "../../shared/result";
import type { CatalogRepository } from "../ports/CatalogRepository";
import type { ProductImageStorage } from "../ports/ProductImageStorage";

export const PRODUCT_IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
/** 2 MB, the bucket limit. The browser shrinks photos before sending, so real files are far smaller. */
export const PRODUCT_IMAGE_MAX_BYTES = 2 * 1024 * 1024;

export interface ProductImageFile {
  bytes: Uint8Array;
  contentType: string;
}

const startsWith = (bytes: Uint8Array, sig: number[], offset = 0) => sig.every((b, i) => bytes[offset + i] === b);

/** The file's first bytes must match the type it claims, so only real images reach the public bucket. */
function looksLike(contentType: string, bytes: Uint8Array): boolean {
  switch (contentType) {
    case "image/jpeg":
      return startsWith(bytes, [0xff, 0xd8, 0xff]);
    case "image/png":
      return startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "image/webp":
      // "RIFF" <size> "WEBP"
      return startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8);
    default:
      return false;
  }
}

/** Checks type, size and content; returns the file extension. */
export function validateProductImage(file: ProductImageFile): string {
  const ext = PRODUCT_IMAGE_TYPES[file.contentType];
  if (!ext) throw new DomainError("product_image.invalid_type", "Envie uma foto em JPG, PNG ou WebP.");
  if (file.bytes.byteLength === 0) throw new DomainError("product_image.empty", "A foto está vazia.");
  if (file.bytes.byteLength > PRODUCT_IMAGE_MAX_BYTES) throw new DomainError("product_image.too_large", "A foto passa de 2 MB.");
  if (!looksLike(file.contentType, file.bytes)) throw new DomainError("product_image.invalid_type", "Envie uma foto em JPG, PNG ou WebP.");
  return ext;
}

/**
 * Adds, replaces or removes a product photo. The caller must already have checked that the user may
 * write to the store (uploads use the service role); the product must belong to that store, and the
 * row update still goes through RLS. The old file is removed only after the row points at the new one,
 * and a new file whose row update failed is removed, so no orphan stays behind.
 */
export class ManageProductImage {
  constructor(
    private readonly catalog: CatalogRepository,
    private readonly storage: ProductImageStorage,
    private readonly newId: () => string,
  ) {}

  async set(storeId: string, productId: string, file: ProductImageFile): Promise<void> {
    const ext = validateProductImage(file);
    const product = await this.findProduct(storeId, productId);
    const path = `${storeId}/${productId}/${this.newId()}.${ext}`;
    await this.storage.upload(path, file.bytes, file.contentType);
    try {
      await this.catalog.setProductImage(productId, path);
    } catch (e) {
      await this.storage.remove(path);
      throw e;
    }
    if (product.imagePath) await this.storage.remove(product.imagePath);
  }

  async remove(storeId: string, productId: string): Promise<void> {
    const product = await this.findProduct(storeId, productId);
    if (!product.imagePath) return;
    await this.catalog.setProductImage(productId, null);
    await this.storage.remove(product.imagePath);
  }

  private async findProduct(storeId: string, productId: string) {
    const product = await this.catalog.findProduct(productId);
    if (!product || product.storeId !== storeId) throw new DomainError("product.not_found", "Produto não encontrado.");
    return product;
  }
}
