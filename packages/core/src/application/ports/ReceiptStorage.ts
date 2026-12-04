/** Private file storage for payment receipts. */
export interface ReceiptStorage {
  upload(path: string, bytes: Uint8Array, contentType: string): Promise<void>;
  /** Short-lived URL to view a receipt. */
  signedUrl(path: string, expiresInSeconds?: number): Promise<string | null>;
}
