import { DateTime } from "@freguesia/core";
import Link from "next/link";
import { Suspense } from "react";
import { OrderRow } from "@/components/store/order-row";
import { LinkButton } from "@/components/ui/button";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { brl } from "@/lib/format";
import { requireStore } from "@/server/auth";
import { CancelOrder } from "./cancel-order";

export const metadata = { title: "Vendas" };

const LIST_LIMIT = 500;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

async function Sales({ storeId, month }: { storeId: string; month: string }) {
  const { ctx } = await requireStore(storeId);
  const start = DateTime.parse(`${month}-01`).startOfMonth();
  const end = start.addMonths(1);
  const [orders, summary] = await Promise.all([
    ctx.sales.list({ storeId, from: start.toISO(), to: end.toISO(), limit: LIST_LIMIT }),
    ctx.sales.summary(storeId, start.toISO(), end.toISO()),
  ]);
  if (orders.length === 0)
    return (
      <EmptyState title="Nenhuma venda neste mês" action={<LinkButton href={`/s/${storeId}/sell`}>Lançar venda</LinkButton>} />
    );
  const byDay = new Map<string, typeof orders>();
  for (const o of orders) {
    const k = DateTime.parse(o.orderedAt).toDateString();
    byDay.set(k, [...(byDay.get(k) ?? []), o]);
  }
  return (
    <div className="grid gap-4">
      <Card className="grid grid-cols-2 gap-2 bg-brand-soft">
        <div>
          <p className="text-sm text-muted">Total do mês</p>
          <p className="text-2xl font-semibold">{brl(summary.totalCents)}</p>
        </div>
        <div className="text-right">
          <p className="text-sm text-muted">Vendas</p>
          <p className="text-2xl font-semibold">{summary.confirmedOrders}</p>
        </div>
      </Card>
      {orders.length === LIST_LIMIT ? (
        <p className="text-center text-xs text-muted">Mostrando as {LIST_LIMIT} vendas mais recentes do mês. Os totais acima incluem todas.</p>
      ) : null}
      {[...byDay].map(([day, list]) => (
        <section key={day} className="grid gap-1">
          <div className="flex justify-between text-sm">
            <span className="font-medium">{DateTime.parse(day).format("DD/MM")}</span>
            <span className="text-muted">{brl(list.filter((o) => o.status === "confirmed").reduce((a, o) => a + o.totalCents, 0))}</span>
          </div>
          <Card className="divide-y divide-border p-0">
            {list.map((o) => (
              <div key={o.id}>
                <OrderRow order={o} />
                {o.status === "confirmed" && !o.invoiceId ? (
                  <div className="flex justify-end px-4 pb-2">
                    <CancelOrder storeId={storeId} orderId={o.id} label={`${o.customerName}, ${brl(o.totalCents)}`} />
                  </div>
                ) : null}
              </div>
            ))}
          </Card>
        </section>
      ))}
    </div>
  );
}

async function PageBody({ params, searchParams }: PageProps<"/s/[storeId]/sales">) {
  const { storeId } = await params;
  const raw = (await searchParams).month;
  const month = typeof raw === "string" && MONTH_RE.test(raw) ? raw : DateTime.now().competenceMonth();
  const current = DateTime.parse(`${month}-01`);
  const prev = current.addMonths(-1).competenceMonth();
  const next = current.addMonths(1).competenceMonth();
  const isCurrent = month === DateTime.now().competenceMonth();
  return (
    <div className="grid gap-4">
      <PageHeader title="Vendas" />
      <div className="flex items-center justify-between rounded-xl border border-border bg-surface px-2 py-1">
        <Link href={`?month=${prev}`} className="px-3 py-2 text-brand" aria-label="Mês anterior">‹</Link>
        <span className="font-medium">{current.format("MM/YYYY")}</span>
        {isCurrent ? <span className="px-3 py-2 text-muted/40">›</span> : <Link href={`?month=${next}`} className="px-3 py-2 text-brand" aria-label="Próximo mês">›</Link>}
      </div>
      <Suspense key={month} fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Sales storeId={storeId} month={month} />
      </Suspense>
    </div>
  );
}

// searchParams are request data: read them inside <Suspense> (Cache Components).
export default function Page(props: PageProps<"/s/[storeId]/sales">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <PageBody {...props} />
    </Suspense>
  );
}
