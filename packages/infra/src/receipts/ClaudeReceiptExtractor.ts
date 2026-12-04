import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { ExtractedReceipt, ReceiptExtractor, StoredReceiptFile } from "@freguesia/core";
import { z } from "zod";

const ReceiptSchema = z.object({
  is_payment_receipt: z.boolean().describe("true only if the file is a bank transfer / Pix receipt"),
  amount: z.string().nullable().describe('Amount paid exactly as printed, e.g. "1.234,56". null if not visible'),
  paid_on: z.string().nullable().describe("Payment date as YYYY-MM-DD. null if not visible"),
  receiver_name: z.string().nullable().describe("Name of who received the money (destination / recebedor / favorecido)"),
  receiver_key: z.string().nullable().describe("Pix key of the receiver as printed (phone, e-mail, CPF/CNPJ or random key)"),
  payer_name: z.string().nullable().describe("Name of who paid (origem / pagador)"),
  txid: z.string().nullable().describe("Pix end-to-end id (ID da transação), usually 32 characters starting with E"),
  confidence: z.number().describe("0 to 1: how sure you are that every field above was read correctly"),
});

const PROMPT = `This file was uploaded by a customer as proof of a Pix payment to a small Brazilian store.
Read it and fill in the fields. Copy values exactly as printed; use null for anything you cannot read with certainty.
Do not guess or infer missing values. If the file is not a payment receipt, set is_payment_receipt to false.`;

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

function toCents(amount: string | null): number | null {
  if (!amount) return null;
  const m = amount.replace(/R\$|\s/g, "").match(/^(\d{1,3}(?:\.\d{3})*|\d+),(\d{2})$/);
  return m ? Number(m[1]!.replace(/\./g, "")) * 100 + Number(m[2]) : null;
}

/** Reads receipt images (and scanned PDFs) with Claude's vision. */
export class ClaudeReceiptExtractor implements ReceiptExtractor {
  private readonly client: Anthropic;

  constructor(
    apiKey: string,
    private readonly model = "claude-opus-5-5",
  ) {
    this.client = new Anthropic({ apiKey, timeout: 30_000, maxRetries: 1 });
  }

  async extract(file: StoredReceiptFile): Promise<ExtractedReceipt | null> {
    const data = Buffer.from(file.bytes).toString("base64");
    let source: Anthropic.ContentBlockParam;
    if (file.mimeType === "application/pdf") {
      source = { type: "document", source: { type: "base64", media_type: "application/pdf", data } };
    } else if (IMAGE_TYPES.has(file.mimeType)) {
      source = {
        type: "image",
        source: { type: "base64", media_type: file.mimeType as "image/jpeg" | "image/png" | "image/webp" | "image/gif", data },
      };
    } else {
      return null;
    }

    const response = await this.client.messages.parse({
      model: this.model,
      max_tokens: 4000,
      output_config: { effort: "low", format: zodOutputFormat(ReceiptSchema) },
      messages: [{ role: "user", content: [source, { type: "text", text: PROMPT }] }],
    });
    // A refusal or a cut-off answer means "could not read": the owner reviews the receipt.
    if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens") return null;
    const r = response.parsed_output;
    if (!r || !r.is_payment_receipt) return null;
    const paidOn = r.paid_on && /^\d{4}-\d{2}-\d{2}$/.test(r.paid_on) ? r.paid_on : null;
    return {
      amountCents: toCents(r.amount),
      paidOn,
      receiverName: r.receiver_name,
      receiverKey: r.receiver_key,
      payerName: r.payer_name,
      txid: r.txid && /^E[0-9A-Za-z]{31}$/.test(r.txid) ? r.txid : null,
      confidence: Math.max(0, Math.min(1, r.confidence)),
      method: "llm",
    };
  }
}
