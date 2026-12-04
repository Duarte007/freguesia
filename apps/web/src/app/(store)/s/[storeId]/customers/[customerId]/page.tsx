import { DateTime } from "@freguesia/core";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OrderRow } from "@/components/store/order-row";
import { LinkButton } from "@/components/ui/button";
import { Card, EmptyState } from "@/components/ui/card";
import { brl, phoneBr, salesCount } from "@/lib/format";
import { requireStore } from "@/server/auth";
import { CustomerForm } from "../customer-form";
import { DeleteCustomer } from "./delete-customer";
import { InviteLink } from "./invite-link";

export const metadata = { title: "Cliente" };

const HISTORY_LIMIT = 300;

async function Detail({ storeId, customerId, edit }: { storeId: string; customerId: string; edit: boolean }) {
  const { ctx, store } = await requireStore(storeId);
  const customer = await ctx.customers.findById(customerId);
  if (!customer || customer.storeId !== storeId) notFound();
  if (edit) return <CustomerForm storeId={storeId} customer={customer} defaultTerm={store.defaultPaymentTermDays} />;

  const [orders, balances] = await Promise.all([
    ctx.sales.list({ storeId, storeCustomerId: customerId, limit: HISTORY_LIMIT }),
    ctx.customers.balances(storeId),
  ]);
  const b = balances.find((x) => x.storeCustomerId === customerId);
  const byMonth = new Map<string, typeof orders>();
  for (const o of orders) {
    const k = DateTime.parse(o.orderedAt).competenceMonth();
    byMonth.set(k, [...(byMonth.get(k) ?? []), o]);
  }
  const waText = encodeURIComponent(`Olá, ${customer.displayName}! Seu consumo em aberto na ${store.name} está em ${brl(b?.unbilledCents ?? 0)}.`);

  return (
    <div className="grid gap-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{customer.displayName}</h1>
          <p className="text-sm text-muted">{[phoneBr(customer.phoneE164), customer.email].filter(Boolean).join(" · ") || "sem contato"}</p>
        </div>
        <Link href={`?edit=1`} className="text-sm text-brand">Editar</Link>
      </div>

      <Card className="grid gap-1 bg-brand-soft">
        <p className="text-sm text-muted">Em aberto (ainda não faturado)</p>
        <p className="text-3xl font-semibold">{brl(b?.unbilledCents ?? 0)}</p>
        <p className="text-sm text-muted">
          {salesCount(b?.unbilledOrders ?? 0)} · prazo {customer.paymentTermDays ?? store.defaultPaymentTermDays} dias
          {customer.defaultDiscountPercent ? ` · desconto ${customer.defaultDiscountPercent}%` : ""}
        </p>
      </Card>

      <div className="grid grid-cols-2 gap-2">
        <LinkButton href={`/s/${storeId}/sell?customer=${customer.id}`}>+ Venda</LinkButton>
        {customer.phoneE164 ? (
          <LinkButton href={`https://wa.me/${customer.phoneE164.replace("+", "")}?text=${waText}`} target="_blank" variant="secondary">
            WhatsApp
          </LinkButton>
        ) : (
          <LinkButton href="?edit=1" variant="secondary">Adicionar WhatsApp</LinkButton>
        )}
      </div>

      {customer.userId ? null : (
        <InviteLink token={customer.inviteToken} customerName={customer.displayName} storeName={store.name} phoneE164={customer.phoneE164} />
      )}

      {customer.notes ? <p className="rounded-xl border border-border px-3 py-2 text-sm text-muted">{customer.notes}</p> : null}

      <section className="grid gap-3">
        <h2 className="font-semibold">Histórico</h2>
        {orders.length === HISTORY_LIMIT ? (
          <p className="text-xs text-muted">Mostrando as {HISTORY_LIMIT} compras mais recentes.</p>
        ) : null}
        {orders.length === 0 ? (
          <EmptyState title="Nenhuma compra ainda" />
        ) : (
          [...byMonth].map(([month, list]) => {
            const total = list.filter((o) => o.status === "confirmed").reduce((a, o) => a + o.totalCents, 0);
            return (
              <div key={month} className="grid gap-1">
                <div className="flex justify-between text-sm">
                  <span className="font-medium capitalize">{DateTime.parse(`${month}-01`).format("MM/YYYY")}</span>
                  <span className="text-muted">{brl(total)}</span>
                </div>
                <Card className="divide-y divide-border p-0">
                  {list.map((o) => (
                    <OrderRow key={o.id} order={o} showCustomer={false} />
                  ))}
                </Card>
              </div>
            );
          })
        )}
      </section>
      <DeleteCustomer storeId={storeId} customerId={customer.id} name={customer.displayName} />
    </div>
  );
}

async function PageBody({ params, searchParams }: PageProps<"/s/[storeId]/customers/[customerId]">) {
  const { storeId, customerId } = await params;
  const edit = Boolean((await searchParams).edit);
  return (
    <div className="grid gap-5">
      <Link href={edit ? `/s/${storeId}/customers/${customerId}` : `/s/${storeId}/customers`} className="text-sm text-muted">
        ← {edit ? "Voltar" : "Clientes"}
      </Link>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Detail storeId={storeId} customerId={customerId} edit={edit} />
      </Suspense>
    </div>
  );
}

// searchParams are request data: read them inside <Suspense> (Cache Components).
export default function Page(props: PageProps<"/s/[storeId]/customers/[customerId]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <PageBody {...props} />
    </Suspense>
  );
}
