/** Private file storage for payment receipts. */
export interface ReceiptStorage {
  upload(path: string, bytes: Uint8Array, contentType: string): Promise<void>;
  /** Best effort: removes a file whose payment was not saved. */
  remove(path: string): Promise<void>;
  /** null when the file does not exist. */
  download(path: string): Promise<{ bytes: Uint8Array; mimeType: string } | null>;
  /** Short-lived URL to view a receipt. */
  signedUrl(path: string, expiresInSeconds?: number): Promise<string | null>;
}
