/** Longest side of a stored product photo, in pixels: sharp on a phone, around 100–250 KB. */
export const PRODUCT_PHOTO_MAX_SIDE = 1200;

const encode = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

/**
 * Shrinks a photo picked on the phone (often 3–10 MB) before it is sent: keeps the aspect ratio,
 * applies the camera rotation and saves as WebP, or JPEG where the browser cannot write WebP.
 * Throws when the browser cannot read the file (for example HEIC on some Android phones).
 */
export async function resizeImage(file: Blob, maxSide = PRODUCT_PHOTO_MAX_SIDE): Promise<Blob> {
  // older browsers reject the "from-image" option; they already apply the camera rotation by default
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => createImageBitmap(file));
  try {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const g = canvas.getContext("2d");
    if (!g) throw new Error("canvas unavailable");
    // transparent PNGs get a white background instead of black in JPEG
    g.fillStyle = "#fff";
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const webp = await encode(canvas, "image/webp", 0.82);
    if (webp && webp.type === "image/webp") return webp;
    const jpeg = await encode(canvas, "image/jpeg", 0.85);
    if (!jpeg) throw new Error("encode failed");
    return jpeg;
  } finally {
    bitmap.close();
  }
}
