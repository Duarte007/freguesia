/** Public file storage for product photos. */
export interface ProductImageStorage {
  upload(path: string, bytes: Uint8Array, contentType: string): Promise<void>;
  /** Best effort: never throws. */
  remove(path: string): Promise<void>;
}
