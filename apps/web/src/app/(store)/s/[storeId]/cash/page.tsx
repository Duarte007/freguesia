import { DateTime } from "@freguesia/core";
import Link from "next/link";
import { Suspense } from "react";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { brl, dateBr } from "@/lib/format";
import { CASH_CATEGORY, MONTH_RE, monthLabel, shiftMonth } from "@/lib/invoice";
import { requireStore } from "@/server/auth";
import { AddCashEntry, RemoveCashEntry } from "./cash-forms";

export const metadata = { title: "Caixa" };

async function Cash({ storeId, monthParam }: { storeId: string; monthParam: string | null }) {
  const { ctx } = await requireStore(storeId);
  const month = monthParam ?? DateTime.now().competenceMonth();
  const from = `${month}-01`;
  const to = `${shiftMonth(month, 1)}-01`;
  const [entries, summary] = await Promise.all([ctx.cash.list(storeId, from, to), ctx.cash.summary(storeId, from, to)]);
  const current = DateTime.now().competenceMonth();
  const result = summary.inCents - summary.outCents;

  return (
    <div className="grid gap-5">
      <PageHeader title="Caixa" subtitle="Dinheiro que entrou e saiu da loja." />

      <nav className="flex items-center justify-between" aria-label="Mês">
        <Link href={`?month=${shiftMonth(month, -1)}`} className="px-2 py-1 text-brand" aria-label="Mês anterior">
          ←
        </Link>
        <span className="font-medium first-letter:uppercase">{monthLabel(month)}</span>
        {month < current ? (
          <Link href={`?month=${shiftMonth(month, 1)}`} className="px-2 py-1 text-brand" aria-label="Próximo mês">
            →
          </Link>
        ) : (
          <span className="px-2 py-1 text-muted/40">→</span>
        )}
      </nav>

      <section className="grid grid-cols-3 gap-2">
        <Card className="p-3">
          <p className="text-xs text-muted">Entradas</p>
          <p className="whitespace-nowrap text-base font-semibold text-success">{brl(summary.inCents)}</p>
        </Card>
        <Card className="p-3">
          <p className="text-xs text-muted">Saídas</p>
          <p className="whitespace-nowrap text-base font-semibold text-danger">{brl(summary.outCents)}</p>
        </Card>
        <Card className="p-3">
          <p className="text-xs text-muted">Resultado</p>
          <p className={`whitespace-nowrap text-base font-semibold ${result < 0 ? "text-danger" : ""}`}>{brl(result)}</p>
        </Card>
      </section>

      <AddCashEntry storeId={storeId} today={DateTime.now().toDateString()} />

      <section className="grid gap-2">
        <h2 className="font-semibold">Lançamentos</h2>
        {entries.length === 0 ? (
          <EmptyState title="Nada lançado neste mês">Pagamentos de faturas confirmados entram aqui sozinhos.</EmptyState>
        ) : (
          <Card className="divide-y divide-border p-0">
            {entries.map((e) => (
              <div key={e.id} className="flex items-start justify-between gap-3 px-4 py-3">
                <div className="w-0 min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{e.description || CASH_CATEGORY[e.category]}</p>
                  <p className="text-xs text-muted">
                    {dateBr(e.occurredOn)} · {CASH_CATEGORY[e.category]}
                    {e.paymentId ? " · automático" : ""}
                  </p>
                </div>
                <div className="grid justify-items-end gap-1">
                  <span className={`font-semibold ${e.kind === "in" ? "text-success" : "text-danger"}`}>
                    {e.kind === "in" ? "+" : "−"} {brl(e.amountCents)}
                  </span>
                  {e.paymentId ? null : <RemoveCashEntry storeId={storeId} entryId={e.id} />}
                </div>
              </div>
            ))}
          </Card>
        )}
      </section>
    </div>
  );
}

async function PageBody({ params, searchParams }: PageProps<"/s/[storeId]/cash">) {
  const { storeId } = await params;
  const m = (await searchParams).month;
  const monthParam = typeof m === "string" && MONTH_RE.test(m) ? m : null;
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <Cash storeId={storeId} monthParam={monthParam} />
    </Suspense>
  );
}

export default function Page(props: PageProps<"/s/[storeId]/cash">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <PageBody {...props} />
    </Suspense>
  );
}
