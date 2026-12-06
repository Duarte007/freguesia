import { describe, expect, it } from "vitest";
import type { Product } from "../../domain/entities/Catalog";
import { InMemoryCatalog } from "../../test/fakes";
import type { ProductImageStorage } from "../ports/ProductImageStorage";
import { ManageProductImage, PRODUCT_IMAGE_MAX_BYTES, validateProductImage } from "./ProductImage";

const STORE = "store-1";
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0]);

class FakeStorage implements ProductImageStorage {
  files = new Set<string>();
  async upload(path: string) {
    this.files.add(path);
  }
  async remove(path: string) {
    this.files.delete(path);
  }
}

const product = (over: Partial<Product> = {}): Product => ({
  id: "p-1",
  storeId: STORE,
  categoryId: null,
  name: "Marmita",
  description: null,
  imagePath: null,
  imageUrl: null,
  isActive: true,
  sortOrder: 0,
  variants: [],
  ...over,
});

function setup(p: Product | null = product()) {
  const catalog = new InMemoryCatalog();
  if (p) catalog.products.set(p.id, p);
  const storage = new FakeStorage();
  if (p?.imagePath) storage.files.add(p.imagePath);
  let n = 0;
  const uc = new ManageProductImage(catalog, storage, () => `id-${++n}-abcdef`);
  return { catalog, storage, uc };
}

describe("validateProductImage", () => {
  it("accepts JPEG, PNG and WebP whose bytes match the type", () => {
    expect(validateProductImage({ bytes: JPEG, contentType: "image/jpeg" })).toBe("jpg");
    expect(validateProductImage({ bytes: PNG, contentType: "image/png" })).toBe("png");
    expect(validateProductImage({ bytes: WEBP, contentType: "image/webp" })).toBe("webp");
  });

  it("rejects other types, empty and oversized files, and content that does not match the type", () => {
    expect(() => validateProductImage({ bytes: JPEG, contentType: "image/gif" })).toThrow(/JPG, PNG ou WebP/);
    expect(() => validateProductImage({ bytes: new Uint8Array(), contentType: "image/jpeg" })).toThrow(/vazia/);
    const big = new Uint8Array(PRODUCT_IMAGE_MAX_BYTES + 1);
    big.set(JPEG);
    expect(() => validateProductImage({ bytes: big, contentType: "image/jpeg" })).toThrow(/2 MB/);
    expect(() => validateProductImage({ bytes: new TextEncoder().encode("<svg onload=alert(1)>"), contentType: "image/png" })).toThrow(
      /JPG, PNG ou WebP/,
    );
  });
});

describe("ManageProductImage", () => {
  it("uploads to the product's folder and points the product at it", async () => {
    const { catalog, storage, uc } = setup();
    await uc.set(STORE, "p-1", { bytes: WEBP, contentType: "image/webp" });
    const saved = catalog.products.get("p-1")!;
    expect(saved.imagePath).toBe("store-1/p-1/id-1-abcdef.webp");
    expect([...storage.files]).toEqual(["store-1/p-1/id-1-abcdef.webp"]);
  });

  it("replacing a photo removes the old file", async () => {
    const { catalog, storage, uc } = setup(product({ imagePath: "store-1/p-1/old-12345678.jpg" }));
    await uc.set(STORE, "p-1", { bytes: JPEG, contentType: "image/jpeg" });
    expect(catalog.products.get("p-1")!.imagePath).toBe("store-1/p-1/id-1-abcdef.jpg");
    expect([...storage.files]).toEqual(["store-1/p-1/id-1-abcdef.jpg"]);
  });

  it("removes the new file when the product could not be updated, keeping the old one", async () => {
    const { catalog, storage, uc } = setup(product({ imagePath: "store-1/p-1/old-12345678.jpg" }));
    catalog.failImageUpdate = true;
    await expect(uc.set(STORE, "p-1", { bytes: JPEG, contentType: "image/jpeg" })).rejects.toThrow();
    expect([...storage.files]).toEqual(["store-1/p-1/old-12345678.jpg"]);
  });

  it("refuses a product from another store or one that does not exist, before uploading", async () => {
    const { storage, uc } = setup(product({ storeId: "store-2" }));
    await expect(uc.set(STORE, "p-1", { bytes: JPEG, contentType: "image/jpeg" })).rejects.toThrow(/não encontrado/);
    await expect(uc.set(STORE, "missing", { bytes: JPEG, contentType: "image/jpeg" })).rejects.toThrow(/não encontrado/);
    expect(storage.files.size).toBe(0);
  });

  it("removing clears the product and deletes the file", async () => {
    const { catalog, storage, uc } = setup(product({ imagePath: "store-1/p-1/old-12345678.jpg" }));
    await uc.remove(STORE, "p-1");
    expect(catalog.products.get("p-1")!.imagePath).toBeNull();
    expect(storage.files.size).toBe(0);
  });
});
