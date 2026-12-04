import Link from "next/link";
import { Suspense } from "react";
import { Badge, Card, EmptyState } from "@/components/ui/card";
import { brl, dateBr, dateTimeBr } from "@/lib/format";
import { ORDER_STATUS, itemsSummary } from "@/lib/orders";
import { requireArea } from "@/server/auth";
import { CancelOrderButton } from "./cancel-button";

export const metadata = { title: "Meus pedidos" };

async function MyOrders({ searchParams }: { searchParams: Promise<{ placed?: string }> }) {
  const [{ placed }, ctx] = await Promise.all([searchParams, requireArea("customer")]);
  const accounts = await ctx.customers.myAccounts();
  const lists = await Promise.all(
    accounts.map(async (a) => (await ctx.sales.list({ storeCustomerId: a.storeCustomerId, source: "customer", limit: 30 })).map((o) => ({ ...o, store: a }))),
  );
  const orders = lists.flat().sort((a, b) => b.orderedAt.localeCompare(a.orderedAt));
  return (
    <div className="grid gap-4">
      {placed ? (
        <p role="status" className="rounded-xl bg-success-soft px-3 py-2 text-sm text-success">
          Pedido enviado! A loja vai aceitar ou recusar e você recebe um aviso.
        </p>
      ) : null}
      {orders.length === 0 ? (
        <EmptyState
          title="Nenhum pedido pelo app ainda"
          action={
            <Link href="/explore" className="text-sm font-medium text-brand">
              Explorar lojas
            </Link>
          }
        >
          Peça pelo cardápio de uma loja que recebe pedidos pelo app.
        </EmptyState>
      ) : (
        orders.map((o) => {
          const st = ORDER_STATUS[o.status];
          return (
            <Card key={o.id} className={`grid gap-2 ${o.id === placed ? "ring-2 ring-brand/40" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link href={`/stores/${o.store.storeSlug}`} className="font-semibold hover:underline">
                    {o.store.storeName}
                  </Link>
                  <p className="text-xs text-muted">
                    Pedido em {dateTimeBr(o.orderedAt)}
                    {o.requestedFor ? ` · para ${dateBr(o.requestedFor)}` : ""}
                  </p>
                </div>
                <Badge tone={st.tone}>{st.label}</Badge>
              </div>
              <p className="text-sm">{itemsSummary(o)}</p>
              {o.notes ? <p className="text-sm text-muted">Obs.: {o.notes}</p> : null}
              {o.status === "rejected" && o.rejectionReason ? <p className="text-sm text-danger">Motivo: {o.rejectionReason}</p> : null}
              <div className="flex items-center justify-between gap-3">
                <span className="font-semibold">{brl(o.totalCents)}</span>
                {o.status === "pending" ? <CancelOrderButton orderId={o.id} /> : null}
              </div>
            </Card>
          );
        })
      )}
    </div>
  );
}

export default function Page({ searchParams }: PageProps<"/c/orders">) {
  return (
    <main className="mx-auto grid max-w-xl gap-5 px-4 py-6">
      <h1 className="text-2xl font-semibold tracking-tight">Meus pedidos</h1>
      <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-foreground/5" />}>
        <MyOrders searchParams={searchParams as Promise<{ placed?: string }>} />
      </Suspense>
    </main>
  );
}
