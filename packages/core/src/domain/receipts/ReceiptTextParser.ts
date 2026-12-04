import type { ExtractedReceipt } from "./ReceiptValidation";
import { normalizeText } from "./ReceiptValidation";

/**
 * Reads a Pix receipt from its text (PDF receipts from Brazilian banks carry real text). Heuristic and
 * deterministic: no AI. Fields it cannot find stay null and lower the confidence.
 */

const MONTHS: Record<string, string> = {
  jan: "01", fev: "02", mar: "03", abr: "04", mai: "05", jun: "06",
  jul: "07", ago: "08", set: "09", out: "10", nov: "11", dez: "12",
};

const AMOUNT_RE = /R\$\s*(\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2})/g;
// E2E id: "E" + participant ISPB (8 digits) + yyyyMMddHHmm + 11 alphanumerics = 32 characters
const TXID_RE = /\b(E\d{20}[A-Za-z0-9]{11})\b/;
const NUMERIC_DATE_RE = /\b(\d{2})\/(\d{2})\/(\d{4}|\d{2})\b/g;
const WORD_DATE_RE = /\b(\d{1,2})\s*(?:de\s+)?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-zç]*\.?\s*(?:de\s+)?(\d{4})\b/gi;
const ISO_DATE_RE = /\b(\d{4})-(\d{2})-(\d{2})\b/g;

const RECEIVER_HEADINGS = ["destino", "destinatario", "recebedor", "favorecido", "quem recebeu", "para", "dados do recebedor", "beneficiario"];
const PAYER_HEADINGS = ["origem", "pagador", "quem pagou", "de", "dados do pagador", "remetente"];
const AMOUNT_LABELS = ["valor", "total", "quantia"];
const DATE_LABELS = ["data", "realizado", "efetuado", "pago em", "transferencia", "horario", "quando"];

const cents = (s: string) => Number(s.replace(/\./g, "").replace(",", ""));

function validDate(y: string, m: string, d: string): string | null {
  const year = y.length === 2 ? `20${y}` : y;
  const mm = Number(m);
  const dd = Number(d);
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;
  return `${year}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
}

function datesIn(line: string): string[] {
  const out: string[] = [];
  for (const m of line.matchAll(NUMERIC_DATE_RE)) {
    const d = validDate(m[3]!, m[2]!, m[1]!);
    if (d) out.push(d);
  }
  for (const m of line.matchAll(WORD_DATE_RE)) {
    const d = validDate(m[3]!, MONTHS[m[2]!.slice(0, 3).toLowerCase()]!, m[1]!);
    if (d) out.push(d);
  }
  for (const m of line.matchAll(ISO_DATE_RE)) {
    const d = validDate(m[1]!, m[2]!, m[3]!);
    if (d) out.push(d);
  }
  return out;
}

const hasLabel = (line: string, labels: string[]) => {
  const n = normalizeText(line);
  return labels.some((l) => n === l || n.startsWith(`${l} `) || n.includes(` ${l} `) || n.endsWith(` ${l}`));
};

/** Value after "Label:" on the same line, or the next non-empty line when the label stands alone. */
function valueAfter(lines: string[], i: number): string | null {
  const same = lines[i]!.split(/[:\-–]\s+|:\s*/).slice(1).join(" ").trim();
  if (same) return same;
  const next = lines[i + 1]?.trim();
  return next || null;
}

/** Inside a section (receiver or payer), find its name and key. */
/** "Destino", "Dados do recebedor", "Para:" or "Para: Ana Souza" (text before a colon). */
function isHeading(line: string, headings: string[]): boolean {
  const n = normalizeText(line);
  const beforeColon = line.includes(":") ? normalizeText(line.split(":")[0]!) : null;
  return headings.some((h) => n === h || n === `${h} pix` || beforeColon === h);
}

function section(lines: string[], headings: string[], stopAt: string[]): { name: string | null; key: string | null } {
  const start = lines.findIndex((l) => isHeading(l, headings));
  if (start < 0) return { name: null, key: null };
  let name: string | null = null;
  let key: string | null = null;
  // a heading like "Para: Ana Souza" carries the name itself
  const inline = lines[start]!.split(":").slice(1).join(":").trim();
  if (inline && /[a-zA-Z]{2,}/.test(inline)) name = inline;
  for (let i = start + 1; i < Math.min(lines.length, start + 9); i++) {
    const line = lines[i]!;
    const n = normalizeText(line);
    if (isHeading(line, stopAt)) break;
    if (!name && /^nome\b/.test(n)) name = valueAfter(lines, i);
    else if (!key && /^chave\b/.test(n)) key = valueAfter(lines, i);
    else if (!name && /^[A-Za-zÀ-ÿ'.]+(?:\s+[A-Za-zÀ-ÿ'.]+)+$/.test(line.trim()) && !/^(cpf|cnpj|banco|instituicao|agencia|conta|tipo)/.test(n))
      name = line.trim();
  }
  return { name, key };
}

export function parseReceiptText(text: string): ExtractedReceipt | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  if (lines.length === 0) return null;

  // Amount: prefer a line labelled "Valor"; otherwise the first R$ amount on the receipt.
  let amountCents: number | null = null;
  for (let i = 0; i < lines.length && amountCents === null; i++) {
    if (!hasLabel(lines[i]!, AMOUNT_LABELS)) continue;
    const here = [...lines[i]!.matchAll(AMOUNT_RE)][0] ?? [...(lines[i + 1] ?? "").matchAll(AMOUNT_RE)][0];
    if (here) amountCents = cents(here[1]!);
  }
  if (amountCents === null) {
    const first = [...text.matchAll(AMOUNT_RE)][0];
    if (first) amountCents = cents(first[1]!);
  }

  // Date: prefer a labelled line; otherwise the first date found.
  let paidOn: string | null = null;
  for (let i = 0; i < lines.length && !paidOn; i++) {
    if (hasLabel(lines[i]!, DATE_LABELS)) paidOn = datesIn(lines[i]!)[0] ?? datesIn(lines[i + 1] ?? "")[0] ?? null;
  }
  paidOn ??= lines.flatMap(datesIn)[0] ?? null;

  const txid = text.match(TXID_RE)?.[1] ?? null;
  const receiver = section(lines, RECEIVER_HEADINGS, PAYER_HEADINGS);
  const payer = section(lines, PAYER_HEADINGS, RECEIVER_HEADINGS);

  const found = [amountCents !== null, paidOn !== null, Boolean(receiver.name || receiver.key), txid !== null];
  const weights = [0.4, 0.3, 0.2, 0.1];
  const confidence = Math.round(found.reduce((a, f, i) => a + (f ? weights[i]! : 0), 0) * 100) / 100;
  if (confidence === 0) return null;

  return {
    amountCents,
    paidOn,
    receiverName: receiver.name,
    receiverKey: receiver.key,
    payerName: payer.name,
    txid,
    confidence,
    method: "pdf_text",
  };
}
