import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Suspense } from "react";
import { Badge, Card, EmptyState } from "@/components/ui/card";
import { brl, dateBr, dateTimeBr } from "@/lib/format";
import { itemsSummary } from "@/lib/orders";
import { getLabels } from "@/lib/labels-server";
import { requireArea } from "@/server/auth";
import { CancelOrderButton } from "./cancel-button";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("orders"))("myOrders") };
}

async function MyOrders({ searchParams }: { searchParams: Promise<{ placed?: string }> }) {
  const [{ placed }, ctx] = await Promise.all([searchParams, requireArea("customer")]);
  const accounts = await ctx.customers.myAccounts();
  const lists = await Promise.all(
    accounts.map(async (a) => (await ctx.sales.list({ storeCustomerId: a.storeCustomerId, source: "customer", limit: 30 })).map((o) => ({ ...o, store: a }))),
  );
  const orders = lists.flat().sort((a, b) => b.orderedAt.localeCompare(a.orderedAt));
  const [t, { ORDER_STATUS }] = await Promise.all([getTranslations("orders"), getLabels()]);
  return (
    <div className="grid gap-4">
      {placed ? (
        <p role="status" className="rounded-xl bg-success-soft px-3 py-2 text-sm text-success">
          {t("placed")}
        </p>
      ) : null}
      {orders.length === 0 ? (
        <EmptyState
          title={t("empty")}
          action={
            <Link href="/explore" className="text-sm font-medium text-brand">
              {t("exploreStores")}
            </Link>
          }
        >
          {t("emptyHint")}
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
                    {t("orderedAt", { date: dateTimeBr(o.orderedAt) })}
                    {o.requestedFor ? ` · ${t("forDate", { date: dateBr(o.requestedFor) })}` : ""}
                  </p>
                </div>
                <Badge tone={st.tone}>{st.label}</Badge>
              </div>
              <p className="text-sm">{itemsSummary(o)}</p>
              {o.notes ? <p className="text-sm text-muted">{t("notes", { notes: o.notes })}</p> : null}
              {o.status === "rejected" && o.rejectionReason ? <p className="text-sm text-danger">{t("reason", { reason: o.rejectionReason })}</p> : null}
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

export default async function Page({ searchParams }: PageProps<"/[locale]/c/orders">) {
  const t = await getTranslations("orders");
  return (
    <main className="mx-auto grid max-w-xl gap-5 px-4 py-6">
      <h1 className="text-2xl font-semibold tracking-tight">{t("myOrders")}</h1>
      <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-foreground/5" />}>
        <MyOrders searchParams={searchParams as Promise<{ placed?: string }>} />
      </Suspense>
    </main>
  );
}
