import { UserButton } from "@clerk/nextjs";
import { Suspense } from "react";
import { Card, EmptyState } from "@/components/ui/card";
import { brl, dateTimeBr } from "@/lib/format";
import { requireArea } from "@/server/auth";

export const metadata = { title: "Minhas compras" };

async function MyPurchases() {
  const ctx = await requireArea("customer");
  const records = await ctx.customers.listMine();
  if (records.length === 0)
    return (
      <EmptyState title="Nenhuma loja ainda">
        Quando uma loja te mandar o link de convite, suas compras aparecem aqui.
      </EmptyState>
    );
  const data = await Promise.all(
    records.map(async (r) => {
      const [balances, orders] = await Promise.all([
        ctx.customers.balances(r.storeId),
        ctx.sales.list({ storeCustomerId: r.id, limit: 50 }),
      ]);
      return { record: r, balance: balances.find((b) => b.storeCustomerId === r.id), orders };
    }),
  );
  const totalOwed = data.reduce((a, d) => a + (d.balance?.unbilledCents ?? 0), 0);
  return (
    <div className="grid gap-5">
      <Card className="grid gap-1 bg-brand-soft">
        <p className="text-sm text-muted">Quanto devo</p>
        <p className="text-3xl font-semibold">{brl(totalOwed)}</p>
        <p className="text-sm text-muted">Compras ainda não faturadas, somando todas as lojas.</p>
      </Card>
      {data.map(({ record, balance, orders }) => (
        <section key={record.id} className="grid gap-2">
          <div className="flex items-baseline justify-between">
            <h2 className="font-semibold">{record.storeName}</h2>
            <span className="text-sm text-muted">{brl(balance?.unbilledCents ?? 0)} em aberto</span>
          </div>
          {orders.length === 0 ? (
            <p className="text-sm text-muted">Nenhuma compra ainda.</p>
          ) : (
            <Card className="divide-y divide-border p-0">
              {orders.map((o) => (
                <div key={o.id} className={`flex items-start justify-between gap-3 px-4 py-3 ${o.status === "cancelled" ? "opacity-60" : ""}`}>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {o.items.map((i) => `${i.quantity}× ${i.productName}${i.variantName !== "Único" ? ` ${i.variantName}` : ""}`).join(", ")}
                    </p>
                    <p className="text-xs text-muted">
                      {dateTimeBr(o.orderedAt)}
                      {o.status === "cancelled" ? " · cancelada" : ""}
                    </p>
                  </div>
                  <span className={`font-semibold ${o.status === "cancelled" ? "line-through" : ""}`}>{brl(o.totalCents)}</span>
                </div>
              ))}
            </Card>
          )}
        </section>
      ))}
    </div>
  );
}

export default function Page() {
  return (
    <main className="mx-auto grid max-w-xl gap-5 px-4 py-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Minhas compras</h1>
        <Suspense fallback={<span className="size-7" />}>
          <UserButton />
        </Suspense>
      </header>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-foreground/5" />}>
        <MyPurchases />
      </Suspense>
    </main>
  );
}
