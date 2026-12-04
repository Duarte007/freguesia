import { Money } from "../value-objects/Money";
import { DateTime } from "../../shared/date";

/** What an extractor read from a receipt. Every field is optional: receipts vary a lot. */
export interface ExtractedReceipt {
  amountCents: number | null;
  /** Payment date `YYYY-MM-DD` (São Paulo). */
  paidOn: string | null;
  receiverName: string | null;
  receiverKey: string | null;
  payerName: string | null;
  /** Pix end-to-end id (E2E), when the receipt shows it. */
  txid: string | null;
  /** 0..1: how sure the extractor is that it read the receipt correctly. */
  confidence: number;
  method: "pdf_text" | "llm";
}

/** Everything the rules look at. Built by the ValidateReceipt use case. */
export interface ReceiptValidationInput {
  extracted: ExtractedReceipt | null;
  reportedAmountCents: number;
  reportedPaidOn: string;
  /** Open balance this payment may cover (balance before the payment). */
  balanceCents: number;
  invoiceIssuedOn: string;
  /** Today `YYYY-MM-DD`, São Paulo. */
  today: string;
  store: { pixReceiverName: string | null; pixKey: string | null };
  /** Other payments of the store whose receipt has the same file hash or the same Pix id. */
  reuse: { sameFile: number; sameTxid: number };
}

export type RuleOutcome = "pass" | "fail" | "skip";
export type RuleSeverity = "block" | "review";

export interface RuleResult {
  id: string;
  label: string;
  outcome: RuleOutcome;
  /** What happens when it fails: block (suggest rejection) or review (owner looks closer). */
  severity: RuleSeverity;
  /** Short explanation for the owner (Portuguese). */
  detail: string;
}

export type Verdict = "approve" | "review" | "reject";

export interface ReceiptValidationResult {
  rules: RuleResult[];
  /** 0..1. Zero when a blocking rule fails. */
  score: number;
  verdict: Verdict;
}

/** One validation rule. Add a class and register it in DEFAULT_RULES to add a check. */
export interface ValidationRule {
  readonly id: string;
  readonly label: string;
  readonly severity: RuleSeverity;
  check(input: ReceiptValidationInput): Pick<RuleResult, "outcome" | "detail">;
}

const brl = (cents: number) => Money.fromCents(cents).format();
const br = (date: string) => DateTime.parse(date).format("DD/MM/YYYY");
const days = (a: string, b: string) => DateTime.parse(a).diffInDays(DateTime.parse(b));
const skip = (detail: string) => ({ outcome: "skip" as const, detail });
const pass = (detail: string) => ({ outcome: "pass" as const, detail });
const fail = (detail: string) => ({ outcome: "fail" as const, detail });

/** Lowercase, no accents, only letters, digits and spaces. */
export function normalizeText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9@.]+/g, " ")
    .trim();
}

const digits = (s: string) => s.replace(/\D/g, "");

export class AmountRule implements ValidationRule {
  readonly id = "amount";
  readonly label = "Valor";
  readonly severity = "block" as const;
  check({ extracted, reportedAmountCents, balanceCents }: ReceiptValidationInput) {
    if (reportedAmountCents > balanceCents)
      return fail(`Informado ${brl(reportedAmountCents)}, mas o saldo da fatura é ${brl(balanceCents)}.`);
    if (extracted?.amountCents == null) return skip("Não deu para ler o valor no comprovante.");
    if (extracted.amountCents !== reportedAmountCents)
      return fail(`O comprovante mostra ${brl(extracted.amountCents)}; foi informado ${brl(reportedAmountCents)}.`);
    return pass(`${brl(extracted.amountCents)}, igual ao informado.`);
  }
}

export class DateNotBeforeInvoiceRule implements ValidationRule {
  readonly id = "date_not_before";
  readonly label = "Data depois da fatura";
  readonly severity = "review" as const;
  /** People sometimes pay a few days before the owner closes the month. */
  constructor(private readonly toleranceDays = 3) {}
  check({ extracted, invoiceIssuedOn }: ReceiptValidationInput) {
    if (!extracted?.paidOn) return skip("Não deu para ler a data no comprovante.");
    if (days(extracted.paidOn, invoiceIssuedOn) < -this.toleranceDays)
      return fail(`Pago em ${br(extracted.paidOn)}, antes da fatura (emitida em ${br(invoiceIssuedOn)}).`);
    return pass(`Pago em ${br(extracted.paidOn)}.`);
  }
}

export class DateNotFutureRule implements ValidationRule {
  readonly id = "date_not_future";
  readonly label = "Data não é no futuro";
  readonly severity = "block" as const;
  check({ extracted, today }: ReceiptValidationInput) {
    if (!extracted?.paidOn) return skip("Não deu para ler a data no comprovante.");
    if (days(extracted.paidOn, today) > 0) return fail(`O comprovante tem data futura (${br(extracted.paidOn)}).`);
    return pass("A data não é no futuro.");
  }
}

export class DateMatchesRule implements ValidationRule {
  readonly id = "date_matches";
  readonly label = "Data igual à informada";
  readonly severity = "review" as const;
  /** One day either way, for payments made around midnight. */
  constructor(private readonly toleranceDays = 1) {}
  check({ extracted, reportedPaidOn }: ReceiptValidationInput) {
    if (!extracted?.paidOn) return skip("Não deu para ler a data no comprovante.");
    if (Math.abs(days(extracted.paidOn, reportedPaidOn)) > this.toleranceDays)
      return fail(`O comprovante é de ${br(extracted.paidOn)}; foi informado ${br(reportedPaidOn)}.`);
    return pass("Bate com a data informada.");
  }
}

export class ReceiverRule implements ValidationRule {
  readonly id = "receiver";
  readonly label = "Recebedor é a loja";
  readonly severity = "review" as const;
  check({ extracted, store }: ReceiptValidationInput) {
    if (!store.pixReceiverName && !store.pixKey) return skip("A loja ainda não cadastrou o Pix.");
    if (!extracted?.receiverName && !extracted?.receiverKey) return skip("Não deu para ler quem recebeu.");
    if (store.pixKey && extracted.receiverKey && keysMatch(store.pixKey, extracted.receiverKey))
      return pass("A chave Pix é a da loja.");
    if (store.pixReceiverName && extracted.receiverName && namesMatch(store.pixReceiverName, extracted.receiverName))
      return pass(`Recebido por ${extracted.receiverName}.`);
    return fail(`Recebido por ${extracted.receiverName ?? extracted.receiverKey}, que não parece ser a loja.`);
  }
}

/** Keys match ignoring formatting; masked keys (***.456.789-**) match when the visible digits do. */
function keysMatch(storeKey: string, extractedKey: string): boolean {
  const a = normalizeText(storeKey).replace(/\s/g, "");
  const b = normalizeText(extractedKey).replace(/\s/g, "");
  if (a === b) return true;
  const da = digits(storeKey);
  const db = digits(extractedKey);
  if (da.length >= 8 && db.length >= 8) {
    // phone keys: +55 prefix optional
    const strip = (d: string) => (d.length >= 12 && d.startsWith("55") ? d.slice(2) : d);
    if (strip(da) === strip(db)) return true;
  }
  if (extractedKey.includes("*") && db.length >= 4) return da.includes(db);
  return false;
}

/** Partial, accent-insensitive: every word of the shorter name appears in the longer one (banks abbreviate). */
function namesMatch(a: string, b: string): boolean {
  const wa = normalizeText(a).split(" ").filter((w) => w.length > 1);
  const wb = normalizeText(b).split(" ").filter((w) => w.length > 1);
  if (wa.length === 0 || wb.length === 0) return false;
  const [short, long] = wa.length <= wb.length ? [wa, wb] : [wb, wa];
  return short.every((w) => long.some((l) => l === w || (w.length >= 3 && l.startsWith(w)) || (l.length >= 3 && w.startsWith(l))));
}

export class NotReusedRule implements ValidationRule {
  readonly id = "not_reused";
  readonly label = "Comprovante não repetido";
  readonly severity = "block" as const;
  check({ reuse }: ReceiptValidationInput) {
    if (reuse.sameFile > 0) return fail("Este mesmo arquivo já foi enviado em outro pagamento desta loja.");
    if (reuse.sameTxid > 0) return fail("Este Pix (mesmo código de transação) já foi usado em outro pagamento.");
    return pass("Primeira vez que este comprovante aparece.");
  }
}

export class LegibilityRule implements ValidationRule {
  readonly id = "legibility";
  readonly label = "Comprovante legível";
  readonly severity = "review" as const;
  constructor(private readonly minConfidence = 0.6) {}
  check({ extracted }: ReceiptValidationInput) {
    if (!extracted) return fail("Não foi possível ler o comprovante automaticamente.");
    if (extracted.confidence < this.minConfidence) return fail("Leitura incerta: confira o comprovante com atenção.");
    return pass(extracted.method === "pdf_text" ? "Lido direto do PDF." : "Lido pela análise da imagem.");
  }
}

export interface ValidationConfig {
  /** Weight of each rule in the score (rule id → weight). Rules without a weight count 0. */
  weights: Record<string, number>;
  /** Minimum score, with every rule passing, to suggest approval. */
  approveAt: number;
}

export const DEFAULT_VALIDATION_CONFIG: ValidationConfig = {
  weights: {
    amount: 0.3,
    date_not_before: 0.1,
    date_not_future: 0.1,
    date_matches: 0.15,
    receiver: 0.2,
    not_reused: 0.1,
    legibility: 0.05,
  },
  approveAt: 0.9,
};

export const DEFAULT_RULES: ValidationRule[] = [
  new AmountRule(),
  new DateNotBeforeInvoiceRule(),
  new DateNotFutureRule(),
  new DateMatchesRule(),
  new ReceiverRule(),
  new NotReusedRule(),
  new LegibilityRule(),
];

/**
 * Runs the rules and scores the receipt. A failing blocking rule zeroes the score and suggests rejection;
 * otherwise the score is the weight of the passing rules over the total weight. Approval is suggested only
 * when every rule passed (none failed or skipped) and the score reaches `approveAt`.
 */
export function validateReceipt(
  input: ReceiptValidationInput,
  rules: ValidationRule[] = DEFAULT_RULES,
  config: ValidationConfig = DEFAULT_VALIDATION_CONFIG,
): ReceiptValidationResult {
  const results: RuleResult[] = rules.map((r) => ({ id: r.id, label: r.label, severity: r.severity, ...r.check(input) }));
  const blocked = results.some((r) => r.outcome === "fail" && r.severity === "block");
  const total = results.reduce((a, r) => a + (config.weights[r.id] ?? 0), 0);
  const passed = results.filter((r) => r.outcome === "pass").reduce((a, r) => a + (config.weights[r.id] ?? 0), 0);
  const score = blocked || total === 0 ? 0 : Math.round((passed / total) * 1000) / 1000;
  const allPass = results.every((r) => r.outcome === "pass");
  const verdict: Verdict = blocked ? "reject" : allPass && score >= config.approveAt ? "approve" : "review";
  return { rules: results, score, verdict };
}
