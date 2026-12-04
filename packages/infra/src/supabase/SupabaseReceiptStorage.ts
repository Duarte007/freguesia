import type { ReceiptStorage } from "@freguesia/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DomainError } from "@freguesia/core";

/** Receipts in the private "receipts" bucket. Uses the service client: access is checked by the use case and the RPCs. */
export class SupabaseReceiptStorage implements ReceiptStorage {
  constructor(
    private readonly service: SupabaseClient,
    private readonly bucket = "receipts",
  ) {}

  async upload(path: string, bytes: Uint8Array, contentType: string): Promise<void> {
    const { error } = await this.service.storage.from(this.bucket).upload(path, bytes, { contentType, upsert: false });
    if (error) throw new DomainError("storage_error", "Não foi possível enviar o comprovante. Tente de novo.");
  }

  async remove(path: string): Promise<void> {
    await this.service.storage.from(this.bucket).remove([path]);
  }

  async download(path: string): Promise<{ bytes: Uint8Array; mimeType: string } | null> {
    const { data, error } = await this.service.storage.from(this.bucket).download(path);
    if (error || !data) return null;
    return { bytes: new Uint8Array(await data.arrayBuffer()), mimeType: data.type || mimeFromPath(path) };
  }

  async signedUrl(path: string, expiresInSeconds = 600): Promise<string | null> {
    const { data, error } = await this.service.storage.from(this.bucket).createSignedUrl(path, expiresInSeconds);
    return error ? null : data.signedUrl;
  }
}

function mimeFromPath(path: string): string {
  const ext = path.split(".").pop()?.toLowerCase();
  return ext === "pdf" ? "application/pdf" : ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
}
