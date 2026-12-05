import type { ReceiptValidation, RuleResult } from "@freguesia/core";
import { getLocale, getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/card";
import { brl, dateBr } from "@/lib/format";

type Tone = "neutral" | "success" | "danger" | "warning";

type T = (key: string, values?: Record<string, string | number>) => string;

/** Headline for the owner: what the automatic check suggests (`t` in the "receipt" namespace). */
export function verdictBadge(v: ReceiptValidation | null, t: T): { label: string; tone: Tone } | null {
  if (!v) return null;
  if (v.status === "pending") return { label: t("checking"), tone: "neutral" };
  if (v.status === "failed") return { label: t("couldNotCheck"), tone: "neutral" };
  if (v.verdict === "approve") return { label: t("allGood"), tone: "success" };
  if (v.verdict === "reject") return { label: t("suggestReject"), tone: "danger" };
  return { label: t("checkCarefully"), tone: "warning" };
}

function light(r: RuleResult, t: T): { color: string; label: string } {
  if (r.outcome === "pass") return { color: "bg-success", label: t("ruleOk") };
  if (r.outcome === "skip") return { color: "bg-foreground/25", label: t("ruleSkipped") };
  return r.severity === "block" ? { color: "bg-danger", label: t("ruleBlocks") } : { color: "bg-amber-500", label: t("ruleWarning") };
}

const RULE_KEYS: Record<string, string> = {
  amount: "ruleAmount",
  date_not_before: "ruleDateNotBefore",
  date_not_future: "ruleDateNotFuture",
  date_matches: "ruleDateMatches",
  receiver: "ruleReceiver",
  not_reused: "ruleNotReused",
  legibility: "ruleLegibility",
};

/** A rule's name in the user's language (`t` in the "receipt" namespace). */
export function ruleLabel(r: RuleResult, t: T): string {
  const key = RULE_KEYS[r.id];
  return key ? t(key) : r.label;
}

function Extracted({ v, t }: { v: ReceiptValidation; t: T }) {
  const e = v.extracted;
  const parts = [
    e.amountCents !== null ? brl(e.amountCents) : null,
    e.paidOn ? dateBr(e.paidOn) : null,
    e.receiverName || e.receiverKey ? t("to", { name: e.receiverName ?? e.receiverKey ?? "" }) : null,
    e.payerName ? t("from", { name: e.payerName }) : null,
  ].filter(Boolean);
  if (parts.length === 0 && !e.txid) return null;
  return (
    <div className="grid gap-0.5 rounded-xl bg-foreground/[0.03] px-3 py-2 text-xs">
      <p className="text-muted">
        {e.method === "llm" ? t("readFromImage") : e.method === "pdf_text" ? t("readFromPdf") : t("readFromReceipt")}
      </p>
      {parts.length > 0 ? <p className="font-medium">{parts.join(" · ")}</p> : null}
      {e.txid ? <p className="truncate font-mono text-[11px] text-muted">ID {e.txid}</p> : null}
    </div>
  );
}

/** The automatic receipt check, with a traffic light per rule. */
export async function ReceiptCheck({ validation: v, collapsed = false }: { validation: ReceiptValidation; collapsed?: boolean }) {
  const [t, locale] = await Promise.all([getTranslations("receipt"), getLocale()]);
  const badge = verdictBadge(v, t)!;
  const body =
    v.status === "pending" ? (
      <p className="text-sm text-muted">{t("pendingHint")}</p>
    ) : (
      <div className="grid gap-2">
        <ul className="grid gap-1.5" aria-label={t("checks")}>
          {v.rules.map((r) => {
            const l = light(r, t);
            return (
              <li key={r.id} className="flex items-start gap-2 text-sm">
                <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${l.color}`} aria-hidden />
                <span className="min-w-0">
                  <span className="font-medium">{ruleLabel(r, t)}</span>
                  <span className="sr-only"> ({l.label})</span>
                  <span className="block text-xs text-muted">{r.detail}</span>
                </span>
              </li>
            );
          })}
        </ul>
        <Extracted v={v} t={t} />
        {v.error ? <p className="text-xs text-muted">{v.error}</p> : null}
      </div>
    );

  const header = (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="text-sm font-medium">{t("title")}</span>
      <Badge tone={badge.tone}>{badge.label}</Badge>
      {v.score !== null && v.status === "done" ? (
        <span className="text-xs text-muted">{t("score", { score: v.score.toLocaleString(locale === "en" ? "en" : "pt-BR", { maximumFractionDigits: 2 }) })}</span>
      ) : null}
    </span>
  );

  if (collapsed)
    return (
      <details className="group rounded-xl border border-border px-3 py-2">
        <summary className="cursor-pointer list-none">{header}</summary>
        <div className="pt-3">{body}</div>
      </details>
    );
  return (
    <div className="grid gap-3 rounded-xl border border-border p-3">
      {header}
      {body}
      <p className="text-[11px] text-muted">{t("disclaimer")}</p>
    </div>
  );
}
