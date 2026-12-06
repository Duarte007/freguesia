import type { ReceiptFile } from "@freguesia/core";

/** Reads an optional file (an <input type="file"> or a Blob) from FormData; an empty input sends a 0-byte file. */
export async function fileFromForm(form: FormData, name = "receipt"): Promise<ReceiptFile | null> {
  const f = form.get(name);
  if (!f || typeof f === "string" || f.size === 0) return null;
  return { bytes: new Uint8Array(await f.arrayBuffer()), contentType: f.type };
}
