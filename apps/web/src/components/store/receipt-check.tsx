import type { ReceiptValidation, RuleResult } from "@freguesia/core";
import { Badge } from "@/components/ui/card";
import { brl, dateBr } from "@/lib/format";

type Tone = "neutral" | "success" | "danger" | "warning";

/** Headline for the owner: what the automatic check suggests. */
export function verdictBadge(v: ReceiptValidation | null): { label: string; tone: Tone } | null {
  if (!v) return null;
  if (v.status === "pending") return { label: "Conferindo…", tone: "neutral" };
  if (v.status === "failed") return { label: "Não deu para conferir", tone: "neutral" };
  if (v.verdict === "approve") return { label: "Tudo confere", tone: "success" };
  if (v.verdict === "reject") return { label: "Sugerimos recusar", tone: "danger" };
  return { label: "Conferir com atenção", tone: "warning" };
}

function light(r: RuleResult): { color: string; label: string } {
  if (r.outcome === "pass") return { color: "bg-success", label: "ok" };
  if (r.outcome === "skip") return { color: "bg-foreground/25", label: "não verificado" };
  return r.severity === "block" ? { color: "bg-danger", label: "bloqueia" } : { color: "bg-amber-500", label: "atenção" };
}

function Extracted({ v }: { v: ReceiptValidation }) {
  const e = v.extracted;
  const parts = [
    e.amountCents !== null ? brl(e.amountCents) : null,
    e.paidOn ? dateBr(e.paidOn) : null,
    e.receiverName || e.receiverKey ? `para ${e.receiverName ?? e.receiverKey}` : null,
    e.payerName ? `de ${e.payerName}` : null,
  ].filter(Boolean);
  if (parts.length === 0 && !e.txid) return null;
  return (
    <div className="grid gap-0.5 rounded-xl bg-foreground/[0.03] px-3 py-2 text-xs">
      <p className="text-muted">
        Lido no comprovante{e.method === "llm" ? " (análise da imagem)" : e.method === "pdf_text" ? " (texto do PDF)" : ""}:
      </p>
      {parts.length > 0 ? <p className="font-medium">{parts.join(" · ")}</p> : null}
      {e.txid ? <p className="truncate font-mono text-[11px] text-muted">ID {e.txid}</p> : null}
    </div>
  );
}

/** The automatic receipt check, with a traffic light per rule. */
export function ReceiptCheck({ validation: v, collapsed = false }: { validation: ReceiptValidation; collapsed?: boolean }) {
  const badge = verdictBadge(v)!;
  const body =
    v.status === "pending" ? (
      <p className="text-sm text-muted">O comprovante está sendo conferido. Atualize a página em alguns segundos.</p>
    ) : (
      <div className="grid gap-2">
        <ul className="grid gap-1.5" aria-label="Conferências">
          {v.rules.map((r) => {
            const l = light(r);
            return (
              <li key={r.id} className="flex items-start gap-2 text-sm">
                <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${l.color}`} aria-hidden />
                <span className="min-w-0">
                  <span className="font-medium">{r.label}</span>
                  <span className="sr-only"> ({l.label})</span>
                  <span className="block text-xs text-muted">{r.detail}</span>
                </span>
              </li>
            );
          })}
        </ul>
        <Extracted v={v} />
        {v.error ? <p className="text-xs text-muted">{v.error}</p> : null}
      </div>
    );

  const header = (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="text-sm font-medium">Conferência automática</span>
      <Badge tone={badge.tone}>{badge.label}</Badge>
      {v.score !== null && v.status === "done" ? (
        <span className="text-xs text-muted">nota {v.score.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}</span>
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
      <p className="text-[11px] text-muted">Comprovante não é prova absoluta. Na dúvida, confira no extrato do banco.</p>
    </div>
  );
}
