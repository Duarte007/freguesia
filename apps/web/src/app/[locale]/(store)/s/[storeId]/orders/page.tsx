import { metaTitle } from "@/lib/meta";
import { getLabels } from "@/lib/labels-server";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/ui/back-link";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/card";
import { brl, dateBr, dateTimeBr } from "@/lib/format";
import { itemsSummary } from "@/lib/orders";
import { requireStore } from "@/server/auth";
import { ReviewOrderCard } from "./review-order";

export const generateMetadata = metaTitle("storeOrders", "title");

async function Orders({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const { ctx, store } = await requireStore(storeId);
  const [pending, answered, t, { ORDER_STATUS }] = await Promise.all([
    ctx.sales.list({ storeId, source: "customer", statuses: ["pending"], limit: 100 }),
    ctx.sales.list({ storeId, source: "customer", statuses: ["confirmed", "rejected", "cancelled"], limit: 20 }),
    getTranslations("storeOrders"),
    getLabels(),
  ]);
  return (
    <div className="grid gap-5">
      {!store.acceptsCustomerOrders ? (
        <Card className="grid gap-1 bg-brand-soft text-sm">
          <p className="font-medium">{t("offTitle")}</p>
          <p>
            {t("offTextBefore")} <Link className="underline" href={`/s/${storeId}/settings`}>{t("settingsLink")}</Link> {t("offTextAfter")}
          </p>
        </Card>
      ) : null}
      <section className="grid gap-2">
        <h2 className="font-semibold">{t("waiting")} {pending.length ? `(${pending.length})` : ""}</h2>
        {pending.length === 0 ? (
          <EmptyState title={t("noneWaiting")}>{t("noneWaitingText")}</EmptyState>
        ) : (
          [...pending].reverse().map((o) => <ReviewOrderCard key={o.id} storeId={storeId} order={o} />)
        )}
      </section>
      {answered.length > 0 ? (
        <section className="grid gap-2">
          <h2 className="font-semibold">{t("answered")}</h2>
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
                  {o.requestedFor ? ` · ${t("forDate", { date: dateBr(o.requestedFor) })}` : ""} · {brl(o.totalCents)}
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

export default async function Page({ params }: PageProps<"/[locale]/s/[storeId]/orders">) {
  const t = await getTranslations("storeOrders");
  return (
    <div className="grid gap-4">
      <Suspense fallback={null}>
        <Back params={params} />
      </Suspense>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Orders params={params} />
      </Suspense>
    </div>
  );
}

async function Back({ params }: { params: Promise<{ storeId: string }> }) {
  const [{ storeId }, t] = await Promise.all([params, getTranslations("dashboard")]);
  return <BackLink href={`/s/${storeId}`}>{t("title")}</BackLink>;
}
