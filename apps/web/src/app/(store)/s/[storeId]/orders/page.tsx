import Link from "next/link";
import { Suspense } from "react";
import { BackLink } from "@/components/ui/back-link";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/card";
import { brl, dateBr, dateTimeBr } from "@/lib/format";
import { ORDER_STATUS, itemsSummary } from "@/lib/orders";
import { requireStore } from "@/server/auth";
import { ReviewOrderCard } from "./review-order";

export const metadata = { title: "Pedidos do app" };

async function Orders({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const { ctx, store } = await requireStore(storeId);
  const [pending, answered] = await Promise.all([
    ctx.sales.list({ storeId, source: "customer", statuses: ["pending"], limit: 100 }),
    ctx.sales.list({ storeId, source: "customer", statuses: ["confirmed", "rejected", "cancelled"], limit: 20 }),
  ]);
  return (
    <div className="grid gap-5">
      {!store.acceptsCustomerOrders ? (
        <Card className="grid gap-1 bg-brand-soft text-sm">
          <p className="font-medium">Pedidos pelo app estão desligados</p>
          <p>
            Ligue em <Link className="underline" href={`/s/${storeId}/settings`}>Ajustes da loja</Link> para seus clientes pedirem pelo cardápio.
          </p>
        </Card>
      ) : null}
      <section className="grid gap-2">
        <h2 className="font-semibold">Esperando você {pending.length ? `(${pending.length})` : ""}</h2>
        {pending.length === 0 ? (
          <EmptyState title="Nenhum pedido esperando">Quando um cliente pedir pelo app, ele aparece aqui.</EmptyState>
        ) : (
          [...pending].reverse().map((o) => <ReviewOrderCard key={o.id} storeId={storeId} order={o} />)
        )}
      </section>
      {answered.length > 0 ? (
        <section className="grid gap-2">
          <h2 className="font-semibold">Respondidos</h2>
          <Card className="divide-y divide-border p-0">
            {answered.map((o) => (
              <div key={o.id} className="grid gap-1 px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 truncate text-sm font-medium">{o.customerName}</p>
                  <Badge tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</Badge>
                </div>
                <p className="truncate text-sm text-muted">{itemsSummary(o)}</p>
                <p className="text-xs text-muted">
                  {dateTimeBr(o.orderedAt)}
                  {o.requestedFor ? ` · para ${dateBr(o.requestedFor)}` : ""} · {brl(o.totalCents)}
                  {o.rejectionReason ? ` · ${o.rejectionReason}` : ""}
                </p>
              </div>
            ))}
          </Card>
        </section>
      ) : null}
    </div>
  );
}

export default function Page({ params }: PageProps<"/s/[storeId]/orders">) {
  return (
    <div className="grid gap-4">
      <Suspense fallback={null}>
        <Back params={params} />
      </Suspense>
      <PageHeader title="Pedidos do app" subtitle="Pedidos que os clientes fizeram pelo cardápio" />
      <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Orders params={params} />
      </Suspense>
    </div>
  );
}

async function Back({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  return <BackLink href={`/s/${storeId}`}>Início</BackLink>;
}
