import { SALE_STATUSES } from "@/lib/orders";
import { DateTime } from "@freguesia/core";
import Link from "next/link";
import { Suspense } from "react";
import { LinkButton } from "@/components/ui/button";
import { Card, EmptyState } from "@/components/ui/card";
import { OrderRow } from "@/components/store/order-row";
import { brl, salesCount } from "@/lib/format";
import { requireStore } from "@/server/auth";

export const metadata = { title: "Início" };

async function Dashboard({ storeId }: { storeId: string }) {
  const { ctx, store } = await requireStore(storeId);
  const now = DateTime.now();
  const [recent, month, today, balances, customers, products, pendingOrders] = await Promise.all([
    ctx.sales.list({ storeId, statuses: SALE_STATUSES, limit: 5 }),
    ctx.sales.summary(storeId, now.startOfMonth().toISO(), now.addMonths(1).startOfMonth().toISO()),
    ctx.sales.summary(storeId, now.startOfDay().toISO(), now.addDays(1).startOfDay().toISO()),
    ctx.customers.balances(storeId),
    ctx.customers.list(storeId),
    ctx.catalog.listProducts(storeId),
    ctx.sales.countPending(storeId),
  ]);
  const owedOf = (b: (typeof balances)[number]) => b.unbilledCents + b.invoicedOpenCents;
  const owed = balances.reduce((a, b) => a + owedOf(b), 0);
  const overdue = balances.reduce((a, b) => a + b.overdueInvoices, 0);
  const names = new Map(customers.map((c) => [c.id, c.displayName]));
  const topDebtors = [...balances].filter((b) => owedOf(b) > 0).sort((a, b) => owedOf(b) - owedOf(a)).slice(0, 5);

  const needsSetup = products.length === 0 || customers.length === 0;

  return (
    <div className="grid gap-5">
      <section className="grid grid-cols-3 gap-2">
        <Card className="p-3">
          <p className="text-xs text-muted">Hoje</p>
          <p className="whitespace-nowrap text-base font-semibold tracking-tight">{brl(today.totalCents)}</p>
          <p className="text-xs text-muted">{salesCount(today.confirmedOrders)}</p>
        </Card>
        <Card className="p-3">
          <p className="text-xs text-muted">No mês</p>
          <p className="whitespace-nowrap text-base font-semibold tracking-tight">{brl(month.totalCents)}</p>
          <p className="text-xs text-muted">{salesCount(month.confirmedOrders)}</p>
        </Card>
        <Card className="p-3">
          <p className="text-xs text-muted">A receber</p>
          <p className="whitespace-nowrap text-base font-semibold tracking-tight text-brand">{brl(owed)}</p>
          <p className={`text-xs ${overdue ? "text-danger" : "text-muted"}`}>
            {overdue ? `${overdue} fatura(s) vencida(s)` : "fiado + faturas"}
          </p>
        </Card>
      </section>

      {needsSetup ? (
        <Card className="grid gap-3 bg-brand-soft">
          <p className="font-medium">Vamos deixar {store.name} pronta para vender</p>
          <ol className="grid gap-2 text-sm">
            <li className={products.length ? "text-muted line-through" : ""}>
              1. <Link className="underline" href={`/s/${storeId}/menu/new`}>Cadastre os produtos</Link> do cardápio
            </li>
            <li className={customers.length ? "text-muted line-through" : ""}>
              2. <Link className="underline" href={`/s/${storeId}/customers/new`}>Cadastre seus clientes</Link>
            </li>
            <li>3. Anote a primeira venda</li>
          </ol>
        </Card>
      ) : null}

      {pendingOrders > 0 ? (
        <Link
          href={`/s/${storeId}/orders`}
          className="flex items-center justify-between gap-3 rounded-2xl border border-brand/30 bg-brand-soft px-4 py-3"
        >
          <span className="font-medium">
            {pendingOrders === 1 ? "1 pedido pelo app esperando você" : `${pendingOrders} pedidos pelo app esperando você`}
          </span>
          <span className="text-sm font-medium text-brand">Ver</span>
        </Link>
      ) : null}

      <LinkButton href={`/s/${storeId}/sell`} size="lg">
        + Nova venda
      </LinkButton>

      <section className="grid gap-2">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Quem mais deve</h2>
          <Link href={`/s/${storeId}/customers`} className="text-sm text-brand">
            Ver clientes
          </Link>
        </div>
        {topDebtors.length === 0 ? (
          <p className="text-sm text-muted">Ninguém com fiado em aberto.</p>
        ) : (
          <Card className="divide-y divide-border p-0">
            {topDebtors.map((b) => (
              <Link key={b.storeCustomerId} href={`/s/${storeId}/customers/${b.storeCustomerId}`} className="flex items-center justify-between px-4 py-3">
                <span>{names.get(b.storeCustomerId)}</span>
                <span className="font-medium">{brl(owedOf(b))}</span>
              </Link>
            ))}
          </Card>
        )}
      </section>

      <section className="grid gap-2">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Últimas vendas</h2>
          <Link href={`/s/${storeId}/sales`} className="text-sm text-brand">
            Ver todas
          </Link>
        </div>
        {recent.length === 0 ? (
          <EmptyState title="Nenhuma venda este mês ainda" />
        ) : (
          <Card className="divide-y divide-border p-0">
            {recent.map((o) => (
              <OrderRow key={o.id} order={o} />
            ))}
          </Card>
        )}
      </section>
    </div>
  );
}

async function PageBody({ params }: PageProps<"/s/[storeId]">) {
  const { storeId } = await params;
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <Dashboard storeId={storeId} />
    </Suspense>
  );
}

// Route params are request data: read them inside <Suspense> (Cache Components).
export default function Page(props: PageProps<"/s/[storeId]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <PageBody {...props} />
    </Suspense>
  );
}
