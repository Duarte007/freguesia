import { parseReceiptText, type ExtractedReceipt, type ReceiptExtractor, type StoredReceiptFile } from "@freguesia/core";
import { extractTextItems } from "unpdf";

/** Text of a PDF, one line per text line (items joined until an end-of-line marker). */
export async function pdfText(bytes: Uint8Array): Promise<string> {
  // pdf.js may detach the buffer it receives: give it a copy
  const { items } = await extractTextItems(new Uint8Array(bytes));
  const lines: string[] = [];
  for (const page of items) {
    let line = "";
    for (const item of page) {
      line += item.str;
      if (item.hasEOL) {
        lines.push(line);
        line = "";
      } else if (item.str && !item.str.endsWith(" ")) line += " ";
    }
    if (line.trim()) lines.push(line);
  }
  return lines.map((l) => l.trim()).filter(Boolean).join("\n");
}

/** Reads PDF receipts that carry real text (most bank apps), without AI. Images return null. */
export class PdfTextReceiptExtractor implements ReceiptExtractor {
  async extract(file: StoredReceiptFile): Promise<ExtractedReceipt | null> {
    if (file.mimeType !== "application/pdf") return null;
    const text = await pdfText(file.bytes);
    return parseReceiptText(text);
  }
}
